import {act,view,type Store} from "./access.ts"
import {Issue,type Order} from "./lib/logic.ts"
import {places} from "./lib/menu.ts"

type Kind = "fixed"|"percent"|"shipping"
export type Coupon={code:string,type:Kind,value:number,minimum:number,expiresAt:number|null,maxUses:number|null,used:number,active:boolean}
export type CheckoutStore=Store & {coupons?:Coupon[]}
export type Quote={subtotal:number,deliveryFee:number,productDiscount:number,deliveryDiscount:number,total:number,coupon:string|null}
type Action=Parameters<typeof act>[3]
function check(ok:unknown,message:string):asserts ok {if(!ok)throw new Issue(message)}
const int=(value:unknown,min:number,max:number):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=min&&value<=max
export const couponCode=(value:unknown)=>typeof value==="string"?value.trim().toUpperCase():""
function coupons(s:CheckoutStore){return s.coupons??[]}
function isManager(s:CheckoutStore,uid:string,owner:string){return ["proprietário","gerente"].includes(view(s,uid,owner).role)}
export function manageCoupon(s:CheckoutStore,uid:string,owner:string,a:Action,now=Date.now()){
 check(isManager(s,uid,owner),"Somente a gestão pode alterar cupons.")
 const code=couponCode(a.code)
 check(/^[A-Z0-9_-]{3,24}$/.test(code),"Use 3 a 24 letras, números, hífens ou sublinhados no cupom.")
 const rows=s.coupons??=[]
 const existing=rows.find(c=>c.code===code)
 if(a.op==="toggle"){
  check(existing&&typeof a.active==="boolean","Cupom não encontrado.")
  existing.active=a.active
 }else if(a.op==="create"){
  check(!existing,"Esse código já existe.")
  check(rows.length<300,"Limite de cupons atingido.")
  const type=a.type as Kind
  check(type==="fixed"||type==="percent"||type==="shipping","Tipo de cupom inválido.")
  // Values in cents or whole percent; shipping is computed by the server.
  const value=type==="shipping"?0:a.value
  check(int(value,type==="shipping"?0:1,type==="percent"?100:999999),"Confira o desconto.")
  const minimum=a.minimum??0,maxUses=a.maxUses??null,expiresAt=a.expiresAt??null
  check(int(minimum,0,9999999),"Confira o mínimo do pedido.")
  check(maxUses===null||int(maxUses,1,100000),"Confira o limite de usos.")
  check(expiresAt===null||int(expiresAt,now+1,now+5*365*86400000),"Confira a validade.")
  rows.push({code,type,value,minimum,maxUses,expiresAt,used:0,active:true})
 }else throw new Issue("Ação de cupom inválida.")
 return {dup:false}
}
export function couponView(s:CheckoutStore,uid:string,owner:string){
 return isManager(s,uid,owner)?coupons(s):undefined
}
export function calculateQuote(s:CheckoutStore,subtotal:number,deliveryFee:number,raw:unknown,now=Date.now()):Quote{
 check(int(subtotal,0,99999999)&&int(deliveryFee,0,99999999),"Valor do pedido inválido.")
 check(raw==null||typeof raw==="string","Cupom inválido.")
 const code=couponCode(raw)
 if(!code)return {subtotal,deliveryFee,productDiscount:0,deliveryDiscount:0,total:subtotal+deliveryFee,coupon:null}
 const c=coupons(s).find(x=>x.code===code)
 check(c?.active,"Cupom inválido ou inativo.")
 check(c.expiresAt===null||now<c.expiresAt,"Cupom expirado.")
 check(c.maxUses===null||c.used<c.maxUses,"Limite de usos do cupom atingido.")
 check(subtotal>=c.minimum,"O subtotal não atingiu o mínimo deste cupom.")
 const productDiscount=c.type==="fixed"?Math.min(subtotal,c.value):c.type==="percent"?Math.floor(subtotal*c.value/100):0
 const deliveryDiscount=c.type==="shipping"?deliveryFee:0
 return {subtotal,deliveryFee,productDiscount,deliveryDiscount,total:subtotal+deliveryFee-productDiscount-deliveryDiscount,coupon:code}
}
function customerAction(s:CheckoutStore,uid:string,owner:string,a:Action):Action{
 check(view(s,uid,owner).role==="cliente","Use uma conta de cliente para finalizar.")
 check(a.checkout===true,"Dados de entrega obrigatórios.")
 // The existing store uses a fixed simulated delivery fee, not a real distance quote.
 // Always derive it from the server, never from the client.
 check(int(a.method,0,2),"Forma de pagamento inválida.")
 return {kind:"create",key:a.key,person:0,q:a.q,method:a.method,sizes:a.sizes,choices:a.choices,cupNames:a.cupNames,menuVersion:a.menuVersion,channel:0}
}
function fromOrder(s:CheckoutStore,o:Order,raw:unknown,now:number){
 const fee=places[0].fee
 return calculateQuote(s,o.total-fee,fee,raw,now)
}
export function checkoutQuote(s:CheckoutStore,uid:string,owner:string,a:Action,now=Date.now()){
 const copy=structuredClone(s)
 const receipt=act(copy,uid,owner,{...customerAction(copy,uid,owner,a),key:crypto.randomUUID()})
 const order=copy.state.orders.find(o=>o.id===receipt.id)
 check(order,"Não foi possível validar o pedido.")
 return fromOrder(s,order,a.coupon,now)
}
export function checkoutOrder(s:CheckoutStore,uid:string,owner:string,a:Action,now=Date.now()){
 const copy=structuredClone(s)
 const receipt=act(copy,uid,owner,customerAction(copy,uid,owner,a))
 const order=copy.state.orders.find(o=>o.id===receipt.id)
 check(order,"Pedido não encontrado.")
 if(!receipt.dup){
  const quote=fromOrder(copy,order,a.coupon,now)
  // Refuse surprise increases/discount expiry after the customer reviewed the total.
  check(int(a.expectedTotal,0,99999999)&&a.expectedTotal===quote.total,"O valor do pedido mudou. Revise os valores.")
  const c=coupons(copy).find(c=>c.code===quote.coupon)
  if(c)c.used++
  Object.assign(order,quote)
  s.state=copy.state;s.customers=copy.customers;s.coupons=copy.coupons
 }
 return receipt
}
