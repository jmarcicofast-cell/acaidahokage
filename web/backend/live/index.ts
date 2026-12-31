import {shopping} from "./shopping.ts"
import {marketing,publish} from "./campaigns.ts"
import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {couponAdmin,configureCoupon,evaluateCoupon,type CouponApplied} from "./coupons.ts"
import {seed,Issue,previewOrder} from "./lib/logic.ts"
import {view,act,assign,type Store,type Destination} from "./access.ts"
import {configureDelivery,deliveryQuote,validateDeliveryAddress,verifyQuote,type DeliveryQuote} from "./delivery.ts"
import {guardProduction,mayStartPayment,ProductionError} from "./production.ts"
import {checkoutBody,providerRequest,verifyProviderOrder,validWebhook,validProviderId} from "./mercadopago.ts"
import {validateCustomerCreate} from "./checkout-guard.ts"

const db = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
  auth:{persistSession:false,autoRefreshToken:false}
})
const headers = {
  "Access-Control-Allow-Origin":"https://jmarcicofast-cell.github.io",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Cache-Control":"no-store"
}
const reply = (body:object,status=200) => Response.json(body,{status,headers})

const mpToken=()=>Deno.env.get("MP_ACCESS_TOKEN")??""
const mpSecret=()=>Deno.env.get("MP_WEBHOOK_SECRET")??""
const ready=()=>Deno.env.get("HOKAGE_PRODUCTION_ENABLED")==="true"&&mpToken().startsWith("APP_USR-")&&!!mpSecret()
async function mpWebhook(req:Request){
 const id=await validWebhook(req,mpSecret())
 if(!id)return reply({error:"Assinatura inválida."},401)
 if(!ready())return reply({error:"Produção indisponível."},503)
 const remote=await providerRequest(mpToken(),"/"+encodeURIComponent(id))
 if(remote.id!==id)return reply({error:"Referência inválida."},409)
 for(let attempt=0;attempt<6;attempt++){
  const {data:row,error}=await db.from("hokage_simulation").select("data,revision").eq("id",1).single()
  if(error)throw error
  const store:Store=row.data
  if(!store?.state.production)return reply({received:true})
  const order=store.state.orders.find(o=>o.payment?.mode==="online"&&o.payment.reference===remote.external_reference&&
   (o.payment.providerId===id||(!o.payment.providerId&&o.payment.status==="creating")))
  if(!order)return reply({received:true})
  const next=verifyProviderOrder(order,remote)
  if(JSON.stringify(next.payment)===JSON.stringify(order.payment)&&next.method===order.method)return reply({received:true})
  order.payment=next.payment;order.method=next.method
  const result=await db.from("hokage_simulation").update({data:store,revision:row.revision+1}).eq("id",1).eq("revision",row.revision).select("revision")
  if(result.error)throw result.error
  if(result.data.length)return reply({received:true})
 }
 return reply({error:"Tente novamente."},503)
}

