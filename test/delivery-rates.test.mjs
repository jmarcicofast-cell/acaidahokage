import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_DELIVERY,configureDelivery,deliveryQuote,radiusMeters,verifyQuote,geocodeDelivery} from '../web/backend/live/delivery.ts'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {act} from '../web/backend/live/access.ts'
const cfg={version:0,radiusKm:4,fees:[500,700,0,1100],enabled:true}
const p=configureDelivery(undefined,cfg,true)
test('Starts disabled with four empty fees and maximum 4 km',()=>{
 assert.deepEqual(DEFAULT_DELIVERY.fees,[null,null,null,null]);assert.equal(DEFAULT_DELIVERY.radiusKm,4)
 assert.throws(()=>deliveryQuote(undefined,0))
})
test('Only managers configure; stale writes, invalid radius and incomplete enabled rates are rejected',()=>{
 assert.throws(()=>configureDelivery(undefined,cfg,false))
 assert.throws(()=>configureDelivery(p,cfg,true))
 assert.throws(()=>configureDelivery(undefined,{...cfg,radiusKm:5},true))
 assert.throws(()=>configureDelivery(undefined,{...cfg,fees:[null,700,0,1100]},true))
 assert.throws(()=>configureDelivery(undefined,{...cfg,fees:[-1,700,0,1100]},true))
 assert.equal(configureDelivery(undefined,{...cfg,enabled:false,fees:[null,null,null,null]},true).enabled,false)
})
test('Boundary matches exact band, free shipping is valid, outside configured radius is denied',()=>{
 assert.equal(deliveryQuote(p,0).fee,500);assert.equal(deliveryQuote(p,1000).fee,500)
 assert.equal(deliveryQuote(p,1000.001).fee,700);assert.equal(deliveryQuote(p,2001).fee,0)
 assert.equal(deliveryQuote(p,4000).fee,1100);assert.throws(()=>deliveryQuote(p,4000.001))
 assert.throws(()=>deliveryQuote({...p,radiusKm:2},2000.1))
 assert.throws(()=>deliveryQuote(p,NaN))
})
test('Radius uses spherical distance, not route coordinates nor rounded display',()=>{
 assert.equal(radiusMeters({lat:0,lng:0},{lat:0,lng:0}),0)
 assert.ok(Math.abs(radiusMeters({lat:0,lng:0},{lat:0,lng:0.01})-1111.95)<1)
 assert.throws(()=>radiusMeters({lat:100,lng:0},{lat:0,lng:0}))
})
test('Stale and tampered quotes rejected; server computed fee survives order',()=>{
 const quote=deliveryQuote(p,3500)
 assert.throws(()=>verifyQuote(quote,{...quote,fee:1}))
 assert.throws(()=>verifyQuote(quote,{...quote,version:0}))
 assert.doesNotThrow(()=>verifyQuote(quote,quote))
 let s=seed();let store={state:s,customers:{},team:{}}
 const request={kind:'create',key:'delivery-test',person:0,channel:0,method:0,q:[1,0,0],deliveryFee:1}
 let receipt=act(store,'customer','owner',request,quote)
 let o=s.orders.find(o=>o.id===receipt.id)
 assert.equal(o.deliveryFee,1100);assert.equal(o.deliveryDistanceMeters,3500);assert.equal(o.total,1690+1100)
 assert.equal(act(store,'customer','owner',request,quote).dup,true)
})
test('Geocoding requires secret, rejects approximate matches and only sends address fields',async()=>{
 const address={rua:'Rua Teste',numero:'12',bairro:'Bairro',cidade:'Rio de Janeiro',uf:'RJ',cep:'12345678',nome:'Cliente',whatsapp:'secret'}
 let match={address_components:[{types:['country'],short_name:'BR'},{types:['administrative_area_level_1'],short_name:'RJ'},{types:['street_number'],long_name:'12'},{types:['postal_code'],long_name:'12345-678'}],geometry:{location_type:'ROOFTOP',location:{lat:-22.9,lng:-43.3}}}
 await assert.rejects(()=>geocodeDelivery(address,undefined,()=>{throw Error('should not call')}))
 const mock=async(url)=>{assert.ok(!String(url).includes('secret'));return {ok:true,json:async()=>({status:'OK',results:[match]})}}
 assert.deepEqual(await geocodeDelivery(address,'test-key',mock),{lat:-22.9,lng:-43.3})
 match.partial_match=true;await assert.rejects(()=>geocodeDelivery(address,'test-key',mock))
})
