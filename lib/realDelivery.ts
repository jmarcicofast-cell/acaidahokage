import {Issue, mutate, type State, type Order} from "./logic.ts"
import {places} from "./menu.ts"

export type DeliveryZone={name:string,cepPrefixes:string[],fee:number}
export type DeliveryConfig={enabled:boolean,shopAddress:string,zones:DeliveryZone[],methods:number[]}
export type DeliveryAddress={name:string,phone:string,cep:string,street:string,number:string,complement:string,district:string,city:string,state:string,fee:number}
export type RealOrder=Order & {realDelivery?:DeliveryAddress,checkoutFingerprint?:string}
const assert=(ok:unknown,message:string)=>{if(!ok)throw new Issue(message)}
const clean=(v:unknown,max:number,min=1)=>{
 if(typeof v!=="string")throw new Issue("Confira os dados de entrega.")
 const x=v.trim().replace(/\s+/g," ")
 assert(x.length>=min&&x.length<=max&&!/[\u0000-\u001f]/.test(x),"Confira os dados de entrega.")
 return x
}
const digits=(v:unknown)=>typeof v==="string"?v.replace(/[\s().-]/g,""):""
export function parseDeliveryConfig(raw?:string):DeliveryConfig|null{
 try{
  const c=JSON.parse(raw??"null") as DeliveryConfig
  if(!c||c.enabled!==true||typeof c.shopAddress!=="string"||c.shopAddress.trim().length<10||
   !Array.isArray(c.zones)||!c.zones.length||!Array.isArray(c.methods)||!c.methods.length||
   !c.methods.every(m=>Number.isInteger(m)&&m>=0&&m<=2)||
   !c.zones.every(z=>typeof z.name==="string"&&z.name.trim()&&Number.isSafeInteger(z.fee)&&z.fee>=0&&z.fee<=100000&&Array.isArray(z.cepPrefixes)&&z.cepPrefixes.length&&z.cepPrefixes.every(p=>/^\d{5,8}$/.test(p))))return null
  // A CEP cannot have two competing prices; reject overlapping coverage.
  const prefixes=c.zones.flatMap(z=>z.cepPrefixes)
  if(prefixes.some((p,i)=>prefixes.some((q,j)=>i!==j&&(p.startsWith(q)||q.startsWith(p)))))return null
  return c
 }catch{return null}
}
export function quoteDelivery(c:DeliveryConfig|null,cep:unknown){
 const value=digits(cep)
 if(!c?.enabled||!/^\d{8}$/.test(value))throw new Issue("Informe um CEP válido. A loja precisa estar aberta para pedidos.")
 const zone=c.zones.find(z=>z.cepPrefixes.some(p=>value.startsWith(p)))
 if(!zone)throw new Issue("Ainda não entregamos neste CEP.")
 return {cep:value,zone:zone.name,fee:zone.fee}
}
export function addressFor(c:DeliveryConfig|null,raw:unknown):DeliveryAddress{
 if(!raw||typeof raw!=="object")throw new Issue("Informe o endereço de entrega.")
 const a=raw as Record<string,unknown>
 const q=quoteDelivery(c,a.cep),phone=digits(a.phone)
 assert(/^\d{10,11}$/.test(phone),"Informe o telefone com DDD.")
 const state=clean(a.state,2,2).toUpperCase()
 assert(/^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(state),"UF inválida.")
 return {name:clean(a.name,100,2),phone,cep:q.cep,street:clean(a.street,150,2),number:clean(a.number,20),complement:clean(a.complement??"",100,0),district:clean(a.district,80,2),city:clean(a.city,80,2),state,fee:q.fee}
}
export function customerPlace(o:RealOrder){
 const a=o.realDelivery
 return a?{...a,street:[a.street,a.number,a.complement].filter(Boolean).join(", "),district:[a.district,a.city,a.state,a.cep].join(" · ")}:places[o.person]
}
export function mapsAddress(a:DeliveryAddress){
 return [a.street,a.number,a.district,a.city,a.state,a.cep,"Brasil"].join(", ")
}
export function productionConfig(s:State,c:DeliveryConfig|null,owner:string|null){
 // Never turn a seeded/demo ledger into a live one. A verified operator must reconcile it first.
 if(!owner||!c?.enabled||!s.catalog?.length||s.orders.some(o=>!(o as RealOrder).realDelivery))return null
 return c
}
export function createRealOrder(s:State,uid:string,owner:string|null,c:DeliveryConfig|null,a:Record<string,unknown>){
 if(!uid||!owner)throw new Issue("Loja temporariamente indisponível.")
 const key=a.key
 if(typeof key!=="string"||! /^[a-zA-Z0-9_-]{8,42}$/.test(key))throw new Issue("Referência inválida.")
 const ref=uid+"-"+key
 const old=s.orders.find(o=>o.key==="hokage-demo:0:"+ref) as RealOrder|undefined
 // Retry returns the original receipt, even if the store has subsequently closed.
 const fingerprint=JSON.stringify([a.address,a.q,a.method,a.sizes,a.choices,a.menuVersion,a.expectedTotal])
 if(old){
  assert(old.realDelivery&&old.checkoutFingerprint===fingerprint,"Referência já utilizada. Atualize seu carrinho.")
  return {id:old.id,dup:true}
 }
 const config=productionConfig(s,c,owner)
 if(!config)throw new Issue("Pedidos reais ainda não estão habilitados.")
 const addr=addressFor(config,a.address)
 assert(typeof a.method==="number"&&config.methods.includes(a.method),"Forma de pagamento indisponível.")
 assert(Number.isSafeInteger(a.expectedTotal)&&Number(a.expectedTotal)>0,"Confira o total do pedido.")
 // Work on a copy: failed price/stock validation cannot alter the ledger.
 const draft=structuredClone(s)
 const receipt=mutate(draft,{kind:"create",key:ref,channel:0,person:0,q:a.q,method:a.method,sizes:a.sizes,choices:a.choices,menuVersion:a.menuVersion})
 const o=draft.orders.find(o=>o.id===receipt.id) as RealOrder
 o.total=o.total-places[0].fee+addr.fee
 assert(Number.isSafeInteger(o.total)&&o.total>addr.fee&&o.total===a.expectedTotal,"O preço mudou. Confira o carrinho antes de enviar.")
 o.realDelivery=addr
 o.checkoutFingerprint=fingerprint
 Object.assign(s,draft)
 return receipt
}
