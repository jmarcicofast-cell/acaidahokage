import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {phoneBR,whatsappConfig,prepareNotice,sendNotice} from '../web/backend/whatsapp.ts'
const settings={HOKAGE_WHATSAPP_ENABLED:'true',WHATSAPP_GRAPH_VERSION:'v27.0',WHATSAPP_PHONE_NUMBER_ID:'123',WHATSAPP_ACCESS_TOKEN:'test-secret',WHATSAPP_ACCEPT_TEMPLATE:'pedido_aceito',WHATSAPP_REJECT_TEMPLATE:'pedido_recusado'}
const config=whatsappConfig(k=>settings[k])
const order=(status='accepted')=>({id:100,decision:{status,...(status==='rejected'?{reason:'  Produto\n indisponível  '}: {})}})
const store=(o,opt=true)=>({state:{orders:[o]},destinations:{100:{phone:'(21) 99999-0000'}},whatsappOptIns:opt?{100:true}:{}})
test('copies match and config stays off by default; contact must be Brazilian',()=>{
 assert.equal(readFileSync(new URL('../web/backend/whatsapp.ts',import.meta.url),'utf8'),readFileSync(new URL('../web/backend/live/whatsapp.ts',import.meta.url),'utf8'))
 assert.equal(whatsappConfig(k=>k==='HOKAGE_WHATSAPP_ENABLED'?'false':settings[k]),null)
 assert.equal(whatsappConfig(k=>k==='WHATSAPP_ACCEPT_TEMPLATE'?undefined:settings[k]),null)
 assert.equal(phoneBR('(21) 99999-0000'),'5521999990000')
 assert.equal(phoneBR('5521999990000'),'5521999990000')
 assert.equal(phoneBR('123'),null)
})
test('a committed notification can be claimed only once; consent and config required',()=>{
 const o=order(),s=store(o,false)
 assert.equal(prepareNotice(s,100,config),null)
 assert.equal(o.whatsapp.status,'no_consent')
 const b=order(),t=store(b)
 assert.equal(prepareNotice(t,100,null),null)
 assert.equal(b.whatsapp.status,'not_configured')
 const job=prepareNotice(t,100,config,true,1000)
 assert.equal(job.phone,'5521999990000')
 assert.equal(b.whatsapp.status,'sending')
 assert.equal(prepareNotice(t,100,config,true),null)
 for(const status of ['submitted','uncertain']){
  b.whatsapp.status=status
  assert.equal(prepareNotice(t,100,config,true),null)
 }
 b.whatsapp.status='failed'
 assert.ok(prepareNotice(t,100,config,true))
})
test('accepted and rejected notifications use approved templates with order number and reason',async()=>{
 for(const status of ['accepted','rejected']){
  const job=prepareNotice(store(order(status)),100,config)
  const result=await sendNotice(config,job,async(url,req)=>{
   assert.equal(url,'https://graph.facebook.com/v27.0/123/messages')
   assert.equal(req.headers.Authorization,'Bearer test-secret')
   const b=JSON.parse(req.body)
   assert.equal(b.to,'5521999990000')
   assert.equal(b.template.name,status==='accepted'?'pedido_aceito':'pedido_recusado')
   assert.equal(b.template.language.code,'pt_BR')
   assert.deepEqual(b.template.components[0].parameters.map(p=>p.text),status==='accepted'?['100']:['100','Produto indisponível'])
   return new Response(JSON.stringify({messages:[{id:'mock-id'}]}),{status:200})
  })
  assert.equal(result,'submitted')
 }
})
test('explicit API rejection vs ambiguous failures: no false success',async()=>{
 const job=prepareNotice(store(order()),100,config)
 assert.equal(await sendNotice(config,job,async()=>new Response('{}',{status:400})),'failed')
 assert.equal(await sendNotice(config,job,async()=>new Response('{}',{status:500})),'uncertain')
 assert.equal(await sendNotice(config,job,async()=>new Response('{}',{status:200})),'uncertain')
 assert.equal(await sendNotice(config,job,async()=>{throw Error('network')}),'uncertain')
})
