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
  run("staff",{kind:"acceptOrder",id})
  run("staff",advance)
  for(const group of read("staff").state.orders.find(o=>o.id===id).preparation)for(const item of group.items)run("staff",{kind:"preparationCheck",id,item:item.id,done:true})
  run("staff",{...advance,from:1})
  run("staff",{kind:"dispatch",ids:[id],driver:1})
  assign(store,"driver","d","entregador",1)
  assign(store,"other","x","entregador",2)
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


test("transferência autorizada e entregador anterior perde acesso imediatamente",()=>{
 const store={state:seed(),team:{},customers:{}}
 const o=store.state.orders.find(o=>o.status===2)
 assign(store,"staff","a","atendimento")
 assign(store,"driver","d","entregador",1)
 assign(store,"other","x","entregador",2)
 const run=(user,action)=>act(store,user,"owner",{key:"transfer-test",...action})
 run("staff",{kind:"dispatch",ids:[o.id],driver:1})
 const transfer={kind:"transfer",id:o.id,fromDriver:1,fromTrip:o.trip,driver:2}
 assert.throws(()=>run("driver",transfer))
 assert.throws(()=>run("client",transfer))
 run("staff",transfer)
 assert.ok(!view(store,"driver","owner").state.orders.some(x=>x.id===o.id))
 assert.ok(view(store,"other","owner").state.orders.some(x=>x.id===o.id))
 assert.throws(()=>run("driver",{kind:"advance",id:o.id,from:3}))
 run("other",{kind:"advance",id:o.id,from:3})
 assert.equal(store.state.cash.filter(x=>x.key==="order"+o.id).length,1)
})
test("cardápio: categorias, cadastro, complemento em gramas, embalagem e receita congelada",()=>{
 const store={state:seed(),team:{},customers:{}}
 const run=(action,user="owner")=>act(store,user,"owner",{key:"abcdefgh",...action})
 const menu=()=>view(store,"owner","owner").state
 assert.throws(()=>run({kind:"menuCategory",name:"Bowls",version:0},"cliente"))
 run({kind:"menuCategory",name:"Bowls",version:0})
 assert.throws(()=>run({kind:"menuCategory",name:"bowls",version:1}))
 run({kind:"menuComplement",name:"Coco",stockIndex:null,version:1})
 const coco=menu().menuComplements.find(c=>c.name==="Coco")
 const product={kind:"editMenu",index:3,name:"Bowl tropical",desc:"Com banana e coco",category:"Bowls",price:2500,weightGrams:350,serves:2,packagingIndex:5,baseGrams:250,complements:[{id:"stock-1",grams:60},{id:coco.id,grams:30}],version:2}
 assert.throws(()=>run({...product,category:""}))
 assert.throws(()=>run({...product,packagingIndex:1}))
 assert.throws(()=>run({...product,complements:[{id:coco.id,grams:0}]}))
 assert.throws(()=>run({...product,weightGrams:20}))
 assert.throws(()=>run({...product,version:1}))
 run(product)
 assert.equal(menu().catalog.length,4)
 assert.equal(menu().catalog[3].serves,2)
 assert.deepEqual(menu().catalog[3].use,[250,60,0,0,0,1])
 assert.equal(view(store,"customer","owner").state.catalog[3].category,"Bowls")
 const receipt=run({kind:"create",key:"order123",person:0,method:0,channel:2,q:[0,0,0,1],menuVersion:3})
 const before=[...store.state.stock]
 run({...product,index:3,version:3,baseGrams:200})
 run({kind:"acceptOrder",id:receipt.id})
 run({kind:"advance",id:receipt.id,from:0})
 assert.deepEqual(store.state.stock,before.map((n,i)=>n-[250,60,0,0,0,1][i]))
 assert.equal(store.state.orders.find(o=>o.id===receipt.id).total,3000)
})

