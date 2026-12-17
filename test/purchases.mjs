import assert from "node:assert/strict"
import {act,view} from "../web/backend/access.ts"
import {ingredients} from "../lib/menu.ts"
import {purchaseTools} from "../app/purchases.js"
const state={moves:[],stock:ingredients.map((i,n)=>n<2?i[2]:i[2]+1),orders:[]}
const store={state,customers:{},team:{s:{role:"estoque"},cash:{role:"caixa"}}}
let n=0,tab=0
const mock={createElement:(type,props,...children)=>({type,props,children}),useState:v=>[n++===0?tab:v,()=>{}]}
const {model,compare,Purchases}=purchaseTools(mock,ingredients,x=>String(x),null)
function render(){for(tab=0;tab<6;tab++){n=0;assert.ok(Purchases({state}))}}
let serial=0
const run=(op,index,fields={})=>act(store,"s","owner",{kind:"buy",op,index,version:state.buying?.version??0,key:"purchase_"+serial++,...fields})
const base={supplier:"Fornecedor A",brand:"Marca X",price:1000,extra:300,pack:1000}
render()
assert.equal(model(state).list.length,2)
assert.equal(model(state).list[0].need,3000)
assert.throws(()=>act(store,"cash","owner",{kind:"buy",op:"quote",index:0,key:"a1234567",version:0,...base}))
run("plan",0,{qty:2500})
run("quote",0,base)
run("quote",0,{...base,supplier:"B",price:1550,pack:1500,extra:0})
run("quote",1,{...base,supplier:"fornecedor a"})
const list=model(state).list
assert.equal(list[0].offers[0].total,3100)
assert.equal(compare(list)[0].total,4600)
assert.equal(compare(list)[0].base,4400)
assert.equal(compare(list)[0].lines.length,2)
assert.equal(view(store,"cash","owner").state.buying,undefined)
assert.equal(view(store,"client","owner").state.buying,undefined)
assert.equal(view(store,"s","owner").state.buying.offers.length,3)
render()
run("order",0,{id:list[0].offers[1].id,qty:2500})
run("quote",0,{...base,price:1400})
assert.equal(state.buying.cards[0].offer.price,1000)
render()
const v=state.buying.version
const receipt={...base,version:v,count:3,key:"receipt_123"}
run("receive",0,receipt)
assert.equal(state.stock[0],6000)
assert.equal(state.buying.receipts[0].total,3300)
assert.equal(run("receive",0,receipt).dup,true)
assert.throws(()=>run("receive",0,{...receipt,key:"other_1234"}))
assert.equal(state.stock[0],6000)
assert.equal(model(state).rows[0].last.total,3300)
assert.equal(model(state).list.length,1)
assert.throws(()=>run("quote",0,{...base,price:-3}))
run("receive",1,{...base,count:2})
assert.equal(model(state).list.length,0)
render()
console.log("OK: minimum, cards, comparison, receipt, duplicate, conflict, roles, six views")
