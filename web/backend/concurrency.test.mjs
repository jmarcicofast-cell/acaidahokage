import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {seed} from "../../lib/logic.ts"

// Run the actual Edge Function handler against a simulated PostgREST
// compare-and-swap. Each read gets an independent snapshot, just as in production.
let handler, row, conflicts=0
globalThis.Deno={env:{get:()=>""},serve:fn=>{handler=fn}}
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
