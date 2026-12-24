import {productPaused,optionPaused,type Availability} from "./availability.ts"
import {guardProgress,newPayment,type RealPayment} from "../production.ts"
import type {CouponApplied} from "../coupons.ts"
import type {DeliveryPolicy,DeliveryQuote} from "../delivery.ts"
import {validUnitPrice} from "./pricing.mjs"
import {sizeOrder,sized,variants} from "./sizes.ts"
import {items,places,pay,sum,ingredients,drivers,day,channels,categories,reasons,type Basket} from "./menu.ts"
import {mutateSupplier,type SupplierBook} from "./suppliers.ts"
import type {MenuGroup,MenuComplement} from "./menuCatalog.ts"
export type Listing=Pick<typeof items[number],"name"|"size"|"desc"|"price"> & {priceMode?:"fixed"|"from",stockIndex?:number,category?:string,weightGrams?:number,serves?:number,packagingIndex?:number,baseGrams?:number,complements?:{id:string,grams:number}[],use?:number[],art?:string,special?:boolean}
export type Decision={status:"accepted"|"rejected",at:number,message:string,reason?:string}
export type AssemblyRecord={checks:string[],version:number,completedAt?:number}
export type PrepRecipe={size:string,items:string[],options?:{label:string,portion?:string}[]}
export type OrderDateChange={key:string,by:string,at:number,from:number,to:number,reason:string}
export type Order=Basket & {coupon?:CouponApplied,dateHistory?:OrderDateChange[],assembly?:AssemblyRecord,prepRecipe?:Record<number,PrepRecipe[]>,payment?:RealPayment,deliveryFee?:number,deliveryDistanceMeters?:number,decision?:Decision,cups?:Record<number,Serving[]>,optionUse?:number[],catalog?:Listing[],id:number,created:number,changed:number,status:number,channel:number,key:string,total:number,delivery?:"store"|"ifood"|"pickup",eventId?:string,logistics?:string[],driver?:number,trip?:number,position?:number}
export type Entry={key:string,time:number,label:string,method:number,value:number}
export type Movement={key:string,time:number,label:string,delta:number[]}
export type State={availability?:Availability,production?:boolean,deliverySettings?:DeliveryPolicy,menuPhotos?:Record<number,string>,menuGroups?:Record<number,MenuGroup[]>,stockMeta?:Record<number,{name:string,minimum:number,weight:number|null}>,extraStock?:StockRow[],suppliers?:SupplierBook,menuCategories?:string[],menuComplements?:MenuComplement[],buying?:Buying,catalog?:Listing[],menuVersion?:number,orders:Order[],cash:Entry[],stock:number[],moves:Movement[],next:number,trip:number,closed:string[]}
export type StockRow={name:string,unit:'g'|'un',weight?:number,pending:boolean}
export const stockRows=(s:State):readonly (readonly [string,string,number])[]=>[
 ...ingredients.map(([name,unit,min],i)=>[s.stockMeta?.[i]?.name??name,unit,s.stockMeta?.[i]?.minimum??min] as const),...(s.extraStock??[]).map((r,i)=>[r.unit==='un'?r.name+' · '+r.weight+' g':r.name,r.unit,s.stockMeta?.[ingredients.length+i]?.minimum??1] as const)
]
type Action={kind:string,key:string,[field:string]:unknown}
export class Issue extends Error{}
function check(x:unknown,msg='Confira os dados da simulação.'):asserts x { if(!x)throw new Issue(msg) }
function int(x:unknown,max:number,min=0):x is number {return typeof x==='number' && Number.isInteger(x) && x>=min && x<=max}
function inventory(s:State,m:Movement,orderDebit=false){
 const next=s.stock.map((v,i)=>v+(m.delta[i]??0))
 const low=next.findIndex((v,i)=>!orderDebit && v<0 && v<s.stock[i])
 check(low<0,'Estoque insuficiente de '+stockRows(s)[low]?.[0]+'. Faça uma reposição.')
 s.extraStock?.forEach((r,i)=>{if(next[ingredients.length+i]>0)r.pending=false})
 s.stock=next
 s.moves.unshift(m)
}
type Serving={labels:string[],extra:number}
function configure(s:State,q:number[],raw:unknown){
 const delta=s.stock.map(()=>0)
 const cups:Record<number,Serving[]>={}
 const baseWeights:Record<number,Record<number,number>>={}
 const choiceDetails:Record<number,Record<number,{label:string,portion?:string}[]>>={}
 let extra=0
 if(raw!==undefined)check(Array.isArray(raw)&&raw.length===q.length,'Confira as opções do pedido.')
 q.forEach((qty,i)=>{
  if(!qty)return
  const groups=(s.menuGroups?.[i]??[]).filter(g=>g.options!==sized(s,i))
  const rows=Array.isArray(raw)?raw[i]:undefined
  if(rows!=null)check(Array.isArray(rows)&&rows.length===qty,'Confira os copos do pedido.')
  if(!groups.length)return
  cups[i]=[]
  for(let cup=0;cup<qty;cup++){
   const choices=rows?.[cup]
   if(choices!=null)check(Array.isArray(choices)&&choices.length===groups.length,'Confira os grupos do pedido.')
   const line:Serving={labels:[],extra:0}
   let baseSet=false
   groups.forEach((group,j)=>{
    const picked:unknown=choices?.[j]??[]
    const max=group.max??(group.type==='Especificações'?1:Math.max(1,group.options.length))
    check(Array.isArray(picked)&&picked.length>=(group.min??(group.required?1:0))&&picked.length<=max&&new Set(picked).size===picked.length,'Confira a seleção de '+group.name+'.')
    for(const k of picked){
     check(int(k,group.options.length-1),'Opção inválida.')
     const opt=group.options[k]
     check(!optionPaused(s,group,opt),'Opção pausada. Atualize o pedido.')
     const mode=opt.mode??(group.type==='Ingredientes'?'pending':'none')
     check(mode!=='pending','Falta configurar a porção de '+opt.name+'.')
     if(mode==='base'){
      check(!sized(s,i).length&&!baseSet,'Selecione somente uma porção de base por copo.')
      baseSet=true
      ;(baseWeights[i]??={})[cup]=opt.grams
      delta[0]+=opt.grams-(s.catalog?.[i].baseGrams??0)
     }else if(mode==='add'){
      check(int(opt.stockIndex,s.stock.length-1)&&int(opt.grams,100000,1),'Confira o ingrediente de '+opt.name+'.')
      delta[opt.stockIndex]+=opt.grams
     }
     const label=group.name+' · '+opt.name
     line.labels.push(label)
     ;((choiceDetails[i]??={})[cup]??=[]).push({label,...((mode==='base'||mode==='add')&&Number.isFinite(opt.grams)?{portion:opt.grams+' g'}:{})})
     line.extra+=opt.price
    }
   })
   extra+=line.extra
   cups[i].push(line)
  }
 })
 return {cups,extra,delta,baseWeights,choiceDetails}
}
function recipe(s:State,o:Order){return s.stock.map((_,i)=>(o.optionUse?.[i]??0)+sum(o.q.map((v,j)=>v*((o.catalog?.[j]?.use??items[j]?.use)?.[i]??0))))}
function insert(s:State,b:Basket,c:number,key:string,t:number,quote?:DeliveryQuote,previewOnly=false,beforeInsert?:(order:Order)=>void){
 const {person,q,method}=b
 const catalog:Listing[]=s.catalog ?? items
 check(int(person,places.length-1)&&int(method,pay.length-1)&&Array.isArray(q)&&q.length===catalog.length&&q.every(n=>int(n,10))&&sum(q)>0&&sum(q)<=10,'Escolha de 1 a 10 itens e um perfil fictício.')
 check(!s.availability?.closed,"Loja temporariamente fechada.")
 q.forEach((qty,i)=>{if(qty)check(!productPaused(s,i),"Produto pausado: "+catalog[i].name+". Atualize o cardápio.")})
 const {cups,extra,delta,baseWeights,choiceDetails}=configure(s,q,(b as Basket & {choices?:unknown}).choices)
 // Keep each name paired with the size and toppings in the same per-product order.
 const names=(b as Basket & {cupNames?:unknown}).cupNames
 if(names!==undefined){
  check(Array.isArray(names)&&names.length===q.length,"Confira os nomes dos copos.")
  q.forEach((qty,i)=>{
   const row=names[i]
   check(Array.isArray(row)&&row.length===qty,"Informe um nome por copo.")
   if(!qty)return
   const options=sized(s,i)
   const selected=(b as Basket & {sizes?:number[][]}).sizes?.[i]
   cups[i]??=Array.from({length:qty},()=>({labels:[],extra:0}))
   row.forEach((name,k)=>{
    check(typeof name==="string"&&name.trim().length>0&&name.length<=40&&!/[\x00-\x1f\x7f]/.test(name),"Confira o nome de cada copo.")
    const size=selected&&options[selected[k]]?.name
    cups[i][k].labels.unshift("Nome no copo: "+name.trim()+(size?" · "+size:""))
   })
  })
 }
 const deliveryFee=quote?.fee??places[person].fee
 const o:Order={...(quote?{deliveryFee}:{}),cups,optionUse:delta,catalog:catalog.map(p=>({...p,use:p.use?.slice(),complements:p.complements?.map(c=>({...c}))})),id:s.next,person,q,method,channel:c,key,total:extra+sum(q.map((n,i)=>n*catalog[i].price))+deliveryFee,created:t,changed:t,status:0}
 const sizes=sizeOrder(s,q,(b as Basket & {sizes?:unknown}).sizes,o.catalog)
 // Freeze the preparation data by individual cup at the moment of purchase.
 const prep:Record<number,PrepRecipe[]>={}
 const stockNames=stockRows(s)
 const selection=(b as Basket & {sizes?:number[][]}).sizes
 q.forEach((qty,i)=>{
  if(!qty)return
  const product=catalog[i],vs=variants(s,product,i)
  prep[i]=Array.from({length:qty},(_,k)=>{
   const variant=vs[selection?.[i]?.[k]??-1]
   const use={...(variant?.use??product.use??[])} as Record<number,number>
   if(baseWeights[i]?.[k]!==undefined)use[0]=baseWeights[i][k]
   const ingredients=Object.entries(use).filter(([slot,amount])=>amount>0&&stockNames[Number(slot)]).map(([slot,amount])=>{
    const [name,unit]=stockNames[Number(slot)]
    return name+' · '+amount+' '+unit
   })
   return {size:variant?.name??product.size,items:ingredients,options:choiceDetails[i]?.[k]??[]}
  })
 })
 o.prepRecipe=prep
 // Validate each unit, not just the basket or delivery fee.
 q.forEach((qty,i)=>{
  for(let cup=0;cup<qty;cup++){
   const base=sizes.unitPrices[i]?.[cup]??catalog[i].price
   check(validUnitPrice(base,cups[i]?.[cup]?.extra??0),"Selecione opções com preço maior que zero para "+catalog[i].name+".")
  }
 })
 if(sizes.hasSizes)o.total=sizes.total+extra+deliveryFee
 if(previewOnly)return o
 beforeInsert?.(o)
 const consumption=sizes.hasSizes?sizes.delta.map((v,i)=>v+delta[i]):recipe(s,o)
 inventory(s,{key:'start'+o.id,time:t,label:'Pedido #'+o.id+(sizes.hasSizes?' · '+sizes.labels.join(' / '):''),delta:consumption.map(x=>-x)},true)
 s.next++
 s.orders.unshift(o)
 return o
}
// A quote follows the exact same pricing and option validations as a new order,
 // but never debits stock, allocates an ID or changes an existing order.
