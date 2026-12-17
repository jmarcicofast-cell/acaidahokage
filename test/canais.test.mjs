import test from "node:test"
import assert from "node:assert/strict"
import {DatabaseSync} from "node:sqlite"
import {registerHooks} from "node:module"
import {readFileSync} from "node:fs"
// In-memory SQLite implements the small subset of the D1 API used by the app.
// Run with Node 24. No HTTP traffic, hosted storage or user data involved.
const sqlite=new DatabaseSync(':memory:')
sqlite.exec(readFileSync(new URL('../drizzle/0000_delivery.sql',import.meta.url),'utf8'))
const fakeWorker="data:text/javascript,export const env={}"
registerHooks({resolve(specifier,context,next){
 if(specifier==="cloudflare:workers")return {url:fakeWorker,shortCircuit:true}
 if(specifier.startsWith("@/lib/"))return {url:new URL("../"+specifier.slice(2)+".ts",import.meta.url).href,shortCircuit:true}
 if(specifier==="./logic")return {url:new URL("../lib/logic.ts",import.meta.url).href,shortCircuit:true}
 return next(specifier,context)
}})
const {env}=await import(fakeWorker)
env.DB={prepare(query){const stmt=sqlite.prepare(query);return {bind(...params){return {first:async()=>stmt.get(...params),run:async()=>({meta:stmt.run(...params)})}}}}}
const admin=await import("../app/api/painel/route.ts")
const shop=await import("../app/api/pedir/route.ts")
const agent=await import("../app/mcp/route.ts")
const req=(user,body)=>new Request("https://unit.test/",{method:body?"POST":"GET",headers:{"content-type":"application/json","x-hokage":"demo",...user?{"oai-authenticated-user-id":user}:{}},body:JSON.stringify(body)})
const order={kind:"create",person:3,q:[0,1,0],method:2,key:'simulado_001',channel:1}
const json=r=>r.then(response=>response.json())
test('O painel exige identidade e o link não permite alterar o caixa',async()=>{
 assert.equal((await admin.GET(req(null))).status,401)
 assert.equal((await shop.POST(req(null,order))).status,401)
 assert.equal((await shop.POST(req("demo",{kind:"cash",key:"test_123456",reason:0,value:1000,method:2}))).status,409)
})
test('Pedidos simultâneos do link passam pela mesma transação, sem expor o painel',async()=>{
 const [a,b]=await Promise.all([json(shop.POST(req("demo",order))),json(shop.POST(req("demo",order)))])
 assert.deepEqual(Object.keys(a).sort(),["dup","id"])
 assert.equal(a.id,b.id)
 assert.notEqual(a.dup,b.dup)
 const {state}=await json(admin.GET(req("demo")))
 assert.equal(state.orders.length,10)
 assert.equal(state.orders[0].channel,0)
 assert.equal((await json(admin.GET(req("outra")))).state.orders.length,9)
})
test('Ferramentas do agente consultam o cardápio e criam um pedido de teste uma só vez',async()=>{
 const call=(name,args)=>({jsonrpc:"2.0",method:"tools/call",id:1,params:{name,arguments:args}})
 const body=call("simular_pedido",{referencia:"simulado_001",perfil:0,pagamento:1,quantidades:[1,0,1]})
 assert.equal((await agent.POST(req(null,body))).status,401)
 const parse=async b=>JSON.parse((await json(agent.POST(req("demo",b)))).result.content[0].text)
 assert.equal((await parse(call("cardapio_teste",{}))).produtos.length,3)
 const first=await parse(body),retry=await parse(body)
 assert.equal(first.simulacao,true)
 assert.equal(retry.pedido,first.pedido)
 assert.equal(retry.repetido,true)
 const {state}=await json(admin.GET(req("demo")))
 assert.equal(state.orders[0].channel,2)
 assert.equal(state.orders.filter(o=>o.id===first.pedido).length,1)
})



test('Despachos concorrentes no mesmo pedido: só um vence; transferência concorrente também',async()=>{
 const owner="concorrencia"
 const read=()=>json(admin.GET(req(owner)))
 const post=(action)=>admin.POST(req(owner,{key:"concurrency-test",...action}))
 const {state}=await read()
 const [a,b]=state.orders.filter(o=>o.status===2)
 const race=await Promise.all([post({kind:"dispatch",ids:[a.id],driver:1}),post({kind:"dispatch",ids:[a.id],driver:2})])
 assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
 const current=(await read()).state.orders.find(o=>o.id===a.id)
 const free=current.driver===1?2:1
 const race2=await Promise.all([post({kind:"dispatch",ids:[b.id],driver:free}),post({kind:"transfer",id:a.id,fromDriver:current.driver,fromTrip:current.trip,driver:free})])
 assert.deepEqual(race2.map(r=>r.status).sort(),[200,409])
 const after=(await read()).state
 assert.equal(after.orders.filter(o=>o.status===3&&o.driver===free).length,1)
 assert.equal(after.orders.filter(o=>o.id===a.id).length,1)
})
