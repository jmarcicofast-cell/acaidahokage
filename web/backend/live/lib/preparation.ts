// Shared checklist model: frozen at order creation; legacy orders use their recorded labels.
export type PrepItem={id:string,label:string}
export type PrepGroup={id:string,title:string,description?:string,items:PrepItem[]}
type Product={name:string,size?:string,desc?:string}
type CupDetail={size?:string,recipe?:string[]}
type PrepOrder={q:number[],catalog?:Product[],cups?:Record<number,{labels:string[]}[]>,preparation?:PrepGroup[],preparationDone?:string[]}
export function buildPreparation(o:PrepOrder,fallback:Product[],detail?:Record<number,CupDetail[]>):PrepGroup[]{
 const groups:PrepGroup[]=[]
 let units=0
 o.q.forEach((qty,i)=>{
  const product=(o.catalog??fallback)[i]
  for(let k=0;k<qty;k++){
   units++
   const id="cup-"+i+"-"+k, cup=detail?.[i]?.[k], labels=o.cups?.[i]?.[k]?.labels??[]
   const name=product?.name??"Produto não identificado"
   const size=cup?.size??product?.size
   const items:PrepItem[]=[{id:id+"-product",label:"Montar "+name+(size?" · "+size:"")}]
   // Preserve every selected option and the exact named-cup label, including legacy snapshots.
   labels.forEach((label,j)=>items.push({id:id+"-option-"+j,label}))
   cup?.recipe?.forEach((label,j)=>items.push({id:id+"-recipe-"+j,label}))
   items.push({id:id+"-seal",label:"Fechar o copo e conferir a identificação"})
   groups.push({id,title:"Copo "+units+" · "+name,description:product?.desc,items})
  }
 })
 groups.push({id:"pack",title:"Embalagem",items:[
  {id:"pack-paper",label:units+" × embalagem de papel (uma por copo)"},
  {id:"pack-spoon",label:units+" × colher"},
  {id:"pack-napkin",label:units+" × guardanapo"},
  {id:"pack-fini",label:"Separar Fini (1 por pedido)"},
  {id:"pack-bag",label:"Colocar na sacolinha e conferir todos os "+units+" copo(s)"}
 ]})
 groups.push({id:"handoff",title:"Conferência para entrega",items:[
  {id:"handoff-address",label:"Identificar a sacola com a rua, número e destino do pedido"},
  {id:"handoff-payment",label:"Conferir a forma de pagamento e o valor do pedido"}
 ]})
 return groups
}
export function preparationGroups(o:PrepOrder,fallback:Product[]):PrepGroup[]{return o.preparation??buildPreparation(o,fallback)}
export function preparationProgress(o:PrepOrder,fallback:Product[]){
 const all=preparationGroups(o,fallback).flatMap(g=>g.items),marked=new Set(o.preparationDone??[])
 const done=all.filter(i=>marked.has(i.id)).length
 return {done,total:all.length,complete:all.length>0&&done===all.length}
}
