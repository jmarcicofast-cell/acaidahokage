import test from 'node:test'
import assert from 'node:assert/strict'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {act,view} from '../web/backend/live/access.ts'
import {saveSettings,distanceKm} from '../web/backend/live/customer.ts'
const now=Date.now()
function store(){return {state:seed(now),team:{staff:{role:'atendimento',email:'test@example.invalid'}},customers:{}}}
const address={name:'Teste',phone:'21900000000',street:'Rua de teste',number:'1',district:'Bairro teste',city:'Cidade teste',cep:'00000000',latitude:0,longitude:0.01}
const setup=s=>saveSettings(s,{version:0,enabled:true,origin:{latitude:0,longitude:0},zones:[],methods:[1],whatsapp:'',pixInstructions:''})
const order=(s,extra={})=>({kind:'customerCheckout',key:'order-00001',configVersion:s.customerConfig?.version??0,menuVersion:s.state.menuVersion??0,method:1,q:[1,0,0],address,...extra})
test('Public URL is customer-only even when logged in as store owner',()=>{
 const s=store()
 assert.equal(view(s,'owner','owner',true).role,'cliente')
 assert.equal(view(s,'owner','owner',true).team,undefined)
 assert.equal(view(s,'owner','owner',true).state.stock,undefined)
 assert.throws(()=>act(s,'owner','owner',{kind:'customerSettings',config:{}},true),/restrito/)
 assert.throws(()=>act(s,'other','owner',{kind:'create'},true))
})
test('Closed store and stale quotes reject checkout',()=>{
 const s=store()
 assert.throws(()=>act(s,'user','owner',order(s),true),/fechados/)
 setup(s)
 assert.throws(()=>act(s,'user','owner',order(s,{configVersion:0}),true),/mudou/)
 assert.throws(()=>act(s,'user','owner',order(s,{method:0}),true),/pagamento/)
 assert.throws(()=>act(s,'user','owner',order(s,{address:{...address,longitude:0.1}}),true),/raio/)
})
test('Real checkout uses validated address and server fee; customer data private; ledger correct',()=>{
 const s=store();setup(s);const stock=s.state.stock[0]
 const req=order(s,{fee:1,total:1,person:8,role:'gerente'})
 const receipt=act(s,'user','owner',req,true)
 const o=s.state.orders.find(x=>x.id===receipt.id)
 assert.equal(o.total,2190);assert.equal(o.customerDelivery.fee,500);assert.equal(o.customerDelivery.eta,45)
 assert.equal(s.state.stock[0],stock-250);assert.equal(o.catalog[0].name,'Açaí clássico')
 assert.equal(act(s,'user','owner',req,true).dup,true)
 assert.equal(view(s,'alien','owner',true).state.orders.length,0)
 assert.equal(view(s,'user','owner',true).state.orders[0].customerDelivery.street,address.street)
 assert.equal(view(s,'staff','owner').state.orders.find(x=>x.id===o.id).customerDelivery.street,address.street)
 assert.throws(()=>act(s,'alien','owner',{kind:'orderChat',id:o.id,key:'message-111',text:'Oi'},true),/não encontrado/)
 act(s,'user','owner',{kind:'orderChat',id:o.id,key:'message-111',text:'Oi'},true)
 act(s,'staff','owner',{kind:'orderChat',id:o.id,key:'message-222',text:'Olá'})
 assert.deepEqual(o.messages.map(x=>x.from),['cliente','loja'])
 assert.throws(()=>act(s,'user','owner',{kind:'advance',id:o.id,from:0,key:'fake-advance'},true))
 for(const from of [0,1])mutate(s.state,{kind:'advance',key:'advance-1',id:o.id,from},now)
 mutate(s.state,{kind:'dispatch',key:'dispatch-1',ids:[o.id],driver:1},now)
 mutate(s.state,{kind:'advance',key:'finish-1',id:o.id,from:3},now)
 assert.equal(s.state.cash[0].value,2190)
 assert.ok(distanceKm({latitude:0,longitude:0},address)<1.5)
})
