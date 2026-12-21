import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {manageCoupon,couponView,calculateQuote,checkoutQuote,checkoutOrder} from '../web/backend/live/checkout.ts'
import {testConfig,createTestPayment,readTestPayment} from '../web/backend/live/mercadopago-test.ts'
const uid='12345678-1234-4234-8234-123456789abc',owner='9abcdef0-1234-4234-8234-abcdef012345',other='77777777-7777-4777-8777-777777777777'
const now=Date.UTC(2026,11,21,20)
const mk=()=>{const state=seed(now);state.stock=state.stock.map(()=>1000000);return {state,team:{},customers:{}}}
const add=(s,code,type,value=0,more={})=>manageCoupon(s,owner,owner,{kind:'couponAdmin',key:'admin-123456',op:'create',code,type,value,...more},now)
const basket={kind:'create',key:'abc12345',checkout:true,checkoutVersion:1,person:0,method:0,q:[1,0,0],cupNames:[['Cliente'],[],[]],menuVersion:0,coupon:'HOKAGE10'}
test('Admin manages coupons; customer cannot enumerate or modify them',()=>{
 const s=mk()
 add(s,'hokage10','percent',10)
 add(s,'CINCO','fixed',500)
 add(s,'GRATIS','shipping')
 assert.equal(couponView(s,uid,owner),undefined)
 assert.equal(couponView(s,owner,owner).length,3)
 assert.throws(()=>manageCoupon(s,uid,owner,{op:'toggle',code:'GRATIS',active:false}),/gestão/)
 assert.throws(()=>add(s,'hokage10','percent',20),/já existe/)
 assert.throws(()=>add(s,'ERRADO','percent',101),/desconto/)
 manageCoupon(s,owner,owner,{op:'toggle',code:'CINCO',active:false})
 assert.throws(()=>calculateQuote(s,2000,500,'CINCO',now),/inativo/)
})
test('Percent, BRL, free shipping and coupon cap are computed in cents on server',()=>{
 const s=mk()
 add(s,'HOKAGE10','percent',10)
 add(s,'FIVER','fixed',500)
 add(s,'SHIP','shipping')
 add(s,'BIG','fixed',3000)
 assert.deepEqual(calculateQuote(s,1999,500,'hokage10',now),{subtotal:1999,deliveryFee:500,productDiscount:199,deliveryDiscount:0,total:2300,coupon:'HOKAGE10'})
 assert.equal(calculateQuote(s,1999,500,'FIVER',now).total,1999)
 assert.equal(calculateQuote(s,1999,500,'SHIP',now).total,1999)
 assert.equal(calculateQuote(s,1999,500,'BIG',now).total,500)
 assert.equal(calculateQuote(s,1999,500,'',now).total,2499)
})
test('Minimum, date and use limit enforced',()=>{
 const s=mk()
 add(s,'LIMITED','percent',10,{minimum:2000,maxUses:1,expiresAt:now+10000})
 assert.throws(()=>calculateQuote(s,1999,500,'LIMITED',now),/mínimo/)
 assert.throws(()=>calculateQuote(s,2000,500,'LIMITED',now+10000),/expirado/)
 assert.equal(calculateQuote(s,2000,500,'LIMITED',now).total,2300)
 s.coupons[0].used=1
 assert.throws(()=>calculateQuote(s,2000,500,'LIMITED',now),/Limite/)
})
test('Coupon is applied to the order only after current server quote matches; no duplicate consumption',()=>{
 const s=mk();add(s,'HOKAGE10','percent',10,{maxUses:1})
 const before=structuredClone(s)
 const quote=checkoutQuote(s,uid,owner,basket,now)
 assert.equal(quote.subtotal,1690)
 assert.equal(quote.productDiscount,169)
 assert.equal(quote.total,2021)
 assert.deepEqual(s,before)
 assert.throws(()=>checkoutOrder(s,uid,owner,{...basket,expectedTotal:1},now),/valor/)
 assert.deepEqual(s,before)
 const r=checkoutOrder(s,uid,owner,{...basket,expectedTotal:quote.total},now)
 const order=s.state.orders.find(x=>x.id===r.id)
 assert.equal(order.total,2021);assert.equal(order.coupon,'HOKAGE10')
 assert.equal(s.coupons[0].used,1)
 assert.equal(s.customers[r.id],uid)
 const after=structuredClone(s)
 assert.equal(checkoutOrder(s,uid,owner,{...basket,expectedTotal:quote.total},now).dup,true)
 assert.deepEqual(s,after)
 assert.throws(()=>checkoutQuote(s,other,owner,basket,now),/Limite/)
})
test('Discounted value reaches the simulation cash ledger and freight is separated',()=>{
 const s=mk();add(s,'SHIP','shipping')
 const a={...basket,coupon:'SHIP',key:'abc56789'}
 const q=checkoutQuote(s,uid,owner,a,now)
 assert.equal(q.total,1690);assert.equal(q.deliveryDiscount,500)
 const {id}=checkoutOrder(s,uid,owner,{...a,expectedTotal:q.total},now)
 for(const from of [0,1])mutate(s.state,{kind:'advance',key:'step-12345',id,from},now)
 // pick an unassigned driver and complete the order
 const driver=[0,1,2].find(d=>!s.state.orders.some(o=>o.status<4&&o.driver===d))
 assert.notEqual(driver,undefined)
 mutate(s.state,{kind:'dispatch',key:'dispatch-12345',ids:[id],driver},now)
 mutate(s.state,{kind:'advance',key:'finish-12345',id,from:3},now)
 assert.equal(s.state.cash.find(x=>x.key==='order'+id).value,1690)
})
test('Payment gateway is inaccessible without explicit test flag, tester and BOTH secret keys',()=>{
 const e={HOKAGE_MP_SANDBOX:'enabled',HOKAGE_MP_TESTER_UID:uid,MP_TEST_PUBLIC_KEY:'test-public-key-xxxxxxxxxxx',MP_TEST_ACCESS_TOKEN:'test-private-token-xxxxxxx'}
 const env=k=>e[k]
 assert.equal(testConfig(env,other),null)
 assert.equal(testConfig(k=>k==='HOKAGE_MP_SANDBOX'?'disabled':e[k],uid),null)
 assert.equal(testConfig(k=>k==='MP_TEST_ACCESS_TOKEN'?undefined:e[k],uid),null)
 assert.ok(testConfig(env,uid))
})
const config={accessToken:'PRIVATE_TEST_ONLY',publicKey:'PUBLIC_TEST_ONLY'}
const user={id:uid,email:'tester@example.invalid'}
const key='11111111-2222-4333-8444-555555555555'
const quote={subtotal:2000,deliveryFee:500,productDiscount:200,deliveryDiscount:0,total:2300,coupon:'HOKAGE10'}
const result=(over={})=>({id:123456,live_mode:false,status:'pending',currency_id:'BRL',transaction_amount:23,external_reference:'hokage-test:'+uid+':'+key,point_of_interaction:{transaction_data:{qr_code:'PIX-TEST',qr_code_base64:'YWJj'}},...over})
test('MP Pix request uses calculated amount, own email and stable idempotency; QR/status are sanitized',async()=>{
 const sent=[]
 const mock=async(url,options)=>{sent.push({url,options,body:JSON.parse(options.body)});return Response.json(result())}
 const input={key,expectedTotal:2300,method:0,formData:{payment_method_id:'pix',transaction_amount:0.01,payer:{email:'forged@other.invalid'}}}
 const p=await createTestPayment(config,user,quote,input,mock)
 await createTestPayment(config,user,quote,input,mock)
 assert.equal(sent[0].body.transaction_amount,23)
 assert.equal(sent[0].body.payer.email,user.email)
 assert.equal(sent[0].options.headers['X-Idempotency-Key'],sent[1].options.headers['X-Idempotency-Key'])
 assert.equal(p.test,true);assert.equal(p.qrCode,'PIX-TEST');assert.equal(p.status,'pending')
 assert.ok(!('accessToken' in p))
})
test('MP blocks changed total, invalid card or Pix mismatch, and refuses live-mode results',async()=>{
 const mock=async()=>Response.json(result({live_mode:true}))
 await assert.rejects(()=>createTestPayment(config,user,quote,{key,expectedTotal:2300,method:0,formData:{payment_method_id:'pix'}},mock),/ambiente de teste/)
 let called=false
 const noAPI=async()=>{called=true;throw Error('unexpected')}
 await assert.rejects(()=>createTestPayment(config,user,quote,{key,expectedTotal:1,method:0,formData:{payment_method_id:'pix'}},noAPI),/total mudou/)
 await assert.rejects(()=>createTestPayment(config,user,quote,{key,expectedTotal:2300,method:1,formData:{payment_method_id:'visa',token:'short',installments:1}},noAPI),/Token/)
 await assert.rejects(()=>createTestPayment(config,user,quote,{key,expectedTotal:2300,method:0,formData:{payment_method_id:'visa'}},noAPI),/Pix/)
 assert.equal(called,false)
})
test('MP card submits token, not raw card fields; status ownership is checked',async()=>{
 let sent
 const mock=async(url,options)=>{sent=JSON.parse(options.body);return Response.json(result({status:'approved'}))}
 const p=await createTestPayment(config,user,quote,{key,expectedTotal:2300,method:1,formData:{payment_method_id:'visa',token:'token-generated-by-brick',installments:1,issuer_id:123,card_number:'NOT-SENT',cvv:'NOT-SENT'}},mock)
 assert.equal(p.status,'approved');assert.equal(sent.token,'token-generated-by-brick');assert.ok(!('card_number'in sent)&&!('cvv'in sent))
 assert.equal((await readTestPayment(config,user,'123456',key,async()=>Response.json(result({status:'approved'})))).status,'approved')
 await assert.rejects(()=>readTestPayment(config,{id:other,email:'other@example.invalid'},'123456',key,async()=>Response.json(result())),/verificar/)
})
