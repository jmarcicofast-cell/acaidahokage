import test from 'node:test'
import assert from 'node:assert/strict'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {act,view} from '../web/backend/live/access.ts'
import {newPayment,guardProduction,guardProgress,mayStartPayment} from '../web/backend/live/production.ts'
import {checkoutBody,verifyProviderOrder,providerRequest,validWebhook} from '../web/backend/live/mercadopago.ts'
const now=Date.now()
function setup(){
 const s=seed(now)
 // Mimic validated cutover; there must be no synthetic orders in production.
 s.orders=[];s.cash=[];s.moves=[];s.closed=[];s.stock=s.stock.map(()=>100000);s.production=true
 const store={state:s,customers:{},team:{}}
 const base={key:'production-key1',kind:'create',channel:0,person:0,q:[1,0,0],method:0,paymentMode:'online',checkout:true}
 const make=(more={})=>{const a={...base,...more};const {id}=act(store,'customer','owner',a,{fee:500,version:1});return s.orders.find(o=>o.id===id)}
 return {s,store,base,make}
}
const remote=(o,more={})=>({id:'ORDABC1234567890',external_reference:o.payment.reference,total_amount:(o.total/100).toFixed(2),total_paid_amount:(o.total/100).toFixed(2),currency:'BRL',country_code:'BRA',status:'processed',status_detail:'accredited',last_updated_date:new Date(now).toISOString(),transactions:{payments:[{payment_method:{id:'pix',type:'bank_transfer'}}]},checkout_url:'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDABC1234567890',...more})
test('production requires validated checkout, enabled secrets and mode consistent with payment',()=>{
 const {store,base}=setup()
 assert.throws(()=>guardProduction(store,base,{},false),/configuração/)
 assert.throws(()=>guardProduction(store,{...base,checkout:false},{},true),/cardápio/)
 assert.throws(()=>guardProduction(store,{...base,channel:1},{},true),/cardápio/)
 assert.throws(()=>guardProduction(store,base,undefined,true),/cardápio/)
 assert.throws(()=>guardProduction(store,{...base,paymentMode:'cash_delivery'},{},true),/forma/)
 assert.doesNotThrow(()=>guardProduction(store,base,{},true))
})
test('real checkout preserves R$5 shipping and separates IDs and payment state',()=>{
 const {s,store,make}=setup(),o=make()
 assert.equal(o.deliveryFee,500)
 assert.match(o.key,/^hokage-real:0:/)
 assert.equal(o.payment.status,'awaiting')
 assert.equal(view(store,'customer','owner').state.production,true)
 assert.equal(view(store,'other','owner').state.orders.length,0)
 assert.throws(()=>mayStartPayment(o,true),/aceitar/)
 mutate(s,{kind:'acceptOrder',id:o.id,key:'accept-1234'},now)
 assert.throws(()=>mayStartPayment(o,false),/disponível/)
 assert.equal(mayStartPayment(o,true).id,o.id)
 assert.throws(()=>mutate(s,{kind:'advance',id:o.id,from:0,key:'advance-001'}),/confirmação/)
 const r=verifyProviderOrder(o,remote(o))
 o.payment=r.payment;o.method=r.method
 assert.equal(o.payment.status,'paid')
 assert.doesNotThrow(()=>mutate(s,{kind:'advance',id:o.id,from:0,key:'advance-001'}))
 assert.throws(()=>guardProgress(s,o,{kind:'cancel'}),/reembolse/)
})
test('cash or card on delivery must be explicitly acknowledged before closing sale',()=>{
 const {s,make}=setup(),o=make({method:2,paymentMode:'cash_delivery'})
 o.status=3
 assert.throws(()=>mutate(s,{kind:'advance',id:o.id,from:3,key:'advance-001'}),/recebeu/)
 mutate(s,{kind:'advance',id:o.id,from:3,key:'advance-001',paymentReceived:true})
 assert.equal(o.payment.status,'received')
 assert.equal(s.cash.length,1)
 assert.throws(()=>mutate(s,{kind:'advance',id:o.id,from:3,key:'advance-001',paymentReceived:true}))
 assert.equal(s.cash.length,1)
})
test('provider is authoritative: exact reference, amount, currency, status, and approved method',()=>{
 const o=setup().make()
 for(const mod of [{external_reference:'other'},{total_amount:'0.01'},{currency:'USD'},{country_code:'ARG'},{id:'ORDTSTABC12345'},{checkout_url:'https://mercadopago.com.br.evil.example/checkout/'}])
  assert.throws(()=>verifyProviderOrder(o,remote(o,mod)))
 for(const mod of [{total_paid_amount:'0.01'},{status_detail:'partially_refunded'},{transactions:{payments:[]}}])
  assert.equal(verifyProviderOrder(o,remote(o,mod)).payment.status,'review')
 assert.equal(verifyProviderOrder(o,remote(o,{status:'processing',status_detail:'in_process'})).payment.status,'pending')
 const ok=verifyProviderOrder(o,remote(o,{transactions:{payments:[{payment_method:{id:'visa',type:'credit_card'}}]}}))
 assert.equal(ok.payment.status,'paid');assert.equal(ok.method,1)
 o.payment=ok.payment
 assert.equal(verifyProviderOrder(o,remote(o,{status:'created',status_detail:'created'})).payment.status,'paid')
 assert.equal(verifyProviderOrder(o,remote(o,{status:'refunded',status_detail:'refunded'})).payment.status,'refunded')
})
test('payment request has fixed total, idempotency reference and secure redirect; no card data',async()=>{
 const o=setup().make(),body=checkoutBody(o,'buyer@example.test')
 assert.equal(body.total_amount,(o.total/100).toFixed(2))
 assert.equal(body.external_reference,o.payment.reference)
 let captured
 const result=await providerRequest('fake-unit-test-token','',body,o.payment.reference,async(url,params)=>{
  captured={url,params};return Response.json(remote(o))
 })
 assert.equal(result.id,'ORDABC1234567890')
 assert.equal(captured.params.headers['X-Idempotency-Key'],o.payment.reference)
 assert.equal(captured.url,'https://api.mercadopago.com/v1/orders')
 assert.equal(JSON.parse(captured.params.body).config.payment_method.max_installments,1)
})
test('webhook accepts authentic HMAC only',async()=>{
 const id='ORDABC1234567890',requestId='test-request',ts='1780000000',secret='unit-test'
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const sig=Buffer.from(await crypto.subtle.sign('HMAC',key,enc.encode('id:'+id.toLowerCase()+';request-id:'+requestId+';ts:'+ts+';'))).toString('hex')
 const req=new Request('https://example.test/?mp=1&data.id='+id,{headers:{'x-request-id':requestId,'x-signature':'ts='+ts+',v1='+sig}})
 assert.equal(await validWebhook(req,secret),id)
 assert.equal(await validWebhook(req,'bad-secret'),null)
})
