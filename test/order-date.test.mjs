import test from "node:test"
import assert from "node:assert/strict"
import {orderDateParts,parseOrderDate,correctOrderDate} from "../web/backend/live/lib/order-date.mjs"
import {act,view} from "../web/backend/live/access.ts"
import {seed} from "../web/backend/live/lib/logic.ts"
const fixed=Date.parse("2026-12-23T10:00:00-03:00")
const make=(status=3)=>{
 const state=seed(fixed)
 const order=state.orders[0]
 order.created=Date.parse("2026-12-22T19:05:13-03:00")
 order.changed=Date.parse("2026-12-22T19:45:00-03:00")
 order.status=status
 order.driver=0
 order.payment={mode:"cash_delivery",status:"received",paidAt:order.changed,reference:"demo"}
 state.cash=[{key:"order"+order.id,time:order.changed,label:"Pedido",method:2,value:order.total}]
 return {order,state,team:{manager:{role:"gerente",email:"manager@test.invalid"},staff:{role:"atendimento",email:"staff@test.invalid"},driver:{role:"entregador",driver:0,email:"driver@test.invalid"},cashier:{role:"caixa",email:"cash@test.invalid"}},customers:{[order.id]:"client"}}
}
const action=(order,override={})=>({kind:"orderDate",key:"edit-date-123",id:order.id,date:"2026-12-21",time:"18:30",reason:"Correção do registro",expectedCreated:order.created,expectedVersion:order.dateHistory?.length??0,...override})
test("data e horário de Brasília, sem normalizar datas inválidas ou aceitar futuro",()=>{
 assert.deepEqual(orderDateParts(parseOrderDate("2026-12-22","19:05",fixed)),{date:"2026-12-22",time:"19:05"})
 assert.equal(parseOrderDate("2026-02-30","19:05",fixed),null)
 assert.equal(parseOrderDate("2026-12-22","24:00",fixed),null)
 assert.equal(parseOrderDate("2026-12-23","10:01",fixed),null)
 assert.equal(parseOrderDate("2024-02-29","09:00",fixed),Date.parse("2024-02-29T09:00:00-03:00"))
})
test("proprietário altera pedido ativo; histórico, etapa, entregador, caixa, estoque e pagamento preservados",()=>{
 const store=make()
 const {order,state}=store
 const before=structuredClone(order),cash=structuredClone(state.cash),stock=structuredClone(state.stock),moves=structuredClone(state.moves)
 const a=action(order)
 assert.equal(act(store,"owner","owner",a).dup,false)
 assert.equal(order.created,parseOrderDate(a.date,a.time))
 assert.equal(order.dateHistory[0].from,before.created)
 assert.equal(order.dateHistory[0].by,"owner")
 assert.equal(order.dateHistory[0].reason,a.reason)
 const {dateHistory,created,...remainder}=order
 const {created:old,...original}=before
 assert.deepEqual(remainder,original)
 assert.deepEqual(state.cash,cash);assert.deepEqual(state.stock,stock);assert.deepEqual(state.moves,moves)
})
test("gerente corrige pedidos concluídos, cancelados ou aguardando análise, sem relançar caixa",()=>{
 for(const status of [0,1,2,4,5]){
  const store=make(status),cash=structuredClone(store.state.cash)
  assert.equal(act(store,"manager","owner",action(store.order)).dup,false)
  assert.equal(store.order.status,status);assert.deepEqual(store.state.cash,cash)
 }
})
test("não permite correção por cliente, entregador, atendimento ou caixa",()=>{
 const store=make()
 for(const uid of ["client","driver","staff","cashier"])assert.throws(()=>act(store,uid,"owner",action(store.order)),/Somente a gerência/)
 assert.equal(store.order.dateHistory,undefined)
})
test("histórico privado; cliente e demais perfis recebem somente data corrigida",()=>{
 const store=make();act(store,"owner","owner",action(store.order))
 assert.equal(view(store,"manager","owner").state.orders[0].dateHistory.length,1)
 for(const uid of ["client","staff","driver"]){
  const o=view(store,uid,"owner").state.orders.find(o=>o.id===store.order.id)
  assert.equal(o.created,store.order.created);assert.equal("dateHistory" in o,false)
 }
})
test("gravação desatualizada, motivo vazio, data inválida e referência duplicada não sobrescrevem o pedido",()=>{
 const store=make();const a=action(store.order)
 act(store,"owner","owner",a)
 assert.equal(act(store,"owner","owner",a).dup,true)
 assert.throws(()=>act(store,"manager","owner",{...a,key:"edit-date-456"}),/mudou/)
 assert.throws(()=>act(store,"owner","owner",action(store.order,{key:"edit-date-456",reason:" "})),/motivo/)
 assert.throws(()=>act(store,"owner","owner",action(store.order,{key:"edit-date-456",date:"2026-02-30"})),/válidos/)
 assert.throws(()=>act(store,"owner","owner",action(store.order,{date:"2026-12-20"})),/referência/)
 assert.equal(store.order.dateHistory.length,1)
})
test("mesmo minuto não perde precisão e não cria histórico",()=>{
 const store=make()
 const before=store.order.created
 assert.equal(correctOrderDate(store.order,action(store.order,{date:"2026-12-22",time:"19:05"}),"owner",fixed).dup,true)
 assert.equal(store.order.created,before);assert.equal(store.order.dateHistory,undefined)
})
test("correções consecutivas preservam original e ordem de auditoria",()=>{
 const store=make();const old=store.order.created
 act(store,"owner","owner",action(store.order))
 const middle=store.order.created
 act(store,"manager","owner",action(store.order,{key:"edit-date-999",date:"2026-12-20",time:"16:30"}))
 assert.equal(store.order.dateHistory[0].from,old)
 assert.equal(store.order.dateHistory[1].from,middle)
 assert.equal(store.order.dateHistory[1].by,"manager")
 assert.equal(store.order.dateHistory[1].to,store.order.created)
})
