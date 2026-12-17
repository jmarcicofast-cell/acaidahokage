import {items,places,pay,sum,ingredients,drivers,day,channels,categories,reasons,type Basket} from "./menu.ts"
export type Listing=Pick<typeof items[number],"name"|"size"|"desc"|"price">
export type Order=Basket & {catalog?:(Listing & {use?:number[],choices?:{name:string,size:string,price:number}[],product?:number})[],id:number,created:number,changed:number,status:number,channel:number,key:string,total:number,delivery?:"store"|"ifood",eventId?:string,logistics?:string[],driver?:number,trip?:number,position?:number}
export type Entry={key:string,time:number,label:string,method:number,value:number}
export type Movement={key:string,time:number,label:string,delta:number[]}
export type State={materials?:Material[],products?:Product[],buying?:Buying,catalog?:Listing[],menuVersion?:number,orders:Order[],cash:Entry[],stock:number[],moves:Movement[],next:number,trip:number,closed:string[]}
type Action={kind:string,key:string,[field:string]:unknown}
export class Issue extends Error{}
function check(x:unknown,msg='Confira os dados da simulação.'):asserts x { if(!x)throw new Issue(msg) }
function int(x:unknown,max:number,min=0):x is number {return typeof x==='number' && Number.isInteger(x) && x>=min && x<=max}
type Material=[string,string,number]
type Part={id:number,qty:number}
type Variant={size:string,price:number,parts:Part[]}
type Extra=Part & {size:string,price:number}
type Product={name:string,category:string,desc:string,variants:Variant[],extras:Extra[],active:boolean}
type Line={product:number,variant:number,extras:number[],count:number}
export function materials(s:State){return [...ingredients,...(s.materials??[])]}
export function products(s:State):Product[]{
 return s.products??items.map((item,i)=>{
   const p=s.catalog?.[i]??item
   return {name:p.name,category:"Açaís",desc:p.desc,active:true,extras:[],variants:[{size:p.size,price:p.price,parts:item.use.flatMap((qty,id)=>qty?[{id,qty}]:[])}]}
 })
}
function label(v:unknown,max:number){
 check(typeof v==="string"&&v.trim().length>0&&v.trim().length<=max,"Revise os campos do cardápio.")
 return v.trim()
}
const norm=(v:string)=>v.trim().toLocaleLowerCase("pt-BR")
export function saveMaterial(s:State,a:Action){
 const name=label(a.name,64),unit=label(a.unit,12)
 check(["g","ml","un","porção"].includes(unit)&&int(a.min,999999,1)&&int(a.balance,9999999),"Confira a unidade, o saldo e o mínimo.")
 check(!materials(s).some(m=>norm(m[0])===norm(name)),"Esse item já está no estoque.")
 ;(s.materials??=[]).push([name,unit,a.min])
 s.stock.push(a.balance)
 if(a.balance)s.moves.unshift({key:"initial-"+s.stock.length,time:Date.now(),label:"Saldo inicial · "+name,delta:s.stock.map((v,i)=>i===s.stock.length-1?v:0)})
}
export function saveProduct(s:State,a:Action){
 const list=products(s)
 check(a.version===(s.menuVersion??0),"O cardápio mudou. Feche e abra novamente.")
 check(int(a.index,list.length),"Produto inválido.")
 const index=a.index
 const p=a.product as Product
 check(p&&Array.isArray(p.variants)&&p.variants.length>0&&p.variants.length<=30&&Array.isArray(p.extras)&&p.extras.length<=100,"Confira os tamanhos e opcionais.")
 const name=label(p.name,70),desc=label(p.desc,500),cat=label(p.category,60)
 const category=list.find(x=>norm(x.category)===norm(cat))?.category??cat
 check(!list.some((x,i)=>i!==index&&norm(x.category)===norm(category)&&norm(x.name)===norm(name)),"Produto já cadastrado nesta categoria.")
 function part(v:Part){
   check(v&&int(v.id,s.stock.length-1)&&int(v.qty,999999,1),"Selecione um item do estoque e uma quantidade inteira positiva.")
   return {id:v.id,qty:v.qty}
 }
 const variants=p.variants.map(v=>{
   check(v&&int(v.price,999999,1)&&Array.isArray(v.parts)&&v.parts.length&&v.parts.length<=80,"Cada tamanho precisa de preço e composição.")
   const parts=v.parts.map(part)
   check(new Set(parts.map(x=>x.id)).size===parts.length,"Some as quantidades do mesmo insumo.")
   return {size:label(v.size,40),price:v.price,parts}
 })
 const extras=p.extras.map(e=>{
   check(e&&int(e.price,999999),"Preço do opcional inválido.")
   return {...part(e),price:e.price,size:label(e.size,40)}
 })
 check(new Set(variants.map(v=>norm(v.size))).size===variants.length,"Tamanho repetido.")
 check(new Set(extras.map(e=>e.id+":"+norm(e.size))).size===extras.length,"Opção repetida.")
 list[index]={name,category,desc,variants,extras,active:p.active!==false}
 s.products=list
 s.menuVersion=(s.menuVersion??0)+1
}
function compose(s:State,lines:Line[]){
 const list=products(s),stock=materials(s)
 check(Array.isArray(lines)&&lines.length>0&&lines.length<=10,"Escolha até 10 itens.")
 return lines.map(l=>{
   check(l&&int(l.product,list.length-1)&&int(l.count,10,1)&&Array.isArray(l.extras)&&new Set(l.extras).size===l.extras.length,"Item inválido.")
   const p=list[l.product]
   check(p.active&&int(l.variant,p.variants.length-1),"Produto indisponível.")
   const v=p.variants[l.variant],use=stock.map(()=>0)
   for(const x of v.parts)use[x.id]+=x.qty
   let price=v.price
   const choices=l.extras.map(i=>{
     check(int(i,p.extras.length-1),"Opção inválida.")
     const e=p.extras[i]
     use[e.id]+=e.qty
     price+=e.price
     return {name:stock[e.id][0],size:e.size,price:e.price}
   })
   return {name:p.name,size:v.size,price,desc:p.desc,category:p.category,use,choices,product:l.product}
 })
}
function inventory(s:State,m:Movement){
 const next=s.stock.map((v,i)=>v+m.delta[i])
 const low=next.findIndex(v=>v<0)
 check(low<0,'Estoque insuficiente de '+materials(s)[low]?.[0]+'. Faça uma reposição.')
 s.stock=next
 s.moves.unshift(m)
}
function recipe(s:State,o:Order){
 return s.stock.map((_,i)=>sum(o.q.map((v,j)=>{
   const use=o.catalog?.[j]?.use??items[j]?.use
   return v*(use?.[i]??0)
 })))
}
function insert(s:State,b:Basket & {lines?:Line[]},c:number,key:string,t:number){
 const {person,method,lines}=b
 check(lines!==undefined||!s.products,"Atualize o cardápio para escolher os tamanhos.")
 const configured=lines===undefined?undefined:compose(s,lines)
 const q=lines?.map(l=>l.count)??b.q
 check(int(person,places.length-1)&&int(method,pay.length-1)&&Array.isArray(q)&&q.length===(configured??items).length&&q.every(n=>int(n,10))&&sum(q)>0&&sum(q)<=10,'Escolha de 1 a 10 itens e um perfil fictício.')
 const catalog=configured??s.catalog??items
 const o:Order={catalog:configured??s.catalog,id:s.next++,person,q,method,channel:c,key,total:sum(q.map((n,i)=>n*catalog[i].price))+places[person].fee,created:t,changed:t,status:0}
 s.orders.unshift(o)
 return o
}
export function storeQueue(s:State,status:2|3){
 // Older demo orders were all delivered by the store.
 return s.orders.filter(o=>o.status===status&&o.delivery!=="ifood")
}
const prefix="hokage-demo:1:"
export function replayPlacement(o:Order){
 if(o.channel!==1||!o.eventId||!o.key.startsWith(prefix))throw new Issue("Sem evento de teste disponível.")
 return {kind:"create",key:o.key.slice(prefix.length),eventId:o.eventId,channel:1,delivery:o.delivery,q:o.q,method:o.method,person:o.person}
}
function step(s:State,o:Order,to:number,t:number,driver?:number){
 check(o.status<4&&(to===o.status+1 || to===5),'A etapa mudou. Atualize o painel.')
 if(to===1)inventory(s,{key:'start'+o.id,time:t,label:'Preparo #'+o.id,delta:recipe(s,o).map(x=>-x)})
 if(to===3&&o.delivery!=="ifood"){check(int(driver,drivers.length-1),'Selecione o entregador.');o.driver=driver}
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
type Receipt=Offer & {time:number,count:number,total:number,key:string}
type Buying={version:number,offers:Offer[],cards:BuyCard[],receipts:Receipt[]}
function buy(s:State,a:Action,t:number){
 const ingredients=materials(s)
 const b=s.buying??={version:0,offers:[],cards:[],receipts:[]}
 if(b.receipts.some(r=>r.key===a.key))return {dup:true}
 check(a.version===b.version,'As compras mudaram. Confira os dados antes de salvar novamente.')
 const i=a.index
 check(int(i,ingredients.length-1))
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
     const delta=ingredients.map((_,index)=>index===i?units:0)
     inventory(s,{key:'buy-'+a.key,time:t,label:'Reposição · '+ingredients[i][0]+' · '+offer.supplier,delta})
     b.receipts.unshift({...offer,time:t,count,total,key:a.key})
     b.cards=b.cards.filter(c=>c.index!==i)
     break
   }
   default:throw new Issue('Ação de compra inválida.')
 }
 b.version++
 return {dup:false}
}