export function previewOrder(s:State,a:Action,quote:DeliveryQuote,t=Date.now()){
 check((a.menuVersion??0)===(s.menuVersion??0),"O cardápio mudou. Atualize e confira o total.")
 return insert(s,a as unknown as Basket,0,"preview",t,quote,true)
}
export function canDispatch(o:Order){
 return o.status===2&&o.delivery!=="ifood"&&o.delivery!=="pickup"&&o.driver==null&&o.trip==null
}
export function driverBusy(s:State,driver:number){
 return s.orders.some(o=>o.status<4&&o.delivery!=="ifood"&&o.delivery!=="pickup"&&o.driver===driver)
}
export function storeQueue(s:State,status:2|3){
 // Older demo orders were all delivered by the store.
 return s.orders.filter(o=>status===2?canDispatch(o):o.status===3&&o.delivery!=="ifood"&&o.delivery!=="pickup")
}
const prefix="hokage-demo:1:"
export function replayPlacement(o:Order){
 if(o.channel!==1||!o.eventId||!o.key.startsWith(prefix))throw new Issue("Sem evento de teste disponível.")
 return {kind:"create",key:o.key.slice(prefix.length),eventId:o.eventId,channel:1,delivery:o.delivery,q:o.q,method:o.method,person:o.person}
}
function step(s:State,o:Order,to:number,t:number,driver?:number){
 check(o.status<4&&(to===o.status+1 || to===5 || (o.status===2&&o.delivery==='pickup'&&to===4)),'A etapa mudou. Atualize o painel.')
 const debit=s.moves.find(m=>m.key==='start'+o.id)
 if(to===5&&o.status===0&&debit)inventory(s,{key:'return'+o.id,time:t,label:'Estorno #'+o.id,delta:debit.delta.map(x=>-x)})
 // Pedidos recebidos antes da atualização ainda não tiveram baixa.
 if(to===1&&!debit)inventory(s,{key:'start'+o.id,time:t,label:'Preparo #'+o.id,delta:recipe(s,o).map(x=>-x)},true)
 if(to===3&&o.delivery!=="ifood"&&o.delivery!=="pickup"){check(int(driver,drivers.length-1),'Selecione o entregador.');o.driver=driver}
 if(to===4){
   check(!s.closed.includes(day(t)),'Reabra o caixa antes de concluir a entrega.')
   s.cash.unshift({key:'order'+o.id,time:t,method:o.method,label:'Pedido #'+o.id+' · '+channels[o.channel],value:o.total})
 }
 // After preparation consumed ingredients remain spent, even on cancellation.
 o.status=to
 o.changed=t
}
export function seed(now=Date.now()):State{
 const s:State={orders:[],cash:[],stock:[15000,3500,1500,1250,900,85],moves:[],next:1041,trip:0,closed:[]}
 const plans:[number,number,number[],number,number,number][]=[
 [8,1,[0,0,1],4,0,86],[9,0,[2,0,0],4,2,71],[6,2,[1,1,0],3,1,41],
 [5,0,[1,0,1],2,0,28],[4,1,[0,2,0],2,1,24],[3,2,[0,1,1],1,0,18],
 [2,0,[2,0,0],1,2,13],[1,1,[0,1,0],0,1,7],[0,0,[1,0,1],0,0,3]]
 const start=Date.parse(day(now)+'T00:00:00-03:00')
 s.cash.push({key:'init',time:Math.max(start,now-90*60000),label:'Fundo de caixa',method:2,value:10000})
 for(const [person,c,q,stage,method,ago] of plans){
  const t=Math.max(start,now-ago*60000)
  const o=insert(s,{person,q,method},c,'hokage-demo:'+c+':seed-demo-'+person,t)
  o.delivery=c===1&&person===1?'ifood':'store'
  if(c===1)o.eventId='placed-seed-'+person
  for(let n=1;n<=stage;n++)step(s,o,n,Math.min(now,t+n*180000),0)
 }
 return s
}
type Offer={id:string,index:number,supplier:string,brand:string,pack:number,price:number,extra:number}
type BuyCard={index:number,qty:number,offer?:Offer}
type Receipt=Offer & {time:number,count:number,total:number,key:string,paid?:number}
type Buying={version:number,offers:Offer[],cards:BuyCard[],receipts:Receipt[]}
function buy(s:State,a:Action,t:number){
 const b=s.buying??={version:0,offers:[],cards:[],receipts:[]}
 if(b.receipts.some(r=>r.key===a.key))return {dup:true}
 check(a.version===b.version,'As compras mudaram. Confira os dados antes de salvar novamente.')
 const i=a.index
 check(int(i,s.stock.length-1))
 const card=b.cards.find(c=>c.index===i)
 function text(v:unknown){
   check(typeof v==='string'&&v.trim().length>0&&v.trim().length<=80,'Informe fornecedor e marca.')
   return v.trim().replace(/\s+/g,' ')
 }
 function quantity(n:unknown){check(int(n,999999,1),'Confira a quantidade.');return n}
 function readOffer(index:number):Offer{
   const supplier=text(a.supplier),brand=text(a.brand),pack=quantity(a.pack)
   check(int(a.price,99999999,1)&&int(a.extra,99999999),'Confira preço e custos extras.')
   const existing=b.offers.find(o=>o.index===index&&o.supplier.toLowerCase()===supplier.toLowerCase()&&o.brand.toLowerCase()===brand.toLowerCase()&&o.pack===pack)
   const offer={supplier,brand,pack,price:a.price,extra:a.extra,index,id:existing?.id??a.key}
   if(existing)Object.assign(existing,offer)
   else {check(!b.offers.some(o=>o.id===a.key));b.offers.push(offer)}
   return offer
 }
 switch(a.op){
   case 'editItem':{
     const name=text(a.name), min=a.minimum, weight=a.weight
     check(int(min,999999)&& (weight===null||int(weight,999999,1)),'Confira o mínimo e o peso.')
     const extra=s.extraStock?.[i-ingredients.length]
     if(extra?.unit==='un')check(weight!==null,'Informe o peso do produto.')
     const norm=(n:string)=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
     check(!stockRows(s).some(([label],j)=>{
       if(j===i)return false
       const r=s.extraStock?.[j-ingredients.length]
       return norm(r?.name??label)===norm(name)&&(!r?.weight||!extra?.weight||r.weight===weight)
     }),'Já existe outro item com esse nome e peso.')
     const meta=s.stockMeta??={}
     meta[i]={name,minimum:min,weight}
     if(extra){extra.name=name;if(extra.unit==='un'&&weight!==null)extra.weight=weight}
     if(a.mode==='item')break
     check(a.mode==='new'||a.mode==='correct')
     const date=a.date
     check(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&date>='1900-01-01'&&date<=day(t),'Confira a data da reposição.')
     const stamp=Date.parse(date+'T12:00:00-03:00')
     check(Number.isFinite(stamp)&&day(stamp)===date,'Data inválida.')
     const supplier=text(a.supplier),brand=text(a.brand),pack=quantity(a.pack),count=quantity(a.count)
     check(int(a.price,99999999,1)&&int(a.extra,99999999)&&count*pack<=999999,'Confira quantidades e preços.')
     const total=a.price*count+a.extra
     check(a.paid===undefined||int(a.paid,total),'O valor pago não pode superar o total.')
     const paid=typeof a.paid==='number'?a.paid:undefined
     const last=b.receipts.find(r=>r.index===i)
     const time=day(t)===date?t:stamp
     const details={time,supplier,brand,pack,count,price:a.price,extra:a.extra,total,paid}
     const label='Reposição · '+stockRows(s)[i][0]+' · '+supplier
     if(a.mode==='correct'){
       check(last&&last.key===a.receipt,'A última reposição mudou. Reabra o item.')
       const move=s.moves.find(m=>m.key==='buy-'+last.key)
       check(move&&move.delta[i]===last.count*last.pack,'Movimento original não encontrado.')
       const balance=s.stock[i]+count*pack-move.delta[i]
       check(balance>=Math.min(0,s.stock[i]),'Essa correção deixaria o saldo negativo.')
       s.stock[i]=balance
       move.delta[i]=count*pack
       if(day(last.time)===date)details.time=last.time
       Object.assign(move,{label,time:details.time})
       Object.assign(last,details)
     }else{
       const delta=s.stock.map((_,j)=>i===j?pack*count:0)
       inventory(s,{key:'buy-'+a.key,time,label,delta})
       b.receipts.unshift({...details,index:i,key:a.key,id:a.key})
     }
     b.receipts.sort((x,y)=>y.time-x.time)
     s.moves.sort((x,y)=>y.time-x.time)
     if(s.suppliers)s.suppliers.version++
     break
   }
   case 'quote':readOffer(i);break
   case 'remove':b.offers=b.offers.filter(o=>o.index!==i||o.id!==a.id);break
   case 'plan':{
     check(!card?.offer,'Compra já encomendada.')
     const qty=quantity(a.qty)
     if(card)card.qty=qty
     else b.cards.push({index:i,qty})
     break
   }
   case 'order':{
     const offer=b.offers.find(o=>o.index===i&&o.id===a.id)
     check(offer&&!card?.offer,'Confira a cotação e o pedido.')
     const qty=quantity(a.qty)
     check(Math.ceil(qty/offer.pack)*offer.pack<=999999,'Quantidade acima do limite.')
     if(card)Object.assign(card,{qty,offer:{...offer}})
     else b.cards.push({index:i,qty,offer:{...offer}})
     break
   }
   case 'undo':{
     check(card)
     if(card.offer)delete card.offer
     else b.cards=b.cards.filter(c=>c.index!==i)
     break
   }
   case 'receive':{
     const offer=readOffer(i),count=quantity(a.count),units=count*offer.pack
     check(units<=999999,'Quantidade acima do limite.')
     const total=offer.price*count+offer.extra
     check(a.paid===undefined||int(a.paid,total),"Confira o valor pago.")
     const paid=typeof a.paid==="number"?a.paid:undefined
     const delta=s.stock.map((_,index)=>index===i?units:0)
     inventory(s,{key:'buy-'+a.key,time:t,label:'Reposição · '+stockRows(s)[i][0]+' · '+offer.supplier,delta})
     b.receipts.unshift({...offer,time:t,count,total,key:a.key,paid})
     b.cards=b.cards.filter(c=>c.index!==i)
     break
   }
   default:throw new Issue('Ação de compra inválida.')
 }
 b.version++
 return {dup:false}
}

