import test from "node:test"
import assert from "node:assert/strict"
import {seed,mutate,canDispatch,storeQueue,route} from "../web/backend/crm/runtime/lib/logic.ts"
import {deliveryQuote,verifyQuote} from "../web/backend/crm/runtime/delivery.ts"
import {act,view} from "../web/backend/crm/runtime/access.ts"
import {assemblyPlan} from "../web/backend/crm/runtime/lib/assembly-plan.mjs"
import {publicStatus} from "../web/backend/crm/model.mjs"
const t=Date.UTC(2026,11,23,12),policy={version:1,enabled:true}
const pickup=deliveryQuote(policy,"pickup"),delivery=deliveryQuote(policy)
const basket={q:[1,0,0],person:0,method:2,channel:0}
const send=(s,kind,props={})=>mutate(s,{kind,key:"pickup-test",...props},t)
test("retirada grátis e cotação vinculada à modalidade",()=>{
 assert.deepEqual(pickup,{version:1,fee:0,mode:"pickup"})
 assert.equal(delivery.fee,500)
 assert.equal(deliveryQuote({version:2,enabled:false},"pickup").fee,0)
 assert.throws(()=>deliveryQuote({version:2,enabled:false}))
 assert.throws(()=>deliveryQuote(policy,"anything"))
 assert.throws(()=>verifyQuote(delivery,pickup))
 assert.throws(()=>verifyQuote(pickup,{version:1,fee:0}))
 verifyQuote(pickup,pickup)
 const s=seed(t)
 const a=mutate(s,{kind:"create",key:"pick-1234",...basket},t,pickup)
 const b=mutate(s,{kind:"create",key:"delivery-1234",...basket},t,delivery)
 const x=s.orders.find(o=>o.id===a.id),y=s.orders.find(o=>o.id===b.id)
 assert.equal(x.delivery,"pickup");assert.equal(x.deliveryFee,0);assert.equal(y.delivery,"store");assert.equal(y.total-x.total,500)
})
test("retirada somente após aceite e preparo; nunca em rotas; venda lançada uma vez",()=>{
 const s=seed(t),cash=s.cash.length
 const {id}=mutate(s,{kind:"create",key:"pick-5678",...basket},t,pickup)
 const o=s.orders.find(o=>o.id===id)
 assert.throws(()=>send(s,"pickupComplete",{id,from:2}))
 send(s,"acceptOrder",{id})
 send(s,"advance",{id,from:0});send(s,"advance",{id,from:1})
 assert.equal(o.status,2);assert.equal(publicStatus(o),"Pronto para retirada")
 assert.equal(canDispatch(o),false);assert.equal(storeQueue(s,2).includes(o),false)
 assert.throws(()=>route([o]));assert.throws(()=>send(s,"dispatch",{ids:[id],driver:1}));assert.throws(()=>send(s,"advance",{id,from:2,driver:1}))
 send(s,"pickupComplete",{id,from:2,paymentReceived:true})
 assert.equal(o.status,4);assert.equal(publicStatus(o),"Retirado");assert.equal(o.driver,undefined);assert.equal(o.trip,undefined)
 assert.equal(s.cash.length,cash+1);assert.equal(s.cash[0].value,o.total)
 assert.throws(()=>send(s,"pickupComplete",{id,from:2}))
})
test("atendimento autorizado; cliente não pode concluir retirada",()=>{
 const store={state:seed(t),customers:{},team:{staff:{role:"atendimento"},driver:{role:"entregador",driver:1}}}
 const {id}=act(store,"client","owner",{kind:"create",key:"pick-9012",...basket},pickup)
 send(store.state,"acceptOrder",{id});send(store.state,"advance",{id,from:0});send(store.state,"advance",{id,from:1})
 const action={kind:"pickupComplete",id,from:2,key:"pick-finish"}
 assert.throws(()=>act(store,"client","owner",action))
 assert.throws(()=>act(store,"driver","owner",action))
 act(store,"staff","owner",action)
 assert.equal(view(store,"client","owner").state.orders[0].status,4)
})
test("pagamento real na retirada exige confirmação e valor sem frete",()=>{
 const s=seed(t);s.production=true
 const {id}=mutate(s,{kind:"create",key:"pick-real",...basket,paymentMode:"cash_delivery"},t,pickup)
 send(s,"acceptOrder",{id});send(s,"advance",{id,from:0});send(s,"advance",{id,from:1})
 assert.throws(()=>send(s,"pickupComplete",{id,from:2}),/Confirme/)
 send(s,"pickupComplete",{id,from:2,paymentReceived:true})
 assert.equal(s.orders.find(o=>o.id===id).payment.status,"received")
})
