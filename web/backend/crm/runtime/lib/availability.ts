import {Issue,type State} from "./logic.ts"
import {menuProducts,menuCategories,menuComplements} from "./menuCatalog.ts"

export type Availability = {closed?:boolean, products?:number[], categories?:string[], ingredients?:string[]}
export const ingredientKey=(name:string)=>name.trim().normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/\s+/g," ")
export function ingredientPaused(s:State,name:string){
 return !!s.availability?.ingredients?.includes(ingredientKey(name))
}
export function productPaused(s:State,index:number){
 const p=menuProducts(s)[index]
 if(!p)return false
 return !!(s.availability?.closed || s.availability?.products?.includes(index) ||
  s.availability?.categories?.includes(p.category) || p.complements.some(portion=>{
   const c=menuComplements(s).find(c=>c.id===portion.id)
   return c && ingredientPaused(s,c.name)
  }))
}
export function optionPaused(s:State,group:{type:string,name?:string},option:{name:string,paused:boolean}){
 return option.paused || ((group.type==="Ingredientes" || /^complementos?$/.test(ingredientKey(group.name??""))) && ingredientPaused(s,option.name))
}
export function setAvailability(s:State,a:any){
 if(a.version!==(s.menuVersion??0))throw new Issue("O cardápio mudou. Atualize e tente novamente.")
 if(typeof a.paused!=="boolean")throw new Issue("Disponibilidade inválida.")
 const av=s.availability??={}
 const toggle=<T,>(arr:T[]|undefined,value:T):T[]=>a.paused?[...new Set([...(arr??[]),value])]:(arr??[]).filter(x=>x!==value)
 if(a.target==="store")av.closed=a.paused
 else if(a.target==="product"){
  if(!Number.isInteger(a.index)||!menuProducts(s)[a.index])throw new Issue("Produto inválido.")
  av.products=toggle(av.products,a.index)
 }else if(a.target==="category"){
  if(!menuCategories(s).includes(a.name))throw new Issue("Categoria inválida.")
  av.categories=toggle(av.categories,a.name)
 }else if(a.target==="ingredient"){
  if(typeof a.name!=="string")throw new Issue("Complemento inválido.")
  const name=ingredientKey(a.name)
  const known=menuComplements(s).some(c=>ingredientKey(c.name)===name)||Object.values(s.menuGroups??{}).some(gs=>gs.some(g=>(g.type==="Ingredientes"||/^complementos?$/.test(ingredientKey(g.name)))&&g.options.some(o=>ingredientKey(o.name)===name)))
  if(!known)throw new Issue("Complemento inválido.")
  av.ingredients=toggle(av.ingredients,name)
 }else if(a.target==="option"){
  if(!Number.isInteger(a.index)||!Number.isInteger(a.group)||!Number.isInteger(a.option))throw new Issue("Opção inválida.")
  const opt=s.menuGroups?.[a.index]?.[a.group]?.options?.[a.option]
  if(!opt)throw new Issue("Opção inválida.")
  opt.paused=a.paused
 }else throw new Issue("Disponibilidade inválida.")
 s.menuVersion=(s.menuVersion??0)+1
 return {dup:false}
}

