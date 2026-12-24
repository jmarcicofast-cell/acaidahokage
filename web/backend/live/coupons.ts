import {Issue,type Order} from "./lib/logic.ts"
import {day} from "./lib/menu.ts"

export type Coupon={code:string,type:"percent"|"fixed",value:number,minimum:number,starts:string|null,expires:string|null,limit:number,perCustomer:number,enabled:boolean,created:number,updated:number}
export type CouponBook={version:number,items:Coupon[]}
export type CouponApplied={code:string,discount:number,subtotal:number,version:number,fee:number}
type Data={coupons?:CouponBook,state:{orders:Order[]},customers:Record<number,string>}
const empty:CouponBook={version:0,items:[]}
const check=(value:unknown,message:string)=>{if(!value)throw new Issue(message)}
export const normalizeCoupon=(value:unknown)=>typeof value==="string"?value.trim().toUpperCase():""
const integer=(value:unknown,min:number,max:number):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=min&&value<=max
function date(value:unknown):value is string|null{
 if(value===null)return true
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<"2000-01-01"||value>"2100-12-31")return false
 const stamp=Date.parse(value+"T12:00:00-03:00")
 return Number.isFinite(stamp)&&day(stamp)===value
}
export function usage(data:Data,code:string,uid?:string,excludeId?:number){
 const orders=data.state.orders.filter(o=>o.id!==excludeId&&o.status!==5&&o.coupon?.code===code)
 return {used:orders.length,customer:uid?orders.filter(o=>data.customers[o.id]===uid).length:0}
}
export function couponAdmin(data:Data,now=Date.now()){
 const b=data.coupons??empty,today=day(now)
 return {version:b.version,items:b.items.map(c=>{
  const {used}=usage(data,c.code)
  return {...c,used,status:!c.enabled?"inactive":c.starts&&c.starts>today?"scheduled":c.expires&&c.expires<today?"expired":c.limit&&used>=c.limit?"exhausted":"active"}
 })}
}
export function configureCoupon(data:Data,a:any,manager:boolean,now=Date.now()){
 check(manager,"Somente proprietário e gerente podem gerenciar cupons.")
 const b=data.coupons??empty
 check(integer(a.version,0,Number.MAX_SAFE_INTEGER)&&a.version===b.version,"Os cupons mudaram. Atualize a tela antes de salvar.")
 const code=normalizeCoupon(a.code)
 check(/^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(code),"Use de 3 a 24 letras, números, hífen ou sublinhado.")
 const previous=b.items.find(c=>c.code===code)
 let next:Coupon
 if(a.kind==="couponToggle"){
  check(previous&&typeof a.enabled==="boolean","Cupom não encontrado.")
  next={...previous!,enabled:a.enabled,updated:now}
 }else{
  check(a.kind==="couponSave","Ação de cupom inválida.")
  check(a.edit===true?!!previous:!previous,previous?"Já existe um cupom com esse código. Edite o existente.":"Cupom não encontrado.")
  check(!!previous||b.items.length<150,"Limite de 150 cupons. Edite ou desative os existentes.")
  check(a.type==="percent"||a.type==="fixed","Escolha o tipo de desconto.")
  check(a.type==="percent"?integer(a.value,1,99):integer(a.value,1,9999999),"Informe um desconto válido (1 a 99% ou valor maior que zero).")
  check(integer(a.minimum,0,9999999)&&integer(a.limit,0,1000000)&&integer(a.perCustomer,0,1000000),"Revise o pedido mínimo e os limites de uso.")
  check(date(a.starts)&&date(a.expires)&&(!a.starts||!a.expires||a.starts<=a.expires),"Revise o período de validade.")
  check(typeof a.enabled==="boolean","Informe a situação do cupom.")
  next={code,type:a.type,value:a.value,minimum:a.minimum,starts:a.starts,expires:a.expires,limit:a.limit,perCustomer:a.perCustomer,enabled:a.enabled,created:previous?.created??now,updated:now}
 }
 data.coupons={version:b.version+1,items:previous?b.items.map(c=>c.code===code?next:c):[next,...b.items]}
 return {dup:false}
}
// Quotes and order submission use the server-calculated item subtotal.
// Cancelled/rejected orders release the usage; accepted or pending orders reserve it.
export function evaluateCoupon(data:Data,codeValue:unknown,uid:string,subtotal:number,fee:number,now=Date.now(),excludeId?:number):CouponApplied{
 const code=normalizeCoupon(codeValue),b=data.coupons??empty
 check(/^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(code),"Informe um código de cupom válido.")
 const c=b.items.find(x=>x.code===code)
 const today=day(now)
 check(c?.enabled&&(!c.starts||c.starts<=today)&&(!c.expires||c.expires>=today),"Cupom inválido ou indisponível.")
 check(integer(subtotal,1,Number.MAX_SAFE_INTEGER)&&integer(fee,0,Number.MAX_SAFE_INTEGER),"Confira o valor do pedido.")
 check(subtotal>=c!.minimum,"Este cupom exige um subtotal mínimo de R$ "+(c!.minimum/100).toFixed(2).replace(".",",")+".")
 const u=usage(data,code,uid,excludeId)
 check(!c!.limit||u.used<c!.limit,"Este cupom atingiu o limite de utilizações.")
 check(!c!.perCustomer||u.customer<c!.perCustomer,"Você já atingiu o limite de uso deste cupom.")
 const discount=c!.type==="percent"?Math.floor(subtotal*c!.value/100):c!.value
 check(integer(discount,1,subtotal-1),"O desconto precisa ser menor que o subtotal dos produtos.")
 return {code,discount,subtotal,version:b.version,fee}
}
export function applyCoupon(data:Data,order:Order,uid:string,expected:any,now=Date.now()){
 const fee=order.deliveryFee??0
 const actual=evaluateCoupon(data,expected?.code,uid,order.total-fee,fee,now,order.id)
 check(expected&&["code","discount","subtotal","version","fee"].every(k=>expected[k]===actual[k as keyof CouponApplied]),"O cupom ou o total mudou. Reaplique o cupom antes de confirmar.")
 order.coupon=actual
 order.total-=actual.discount
}
