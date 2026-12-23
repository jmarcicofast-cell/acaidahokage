import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {seed} from "../web/backend/live/lib/logic.ts"
let handler,row
const profile={nome:"Cliente teste",whatsapp:"21900000000",rua:"Rua fictícia",numero:"100",complemento:"",bairro:"Bairro fictício",cidade:"Rio de Janeiro",uf:"RJ",cep:"20000000"}
globalThis.Deno={env:{get:()=>""},serve:fn=>{handler=fn}}
globalThis.testDb={
 auth:{getUser:async token=>({data:{user:{id:token,email:token+"@example.test",email_confirmed_at:"yes"}}})},
 rpc:async name=>{assert.equal(name,"hokage_profile");return {data:profile}},
 from(table){
  assert.equal(table,"hokage_simulation")
  return {
   select(){return {eq(){return {single:async()=>({data:structuredClone(row)})}}}},
   update(next){return {eq(){return {eq(name,revision){return {select:async()=>{
    assert.equal(name,"revision");if(row.revision!==revision)return {data:[]}
    row={...row,...structuredClone(next)};return {data:[{revision:row.revision}]}
   }}}}}}}
  }
 }
}
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith("npm:@supabase/supabase-js"))return {url:"data:text/javascript,export const createClient=()=>globalThis.testDb",shortCircuit:true}
 return next(specifier,context)
}})
await import("../web/backend/live/index.ts")
test("checkout pickup quote is verified by deployed edge handler and saved with zero shipping",async()=>{
 const state=seed();state.deliverySettings={version:4,enabled:true}
 row={owner_id:"owner",owner_email:"owner@example.test",revision:0,data:{state,team:{},customers:{}}}
 const post=(user,action)=>handler(new Request("https://unit.test/",{method:"POST",headers:{Authorization:"Bearer "+user},body:JSON.stringify({action})}))
 const q=await post("buyer",{kind:"deliveryQuote",fulfillment:"pickup"})
 assert.equal(q.status,200)
 const {quote}=await q.json()
 assert.deepEqual(quote,{version:4,fee:0,mode:"pickup"})
 const action={kind:"create",checkout:true,key:"pickup-key-111",person:0,channel:0,method:2,q:[1,0,0],cupNames:[["Teste"],[],[]],fulfillment:"pickup",quote,destination:{name:profile.nome,street:"Rua fictícia, 100",district:"Bairro fictício · Rio de Janeiro / RJ · CEP 20000000",phone:profile.whatsapp}}
 assert.equal((await post("buyer",{...action,fulfillment:"store"})).status,409)
 const first=await post("buyer",action)
 assert.equal(first.status,200)
 const {id}=await first.json()
 const o=row.data.state.orders.find(o=>o.id===id)
 assert.equal(o.delivery,"pickup");assert.equal(o.deliveryFee,0)
 assert.equal(row.data.customers[id],"buyer")
 assert.equal((await post("buyer",{kind:"pickupComplete",id,from:2,key:"pickup-test"})).status,409)
})
