import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {seed} from "../../lib/logic.ts"

// Run the actual Edge Function handler against a simulated PostgREST
// compare-and-swap. Each read gets an independent snapshot, just as in production.
let handler, row, conflicts=0
const settings={}
globalThis.Deno={env:{get:key=>settings[key]??""},serve:fn=>{handler=fn}}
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
const baseHandler=handler
await import("./live/index.ts")
const liveHandler=handler
handler=baseHandler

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


for(const [label,endpoint] of [["base",baseHandler],["live",liveHandler]])test(`${label}: a decisão concorrente fica no site e nunca envia WhatsApp`,async t=>{
 Object.assign(settings,{HOKAGE_WHATSAPP_ENABLED:"true",WHATSAPP_GRAPH_VERSION:"v27.0",WHATSAPP_PHONE_NUMBER_ID:"123",WHATSAPP_ACCESS_TOKEN:"fake",WHATSAPP_ACCEPT_TEMPLATE:"pedido_aceito",WHATSAPP_REJECT_TEMPLATE:"pedido_recusado"})
 const state=seed(),o=state.orders.find(o=>o.status===0)
 row={owner_id:"owner",owner_email:"owner@example.test",revision:0,data:{state,team:{staff:{role:"atendimento",email:"staff@example.test"}},customers:{[o.id]:"customer"},destinations:{[o.id]:{name:"Cliente de teste",phone:"21999990000"}},whatsappOptIns:{[o.id]:true}}}
 let sent=0
 const original=globalThis.fetch
 globalThis.fetch=async()=>{sent++;throw new Error("Unexpected outbound request")}
 t.after(()=>{globalThis.fetch=original;for(const k of Object.keys(settings))delete settings[k]})
 const post=(user,action)=>endpoint(new Request("https://unit.test/",{method:"POST",headers:{Authorization:"Bearer "+user},body:JSON.stringify({action:action?{key:"test-notification",...action}:undefined})}))
 const responses=await Promise.all([post("owner",{kind:"acceptOrder",id:o.id}),post("staff",{kind:"acceptOrder",id:o.id})])
 assert.deepEqual(responses.map(r=>r.status),[200,200])
 assert.equal(sent,0)
 assert.equal(row.data.state.orders.find(x=>x.id===o.id).decision.status,"accepted")
 const customer=await (await post("customer",undefined)).json()
 assert.equal(customer.state.orders.find(x=>x.id===o.id).decision.status,"accepted")
 assert.equal((await post("staff",{kind:"rejectOrder",id:o.id,reason:"Teste"})).status,409)
 assert.equal((await post("customer",{kind:"retryWhatsApp",id:o.id})).status,409)
 assert.equal((await post("staff",{kind:"retryWhatsApp",id:o.id})).status,409)
 const rejected=state.orders.find(x=>x.status===0&&x.id!==o.id)
 if(rejected){
  row.data.customers[rejected.id]="customer"
  row.data.whatsappOptIns[rejected.id]=true
  assert.equal((await post("staff",{kind:"rejectOrder",key:"reject-website",id:rejected.id,reason:"Produto indisponível"})).status,200)
  const own=await (await post("customer",undefined)).json()
  assert.match(own.state.orders.find(x=>x.id===rejected.id).decision.message,/Produto indisponível/)
 }
 assert.equal(sent,0)
})
