import assert from 'node:assert/strict'
import test from 'node:test'
import {seed,mutate,replayPlacement,storeQueue,route} from '../lib/logic.ts'
const t=Date.UTC(2026,10,15,17,30)
const order=(delivery,ref)=>({kind:'create',channel:1,delivery,q:[1,0,0],person:7,method:0,key:'order-'+ref,eventId:'placed-order-'+ref})
function apply(s,a){return mutate(s,{key:'change-demo',...a},t)}
function ready(s,id){apply(s,{kind:"acceptOrder",id});apply(s,{kind:'advance',id,from:0});for(const g of s.orders.find(o=>o.id===id).preparation)for(const item of g.items)apply(s,{kind:'preparationCheck',id,item:item.id,done:true});apply(s,{kind:'advance',id,from:1})}
test("Aceitação 1 · só a entrega própria entra na fila e na rota, mesmo se ambas vierem do iFood",()=>{
 const s=seed(t)
 const a=apply(s,order('store','teste-01')).id,b=apply(s,order('ifood','teste-02')).id
 ready(s,a);ready(s,b)
 const own=s.orders.find(o=>o.id===a),outside=s.orders.find(o=>o.id===b)
 assert.equal(own.status,2)
 assert.equal(outside.status,2)
 const queue=storeQueue(s,2)
 assert.ok(queue.includes(own))
 assert.ok(!queue.includes(outside))
 assert.throws(()=>route([outside]))
 const frozen=structuredClone(s)
 assert.throws(()=>apply(s,{kind:'dispatch',ids:[a,b],driver:1}))
 assert.throws(()=>apply(s,{kind:'advance',from:2,id:b,driver:0}))
 assert.deepEqual(s,frozen)
 apply(s,{kind:'dispatch',ids:[a],driver:2})
 apply(s,{kind:'ifoodUpdate',id:b,from:2})
 assert.equal(own.driver,2)
 assert.equal(outside.status,3)
 assert.equal(outside.driver,undefined)
 assert.equal(outside.trip,undefined)
 assert.ok(!storeQueue(s,3).includes(outside))
 assert.ok(storeQueue(s,3).includes(own))
})
test("Aceitação 2 · PLACED repetido antes e após a entrega gera uma baixa de 250 g e uma receita de R$ 22,90",()=>{
 const s=seed(t),before=structuredClone(s),event=order('ifood','retentativa')
 const {id}=apply(s,event)
 const o=s.orders.find(o=>o.id===id)
 assert.deepEqual(replayPlacement(o),event)
 const replay=()=>{const prior=structuredClone(s);assert.deepEqual(apply(s,replayPlacement(o)),{id,dup:true});assert.deepEqual(s,prior)}
 replay()
 ready(s,id)
 replay()
 for(const from of [2,3]){
  const e={kind:'ifoodUpdate',id,from}
  apply(s,e)
  assert.equal(apply(s,e).dup,true)
  replay()
 }
 assert.equal(apply(s,{...event,eventId:'outro-evento'}).dup,true)
 assert.equal(apply(s,{...event,key:'outra-referencia'}).dup,true)
 assert.equal(s.orders.length-before.orders.length,1)
 assert.equal(s.moves.length-before.moves.length,1)
 assert.deepEqual(before.stock.map((q,i)=>q-s.stock[i]),[250,65,25,0,0,1])
 assert.equal(s.cash.length-before.cash.length,1)
 assert.equal(s.cash[0].value,2290)
 assert.equal(o.status,4)
 assert.equal(o.driver,undefined)
})



test("Despacho único, lote atômico, entregador livre e transferência explícita",()=>{
 const s=seed(t),[a,b]=storeQueue(s,2)
 const reject=action=>{const before=structuredClone(s);assert.throws(()=>apply(s,action));assert.deepEqual(s,before)}
 reject({kind:'dispatch',ids:[a.id,b.id],driver:0}) // seed tem Duda em entrega
 reject({kind:'advance',id:a.id,from:2,driver:0})
 reject({kind:'dispatch',ids:[a.id,a.id],driver:1})
 apply(s,{kind:'dispatch',ids:[a.id],driver:1})
 const trip=a.trip
 assert.ok(!storeQueue(s,2).includes(a))
 reject({kind:'dispatch',ids:[b.id,a.id],driver:2})
 reject({kind:'advance',id:a.id,from:2,driver:2})
 reject({kind:'dispatch',ids:[b.id],driver:1})
 reject({kind:'advance',id:b.id,from:2,driver:1})
 reject({kind:'transfer',id:a.id,fromDriver:1,fromTrip:trip,driver:0})
 reject({kind:'transfer',id:a.id,fromDriver:1,fromTrip:trip,driver:1})
 const before=structuredClone(s)
 apply(s,{kind:'transfer',id:a.id,fromDriver:1,fromTrip:trip,driver:2})
 assert.equal(a.driver,2)
 assert.equal(a.status,3)
 assert.notEqual(a.trip,trip)
 assert.equal(a.position,1)
 assert.deepEqual(s.cash,before.cash)
 assert.deepEqual(s.stock,before.stock)
 reject({kind:'transfer',id:a.id,fromDriver:1,fromTrip:trip,driver:1})
 apply(s,{kind:'advance',id:b.id,from:2,driver:1})
 assert.equal(b.position,1)
 assert.notEqual(b.trip,a.trip)
 apply(s,{kind:'advance',id:a.id,from:3})
 reject({kind:'transfer',id:a.id,fromDriver:2,fromTrip:a.trip,driver:1})
 reject({kind:'dispatch',ids:[a.id],driver:2})
 apply(s,{kind:'cancel',id:b.id,from:3})
 reject({kind:'dispatch',ids:[b.id],driver:2})
})

test("Pedido pronto com vínculo legado não pode entrar em outro circuito",()=>{
 const s=seed(t),[a,b]=storeQueue(s,2)
 a.driver=1
 b.trip=99
 const before=structuredClone(s)
 assert.ok(!storeQueue(s,2).includes(a)&&!storeQueue(s,2).includes(b))
 assert.throws(()=>apply(s,{kind:'dispatch',ids:[a.id],driver:2}))
 assert.throws(()=>apply(s,{kind:'advance',id:b.id,from:2,driver:2}))
 assert.deepEqual(s,before)
})

test("Transferir um pedido não afeta as outras entregas da rota",()=>{
 const s=seed(t),[a,b]=storeQueue(s,2)
 apply(s,{kind:'dispatch',ids:[a.id,b.id],driver:1})
 const trip=a.trip
 apply(s,{kind:'transfer',id:a.id,fromDriver:1,fromTrip:trip,driver:2})
 assert.equal(b.driver,1)
 assert.equal(b.trip,trip)
 assert.equal(b.position,2)
 assert.equal(a.driver,2)
 assert.notEqual(a.trip,b.trip)
})
