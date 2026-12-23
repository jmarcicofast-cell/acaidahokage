import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {stripTypeScriptTypes} from 'node:module'
import {seed} from '../web/backend/crm/runtime/lib/logic.ts'
const owner='72111854-22d3-44a0-94e7-4db6992f5e61',client='72111854-22d3-44a0-94e7-4db6992f5e62',courier='72111854-22d3-44a0-94e7-4db6992f5e63'
const fakePerson={nome:'Cliente fictício',whatsapp:'21999999999',rua:'Teste',numero:'1',bairro:'Teste',cidade:'Rio de Janeiro',uf:'RJ',cep:'21340000'}
test('rotas Edge: CRUD, autenticação, pedido manual idempotente, rastreio e clube público escopado',async()=>{
 const state=seed();state.orders=[];state.deliverySettings={enabled:true,version:1};state.next=101
 let data={data:{state,customers:{},team:{[courier]:{role:'entregador'}},destinations:{}},owner_id:owner,owner_email:'owner@example.test',revision:1},handler
 const users={owner:{id:owner,email:'owner@example.test',email_confirmed_at:'confirmed'},client:{id:client,email:'client@example.test',email_confirmed_at:'confirmed'},courier:{id:courier,email:'courier@example.test',email_confirmed_at:'confirmed'}}
 const db={auth:{getUser:async token=>({data:{user:users[token]??null}}),admin:{getUserById:async id=>({data:{user:Object.values(users).find(u=>u.id===id)}})}},from(table){
  let update=null,filters={}
  const q={select(){return q},eq(key,val){filters[key]=val;return q},update(v){update=v;return q},range(){return q},single:async()=>({data:structuredClone(data),error:null}),maybeSingle:async()=>({data:null,error:null}),then(resolve,reject){
   try{
    let result
    if(table==='hokage_profiles')result={data:[],error:null}
    else if(update&&filters.revision===data.revision){data={...data,...structuredClone(update)};result={data:[{revision:data.revision}],error:null}}
    else result={data:[],error:null}
    resolve(result)
   }catch(e){reject(e)}
  }};return q
 }}
 globalThis.__crmFakeDb=db
 globalThis.Deno={env:{get:()=>''},serve:fn=>handler=fn}
 const root=new URL('../web/backend/crm/',import.meta.url)
 let code=await readFile(new URL('index.ts',root),'utf8')
 code=code.replace('import {createClient} from "npm:@supabase/supabase-js@2.120.1"','const createClient=()=>globalThis.__crmFakeDb')
 code=code.replace(/from "(\.\/[^"]+)"/g,(_,p)=>'from '+JSON.stringify(new URL(p,root).href))
 try{
  await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(code)).toString('base64'))
  const call=async (body,token)=>{const r=await handler(new Request('https://example.test',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}));return {status:r.status,data:await r.json()}}
  assert.equal((await call({kind:'list'})).status,401)
  assert.equal((await call({kind:'list'},'client')).status,403)
  assert.equal((await call({kind:'customerSave',customer:fakePerson},'courier')).status,403)
  const created=await call({kind:'customerSave',customer:fakePerson},'owner');assert.equal(created.status,200)
  const customer='manual:'+created.data.customer.id
  assert.equal((await call({kind:'customerSave',customer:fakePerson},'owner')).status,409)
  const quote=(await call({kind:'quote'},'owner')).data.quote
  const request={kind:'create',customer,key:crypto.randomUUID(),quote,basket:{q:[1,0,0],sizes:[[],[],[]],choices:[[],[],[]],cupNames:[['Ninja'],[],[]],method:2,menuVersion:0}}
  // Default seed has no size structure; omit selections where the legacy catalog has no groups.
  delete request.basket.sizes;delete request.basket.choices
  const first=await call(request,'owner');assert.equal(first.status,200,JSON.stringify(first.data));assert.equal(data.data.state.orders.length,1)
  const order=first.data.id
  assert.equal(data.data.destinations[order].name,fakePerson.nome)
  assert.equal(data.data.customers[order],undefined)
  assert.equal((await call(request,'owner')).data.dup,true)
  assert.equal(data.data.state.orders.length,1)
  assert.equal((await call({kind:'trackingIssue',order},'client')).status,403)
  const tracking=await call({kind:'trackingIssue',order},'owner');assert.equal(tracking.status,200)
  const publicTrack=await call({kind:'track',token:tracking.data.token})
  assert.equal(publicTrack.status,200);assert.deepEqual(Object.keys(publicTrack.data).sort(),['delivery','id','location','stage','status','updated'])
  assert.equal(publicTrack.data.id,order)
  assert.equal((await call({kind:'track',token:'a'.repeat(64)})).status,404)
  data.data.state.orders[0].status=4
  const club=await call({kind:'clubIssue',customer},'owner')
  assert.equal(club.status,200)
  assert.equal((await call({kind:'clubPublic',token:club.data.token})).data.club.orders,1)
  assert.equal((await call({kind:'self'},'client')).data.club.orders,0)
  assert.equal((await call({kind:'clubPublic',token:tracking.data.token})).status,404)
  const unlinked=await call({kind:'trackingRevoke',order},'owner');assert.equal(unlinked.status,200)
  assert.equal((await call({kind:'track',token:tracking.data.token})).status,404)
 }finally{delete globalThis.Deno;delete globalThis.__crmFakeDb}
})
