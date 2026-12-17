import test from "node:test"
import assert from "node:assert/strict"
import {seed,mutate} from "../lib/logic.ts"
import {supplierBook,supplierHistory,unregisteredSuppliers,whatsappNumber} from "../lib/suppliers.ts"
import {act,assign,view} from "../web/backend/access.ts"
const when=Date.parse("2026-12-17T15:00:00Z")
function fixture(){
 const state=seed(when)
 let n=0
 const run=(op,fields={},extra={})=>mutate(state,{kind:"supplier",op,key:"supplier_"+(++n),version:supplierBook(state).version,...fields,...extra},when)
 const register=(name="Distribuidora Açaí")=>{
  run("create",{name,address:"Rua das Flores, 10",phone:"(11) 91234-5678"})
  return supplierBook(state).records.at(-1)
 }
 const buy=(fields={})=>mutate(state,{kind:"buy",op:"receive",index:0,key:"received_"+(++n),version:state.buying?.version??0,supplier:"Distribuidora Açaí",brand:"Marca A",pack:1000,price:1000,count:2,extra:100,...fields},when)
 return {state,run,register,buy}
}
test("cadastro, telefone, duplicatas, histórico e renomeação",()=>{
 const {state,run,register,buy}=fixture()
 buy()
 assert.deepEqual(unregisteredSuppliers(state),["Distribuidora Açaí"])
 const s=register()
 assert.equal(whatsappNumber(s.phone),"5511912345678")
 assert.equal(whatsappNumber("+55 11 91234-5678"),"5511912345678")
 assert.equal(whatsappNumber("123"),"")
 assert.deepEqual(unregisteredSuppliers(state),[])
 assert.throws(()=>register(" distribuidora acai "))
 assert.throws(()=>run("create",{id:s.id,name:s.name,address:"Rua 1",phone:s.phone}))
 const before=supplierHistory(state,s)
 assert.equal(before.total,2100)
 assert.equal(before.balance,0)
 assert.equal(before.purchases[0].paid,undefined)
 run("edit",{id:s.id,name:"Novo nome",address:"Rua 2",phone:s.phone})
 assert.equal(supplierHistory(state,s).total,2100)
 assert.throws(()=>register("Distribuidora Açaí"))
 assert.throws(()=>run("create",{name:"B",address:"Rua",phone:"123"}))
})
test("compra manual, pagamento parcial, créditos e dívidas com controle de duplicidade",()=>{
 const {state,run,register,buy}=fixture()
 const s=register(),other=register("Outro fornecedor")
 const date="2026-12-17"
 const purchase={id:s.id,item:"Açaí",quantity:2.5,unit:"kg",unitPrice:1200,paid:1000,date}
 const original=[...state.stock]
 run("purchase",purchase,{key:"purchase_manual"})
 const first=supplierHistory(state,s)
 assert.equal(first.total,3000)
 assert.equal(first.balance,2000)
 assert.deepEqual(state.stock,original)
 assert.equal(run("purchase",purchase,{key:"purchase_manual",version:0}).dup,true)
 assert.throws(()=>run("purchase",{...purchase,paid:4000}))
 assert.throws(()=>run("purchase",{...purchase,quantity:0}))
 assert.throws(()=>run("purchase",{...purchase,date:"2026-02-30"}))
 assert.throws(()=>run("purchase",purchase,{version:0}))
 buy({paid:600})
 const after=supplierHistory(state,s)
 assert.equal(after.total,5100)
 assert.equal(after.balance,3500)
 assert.equal(state.stock[0],original[0]+2000)
 assert.equal(supplierHistory(state,other).total,0)
 run("movement",{id:s.id,direction:"credit",amount:4000,note:"Pagamento",date})
 assert.equal(supplierHistory(state,s).balance,-500)
 run("movement",{id:s.id,direction:"debt",amount:500,note:"Ajuste",date})
 assert.equal(supplierHistory(state,s).balance,0)
 assert.throws(()=>run("movement",{id:s.id,direction:"credit",amount:-400,note:"Pagamento",date}))
 assert.equal(supplierHistory(state,s).purchases.length,2)
})
test("fornecedores e finanças restritos ao proprietário e gerente",()=>{
 const {state,register}=fixture()
 register()
 const store={state,customers:{},team:{}}
 for(const role of ["gerente","estoque","atendimento","caixa","entregador"]){
  assign(store,role,role+"@example.test",role,0)
  assert.equal(Boolean(view(store,role,"owner").state.suppliers),role==="gerente")
  if(role!=="gerente")assert.throws(()=>act(store,role,"owner",{kind:"supplier",op:"create",version:1,key:"supplier_bad",name:"B",address:"A",phone:"11912345678"}))
 }
 assert.equal(view(store,"customer","owner").state.suppliers,undefined)
 assert.throws(()=>act(store,"customer","owner",{kind:"supplier",op:"create",key:"supplier_bad"}))
 assert.equal(view(store,"owner","owner").state.suppliers.records.length,1)
 act(store,"gerente","owner",{kind:"supplier",op:"create",version:1,key:"supplier_new",name:"B",address:"A",phone:"11912345678"})
 assert.equal(view(store,"owner","owner").state.suppliers.records.length,2)
})
