import {linkStock} from "./menuCatalog.ts"
import {Issue,stockRows,type State,type Listing} from "./logic.ts"
type Portion={stockIndex:number,grams:number}
type Rule={name:string,grams:number,pack:number,mandatory?:Portion[]}
type Setup={rules:Rule[]}
type StoreState=State & {sizeSetup?:Record<number,Setup>}
const norm=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
function measure(s:string){
 const m=norm(s).match(/(\d+(?:[,.]\d+)?)\s*(ml|kg|g|l)\b/)
 if(!m)return 0
 return Number(m[1].replace(',','.'))*(m[2]==='kg'||m[2]==='l'?1000:1)
}
export function sized(s:State,i:number){
 return s.menuGroups?.[i]?.find(g=>g.type==='Especificações'&&g.options.length&&(/tamanho|volume|peso|capacidade/.test(norm(g.name))||g.options.every(x=>measure(x.name)>0)))?.options??[]
}
export function variants(s:StoreState,p:Listing,i:number){
 const opts=sized(s,i),setup=s.sizeSetup?.[i]
 if(!opts.length)return []
 const rows=stockRows(s)
 return opts.map((opt,index)=>{
  const value=measure(opt.name)
  const saved=setup?.rules.find(x=>x.name===opt.name)
  const grams=saved?.grams??0
  const match=rows.findIndex(([n,u],j)=>j!==p.stockIndex&&u==='un'&&/copo|pote|embalagem/.test(norm(n))&&value>0&&measure(n)===value)
  const pack=saved?.pack??(match>=0?match:p.packagingIndex??5)
  const use:Record<number,number>={}
  {
   if(grams)use[0]=grams
   use[pack]=1
   for(const portion of p.complements??[]){
    const idx=s.menuComplements?.find(m=>m.id===portion.id)?.stockIndex??(portion.id.startsWith("stock-")?Number(portion.id.slice(6)):null)
    if(idx!=null)use[idx]=(use[idx]||0)+portion.grams
   }
  }
  const mandatory=saved?.mandatory??[]
  for(const item of mandatory)use[item.stockIndex]=item.grams
  const price=p.price+opt.price
  const available=Math.min(...Object.entries(use).map(([k,v])=>Math.floor((s.stock[Number(k)]??0)/v)))
  return {name:opt.name,index,paused:opt.paused,price,grams,pack,mandatory,use,available,needsInput:!grams}
 })
}
export function sizeView(s:State,internal:boolean){
 return (s.catalog||[]).map((p,i)=>variants(s,p,i).map(v=>internal?v:{name:v.name,index:v.index,paused:v.paused,price:v.price,needsInput:v.needsInput}))
}
export function setSizes(s:StoreState,a:any){
 if(a.version!==(s.menuVersion??0))throw new Issue("O cardápio mudou. Abra a ficha novamente.")
 const i=a.index,p=s.catalog?.[i]
 if(!Number.isInteger(i)||!p)throw new Issue("Produto inválido.")
 const options=sized(s,i),rows=stockRows(s)
 if(!options.length||!Array.isArray(a.rules)||options.length!==a.rules.length)throw new Issue("Confira os tamanhos.")
 const rules=options.map((o,j)=>{
  const r=a.rules[j]
  if(!r||o.name!==r.name||!Number.isSafeInteger(r.grams)||r.grams<0||r.grams>100000||!Number.isInteger(r.pack)||rows[r.pack]?.[1]!=='un'||r.pack===p.stockIndex)throw new Issue("Confira o consumo e a embalagem de "+o.name+".")
  const list=r.mandatory??s.sizeSetup?.[i]?.rules.find(x=>x.name===o.name)?.mandatory??[]
  if(!Array.isArray(list)||list.length>40)throw new Issue("Confira os ingredientes obrigatórios.")
  const seen=new Set<number>()
  const mandatory=list.map((entry:any)=>{
   if(!entry||!Number.isSafeInteger(entry.grams)||entry.grams<1||entry.grams>100000)throw new Issue("Confira os gramas por copo de "+o.name+".")
   let slot=entry.stockIndex
   if(slot===null){
    const name=typeof entry.name==='string'?entry.name.trim().replace(/\s+/g,' '):''
    if(!name||name.length>70)throw new Issue("Informe o nome do ingrediente.")
    slot=linkStock(s,name)
   }
   if(!Number.isSafeInteger(slot)||slot<=0||stockRows(s)[slot]?.[1]!=='g')throw new Issue("Escolha um insumo em gramas diferente da base.")
   if(seen.has(slot))throw new Issue("Ingrediente repetido em "+o.name+".")
   seen.add(slot)
   return {stockIndex:slot,grams:entry.grams}
  })
  return {name:o.name,grams:r.grams,pack:r.pack,mandatory}
 })
 ;(s.sizeSetup??={})[i]={rules}
 s.menuVersion=(s.menuVersion??0)+1
 return {dup:false}
}
export function sizeOrder(s:State,q:number[],selection:any,snapshot:Listing[]|undefined){
 const delta=s.stock.map(()=>0)
 let total=0,hasSizes=false
 const labels:string[]=[]
 const unitPrices:Record<number,number[]>={}
 for(let i=0;i<q.length;i++){
  const count=q[i],p=s.catalog?.[i]
  if(!count||!p)continue
  const vs=variants(s,p,i)
  if(!vs.length){
   total+=p.price*count
   delta.forEach((_,j)=>delta[j]+=count*(p.use?.[j]||0))
   continue
  }
  hasSizes=true
  const selected=selection?.[i]
  if(!Array.isArray(selected)||selected.length!==count)throw new Issue("Escolha o tamanho de cada unidade de "+p.name+".")
  unitPrices[i]=selected.map((k:number)=>{
  const v=vs[k]
  if(!Number.isInteger(k)||!v||v.paused||v.needsInput)throw new Issue("Confira o tamanho e a ficha de estoque de "+p.name+".")
  return v.price
  })
  let amount=0
  const detail:string[]=[]
  for(const k of new Set<number>(selected)){
   const v=vs[k],n=selected.filter(x=>x===k).length
   if(!Number.isInteger(k)||!v||v.paused||v.needsInput)throw new Issue("Confira o tamanho e a ficha de estoque de "+p.name+".")
   amount+=n*v.price
   detail.push((count>1?n+"× ":"")+v.name)
   for(const [key,qty] of Object.entries(v.use))delta[Number(key)]+=n*qty
  }
  labels.push(detail.join(", "))
  total+=amount
  if(snapshot)snapshot[i]={...snapshot[i],price:amount/count,size:detail.join(", ")}
 }
 return {delta,total,hasSizes,labels,unitPrices}
}


