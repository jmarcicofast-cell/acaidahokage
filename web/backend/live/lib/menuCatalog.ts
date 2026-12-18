import {ingredients,items} from "./menu.ts"
import {stockRows,Issue,type State,type Listing} from "./logic.ts"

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
  return {stockIndex:saved.stockIndex,name:p.name,desc:p.desc,size:p.size,price:p.price,priceMode:saved.priceMode??"fixed",category:saved.category??"Açaís",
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
const normalize=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ")
export function linkStock(s:State,name:string,weight?:number){
 const same=(other:string)=>normalize(name)===normalize(other)
 const extras=s.extraStock??(s.extraStock=[])
 const exact=extras.findIndex(r=>same(r.name)&&r.weight===weight)
 if(exact>=0)return ingredients.length+exact
 const grams=stockRows(s).findIndex(([label,unit])=>unit==="g"&&same(label))
 if(grams>=0)return grams
 requireValue(extras.length<300,"Limite de itens do estoque atingido.")
 extras.push({name,unit:weight===undefined?"g":"un",weight,pending:true})
 s.stock.push(0)
 return s.stock.length-1
}
export type MenuGroup={name:string,type:string,required:boolean,min:number,max:number,options:{mode:string,grams:number,stockIndex:number|null,name:string,code:string,price:number,paused:boolean,image:string}[]}
function readGroups(raw:unknown,s:State):MenuGroup[]{
 requireValue(Array.isArray(raw)&&raw.length<=20,"Use até 20 grupos de personalização.")
 const names=new Set<string>()
 return raw.map(g=>{
  requireValue(g&&typeof g==="object"&&Array.isArray(g.options)&&g.options.length<=60,"Confira as opções de cada grupo (até 60).")
  const name=str(g.name,60,"o nome do grupo")
  requireValue(!names.has(normalize(name)),"Há grupos com nomes repetidos.")
  names.add(normalize(name))
  requireValue(["Especificações","Ingredientes"].includes(g.type),"Confira o tipo do grupo.")
  const seen=new Set<string>()
  const options=g.options.map((v:Record<string,unknown>)=>{
   requireValue(v&&typeof v==="object","Opção inválida.")
   const label=str(v.name,70,"o nome da opção")
   requireValue(!seen.has(normalize(label)),"Opção repetida em "+name+".")
   seen.add(normalize(label))
   const image=v.image??""
   requireValue(typeof image==="string"&&(!image||image.length<=4500&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(image)),"Confira a foto da opção.")
   const mode=v.mode??(g.type==='Ingredientes'?'pending':'none')
   requireValue(mode==='none'||mode==='pending'||mode==='base'||mode==='auto'||mode==='add','Confira o vínculo de '+label+'.')
   const grams=mode==='none'||mode==='pending'?0:num(v.grams,1,100000,'os gramas de '+label)
   const stockIndex=mode==='auto'?linkStock(s,label):mode==='add'?num(v.stockIndex,0,s.stock.length-1,'o insumo de '+label):mode==='base'?0:null
   if(stockIndex!==null)requireValue(stockRows(s)[stockIndex]?.[1]==='g','Escolha um insumo em gramas.')
   return {mode:mode==='auto'?'add':mode,stockIndex,grams,name:label,price:num(v.price,0,999999,"o adicional"),code:v.code?str(v.code,40,"o código PDV"):"",paused:v.paused===true,image}
  })
  const required=g.required===true
   const min=num(g.min??(required?1:0),required?1:0,required?60:0,"o mínimo de escolhas")
   const max=num(g.max??(g.type==="Especificações"?1:Math.max(1,options.length)),Math.max(1,min),60,"o máximo de escolhas")
   requireValue(options.filter((x:{paused:boolean})=>!x.paused).length>=min,"O grupo "+name+" não tem opções ativas suficientes para o mínimo.")
   return {name,type:g.type,options,required,min,max}
 })
}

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
  const stockIndex=a.stockIndex==null?linkStock(s,name):num(a.stockIndex,0,s.stock.length-1,"o insumo")
  requireValue(stockRows(s)[stockIndex][1]==="g","Selecione um insumo em gramas.")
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
  const priceMode=a.priceMode??products[index]?.priceMode??"fixed"
  requireValue(priceMode==="fixed"||priceMode==="from","Confira a modalidade de preço.")
  const price=num(a.price,priceMode==="from"?0:1,999999,"o preço")
  requireValue(Array.isArray(a.complements)&&a.complements.length<=30,"Confira os complementos (até 30).")
  const use:number[]=s.stock.map(()=>0)
  use[0]=baseGrams
  use[packagingIndex]=1
  const selected:Portion[]=[]
  for(const portion of a.complements){
   requireValue(portion&&typeof portion==="object","Complemento inválido.")
   const complement=complements.find(c=>c.id===portion.id)
   requireValue(complement&&!selected.some(c=>c.id===complement.id),"Selecione complementos cadastrados, sem repetir.")
   const grams=num(portion.grams,1,100000,"o peso do complemento")
   selected.push({id:complement.id,grams})
   if(complement.stockIndex===null)complement.stockIndex=linkStock(s,complement.name)
   const slot=complement.stockIndex
   use[slot]=(use[slot]??0)+grams
  }
  requireValue(baseGrams+selected.reduce((sum,p)=>sum+p.grams,0)<=weightGrams,"O peso da polpa e dos complementos não pode superar o peso do produto.")
  const item:MenuProduct={name:str(a.name,70,"o produto"),desc:str(a.desc,350,"a descrição"),size:weightGrams+" g",price,priceMode,category,weightGrams,serves,packagingIndex,baseGrams,complements:selected,use,art:products[index]?.art??"casa",special:products[index]?.special??false}
  if(a.photo!==undefined){
   const photo=a.photo
   requireValue(typeof photo==="string"&&(!photo||(photo.length<=40000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo))),"Selecione uma foto válida.")
   const photos=s.menuPhotos??={}
   if(photo)photos[index]=photo
   else delete photos[index]
  }
  if(a.groups!==undefined){
   const groups=readGroups(a.groups,s)
   const all=s.menuGroups??={}
   all[index]=groups
   requireValue(JSON.stringify(all).length<=1300000,"Reduza o número de fotos das opções.")
  }
  products[index]=item
 }else throw new Issue("Operação de cardápio inválida.")
 s.menuCategories=categories
 s.menuComplements=complements
 s.catalog=products
 s.menuVersion=(s.menuVersion??0)+1
 return {dup:false}
}

