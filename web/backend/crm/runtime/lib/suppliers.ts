import {day, ingredients} from "./menu.ts"

export type Supplier = {id:string,name:string,address:string,phone:string,aliases:string[]}
export type SupplierPurchase = {key:string,supplierId:string,item:string,quantity:number,unit:string,unitPrice:number,total:number,paid:number,date:string}
export type SupplierMovement = {key:string,supplierId:string,amount:number,date:string,note:string}
export type SupplierBook = {version:number,records:Supplier[],purchases:SupplierPurchase[],movements:SupplierMovement[],lastKey?:string}
type Receipt = {key:string,supplier:string,index:number,pack:number,count:number,price:number,extra:number,total:number,time:number,paid?:number}
export type SupplierState = {stockMeta?:Record<number,{name:string}>,extraStock?:{name:string,unit:string,weight?:number}[],suppliers?:SupplierBook,buying?:{receipts:Receipt[]}}
type SupplierAction = {key:string,[field:string]:unknown}

export const supplierNameKey = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toLowerCase()
export const supplierBook = (s:SupplierState):SupplierBook => s.suppliers??{version:0,records:[],purchases:[],movements:[]}
export const matchesSupplier = (s:Supplier,name:string) => [s.name,...s.aliases].some(n=>supplierNameKey(n)===supplierNameKey(name))
export function whatsappNumber(phone:string) {
 const digits=phone.replace(/\D/g,"")
 if (/^[1-9]\d{9,10}$/.test(digits)) return "55"+digits
 if (/^55[1-9]\d{9,10}$/.test(digits)) return digits
 return ""
}
export function supplierHistory(state:SupplierState,supplier:Supplier){
 const book=supplierBook(state)
 const manual=book.purchases.filter(p=>p.supplierId===supplier.id).map(p=>({...p,extra:0,source:"Manual" as const}))
 const rows=[...ingredients.map(([name,unit],i)=>[state.stockMeta?.[i]?.name??name,unit]),...(state.extraStock??[]).map(r=>[r.weight?r.name+" · "+r.weight+" g":r.name,r.unit])]
 const stock=(state.buying?.receipts??[]).filter(r=>matchesSupplier(supplier,r.supplier)).map(r=>({
   key:r.key,item:rows[r.index][0],quantity:r.count,unit:"emb. de "+r.pack.toLocaleString("pt-BR")+" "+rows[r.index][1],
   unitPrice:r.price,extra:r.extra,total:r.total,paid:r.paid,date:day(r.time),source:"Estoque" as const
 }))
 const purchases=[...manual,...stock].sort((a,b)=>b.date.localeCompare(a.date))
 const movements=book.movements.filter(m=>m.supplierId===supplier.id).sort((a,b)=>b.date.localeCompare(a.date))
 const total=purchases.reduce((sum,p)=>sum+p.total,0)
 // Legacy receipts did not store payment status: never infer a debt from them.
 const balance=purchases.reduce((sum,p)=>sum+(p.paid===undefined?0:p.total-p.paid),0)+movements.reduce((sum,m)=>sum+m.amount,0)
 return {purchases,movements,total,balance}
}
export function unregisteredSuppliers(state:SupplierState){
 const {records}=supplierBook(state)
 const names=new Map<string,string>()
 for(const r of state.buying?.receipts??[])if(!records.some(s=>matchesSupplier(s,r.supplier)))names.set(supplierNameKey(r.supplier),r.supplier)
 return [...names.values()].sort((a,b)=>a.localeCompare(b,"pt-BR"))
}
export function mutateSupplier(state:SupplierState,a:SupplierAction,now:number,check:(x:unknown,msg?:string)=>asserts x){
 const book=supplierBook(state)
 if(book.lastKey===a.key||book.records.some(s=>s.id===a.key)||book.purchases.some(p=>p.key===a.key)||book.movements.some(m=>m.key===a.key))return {dup:true}
 check(a.version===book.version,"Os fornecedores foram atualizados. Atualize o painel e tente novamente.")
 const text=(value:unknown,max:number,label:string)=>{
   check(typeof value==="string"&&value.trim().length>0&&value.trim().length<=max,"Confira "+label+".")
   return value.trim().replace(/\s+/g," ")
 }
 const cents=(value:unknown,min=0)=>{
   check(typeof value==="number"&&Number.isSafeInteger(value)&&value>=min&&value<=999999999,"Confira o valor em reais.")
   return value
 }
 const date=(value:unknown)=>{
   check(typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&value>="1900-01-01"&&value<=day(now),"Confira a data.")
   const parsed=new Date(value+"T00:00:00Z")
   check(!isNaN(parsed.valueOf())&&parsed.toISOString().slice(0,10)===value,"Data inválida.")
   return value
 }
 const supplier=a.op==="create"?undefined:book.records.find(s=>s.id===a.id)
 if(a.op==="create"||a.op==="edit"){
   if(a.op==="edit")check(supplier,"Fornecedor não encontrado.")
   const name=text(a.name,80,"o nome do fornecedor"),address=text(a.address,240,"o endereço"),phone=text(a.phone,30,"o telefone")
   check(whatsappNumber(phone),"Informe um telefone brasileiro com DDD.")
   check(!book.records.some(s=>s.id!==supplier?.id&&matchesSupplier(s,name)),"Já existe um fornecedor com esse nome.")
   if(a.op==="edit"&&supplier){
     if(supplierNameKey(supplier.name)!==supplierNameKey(name)&&!supplier.aliases.some(n=>supplierNameKey(n)===supplierNameKey(supplier.name)))supplier.aliases.push(supplier.name)
     Object.assign(supplier,{name,address,phone})
   }else book.records.push({id:a.key,name,address,phone,aliases:[]})
 }else{
   check(supplier,"Fornecedor não encontrado.")
   if(a.op==="purchase"){
     const item=text(a.item,120,"o item"),unit=text(a.unit,24,"a unidade"),quantity=a.quantity
     check(typeof quantity==="number"&&Number.isFinite(quantity)&&quantity>0&&quantity<=999999&&Math.abs(quantity*1000-Math.round(quantity*1000))<0.000001,"Informe uma quantidade positiva com até três casas decimais.")
     const unitPrice=cents(a.unitPrice,1),total=cents(Math.round(quantity*unitPrice),1),paid=cents(a.paid)
     check(paid<=total,"O valor pago não pode superar o total. Registre adiantamentos separadamente.")
     book.purchases.unshift({key:a.key,supplierId:supplier.id,item,quantity,unit,unitPrice,total,paid,date:date(a.date)})
   }else if(a.op==="movement"){
     const amount=cents(a.amount,1),note=text(a.note,160,"a descrição")
     check(a.direction==="credit"||a.direction==="debt","Selecione o tipo de lançamento.")
     book.movements.unshift({key:a.key,supplierId:supplier.id,amount:a.direction==="credit"?-amount:amount,date:date(a.date),note})
   }else check(false,"Ação de fornecedor inválida.")
 }
 book.version++
 book.lastKey=a.key
 state.suppliers=book
 return {dup:false}
}

