import test from "node:test"
import assert from "node:assert/strict"
import {seed} from "../../lib/logic.ts"
import {items} from "../../lib/menu.ts"
import {act,assign,view} from "./access.ts"
import {parseDeliveryConfig,customerPlace,quoteDelivery} from "../../lib/realDelivery.ts"
const cfg=parseDeliveryConfig(JSON.stringify({enabled:true,shopAddress:"Loja fictícia, Rua Teste, 10",zones:[{name:"Zona de teste",cepPrefixes:["12345"],fee:700}],methods:[0,2]}))
const addr={name:"Pessoa Teste",phone:"21999999999",cep:"12345-678",street:"Rua Teste",number:"10",complement:"",district:"Bairro Teste",city:"Cidade Teste",state:"RJ"}
const checkout={kind:"realCheckout",key:"checkout-1234",address:addr,q:[1,0,0],method:2,menuVersion:0,expectedTotal:items[0].price+700}
const fresh=()=>({state:{orders:[],cash:[],moves:[],stock:[10000,10000,10000,10000,10000,100],next:1,trip:0,closed:[],catalog:structuredClone(items)},team:{},customers:{}})
const run=(s,u,a,c=cfg)=>act(s,u,"owner",{key:"mutate-1234",...a},c)
test("checkout real, estoque, isolamento, entrega e caixa",()=>{
 const s=fresh(), stock=[...s.state.stock]
 assert.equal(quoteDelivery(cfg,addr.cep).fee,700)
 const order=run(s,"alice",checkout)
 assert.equal(order.id,1)
 assert.equal(s.state.orders[0].total,checkout.expectedTotal)
 assert.equal(customerPlace(s.state.orders[0]).name,addr.name)
 assert.deepEqual(s.state.stock,stock.map((n,i)=>n-items[0].use[i]))
 assert.equal(run(s,"alice",checkout).dup,true)
 assert.equal(s.state.moves.length,1)
 assert.equal(view(s,"bob","owner",cfg).state.orders.length,0)
 assert.equal(view(s,"alice","owner",cfg).state.orders[0].checkoutFingerprint,undefined)
 assert.throws(()=>run(s,"bob",{kind:"advance",id:1,from:0}))
 assert.throws(()=>run(s,"alice",{kind:"create",q:[1,0,0],person:0,method:0}))
 assign(s,"driver","driver@example.invalid","entregador",1)
 run(s,"owner",{kind:"advance",id:1,from:0})
 run(s,"owner",{kind:"advance",id:1,from:1})
 run(s,"owner",{kind:"dispatch",ids:[1],driver:1})
 assert.throws(()=>run(s,"owner",{kind:"dispatch",ids:[1],driver:2}))
 assert.equal(view(s,"driver","owner",cfg).state.orders.length,1)
 assert.throws(()=>run(s,"driver",{kind:"advance",id:1,from:3}))
 run(s,"driver",{kind:"advance",id:1,from:3,receivedPayment:true})
 assert.equal(s.state.cash.filter(x=>x.key==="order1")[0].value,checkout.expectedTotal)
 assert.equal(view(s,"alice","owner",cfg).state.orders[0].status,4)
 assert.throws(()=>run(s,"driver",{kind:"advance",id:1,from:3}))
})
test("checkout fechado, preço adulterado e endereço inválido não alteram estado",()=>{
 const s=fresh(), initial=structuredClone(s)
 for(const [a,c] of [[checkout,null],[{...checkout,expectedTotal:1},cfg],[{...checkout,address:{...addr,cep:"99999-999"}},cfg],[{...checkout,address:{...addr,phone:"123"}},cfg],[{...checkout,method:1},cfg],[{...checkout,menuVersion:99},cfg]]){
  assert.throws(()=>run(s,"alice",a,c));assert.deepEqual(s,initial)
 }
 const demo={state:seed(),team:{},customers:{}}
 assert.throws(()=>run(demo,"alice",checkout))
 assert.throws(()=>act(s,"alice",null,checkout,cfg))
})
test("cancelamento estorna apenas uma vez; reuso alterado é recusado",()=>{
 const s=fresh(), stock=[...s.state.stock]
 run(s,"alice",checkout)
 assert.throws(()=>run(s,"alice",{...checkout,address:{...addr,number:"12"}}))
 run(s,"owner",{kind:"cancel",id:1,from:0})
 assert.deepEqual(s.state.stock,stock)
 assert.throws(()=>run(s,"owner",{kind:"cancel",id:1,from:0}))
 assert.equal(s.state.cash.length,0)
})
test("configuração insegura ou ambígua fecha o checkout",()=>{
 assert.equal(parseDeliveryConfig("{}"),null)
 assert.equal(parseDeliveryConfig(JSON.stringify({...cfg,zones:[...cfg.zones,{name:"Outra",fee:100,cepPrefixes:["123456"]}]})),null)
})
