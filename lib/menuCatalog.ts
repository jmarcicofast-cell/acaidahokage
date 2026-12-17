import {ingredients,items} from "./menu.ts"
import {Issue,type State,type Listing} from "./logic.ts"

export type MenuComplement = {id:string,name:string,stockIndex:number|null}
export type Portion = {id:string,grams:number}
export type MenuProduct = Listing & {category:string,weightGrams:number,serves:number,packagingIndex:number,baseGrams:number,complements:Portion[],use:number[],art:string,special?:boolean}
const initialComplements:MenuComplement[]=ingredients.flatMap(([name,unit],i)=>i>0&&unit==="g"?[{id:"stock-"+i,name,stockIndex:i}]:[])
export const menuCategories=(s:State)=>s.menuCategories??["Açaís"]
export const menuComplements=(s:State)=>s.menuComplements??initialComplements
export function menuProducts(s:State):MenuProduct[]{
 return (s.catalog??items).map((p,i)=>{
  const base=items[i]
  const saved=p as Partial<MenuProduct>
  const use=saved.use??base.use
  return {name:p.name,desc:p.desc,size:p.size,price:p.price,category:saved.category??"Açaís",
   weightGrams:saved.weightGrams??use.slice(0,-1).reduce((a,b)=>a+b,0),serves:saved.serves??1,
   packagingIndex:saved.packagingIndex??5,baseGrams:saved.baseGrams??use[0],
   complements:saved.complements??initialComplements.filter(c=>use[c.stockIndex!]>0).map(c=>({id:c.id,grams:use[c.stockIndex!]})),
   use,art:saved.art??base?.art??"casa",special:saved.special??base?.art==="casa"}
 })
}
function requireValue(ok:unknown,msg:string):asserts ok {if(!ok)throw new Issue(msg)}
function str(v:unknown,max:number,label:string){
 requireValue(typeof v==="string"&&v.trim().length>0&&v.trim().length<=max,"Informe "+label+".")
 return v.trim().replace(/\s+/g," ")
}
function num(v:unknown,min:number,max:number,label:string){
 requireValue(typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max,"Confira "+label+".")
 return v
}
const normalize=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
export function editCatalog(s:State,a:Record<string,unknown>){
 requireValue(a.version===(s.menuVersion??0),"O cardápio mudou. Atualize e tente novamente.")
 const categories=[...menuCategories(s)],complements=[...menuComplements(s)],products=menuProducts(s)
 if(a.kind==="menuCategory"){
  const name=str(a.name,60,"o nome da categoria")
  requireValue(categories.length<60&&!categories.some(c=>normalize(c)===normalize(name)),"Categoria já cadastrada ou limite atingido.")
  categories.push(name)
 }else if(a.kind==="menuComplement"){
  const name=str(a.name,60,"o nome do complemento")
  requireValue(complements.length<100&&!complements.some(c=>normalize(c.name)===normalize(name)),"Complemento já cadastrado ou limite atingido.")
  const stockIndex=a.stockIndex===null?null:num(a.stockIndex,1,ingredients.length-1,"o insumo")
  requireValue(stockIndex===null||ingredients[stockIndex][1]==="g","Selecione um insumo em gramas.")
  complements.push({id:"complement-"+complements.length,name,stockIndex})
 }else if(a.kind==="editMenu"){
  const index=num(a.index,0,products.length,"o produto")
  requireValue(index<60,"Limite de produtos atingido.")
  const category=str(a.category,60,"a categoria")
  requireValue(categories.includes(category),"Selecione uma categoria cadastrada.")
  const packagingIndex=num(a.packagingIndex,0,ingredients.length-1,"a embalagem")
  requireValue(ingredients[packagingIndex][1]==="un","Selecione uma embalagem do estoque.")
  const weightGrams=num(a.weightGrams,1,100000,"o peso")
  const serves=num(a.serves,1,100,"quantas pessoas serve")
  const baseGrams=num(a.baseGrams,0,100000,"o peso da polpa")
  const price=num(a.price,1,999999,"o preço")
  requireValue(Array.isArray(a.complements)&&a.complements.length<=30,"Confira os complementos (até 30).")
  const use=ingredients.map(()=>0)
  use[0]=baseGrams
  use[packagingIndex]=1
  const selected:Portion[]=[]
  for(const portion of a.complements){
   requireValue(portion&&typeof portion==="object","Complemento inválido.")
   const complement=complements.find(c=>c.id===portion.id)
   requireValue(complement&&!selected.some(c=>c.id===complement.id),"Selecione complementos cadastrados, sem repetir.")
   const grams=num(portion.grams,1,100000,"o peso do complemento")
   selected.push({id:complement.id,grams})
   if(complement.stockIndex!==null)use[complement.stockIndex]+=grams
  }
  requireValue(baseGrams+selected.reduce((sum,p)=>sum+p.grams,0)<=weightGrams,"O peso da polpa e dos complementos não pode superar o peso do produto.")
  const item:MenuProduct={name:str(a.name,70,"o produto"),desc:str(a.desc,350,"a descrição"),size:weightGrams+" g",price,category,weightGrams,serves,packagingIndex,baseGrams,complements:selected,use,art:products[index]?.art??"casa",special:products[index]?.special??false}
  products[index]=item
 }else throw new Issue("Operação de cardápio inválida.")
 s.menuCategories=categories
 s.menuComplements=complements
 s.catalog=products
 s.menuVersion=(s.menuVersion??0)+1
 return {dup:false}
}