export function mutate(s:State,a:Action,t=Date.now()):{dup:boolean,id?:number}{
 check(a && typeof a==='object' && typeof a.key==='string' && /^[a-zA-Z0-9_-]{8,80}$/.test(a.key))
 if(a.kind==='buy')return buy(s,a,t)
 const k='manual-'+a.key
 if(a.kind==='create'){
   const c=a.channel
   check(int(c,2))
   const key='hokage-demo:'+c+':'+a.key
   check(a.delivery===undefined||a.delivery==='store'||(c===1&&a.delivery==='ifood'))
   const eventId=c===1?(a.eventId??'placed-'+a.key):undefined
   if(c===1)check(typeof eventId==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(eventId))
   // A retry can reuse an event ID or reference the same order in a new event.
   const existing=s.orders.find(o=>o.key===key||(c===1&&o.eventId===eventId))
   if(existing) return {dup:true,id:existing.id}
   check((a.menuVersion??0)===(s.menuVersion??0),"O cardápio mudou. Atualize e confira o total antes de enviar.")
   const o=insert(s,a as unknown as Basket,c,key,t)
   o.delivery=a.delivery==='ifood'?'ifood':'store'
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
 }else if(a.kind==='advance'||a.kind==='cancel'){
   const o=s.orders.find(o=>o.id===a.id)
   check(o,'Pedido não encontrado.')
   check(int(a.from,3)&&a.from===o.status,'A etapa mudou. Atualize o painel.')
   check(a.kind==='cancel'||o.status<2||o.delivery!=='ifood','Aguarde o evento do iFood. Não atribua entregador da loja.')
   step(s,o,a.kind==='cancel'?5:o.status+1,t,a.driver as number)
 }else if(a.kind==='dispatch'){
   const ids=a.ids
   check(Array.isArray(ids)&&ids.length>0&&ids.length<=8&&new Set(ids).size===ids.length,'Selecione até 8 pedidos prontos.')
   check(ids.every(id=>storeQueue(s,2).some(o=>o.id===id)),'Apenas pedidos prontos com entrega da loja entram na rota.')
   check(int(a.driver,drivers.length-1),'Selecione o entregador.')
   const trip=++s.trip
   for(const [i,id] of ids.entries()){
    const o=s.orders.find(o=>o.id===id)
    check(o?.status===2,'Um dos pedidos já saiu. Atualize o painel.')
    step(s,o,3,t,a.driver as number)
    o.position=i+1
    o.trip=trip
   }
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
   const ingredients=materials(s)
   if(s.moves.some(row=>row.key===k))return {dup:true}
   check(int(a.reason,reasons.length-1)&&int(a.value,999999,1)&&int(a.index,ingredients.length-1))
   const delta=ingredients.map(()=>0)
   delta[a.index]=a.value*(a.reason%2===0?1:-1)
   inventory(s,{key:k,time:t,label:reasons[a.reason]+' · '+ingredients[a.index][0],delta})
 }else throw new Issue('Operação indisponível.')
 return {dup:false}
}
// Small batches use exact open-path search with a branch-and-bound cutoff.
export function route(orders:Order[]){
 check(!orders.some(o=>o.delivery==='ifood'),'A rota é exclusiva para entregas da loja.')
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
