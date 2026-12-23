import {ProductionError,type RealPayment,type PaymentStatus} from "./production.ts"
import type {Order} from "./lib/logic.ts"

const checkoutReturn="https://jmarcicofast-cell.github.io/acaidahokage/?cardapio"
type ProviderOrder={id?:string,external_reference?:string,total_amount?:string,total_paid_amount?:string,currency?:string,country_code?:string,status?:string,status_detail?:string,checkout_url?:string,last_updated_date?:string,transactions?:{payments?:{payment_method?:{id?:string,type?:string}}[]}}
const cents=(v:unknown):number=>typeof v==="string"&&/^\d+\.\d{2}$/.test(v)?Number(v.replace(".","")):NaN
export function checkoutBody(order:Order,email:string){
 const amount=(order.total/100).toFixed(2)
 return {type:"online",processing_mode:"manual",capture_mode:"automatic_async",external_reference:order.payment!.reference,total_amount:amount,
  payer:{email},items:[{title:"Açaí da Hokage - pedido #"+order.id,quantity:1,unit_price:amount}],
  config:{online:{success_url:checkoutReturn,failure_url:checkoutReturn,pending_url:checkoutReturn,auto_return:"all"},
   payment_method:{not_allowed_types:["ticket","wallet","account_money"],max_installments:1}}}
}
export async function providerRequest(token:string,path:string,body?:object,key?:string,fetcher=fetch):Promise<ProviderOrder>{
 if(!token)throw new ProductionError("Mercado Pago ainda não configurado.")
 const response=await fetcher("https://api.mercadopago.com/v1/orders"+path,{
  method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json",...(body?{"Content-Type":"application/json","X-Idempotency-Key":key!}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)
 })
 if(!response.ok)throw new ProductionError("Não foi possível consultar o Mercado Pago. Tente novamente sem criar outro pedido.")
 return await response.json()
}
export const validProviderId=(id:unknown):id is string=>typeof id==="string"&&/^ORD[A-Za-z0-9]{6,80}$/.test(id)&&!id.startsWith("ORDTST")
export function verifyProviderOrder(order:Order,remote:ProviderOrder):{payment:RealPayment,method:number}{
 const before=order.payment
 if(!before||before.mode!=="online"||!validProviderId(remote.id)||remote.external_reference!==before.reference||
    remote.currency!=="BRL"||remote.country_code!=="BRA"||cents(remote.total_amount)!==order.total||
    (before.providerId&&remote.id!==before.providerId))
  throw new ProductionError("Cobrança não corresponde ao pedido. Entre em contato com a loja.")
 const updated=Date.parse(remote.last_updated_date??"")
 if(!Number.isFinite(updated))throw new ProductionError("Mercado Pago não retornou a data de atualização.")
 if(before.updated!=null&&updated<before.updated)return {payment:before,method:order.method}
 const p={...before,providerId:remote.id,updated}
 if(remote.checkout_url){
  let u:URL
  try{u=new URL(remote.checkout_url)}catch{throw new ProductionError("Link de pagamento inválido.")}
  if(u.protocol!=="https:"||u.hostname!=="www.mercadopago.com.br"||u.username||u.password||!u.pathname.startsWith("/checkout/"))throw new ProductionError("Link de pagamento inválido.")
  p.url=u.href
 }
 let status:PaymentStatus="pending", method=order.method
 if(remote.status==="processed"&&remote.status_detail==="accredited"){
  const m=remote.transactions?.payments?.[0]?.payment_method
  const type=m?.type
  if(cents(remote.total_paid_amount)!==order.total||remote.transactions?.payments?.length!==1||!(m?.id==="pix"||type==="credit_card"||type==="debit_card"||type==="prepaid_card"))status="review"
  else {status="paid";method=m.id==="pix"?0:1;p.paidAt=updated}
 }else if(remote.status==="refunded")status="refunded"
 else if(remote.status==="canceled")status="canceled"
 else if(remote.status==="failed"||remote.status==="expired")status="failed"
 else if(remote.status==="processed"||remote.status==="charged_back")status="review"
 // Never regress a confirmed/terminal transaction to a pending status on an old or ambiguous notification.
 if(["paid","refunded","canceled","review"].includes(before.status)&&status==="pending")return {payment:before,method:order.method}
 if(before.status==="refunded"&&status==="paid")return {payment:before,method:order.method}
 p.status=status
 return {payment:p,method}
}
export async function validWebhook(req:Request,secret:string){
 const id=new URL(req.url).searchParams.get("data.id"), requestId=req.headers.get("x-request-id"),sig=req.headers.get("x-signature")
 if(!secret||!validProviderId(id)||!requestId||!sig)return null
 const fields=Object.fromEntries(sig.split(",").map(p=>p.trim().split("=")))
 if(!/^\d{10,13}$/.test(fields.ts??"")||!/^([a-f0-9]{64})$/i.test(fields.v1??""))return null
 const encoder=new TextEncoder()
 const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"])
 const bytes=Uint8Array.from(fields.v1.match(/../g)!,v=>parseInt(v,16))
 const message="id:"+id.toLowerCase()+";request-id:"+requestId+";ts:"+fields.ts+";"
 return await crypto.subtle.verify("HMAC",key,bytes,encoder.encode(message))?id:null
}

