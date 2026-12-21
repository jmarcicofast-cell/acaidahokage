// Test-only integration for Checkout Bricks. No production credentials or
// payment-approved order creation are enabled by this module.
import {Issue} from "./lib/logic.ts"
import type {Quote} from "./checkout.ts"
type Env=(name:string)=>string|undefined
type Config={publicKey:string,accessToken:string}
type PayInput={key:unknown,expectedTotal:unknown,formData:unknown,method:unknown}
type User={id:string,email:string}
function requireValue(ok:unknown,message:string):asserts ok {if(!ok)throw new Issue(message)}
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i
const safeId=/^[1-9]\d{0,18}$/
export function testConfig(env:Env,uid:string):Config|null{
 // Credentials can share a prefix in both environments; the merchant MUST
 // verify Test in the Mercado Pago dashboard. Restrict to one test account.
 if(env("HOKAGE_MP_SANDBOX")!=="enabled"||env("HOKAGE_MP_TESTER_UID")!==uid)return null
 const publicKey=env("MP_TEST_PUBLIC_KEY"),accessToken=env("MP_TEST_ACCESS_TOKEN")
 if(!publicKey||!accessToken||publicKey.length<20||accessToken.length<20)return null
 return {publicKey,accessToken}
}
const reference=(uid:string,key:string)=>"hokage-test:"+uid+":"+key
async function idempotency(uid:string,key:string){
 const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(reference(uid,key))))
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128
 const hex=Array.from(bytes.slice(0,16),x=>x.toString(16).padStart(2,"0")).join("")
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-")
}
function safePayment(data:any,uid:string,key:string,expected?:number){
 requireValue(data?.live_mode===false,"O Mercado Pago não confirmou o ambiente de teste. Verifique as credenciais antes de continuar.")
 requireValue(data.external_reference===reference(uid,key)&&data.currency_id==="BRL"&&safeId.test(String(data.id)),"Não foi possível verificar este pagamento.")
 const cents=Math.round(Number(data.transaction_amount)*100)
 requireValue(Number.isSafeInteger(cents)&&cents>0&&(expected===undefined||cents===expected),"O valor retornado pelo Mercado Pago não confere.")
 const pix=data.point_of_interaction?.transaction_data
 const qrCode=typeof pix?.qr_code==="string"&&pix.qr_code.length<2000?pix.qr_code:undefined
 const qrImage=typeof pix?.qr_code_base64==="string"&&pix.qr_code_base64.length<100000&&/^[A-Za-z0-9+/=]+$/.test(pix.qr_code_base64)?pix.qr_code_base64:undefined
 return {test:true,id:String(data.id),status:String(data.status??"unknown"),total:cents,qrCode,qrImage}
}
async function api(config:Config,path:string,options:RequestInit,send:typeof fetch){
 const response=await send("https://api.mercadopago.com"+path,{...options,signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+config.accessToken,"Content-Type":"application/json",...options.headers}})
 if(!response.ok)throw new Issue("O Mercado Pago não concluiu a solicitação de teste. Confira a configuração e tente novamente.")
 return response.json()
}
export async function createTestPayment(config:Config,user:User,quote:Quote,input:PayInput,send=fetch){
 const key=input.key
 requireValue(typeof key==="string"&&uuid.test(key),"Referência do teste inválida.")
 requireValue(input.expectedTotal===quote.total&&quote.total>0,"O total mudou. Confira o pedido antes de pagar.")
 requireValue(input.method===0||input.method===1,"Selecione Pix ou cartão.")
 const form=input.formData as Record<string,any>
 requireValue(form&&typeof form==="object","Dados de pagamento inválidos.")
 const method=form.payment_method_id
 requireValue(typeof method==="string"&&/^[a-z0-9_]{2,40}$/i.test(method),"Meio de pagamento inválido.")
 const payer:Record<string,unknown>={email:user.email}
 const doc=form.payer?.identification
 if(doc){
  requireValue(["CPF","CNPJ"].includes(doc.type)&&typeof doc.number==="string"&&/^\d{11}$|^\d{14}$/.test(doc.number),"Confira o documento.")
  payer.identification={type:doc.type,number:doc.number}
 }
 const body:Record<string,unknown>={transaction_amount:quote.total/100,payment_method_id:method,payer,
  description:"Açaí da Hokage - TESTE",external_reference:reference(user.id,key)}
 if(input.method===0){
  requireValue(method==="pix","Selecione Pix.")
 }else{
  requireValue(method!=="pix"&&typeof form.token==="string"&&form.token.length>=8&&form.token.length<=300,
   "Token de cartão inválido.")
  requireValue(form.installments===1,"O teste está limitado a pagamento à vista.")
  body.token=form.token;body.installments=1
  if(form.issuer_id!=null){
   requireValue(/^\d{1,12}$/.test(String(form.issuer_id)),"Emissor inválido.")
   body.issuer_id=String(form.issuer_id)
  }
 }
 // Do not log or persist the token, document, full gateway response or card data.
 const data=await api(config,"/v1/payments",{method:"POST",headers:{"X-Idempotency-Key":await idempotency(user.id,key)},body:JSON.stringify(body)},send)
 return safePayment(data,user.id,key,quote.total)
}
export async function readTestPayment(config:Config,user:User,id:unknown,key:unknown,send=fetch){
 requireValue(typeof id==="string"&&safeId.test(id)&&typeof key==="string"&&uuid.test(key),"Referência de pagamento inválida.")
 const data=await api(config,"/v1/payments/"+id,{method:"GET"},send)
 return safePayment(data,user.id,key)
}