async function hokageHandler(req: Request): Promise<Response> {
  if(req.method === "OPTIONS") return new Response(null,{headers})
  if(req.method !== "POST") return reply({error:"Método inválido."},405)
  try {
    if(new URL(req.url).searchParams.get("mp")==="1")return await mpWebhook(req)
    const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]
    if(!token) return reply({error:"Entre novamente."},401)
    const {data:{user}} = await db.auth.getUser(token)
    if(!user?.email_confirmed_at || !user.email) return reply({error:"Confirme seu e-mail para entrar."},401)
    const raw = await req.text()
    if(raw.length > 280000) throw new Issue("Reduza a quantidade de fotos e opções deste produto.")
    const {action} = JSON.parse(raw)
    if(raw.length>12000 && action?.kind!=="editMenu") throw new Issue("Pedido muito grande.")
    const uid = user.id
    let destination:Destination|undefined
    if(action?.kind==='deliveryQuote' || action?.kind==='couponQuote' || (action?.kind==='create' && action.checkout===true)){
      const session=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
        global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}
      })
      const {data:p,error}=await session.rpc('hokage_profile')
      if(error||!p)throw new Issue('Complete seu cadastro antes de confirmar.')
      validateDeliveryAddress(p)
      destination={name:p.nome,street:[p.rua,p.numero,p.complemento].filter(Boolean).join(', '),district:p.bairro+' · '+p.cidade+' / '+p.uf+' · CEP '+p.cep,phone:p.whatsapp}
      if((action.kind==='create'||action.kind==='couponQuote') && JSON.stringify(destination)!==JSON.stringify(action.destination)){
        const d=action.destination
        if(!d||Object.entries(destination).some(([k,v])=>d[k]!==v))throw new Issue('O endereço mudou. Atualize e confira antes de confirmar.')
      }
      // The numeric index is only for simulated routing. The server determines the fixed fee.
      action.person=0
      if(action.kind==='create'||action.kind==='couponQuote')action.channel=0
    }
    for(let attempt=0;attempt<6;attempt++) {
      const {data:row,error} = await db.from("hokage_simulation").select("*").eq("id",1).single()
      if(error) throw error
      const claim = !row.owner_id && row.owner_email === user.email.toLowerCase()
      const owner = claim ? uid : row.owner_id
      let store:Store = row.data ?? {state:seed(),team:{},customers:{}}
      validateCustomerCreate(store,uid,owner,action,destination)
      guardProduction(store,action,destination,ready())
      let receipt:{dup?:boolean,id?:number,quote?:DeliveryQuote,paymentUrl?:string,couponQuote?:CouponApplied} = {}
      if(action?.kind==="paymentStart"||action?.kind==="paymentRefresh"){
        if(!store.state.production||!ready())throw new Issue("Pagamento online indisponível.")
        const order=store.state.orders.find(o=>o.id===action.id)
        const owns=!!order&&store.customers[order.id]===uid
        const staff=uid===owner||["gerente","atendimento"].includes(store.team[uid]?.role)
        if(!order?.payment||order.payment.mode!=="online"||(!owns&&!staff))throw new Issue("Pagamento não disponível.")
        if(action.kind==="paymentStart"){
          mayStartPayment(order,owns)
          if(order.payment.status==="awaiting"){
            // Record the intent before contacting Mercado Pago. Even concurrent clicks use the same UUID.
            order.payment.status="creating"
            const reserve=await db.from("hokage_simulation").update({data:store,owner_id:owner,revision:row.revision+1}).eq("id",1).eq("revision",row.revision).select("revision")
            if(reserve.error)throw reserve.error
            continue
          }
        }
        if(order.payment.providerId){
          if(!validProviderId(order.payment.providerId))throw new Issue("Referência de cobrança inválida.")
          const remote=await providerRequest(mpToken(),"/"+encodeURIComponent(order.payment.providerId))
          if(remote.id!==order.payment.providerId)throw new Issue("Referência de cobrança divergente.")
          const next=verifyProviderOrder(order,remote)
          order.payment=next.payment;order.method=next.method
        }else if(action.kind==="paymentStart"){
          const remote=await providerRequest(mpToken(),"",checkoutBody(order,user.email),order.payment.reference)
          const next=verifyProviderOrder(order,remote)
          order.payment=next.payment;order.method=next.method
        }else throw new Issue("O cliente ainda não abriu o pagamento.")
        if(owns&&action.kind==="paymentStart"&&order.payment.status==="pending"&&order.payment.url)receipt.paymentUrl=order.payment.url
      } else if(action?.kind==="couponSave"||action?.kind==="couponToggle"){
        receipt=configureCoupon(store,action,uid===owner||store.team[uid]?.role==="gerente")
      } else if(action?.kind==="couponQuote"){
        if(action.checkout!==true||!destination)throw new Issue("Valide o cupom no checkout do cardápio.")
        const create={...action,kind:"create"}
        validateCustomerCreate(store,uid,owner,create,destination)
        guardProduction(store,create,destination,ready())
        const quote=deliveryQuote(store.state.deliverySettings,action.fulfillment??"store")
        verifyQuote(quote,action.quote)
        const order=previewOrder(store.state,create,quote)
        receipt={couponQuote:evaluateCoupon(store,action.code,uid,order.total-quote.fee,quote.fee)}
      } else if(action?.kind==="deliverySettings"){
        store.state.deliverySettings=configureDelivery(store.state.deliverySettings,action,uid===owner||store.team[uid]?.role==="gerente")
      } else if(action?.kind==="deliveryQuote"){
        receipt={quote:deliveryQuote(store.state.deliverySettings,action.fulfillment??"store")}
      } else if(action?.kind === "assign") {
        if(uid !== owner || action.target === owner || !/^[0-9a-f-]{36}$/.test(action.target))
          throw new Issue("Confira o código da conta.")
        const {data:{user:target}} = await db.auth.admin.getUserById(action.target)
        if(!target || target.id === owner || (action.role !== "cliente" && (!target.email_confirmed_at || !target.email ||
           target.email.toLowerCase() !== action.email?.trim().toLowerCase())))
          throw new Issue("Confira o e-mail e o código da conta confirmada.")
        assign(store,target.id,target.email ?? "",action.role,action.driver)
      } else if(action?.kind==='campaign'||action?.kind==='subscribe'){
        receipt=publish(store,uid,owner,action)
      } else if(action?.kind==="shopping"){
        shopping(store,uid,owner,action)
      } else if(action) {
        const quote=action.kind==='create'&&action.checkout===true?deliveryQuote(store.state.deliverySettings,action.fulfillment??"store"):undefined
        if(quote)verifyQuote(quote,action.quote)
        receipt = act(store,uid,owner,action,quote)
        if(destination && receipt.id && store.customers[receipt.id]===uid){
          (store.destinations??={})[receipt.id]??=destination
        }
      }
      let revision = row.revision
      if((action&&!["deliveryQuote","couponQuote"].includes(action.kind)) || claim || !row.data) {
        revision++
        const result = await db.from("hokage_simulation").update({data:store,owner_id:owner,revision})
          .eq("id",1).eq("revision",row.revision).select("revision")
        if(result.error) throw result.error
        if(!result.data.length) continue
      }
      const result=view(store,uid,owner)
      const addresses=store.destinations
      if(addresses && ['cliente','proprietário','gerente','atendimento','entregador'].includes(result.role)){
        result.state={...result.state,orders:result.state.orders.map(o=>addresses[o.id]?{...o,destination:addresses[o.id]}:o)}
      }
      return reply({...result,state:{...result.state,shopping:shopping(store,uid,owner),marketing:marketing(store,uid,owner,result.role),...(["proprietário","gerente"].includes(result.role)?{couponBook:couponAdmin(store)}:{})},revision,...receipt})
    }
    throw new Issue("A loja recebeu várias alterações. Atualize e tente de novo.")
  } catch(error) {
    if(error instanceof Issue||error instanceof ProductionError) return reply({error:error.message},409)
    return reply({error:"Falha ao consultar a loja. Tente novamente."},503)
  }
}

// Keep old Pages access and allow the exact custom domain; no auth rules change.
const hokageAllowedOrigins = new Set(["https://jmarcicofast-cell.github.io","https://acaidahokage.com.br","https://www.acaidahokage.com.br"])
Deno.serve(async (req: Request) => {
  const response = await hokageHandler(req)
  const origin = req.headers.get("Origin")
  const responseHeaders = new Headers(response.headers)
  if (origin && hokageAllowedOrigins.has(origin)) responseHeaders.set("Access-Control-Allow-Origin", origin)
  else if (origin) responseHeaders.delete("Access-Control-Allow-Origin")
  responseHeaders.append("Vary", "Origin")
  return new Response(response.body, {status: response.status, statusText: response.statusText, headers: responseHeaders})
})
