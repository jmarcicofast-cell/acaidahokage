import test from "node:test"
import assert from "node:assert/strict"
import {seed} from "../../lib/logic.ts"
import {act,assign,view} from "./access.ts"
test("access and shared orders",()=>{
  const store = {state:seed(),team:{},customers:{}}
  const run = (user,action)=>act(store,user,"owner",{key:"abcdefgh",...action})
  const read = user=>view(store,user,"owner")
  const create = {kind:"create",person:1,q:[1,0,0],method:0,channel:1}
  const {id} = run("alice",create)
  assert.equal(run("alice",create).id,id)
  assert.equal(read("alice").state.orders[0].channel,0)
  assert.equal(read("bob").state.orders.length,0)
  assert.equal(read("alice").state.cash,undefined)
  const advance = {kind:"advance",id,from:0}
  assert.throws(()=>run("bob",advance))
  assign(store,"staff","a","atendimento")
  run("staff",advance)
  run("staff",{...advance,from:1})
  run("staff",{kind:"dispatch",ids:[id],driver:0})
  assign(store,"driver","d","entregador",0)
  assign(store,"other","x","entregador",1)
  assert.throws(()=>run("other",{...advance,from:3}))
  assert.throws(()=>run("driver",{kind:"close"}))
  run("driver",{...advance,from:3})
  assert.equal(read("alice").state.orders[0].status,4)
  assert.equal(read("owner").state.cash[0].key,"order"+id)
  assert.equal(read("staff").state.cash,undefined)
  assert.equal(read("staff").team,undefined)
  assign(store,"staff","a","cliente")
  assert.equal(read("staff").state.orders.length,0)
})