export function mutate(s:State,a:Action,t=Date.now(),quote?:DeliveryQuote,beforeInsert?:(order:Order)=>void):{dup:boolean,id?:number}{
 check(a && typeof a==='object' && typeof a.key==='string' && /^[a-zA-Z0-9_-]{8,80}$/.test(a.key))
 if(a.kind==='buy')return buy(s,a,t)
 if(a.kind==='supplier')return mutateSupplier(s,a,t,check)
 const k='manual-'+a.key
 if(a.kind==='create'){
   const c=a.channel
   check(int(c,2))
   const key=(s.production?'hokage-real:':'hokage-demo:')+c+':'+a.key
   check(a.delivery===undefined||a.delivery==='store'||(c===1&&a.delivery==='ifood')||(c===0&&a.delivery==='pickup'&&quote?.mode==='pickup'))
   check(quote?.mode!=='pickup'||(c===0&&quote.fee===0),'Retirada inválida.')
   const eventId=c===1?(a.eventId??'placed-'+a.key):undefined
   if(c===1)check(typeof eventId==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(eventId))
   // A retry can reuse an event ID or reference the same order in a new event.
   const existing=s.orders.find(o=>o.key===key||(c===1&&o.eventId===eventId))
   if(existing) return {dup:true,id:existing.id}
   check((a.menuVersion??0)===(s.menuVersion??0),"O cardápio mudou. Atualize e confira o total antes de enviar.")
   const payment=s.production?newPayment(a):undefined
   const o=insert(s,a as unknown as Basket,c,key,t,quote,false,beforeInsert)
   if(payment)o.payment=payment
   o.delivery=quote?.mode==='pickup'?'pickup':a.delivery==='ifood'?'ifood':'store'
   if(typeof eventId==='string')o.eventId=eventId
   return {dup:false,id:o.id}
 }
 if(a.kind==='ifoodUpdate'){
   const o=s.orders.find(o=>o.id===a.id)
   check(o?.channel===1&&o.delivery==='ifood'&&a.driver===undefined,'A coleta deve ser feita pelo iFood.')
   check(a.from===2||a.from===3)
   const event=(a.from===2?'collected-':'completed-')+o.id
   if(o.logistics?.includes(event))return {dup:true,id:o.id}
   check(o.status===a.from,'A etapa mudou. Atualize o painel.')
   step(s,o,o.status+1,t)
   ;(o.logistics??=[]).push(event)
 }else if(a.kind==='acceptOrder'||a.kind==='rejectOrder'){
   const o=s.orders.find(o=>o.id===a.id)
   check(o,'Pedido não encontrado.')
   const accepted=a.kind==='acceptOrder'
   const reason=typeof a.reason==='string'?a.reason.trim():''
   if(!accepted)check(reason.length>=1&&reason.length<=500,'Informe o motivo da recusa (até 500 caracteres).')
   if(o.decision?.status===(accepted?'accepted':'rejected') && (accepted||o.decision.reason===reason))return {dup:true,id:o.id}
   check(o.status===0&&!o.decision,'Este pedido já foi analisado. Atualize o painel.')
   if(!accepted)step(s,o,5,t)
   o.decision=accepted
     ?{status:'accepted',at:t,message:'Seu pedido #'+o.id+' foi aceito pelo Açaí da Hokage! '+(o.payment?.mode==='online'?'Pague pelo botão Mercado Pago para liberar o preparo.':'Em breve iniciaremos o preparo.')}
     :{status:'rejected',at:t,reason,message:'Não foi possível aceitar seu pedido #'+o.id+'. Motivo: '+reason}
   o.changed=t
   return {dup:false,id:o.id}
 }else if(a.kind==='pickupComplete'){
   const o=s.orders.find(o=>o.id===a.id)
   check(o&&o.delivery==='pickup'&&o.status===2&&a.from===2,'Pedido não está pronto para retirada.')
   check(!s.closed.includes(day(t)),'Reabra o caixa antes de concluir a retirada.')
   guardProgress(s,o,a)
   step(s,o,4,t)
   return {dup:false,id:o.id}
 }else if(a.kind==='advance'||a.kind==='cancel'){
   const o=s.orders.find(o=>o.id===a.id)
   check(o,'Pedido não encontrado.')
   check(int(a.from,3)&&a.from===o.status,'A etapa mudou. Atualize o painel.')
   guardProgress(s,o,a)
   check(o.status!==0||o.decision?.status==='accepted','Analise e aceite ou recuse o pedido antes de continuar.')
   check(a.kind==='cancel'||o.status<2||o.delivery!=='ifood','Aguarde o evento do iFood. Não atribua entregador da loja.')
   if(a.kind==='advance'&&o.status===2){
     check(o.delivery!=='pickup','Confirme a retirada em vez de despachar.')
     check(canDispatch(o),'Este pedido já está vinculado. Utilize Transferir entrega.')
     check(int(a.driver,drivers.length-1),'Selecione o entregador.')
     check(!driverBusy(s,a.driver),'Este entregador já está em outra rota.')
     step(s,o,3,t,a.driver)
     o.trip=++s.trip
     o.position=1
   }else step(s,o,a.kind==='cancel'?5:o.status+1,t)
 }else if(a.kind==='dispatch'){
   const ids=a.ids
   check(Array.isArray(ids)&&ids.length>0&&ids.length<=8&&new Set(ids).size===ids.length,'Selecione até 8 pedidos prontos.')
   check(ids.every(id=>storeQueue(s,2).some(o=>o.id===id)),'Pedido indisponível ou já vinculado. Atualize o painel e utilize Transferir entrega se necessário.')
   check(int(a.driver,drivers.length-1),'Selecione o entregador.')
   check(!driverBusy(s,a.driver),'Este entregador já está em outra rota.')
   const trip=++s.trip
   for(const [i,id] of ids.entries()){
    const o=s.orders.find(o=>o.id===id)
    check(o?.status===2,'Um dos pedidos já saiu. Atualize o painel.')
    guardProgress(s,o,{kind:'advance'})
    step(s,o,3,t,a.driver as number)
    o.position=i+1
    o.trip=trip
   }
 }else if(a.kind==='transfer'){
   const o=s.orders.find(o=>o.id===a.id)
   check(o&&o.status===3&&o.delivery!=='ifood'&&int(o.driver,drivers.length-1),'Apenas entregas da loja em andamento podem ser transferidas.')
   check(a.fromDriver===o.driver&&a.fromTrip===(o.trip??null),'O responsável ou a rota mudou. Atualize o painel.')
   check(int(a.driver,drivers.length-1)&&a.driver!==o.driver,'Selecione outro entregador.')
   check(!driverBusy(s,a.driver),'Este entregador já está em outra rota.')
   o.driver=a.driver
   o.trip=++s.trip
   o.position=1
   o.changed=t
 }else if(a.kind==='cash'){
   if(s.cash.some(row=>row.key===k))return {dup:true}
   check(!s.closed.includes(day(t)),'O caixa de hoje está fechado.')
   check(int(a.reason,categories.length-1)&&int(a.value,9999999,1)&&int(a.method,pay.length-1))
   s.cash.unshift({key:k,time:t,label:categories[a.reason],method:a.method,value:a.value*(a.reason<2?1:-1)})
 }else if(a.kind==='close'||a.kind==='reopen'){
   const date=day(t)
   check(a.date===date,'Atualize a página para a data de hoje.')
   s.closed=s.closed.filter(d=>d!==date)
   if(a.kind==='close')s.closed.push(date)
 }else if(a.kind==='stock'){
   if(s.moves.some(row=>row.key===k))return {dup:true}
   check(int(a.reason,reasons.length-1)&&int(a.value,999999,1)&&int(a.index,s.stock.length-1))
   const delta=s.stock.map(()=>0)
   delta[a.index]=a.value*(a.reason%2===0?1:-1)
   inventory(s,{key:k,time:t,label:reasons[a.reason]+' · '+stockRows(s)[a.index][0],delta})
 }else throw new Issue('Operação indisponível.')
 return {dup:false}
}
// Small batches use exact open-path search with a branch-and-bound cutoff.
export function route(orders:Order[]){
 check(!orders.some(o=>o.delivery==='ifood'||o.delivery==='pickup'),'A rota é exclusiva para entregas da loja.')
 const points=[{x:0,y:0},...orders.map(o=>places[o.person])]
 const dist=points.map(p=>points.map(q=>Math.hypot(p.x-q.x,p.y-q.y)))
 let best=Infinity,seq:number[]=[]
 function visit(last:number,left:number[],path:number[],km:number){
  if(km>=best)return
  if(!left.length){const total=km+dist[last][0];if(total<best){best=total;seq=path}return}
  for(const n of left)visit(n,left.filter(x=>x!==n),[...path,n],km+dist[last][n])
 }
 if(orders.length>8)throw new Issue('Selecione até 8 entregas.')
 visit(0,orders.map((_,i)=>i+1),[],0)
 return {km:best,stops:seq.map(n=>orders[n-1])}
}



