import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {seed} from "../web/backend/live/lib/logic.ts";
let handler,row;
const profile={nome:"Teste",whatsapp:"21900000000",rua:"Rua fictícia",numero:"100",complemento:"",bairro:"Bairro fictício",cidade:"Rio de Janeiro",uf:"RJ",cep:"20000000"};
const destination={name:"Teste",street:"Rua fictícia, 100",district:"Bairro fictício · Rio de Janeiro / RJ · CEP 20000000",phone:"21900000000"};
globalThis.Deno={env:{get:()=>""},serve:fn=>{handler=fn}};
globalThis.testDb={
 auth:{getUser:async token=>({data:{user:{id:token,email:token+"@example.test",email_confirmed_at:"yes"}}})},
 rpc:async()=>({data:profile}),
 from(table){assert.equal(table,"hokage_simulation");return {
  select(){return {eq(){return {single:async()=>({data:structuredClone(row)})}}}},
  update(next){return {eq(){return {eq(name,revision){return {select:async()=>{if(row.revision!==revision)return {data:[]};row={...row,...structuredClone(next)};return {data:[{revision:row.revision}]}}}}}}}}
 }}
};
registerHooks({resolve(specifier,context,next){if(specifier.startsWith("npm:@supabase/supabase-js"))return {url:"data:text/javascript,export const createClient=()=>globalThis.testDb",shortCircuit:true};return next(specifier,context)}});
await import("../web/backend/live/index.ts");
const post=async(user,action)=>{const r=await handler(new Request("https://unit.test/",{method:"POST",headers:{Authorization:"Bearer "+user},body:JSON.stringify({action})}));return {status:r.status,data:await r.json()}};
const config={kind:"couponSave",code:"HOKAGE10",version:0,type:"percent",value:10,minimum:0,starts:null,expires:null,limit:1,perCustomer:1,enabled:true};
const basket={kind:"create",key:"key-coupon-0001",checkout:true,channel:0,person:0,method:2,paymentMode:"cash_delivery",q:[1,0,0],cupNames:[["Teste"],[],[]],menuVersion:0,fulfillment:"pickup",quote:{version:4,fee:0,mode:"pickup"},destination};
test("actual handler protects management and never exposes the coupon catalog to a customer",async()=>{
 const state=seed();state.deliverySettings={version:4,enabled:true};row={owner_id:"owner",owner_email:"owner@example.test",revision:0,data:{state,team:{staff:{role:"atendimento"}},customers:{}}};
 assert.equal((await post("buyer",config)).status,409);
 assert.equal((await post("staff",config)).status,409);
 assert.equal(row.revision,0);
 const saved=await post("owner",config);assert.equal(saved.status,200);assert.equal(saved.data.state.couponBook.items[0].code,"HOKAGE10");
 const read=await post("buyer",undefined);assert.equal(read.status,200);assert.equal(read.data.state.couponBook,undefined);
 assert.equal(JSON.stringify(read.data).includes("HOKAGE10"),false)
});
test("actual handler validates server quote, rejects tampering without writes, atomically guards last use",async()=>{
 let r=row.revision;
 const quoteAction={...basket,kind:"couponQuote",code:"hokage10"};
 const a=await post("buyer",quoteAction),b=await post("buyer2",quoteAction);
 assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(row.revision,r);
 assert.equal(a.data.couponQuote.discount,169);
 assert.equal((await post("buyer",{...basket,coupon:{...a.data.couponQuote,discount:500}})).status,409);assert.equal(row.revision,r);
 const two=await Promise.all([post("buyer",{...basket,coupon:a.data.couponQuote}),post("buyer2",{...basket,key:"key-coupon-0002",coupon:b.data.couponQuote})]);
 assert.deepEqual(two.map(x=>x.status).sort(),[200,409]);
 assert.equal(row.revision,r+1);
 const saved=row.data.state.orders.find(o=>o.coupon);assert.equal(saved.total,1521);
 const retry=two[0].status===200?await post("buyer",{...basket,coupon:a.data.couponQuote}):await post("buyer2",{...basket,key:"key-coupon-0002",coupon:b.data.couponQuote});
 assert.equal(retry.status,200);assert.ok(retry.data.dup);
 assert.equal(row.data.state.orders.filter(o=>o.coupon).length,1)
});
