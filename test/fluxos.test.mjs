import {test} from "node:test"
import assert from "node:assert/strict"
import {seed,mutate,route} from "../lib/logic.ts"
import {day} from "../lib/menu.ts"
const date=Date.UTC(2026,9,1,18,40)
const action=(s,kind,props={})=>mutate(s,{kind,key:"abcde12345",...props},date)
const submit={q:[1,0,0],person:0,method:0,channel:0}
test("Cada canal reutiliza a referência sem duplicar. Valores calculados no servidor",()=>{
 const s=seed(date),n=s.orders.length
 for(const channel of [0,1,2]){
 const request={...submit,channel,total:1}
 const first=action(s,"create",request)
 assert.equal(s.orders[0].total,2190)
 assert.deepEqual(action(s,"create",request),{dup:true,id:first.id})
 }
 assert.equal(s.orders.length,n+3)
 assert.throws(()=>action(s,"create",{...submit,person:50,key:"newperson"}))
 assert.throws(()=>action(s,"create",{...submit,key:"newperson",q:[-1,3,0]}))
})
test("Uma baixa, uma venda, reenvios e transições inválidas não afetam saldos",()=>{
 const s=seed(date)
 const {id}=action(s,"create",submit),start=s.stock[0],count=s.cash.length
 action(s,'acceptOrder',{id})
 action(s,'advance',{id,from:0})
 assert.equal(s.stock[0],start-250)
 assert.throws(()=>action(s,'advance',{id,from:0}))
 for(const g of s.orders.find(o=>o.id===id).preparation)for(const item of g.items)action(s,'preparationCheck',{id,item:item.id,done:true})
 action(s,'advance',{id,from:1})
 action(s,'dispatch',{driver:1,ids:[id]})
 action(s,'close',{date:day(date)})
 assert.throws(()=>action(s,'advance',{id,from:3}))
 assert.equal(s.cash.length,count)
 action(s,'reopen',{date:day(date)})
 action(s,'advance',{id,from:3})
 assert.throws(()=>action(s,'advance',{id,from:3}))
 assert.equal(s.cash.length,count+1)
 assert.equal(s.cash[0].value,2190)
 assert.equal(s.stock[0],start-250)
 assert.equal(action(s,'create',submit).dup,true)
})
test('Cancelamento não gera venda e estoque não fica negativo',()=>{
 const s=seed(date),count=s.cash.length
 const {id}=action(s,'create',submit)
 s.stock[0]=0
 assert.throws(()=>action(s,'advance',{id,from:0}))
 assert.equal(s.orders[0].status,0)
 action(s,'stock',{index:0,value:250,reason:0})
 action(s,'stock',{index:0,value:250,reason:0})
 assert.equal(s.stock[0],250)
 action(s,'acceptOrder',{id})
 action(s,'advance',{id,from:0})
 action(s,'cancel',{id,from:1})
 assert.equal(s.orders[0].status,5)
 assert.equal(s.stock[0],0)
 assert.equal(s.cash.length,count)
})
test('Rota sai da loja e começa no endereço mais próximo para duas entregas',()=>{
 const s=seed(date),r=route(s.orders.filter(o=>o.status===2))
 assert.equal(r.stops.length,2)
 assert.equal(r.stops[0].person,4)
 assert.equal(r.stops[1].person,5)
 assert.ok(Math.abs(r.km-5.621284888567363)<0.01)
 assert.throws(()=>route(s.orders))
})
test('Lançamento manual descontado uma vez',()=>{
 const s=seed(date),count=s.cash.length
 for(let i=0;i<2;i++)action(s,'cash',{reason:3,method:2,value:1100})
 assert.equal(s.cash.length,count+1)
 assert.equal(s.cash[0].value,-1100)
})

