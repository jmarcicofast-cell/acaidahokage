import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {items} from "../../lib/menu.ts"
import {seed} from "../../lib/logic.ts"

// Run the actual Edge Function handler against a simulated PostgREST
// compare-and-swap. Each read gets an independent snapshot, just as in production.
let handler, row, conflicts=0
globalThis.Deno={env:{get:name=>name==="HOKAGE_REAL_DELIVERY"?JSON.stringify({enabled:true,shopAddress:"Rua de teste, 100",zones:[{name:"Fixture",cepPrefixes:["12345"],fee:700}],methods:[2]}):""},serve:fn=>{handler=fn}}
globalThis.testDb={
 auth:{getUser:async token=>({data:{user:{id:token,email:token+"@example.test",email_confirmed_at:"yes"}}})},
 from(table){
  assert.equal(table,"hokage_simulation")
  return {
   select(){return {eq(){return {single:async()=>({data:structuredClone(row)})}}}},
   update(next){return {eq(){return {eq(name,revision){return {select:async()=>{
    assert.equal(name,"revision")
    if(row.revision!==revision){conflicts++;return {data:[]}}
    row={...row,...structuredClone(next)}
    return {data:[{revision:row.revision}]}
   }}}}}}}
  }
 }
}
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith("npm:@supabase/supabase-js"))return {url:"data:text/javascript,export const createClient=()=>globalThis.testDb",shortCircuit:true}
 return next(specifier,context)
}})
await import("./index.ts")

test("Edge Function: duas atribuições concorrentes não duplicam pedido ou motorista",async()=>{
 const state=seed()
 row={owner_id:"owner",owner_email:"owner@example.test",revision:0,data:{state,team:{staff:{role:"atendimento",email:"staff@example.test"}},customers:{}}}
 const [a,b]=state.orders.filter(o=>o.status===2)
 const post=(user,action)=>handler(new Request("https://unit.test/",{method:"POST",headers:{Authorization:"Bearer "+user},body:JSON.stringify({action:{key:"test-concurrent",...action}})}))
 const first=await Promise.all([post("owner",{kind:"dispatch",ids:[a.id],driver:1}),post("staff",{kind:"dispatch",ids:[a.id],driver:2})])
 assert.deepEqual(first.map(r=>r.status).sort(),[200,409])
 const current=row.data.state.orders.find(o=>o.id===a.id)
 const free=current.driver===1?2:1
 const second=await Promise.all([post("owner",{kind:"advance",id:b.id,from:2,driver:free}),post("staff",{kind:"transfer",id:a.id,fromDriver:current.driver,fromTrip:current.trip,driver:free})])
 assert.deepEqual(second.map(r=>r.status).sort(),[200,409])
 assert.equal(row.data.state.orders.filter(o=>o.status===3&&o.driver===free).length,1)
 assert.equal(row.revision,2)
 assert.equal(conflicts,2)
})



test("HTTP: duas retentativas simultâneas de checkout real são uma única venda potencial",async()=>{
 const state={orders:[],cash:[],moves:[],stock:[10000,10000,10000,10000,10000,100],next:1,trip:0,closed:[],catalog:structuredClone(items)}
 row={owner_id:"owner",owner_email:"owner@example.test",revision:0,data:{state,team:{},customers:{}}}
 const action={kind:"realCheckout",key:"concurrent-real-1234",address:{name:"Pessoa Teste",phone:"21999999999",cep:"12345678",street:"Rua Teste",number:"10",district:"Bairro Teste",city:"Cidade Teste",state:"RJ"},q:[1,0,0],method:2,menuVersion:0,expectedTotal:items[0].price+700}
 const post=(user,action)=>handler(new Request("https://unit.test/",{method:"POST",headers:user?{Authorization:"Bearer "+user}:{},body:JSON.stringify({action})}))
 assert.equal((await post(null,action)).status,401)
 const replies=await Promise.all([post("alice",action),post("alice",action)])
 assert.deepEqual(replies.map(r=>r.status),[200,200])
 const data=await Promise.all(replies.map(r=>r.json()))
 assert.equal(data[0].id,data[1].id)
 assert.equal(row.data.state.orders.length,1)
 assert.equal(row.data.state.moves.length,1)
 assert.deepEqual((await (await post("bob")).json()).state.orders,[])
 assert.equal((await post("bob",{kind:"cancel",key:"bad-cancel-123",id:1,from:0})).status,409)
})
