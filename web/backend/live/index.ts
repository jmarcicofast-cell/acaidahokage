import {prepareNotice,sendNotice,recordNotice,whatsappConfig,phoneBR,type Destination} from "./whatsapp.ts"
import {shopping} from "./shopping.ts"
import {marketing,publish} from "./campaigns.ts"
import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {seed,Issue} from "./lib/logic.ts"
import {view,act,assign,type Store} from "./access.ts"
import {configureDelivery,deliveryQuote,validateDeliveryAddress,verifyQuote,type DeliveryQuote} from "./delivery.ts"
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

Deno.serve(async req => {
  if(req.method === "OPTIONS") return new Response(null,{headers})
  if(req.method !== "POST") return reply({error:"Método inválido."},405)
  try {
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
    if(action?.kind==='deliveryQuote' || (action?.kind==='create' && action.checkout===true)){
      const session=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
        global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}
      })
      const {data:p,error}=await session.rpc('hokage_profile')
      if(error||!p)throw new Issue('Complete seu cadastro antes de confirmar.')
      validateDeliveryAddress(p)
      destination={name:p.nome,street:[p.rua,p.numero,p.complemento].filter(Boolean).join(', '),district:p.bairro+' · '+p.cidade+' / '+p.uf+' · CEP '+p.cep,phone:p.whatsapp}
      if(action.kind==='create' && JSON.stringify(destination)!==JSON.stringify(action.destination)){
        const d=action.destination
        if(!d||Object.entries(destination).some(([k,v])=>d[k]!==v))throw new Issue('O endereço mudou. Atualize e confira antes de confirmar.')
      }
      // The numeric index is only for simulated routing. The server determines the fixed fee.
      action.person=0
      if(action.kind==='create')action.channel=0
    }
    if(action?.notifyWhatsApp===true&&(!destination||!phoneBR(destination.phone)))throw new Issue("Confira o WhatsApp do cadastro.")
    const config=whatsappConfig(key=>Deno.env.get(key))
    for(let attempt=0;attempt<6;attempt++) {
      const {data:row,error} = await db.from("hokage_simulation").select("*").eq("id",1).single()
      if(error) throw error
      const claim = !row.owner_id && row.owner_email === user.email.toLowerCase()
      const owner = claim ? uid : row.owner_id
      let store:Store = row.data ?? {state:seed(),team:{},customers:{}}
      validateCustomerCreate(store,uid,owner,action,destination)
      let receipt:{dup?:boolean,id?:number,quote?:DeliveryQuote} = {}
      let job:ReturnType<typeof prepareNotice>=null
      if(action?.kind==="deliverySettings"){
        store.state.deliverySettings=configureDelivery(store.state.deliverySettings,action,uid===owner||store.team[uid]?.role==="gerente")
      } else if(action?.kind==="deliveryQuote"){
        receipt={quote:deliveryQuote(store.state.deliverySettings)}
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
      } else if(action?.kind==="retryWhatsApp"){
        if(!["proprietário","gerente","atendimento"].includes(view(store,uid,owner).role))throw new Issue("Acesso restrito.")
        const order=store.state.orders.find(o=>o.id===action.id)
        if(!order?.decision||!["failed","not_configured"].includes(order.whatsapp?.status??""))throw new Issue("Este envio não pode ser repetido.")
        if(!config)throw new Issue("Configure o WhatsApp Business antes de reenviar.")
        job=prepareNotice(store,order.id,config,true)
      } else if(action) {
        const quote=action.kind==='create'&&action.checkout===true?deliveryQuote(store.state.deliverySettings):undefined
        if(quote)verifyQuote(quote,action.quote)
        receipt = act(store,uid,owner,action,quote)
        if(destination && receipt.id && store.customers[receipt.id]===uid){
          (store.destinations??={})[receipt.id]??=destination
          if(!receipt.dup&&action.notifyWhatsApp===true)(store.whatsappOptIns??={})[receipt.id]=true
        }
        if((action.kind==="acceptOrder"||action.kind==="rejectOrder")&&!receipt.dup&&receipt.id){
          job=prepareNotice(store,receipt.id,config)
        }
      }
      let revision = row.revision
      if((action&&action.kind!=="deliveryQuote") || claim || !row.data) {
        revision++
        const result = await db.from("hokage_simulation").update({data:store,owner_id:owner,revision})
          .eq("id",1).eq("revision",row.revision).select("revision")
        if(result.error) throw result.error
        if(!result.data.length) continue
      }
      if(job&&config){
        const status=await sendNotice(config,job)
        // A notification failure never undoes the already-committed decision.
        try{
          const updated=await recordNotice(db,job,status)
          if(updated){store=updated.data;revision=updated.revision}
        }catch{}
      }
      const result=view(store,uid,owner)
      const addresses=store.destinations
      if(addresses && ['cliente','proprietário','gerente','atendimento','entregador'].includes(result.role)){
        result.state={...result.state,orders:result.state.orders.map(o=>addresses[o.id]?{...o,destination:addresses[o.id]}:o)}
      }
      return reply({...result,state:{...result.state,shopping:shopping(store,uid,owner),marketing:marketing(store,uid,owner,result.role)},revision,...receipt})
    }
    throw new Issue("A loja recebeu várias alterações. Atualize e tente de novo.")
  } catch(error) {
    if(error instanceof Issue) return reply({error:error.message},409)
    return reply({error:"Falha ao consultar a loja. Tente novamente."},503)
  }
})

