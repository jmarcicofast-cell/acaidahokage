import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_DELIVERY,FIXED_DELIVERY_FEE,configureDelivery,deliveryQuote,validateDeliveryAddress,verifyQuote} from '../web/backend/live/delivery.ts'
import {seed} from '../web/backend/live/lib/logic.ts'
import {act} from '../web/backend/live/access.ts'
import {validateCustomerCreate} from '../web/backend/live/checkout-guard.ts'
const p=configureDelivery(undefined,{version:0,enabled:true},true)
test('Delivery starts disabled; fixed fee is R$5',()=>{
 assert.equal(DEFAULT_DELIVERY.enabled,false);assert.equal(FIXED_DELIVERY_FEE,500)
 assert.throws(()=>deliveryQuote(undefined))
})
test('Only managers configure availability; stale or invalid changes are rejected',()=>{
 assert.throws(()=>configureDelivery(undefined,{version:0,enabled:true},false))
 assert.throws(()=>configureDelivery(p,{version:0,enabled:true},true))
 assert.throws(()=>configureDelivery(undefined,{version:0,enabled:'true'},true))
 assert.throws(()=>deliveryQuote(configureDelivery(p,{version:1,enabled:false},true)))
})
test('Every permitted quote has the same fee without a geographic service',()=>{
 assert.deepEqual(deliveryQuote(p),{version:1,fee:500})
 assert.equal(deliveryQuote({...p,fees:[0,700,900,1000],radiusKm:4}).fee,500)
})
test('Tampered and stale quotes are rejected',()=>{
 const quote=deliveryQuote(p)
 assert.throws(()=>verifyQuote(quote,{...quote,fee:0}))
 assert.throws(()=>verifyQuote(quote,{...quote,fee:600}))
 assert.throws(()=>verifyQuote(quote,{...quote,version:0}))
 assert.doesNotThrow(()=>verifyQuote(quote,quote))
})
test('Server records fee once for a multi-cup order and duplicate keeps history',()=>{
 const s=seed(),store={state:s,customers:{},team:{}}
 const quote=deliveryQuote(p)
 const request={kind:'create',key:'fixed-delivery-test',person:0,channel:0,method:0,q:[2,0,0],deliveryFee:1}
 const receipt=act(store,'customer','owner',request,quote)
 const o=s.orders.find(o=>o.id===receipt.id)
 assert.equal(o.deliveryFee,500);assert.equal(o.total,2*1690+500)
 assert.equal(o.deliveryDistanceMeters,undefined)
 const duplicate=act(store,'customer','owner',request,quote)
 assert.equal(duplicate.dup,true);assert.equal(duplicate.id,receipt.id);assert.equal(o.deliveryFee,500)
})
test('Customer still needs confirmed checkout address and a name for each cup',()=>{
 const store={state:seed(),customers:{},team:{}}
 const action={kind:'create',checkout:true,q:[1,0,0],cupNames:[['Cliente'],[],[]]}
 assert.throws(()=>validateCustomerCreate(store,'customer','owner',action,null))
 assert.throws(()=>validateCustomerCreate(store,'customer','owner',{...action,cupNames:[[],[],[]]},{street:'Rua Teste'}))
 assert.doesNotThrow(()=>validateCustomerCreate(store,'customer','owner',action,{street:'Rua Teste'}))
})
test('A fixed fee still requires a complete delivery address',()=>{
 const address={nome:'Cliente',whatsapp:'21900000000',rua:'Rua Teste',numero:'12',bairro:'Bairro',cidade:'Rio de Janeiro',uf:'RJ',cep:'12345678'}
 assert.doesNotThrow(()=>validateDeliveryAddress(address))
 for(const field of Object.keys(address))assert.throws(()=>validateDeliveryAddress({...address,[field]:''}))
 assert.throws(()=>validateDeliveryAddress({...address,cep:'12345'}))
})
