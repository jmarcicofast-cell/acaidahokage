// node --test test.mjs (Node 24). Nenhuma chamada de rede.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {createHmac} from 'node:crypto'
import {items} from './menu.ts'
const source=readFileSync(new URL('./index.ts',import.meta.url),'utf8').replace(/^import .*$/gm,'')
const config={WA_APP_SECRET:'test',WA_PHONE_ID:'42',WA_TOKEN:'test',WA_GRAPH_VERSION:'v25.0',WA_ACTIVE:'true',WA_MENU_URL:'https://example.org/?cardapio'}
let handler,rows=[],sent=[],user='owner',calls=0
const db={
 auth:{getUser:async()=>({data:{user:{id:user,email_confirmed_at:'yes'}}})},
 rpc(name){calls++;assert.equal(name,'hokage_wa_review_profiles');return {data:[{message_id:'5',delivery:'Rua fictícia'}]}},
 from(table){
  if(table==='hokage_simulation')return {select(){return this},eq(){return this},single(){return {data:{owner_id:'owner',data:{state:{catalog:items}}}}}}
  let selected=rows.slice().reverse(),patch
  return {
   insert(row){if(rows.some(x=>x.id===row.id))return {error:{code:'23505'}};rows.push(row);return {}},
   update(data){patch=data;return this},
   eq(k,v){selected=selected.filter(x=>(k==='cart->>step'?x.cart?.step:x[k])===v);if(patch)selected.forEach(x=>Object.assign(x,patch));return this},
   neq(k,v){selected=selected.filter(x=>x[k]!==v);return this},
   select(){return this},order(){return this},limit(n){return {data:structuredClone(selected.slice(0,n))}},
   delete(){return this},lt(){return {}}
  }
 }
}
const chat=Function('items','createClient','Deno','fetch',stripTypeScriptTypes(source)+';return chat')(items,()=>db,{env:{get:k=>config[k]},serve:f=>handler=f},async(url,r)=>{sent.push(JSON.parse(r.body).text.body);return {ok:true}})
test('confirmação explícita, preço, validade e fluxo sem consulta',async()=>{
 let c
 const ask=async t=>(c=(await chat(t,items,1,c,'https://example.org')).cart)
 await ask('MENU');await ask('2x 1');assert.match(c.summary,/33,80/)
 await ask('CONFIRMAR CADASTRO 12345678');assert.equal(c.step,'items')
 await ask('FINALIZAR');await ask('Pix')
 assert.equal((await chat('confirmar cadastro 12345678',items,2,c,'')).cart,null)
 await ask('CONFIRMAR');assert.equal(c.step,'review');assert.equal(c.profileCep,undefined)
})
test('webhook assinado, reenvio, revisão restrita e privacidade',async()=>{
 const request=(obj,sign=true)=>{
  const body=JSON.stringify(obj)
  const headers=sign?{'x-hub-signature-256':'sha256='+createHmac('sha256','test').update(body).digest('hex')}:{authorization:'Bearer test'}
  return handler(new Request('https://example.org',{method:'POST',headers,body}))
 }
 const send=(id,body)=>request({entry:[{changes:[{value:{metadata:{phone_number_id:'42'},messages:[{id,from:'5521999990000',timestamp:Date.now()/1000,text:{body}}]}}]}]})
 for(const [i,q] of ['menu','1','finalizar','pix','confirmar cadastro 12345-678','confirmar'].entries())assert.equal((await send(String(Math.min(i+1,5)),q)).status,200)
 assert.equal(sent.length,5);assert.equal(rows[4].cart.profileCep,'12345678')
 assert.doesNotMatch(sent.join(' '),/12345|Rua fictícia/)
 user='cliente';assert.equal((await request({},false)).status,403);assert.equal(calls,0)
 user='owner';const result=await (await request({},false)).json()
 assert.match(result.reviews[0].cart.summary,/Rua fictícia/);assert.equal(result.reviews[0].cart.profileCep,undefined)
})
