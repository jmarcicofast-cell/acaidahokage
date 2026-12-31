import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {mutate,Issue} from "./runtime/lib/logic.ts"
import {guardProduction,ProductionError} from "./runtime/production.ts"
import {deliveryQuote,verifyQuote} from "./runtime/delivery.ts"
import {CRMError,check,crm,roleOf,manage,handle,saveCustomer,saveBadges,rewards,customerKey,attach,toDestination,phone,isUUID,issueTracking,trackingOrder,publicStatus,publicLocation,validToken,issueClub,publicClub} from "./model.mjs"

const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
const headers={"Access-Control-Allow-Origin":"https://jmarcicofast-cell.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Referrer-Policy":"no-referrer"}
const reply=(body:object,status=200)=>Response.json(body,{status,headers})
async function row(){
 const {data,error}=await db.from("hokage_simulation").select("data,revision,owner_id,owner_email").eq("id",1).single()
 if(error||!data?.data?.state)throw new CRMError("Loja indisponível.")
 return data
}
async function profiles(store:any,owner:string){
 const {data,error}=await db.from("hokage_profiles").select("uid,nome,whatsapp,rua,numero,complemento,bairro,cidade,uf,cep").range(0,999)
 if(error)throw error
 return (data??[]).filter(p=>p.uid!==owner&&!store.team?.[p.uid]).map(({uid,...p})=>({...p,id:uid,key:"account:"+uid,source:"account"}))
}
async function pick(store:any,owner:string,key:any){
 check(typeof key==="string","Selecione um cliente.")
 const [type,id]=key.split(":")
 check(isUUID(id)&&key===type+":"+id,"Cliente inválido.")
 if(type==="manual"){
  const p=store.crm?.customers?.find(c=>c.id===id)
  check(p,"Cadastro não encontrado.");return {p,id,type}
 }
 check(type==="account"&&id!==owner&&!store.team?.[id],"Selecione uma conta de cliente.")
 const {data:{user}}=await db.auth.admin.getUserById(id)
 check(user?.email_confirmed_at&&user.email,"Conta do cliente não confirmada.")
 const {data:p,error}=await db.from("hokage_profiles").select("nome,whatsapp,rua,numero,complemento,bairro,cidade,uf,cep").eq("uid",id).maybeSingle()
 check(!error&&p,"O cliente ainda não completou o cadastro.")
 return {p,id,type}
}
function ready(){
 return Deno.env.get("HOKAGE_PRODUCTION_ENABLED")==="true"&&(Deno.env.get("MP_ACCESS_TOKEN")??"").startsWith("APP_USR-")&&!!Deno.env.get("MP_WEBHOOK_SECRET")
}
async function hokageHandler(req: Request): Promise<Response> {
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST")return reply({error:"Método inválido."},405)
 try{
  const raw=await req.text();if(raw.length>30000)return reply({error:"Solicitação muito grande."},413)
  const a=JSON.parse(raw);check(a&&typeof a==="object","Solicitação inválida.")
  // Public capability: no session required, hash and expiry verified before serving a single order.
  if(a.kind==="clubPublic"){
   if(!validToken(a.token))return reply({error:"Link inválido ou expirado."},404)
   const r=await row(),club=await publicClub(r.data,a.token)
   return club?reply({club}):reply({error:"Link inválido ou expirado."},404)
  }
  if(a.kind==="track"){
   if(!validToken(a.token))return reply({error:"Link inválido ou expirado."},404)
   const r=await row(),o=await trackingOrder(r.data,a.token)
   if(!o)return reply({error:"Link inválido ou expirado."},404)
   let location=null
   if(o.status===3&&o.delivery!=="ifood"&&o.delivery!=="pickup"){
    const {data:gps}=await db.from("hokage_tracking").select("picked_at,captured_at,reported_at,latitude,longitude").eq("order_id",o.id).maybeSingle()
    location=publicLocation(o,gps)
   }
   return reply({id:o.id,status:publicStatus(o),stage:o.status,updated:o.changed,delivery:o.delivery==="pickup"?"pickup":o.delivery==="ifood"?"ifood":"store",location})
  }
  const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]
  if(!token)return reply({error:"Entre novamente."},401)
  const {data:{user}}=await db.auth.getUser(token)
  if(!user?.email_confirmed_at||!user.email)return reply({error:"Confirme seu e-mail para entrar."},401)
  const uid=user.id
  for(let attempt=0;attempt<6;attempt++){
   const r=await row(),store=r.data,owner=r.owner_id??(r.owner_email===user.email.toLowerCase()?uid:null)
   const role=roleOf(store,uid,owner)
   if(a.kind==="self"){
    if(role!=="cliente")return reply({error:"Acesso restrito."},403)
    return reply({club:rewards(store,"account:"+uid)})
   }
   if(!handle(role))return reply({error:"Acesso restrito."},403)
   const book=crm(store)
   // Directory, loyalty rules and creation of orders are restricted to the existing management roles.
   if(a.kind==="list"){
    if(!manage(role))return reply({error:"Acesso restrito."},403)
    const real=await profiles(store,owner)
    const rows=[...book.customers.map(c=>({...c,key:"manual:"+c.id,source:"manual"})),...real]
    return reply({customers:rows.map(c=>({...c,club:rewards(store,c.key)})),badges:book.badges,version:book.version,production:store.state.production===true})
   }
   if(a.kind==="quote"){
    if(!manage(role))return reply({error:"Acesso restrito."},403)
    guardProduction(store,{kind:"deliveryQuote"},undefined,ready())
    return reply({quote:deliveryQuote(store.state.deliverySettings),production:store.state.production===true})
   }
   const o=Number.isSafeInteger(a.order)?store.state.orders.find(o=>o.id===a.order):undefined
   let receipt:any={}
   if(a.kind==="trackingIssue"){
    receipt=await issueTracking(store,o)
   }else if(a.kind==="trackingRevoke"){
    check(o,"Pedido não encontrado.")
    book.tracking=book.tracking.filter(l=>l.order!==o.id)
   }else{
    if(!manage(role))return reply({error:"Acesso restrito."},403)
    if(a.kind==="clubIssue"){
     const {p}=await pick(store,owner,a.customer)
     receipt=await issueClub(store,a.customer,p.whatsapp)
    }else if(a.kind==="customerSave"){
     receipt={customer:saveCustomer(book,a.customer,await profiles(store,owner))}
    }else if(a.kind==="saveBadges"){
     saveBadges(book,a.badges,a.version)
    }else if(a.kind==="attach"){
     const {p}=await pick(store,owner,a.customer)
     check(o,"Pedido não encontrado.")
     const previous=store.destinations?.[o.id]?.phone
     if(previous)check(phone(previous)===phone(p.whatsapp),"O WhatsApp do pedido não coincide com o cadastro. Confira o cliente.")
     attach(store,o,a.customer,p)
    }else if(a.kind==="create"){
     check(isUUID(a.key),"Referência inválida.")
     const {p,id,type}=await pick(store,owner,a.customer),destination=toDestination(p)
     const quote=deliveryQuote(store.state.deliverySettings);verifyQuote(quote,a.quote)
     const b=a.basket
     check(b&&typeof b==="object"&&[0,1,2].includes(b.method),"Confira o pedido.")
     if(store.state.production)check([1,2].includes(b.method),"Em produção, pedidos manuais aceitam apenas cartão ou dinheiro na entrega. Use o cardápio para Pix online.")
     const action={kind:"create",key:"crm-"+id+"-"+a.key,channel:0,person:0,delivery:"store",checkout:true,method:b.method,paymentMode:b.method===1?"card_delivery":b.method===2?"cash_delivery":"online",q:b.q,sizes:b.sizes,choices:b.choices,cupNames:b.cupNames,menuVersion:b.menuVersion}
     guardProduction(store,action,destination,ready())
     receipt=mutate(store.state,action,Date.now(),quote)
     const made=store.state.orders.find(o=>o.id===receipt.id)
     check(made,"Não foi possível registrar o pedido.")
     if(!receipt.dup){
      (store.destinations??={})[made.id]=destination
      if(type==="account")(store.customers??={})[made.id]=id
      else book.links[made.id]={key:a.customer,created:made.created}
     }else check(customerKey(store,made)===a.customer,"Referência já utilizada.")
    }else return reply({error:"Operação indisponível."},400)
   }
   const {data,error}=await db.from("hokage_simulation").update({data:store,revision:r.revision+1}).eq("id",1).eq("revision",r.revision).select("revision")
   if(error)throw error
   if(data?.length)return reply({ok:true,...receipt})
  }
  return reply({error:"O painel foi atualizado. Tente novamente."},409)
 }catch(e){
  if(e instanceof CRMError||e instanceof Issue||e instanceof ProductionError)return reply({error:e.message},409)
  if(e instanceof SyntaxError)return reply({error:"Solicitação inválida."},400)
  return reply({error:"Não foi possível consultar os clientes. Tente novamente."},503)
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
