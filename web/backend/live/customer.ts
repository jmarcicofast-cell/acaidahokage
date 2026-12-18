import {Issue,mutate} from './lib/logic.ts'
import type {Store} from './access.ts'
export type DeliveryDetails={name:string,phone:string,street:string,number:string,complement:string,district:string,city:string,cep:string,notes:string,fee:number,latitude?:number,longitude?:number,eta?:number,distanceKm?:number}
export type StoreConfig={enabled:boolean,version:number,whatsapp:string,zones:{district:string,city:string,fee:number}[],methods:number[],pixInstructions:string,origin?:{latitude:number,longitude:number},tiers?:{km:number,minutes:number,fee:number}[]}
export type Message={key:string,at:number,from:'cliente'|'loja',text:string}
export const defaultConfig:StoreConfig={enabled:false,version:0,whatsapp:'',zones:[],methods:[0,1,2],pixInstructions:'',tiers:[{km:1.5,minutes:45,fee:500},{km:3.5,minutes:60,fee:500},{km:4,minutes:80,fee:500},{km:5,minutes:90,fee:500}]}
const fail=(m:string):never=>{throw new Issue(m)}
const clean=(v:unknown,max:number,required=true)=>{
 if(typeof v!=='string'||v.length>max||required&&!v.trim())return fail('Confira os campos de entrega.')
 return v.trim().replace(/\s+/g,' ')
}
const norm=(v:string)=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
function phone(v:unknown,required=true){
 const n=clean(v,30,required).replace(/\D/g,'')
 if(required||n)if(!/^(?:55)?[1-9]\d{9,10}$/.test(n))fail('Informe um telefone com DDD.')
 return n.length<=11&&n?'55'+n:n
}
const locationValid=(p:any)=>p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180
export function distanceKm(a:{latitude:number,longitude:number},b:{latitude:number,longitude:number}){
 const rad=Math.PI/180,dlat=(b.latitude-a.latitude)*rad,dlon=(b.longitude-a.longitude)*rad
 const h=Math.sin(dlat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dlon/2)**2
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)))
}
export function saveSettings(store:Store,raw:any){
 const old=store.customerConfig??defaultConfig
 if(!raw||raw.version!==old.version||!Array.isArray(raw.zones)||raw.zones.length>100)fail('Configuração mudou. Atualize.')
 const zones=raw.zones.map((z:any)=>{
  if(!Number.isSafeInteger(z?.fee)||z.fee<0||z.fee>100000)fail('Confira o valor do frete.')
  return {district:clean(z.district,70),city:clean(z.city,70),fee:z.fee}
 })
 const methods=raw.methods
 if(!Array.isArray(methods)||!methods.length||methods.some((x:any)=>![0,1,2].includes(x)))fail('Escolha as formas de pagamento.')
 if(new Set(zones.map((z:any)=>norm(z.city+'|'+z.district))).size!==zones.length)fail('Bairro duplicado.')
 const whatsapp=phone(raw.whatsapp??'',false),pixInstructions=clean(raw.pixInstructions??'',300,false)
 const origin=locationValid(raw.origin)?{latitude:raw.origin.latitude,longitude:raw.origin.longitude}:undefined
 const tiers=defaultConfig.tiers
 if(raw.enabled&&(!origin&&!zones.length||methods.includes(0)&&!pixInstructions))fail('Cadastre a área de entrega e as instruções de Pix antes de abrir a loja.')
 store.customerConfig={enabled:raw.enabled===true,version:old.version+1,whatsapp,zones,methods:[...new Set<number>(methods)],pixInstructions,origin,tiers}
 return {}
}
export function createCustomer(store:Store,uid:string,a:any,now=Date.now()){
 if(!/^[a-zA-Z0-9_-]{8,42}$/.test(a.key??''))fail('Referência inválida.')
 const key=uid+'-'+a.key
 const prior=store.state.orders.find(o=>o.key==='hokage-demo:0:'+key)
 if(prior){if(store.customers[prior.id]!==uid)fail('Pedido indisponível.');return {id:prior.id,dup:true}}
 const config=store.customerConfig??defaultConfig
 if(!config.enabled)fail('Pedidos online temporariamente fechados.')
 if(a.configVersion!==config.version)fail('Frete ou pagamento mudou. Confira o pedido.')
 if(!config.methods.includes(a.method))fail('Forma de pagamento indisponível.')
 if(store.state.orders.filter(o=>store.customers[o.id]===uid&&o.status<4).length>=5)fail('Limite de pedidos em andamento.')
 const raw=a.address
 if(!raw||typeof raw!=='object')fail('Informe o endereço de entrega.')
 const district=clean(raw.district,70),city=clean(raw.city,70)
 const zone=config.zones.find(z=>norm(z.district)===norm(district)&&norm(z.city)===norm(city))
 let fee=zone?.fee,eta:number|undefined,km:number|undefined
 if(config.origin){
  if(!locationValid(raw))fail('Confirme a localização do endereço de entrega.')
  km=distanceKm(config.origin,raw)
  const tier=(config.tiers??defaultConfig.tiers??[]).find(t=>km!<=t.km)
  if(!tier)fail('Endereço fora do raio de entrega de 5 km.')
  fee=tier.fee;eta=tier.minutes
 }
 if(fee===undefined)fail('Endereço fora da área de entrega.')
 const cep=clean(raw.cep,10).replace(/\D/g,'')
 if(!/^\d{8}$/.test(cep))fail('Confira o CEP.')
 const details:DeliveryDetails={name:clean(raw.name,100),phone:phone(raw.phone),street:clean(raw.street,120),number:clean(raw.number,20),complement:clean(raw.complement??'',100,false),district:zone?.district??district,city:zone?.city??city,cep,notes:clean(raw.notes??'',200,false),fee,eta,distanceKm:km,...(config.origin?{latitude:raw.latitude,longitude:raw.longitude}:{})}
 const receipt=mutate(store.state,{kind:'create',person:0,q:a.q,method:a.method,sizes:a.sizes,choices:a.choices,menuVersion:a.menuVersion,channel:0,key,customerDelivery:details},now)
 if(receipt.id)store.customers[receipt.id]=uid
 return receipt
}
export function orderChat(store:Store,uid:string,staff:boolean,a:any,now=Date.now()){
 const order=store.state.orders.find(o=>o.id===a.id)
 if(!order||!order.customerDelivery||(!staff&&store.customers[order.id]!==uid))fail('Pedido não encontrado.')
 if(order.status>=4&&now-order.changed>7*86400000)fail('Conversa encerrada.')
 const key=clean(a.key,80),text=clean(a.text,500)
 const messages=order.messages??=[]
 if(messages.some(x=>x.key===key))return {}
 if(messages.length>=100)fail('Limite de mensagens atingido. Fale com a loja.')
 messages.push({key,at:now,from:staff?'loja':'cliente',text})
 return {}
}
