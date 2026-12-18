import {Issue} from "./lib/logic.ts"
type Line={id:string,name:string,unit:string,qty:number,price:number|null,category:string,note:string,done:boolean}
type Book={version:number,lines:Line[]}
export function shopping(store:any,uid:string,owner:string,action?:any){
 if(uid!==owner&&!["gerente","estoque"].includes(store.team?.[uid]?.role)){
  if(action)throw new Issue("Acesso restrito à lista de compras.")
  return undefined
 }
 const book:Book=store.shopping??{version:0,lines:[]}
 if(!action)return book
 if(action.version!==book.version)throw new Issue("A lista mudou. Confira os itens atualizados e tente novamente.")
 const clean=(v:any,max:number,optional=false)=>{
  if(typeof v!=="string"||v.length>max||(!optional&&!v.trim()))throw new Issue("Confira os campos da lista.")
  return v.trim().replace(/\s+/g," ")
 }
 const key=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
 const {op,id}=action
 const target=book.lines.find(x=>x.id===id)
 if(op==="clear")book.lines=book.lines.filter(x=>!x.done)
 else if(op==="save"){
  const x=action.item
  if(!x||id&&!target||!target&&book.lines.length>=300)throw new Issue("Confira o item e o limite de 300 itens.")
  const name=clean(x.name,90),qty=x.qty,price=x.price
  if(!Number.isFinite(qty)||qty<0.001||qty>1000000||Math.abs(qty*1000-Math.round(qty*1000))>0.00001||price!==null&&(!Number.isSafeInteger(price)||price<0||price>10000000))throw new Issue("Revise a quantidade e o preço unitário.")
  if(book.lines.some(l=>l!==target&&key(l.name)===key(name)))throw new Issue("Esse item já está na lista. Edite a quantidade ou desmarque a compra.")
  const line={id:target?.id??crypto.randomUUID(),name,qty,price,unit:clean(x.unit,12),category:clean(x.category,35),note:clean(x.note,140,true),done:target?.done??false}
  if(target)Object.assign(target,line)
  else book.lines.push(line)
 }else if(!target)throw new Issue("Item não encontrado.")
 else if(op==="remove")book.lines=book.lines.filter(x=>x!==target)
 else if(op==="check"&&typeof action.done==="boolean")target.done=action.done
 else throw new Issue("Ação inválida.")
 book.version++
 store.shopping=book
 return book
}
