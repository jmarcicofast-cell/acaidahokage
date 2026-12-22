import {test} from 'node:test'
import assert from 'node:assert/strict'
import {minimumPrice,validUnitPrice} from '../web/backend/live/lib/pricing.mjs'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {editCatalog,menuProducts} from '../web/backend/live/lib/menuCatalog.ts'
import {act,view} from '../web/backend/live/access.ts'
import {setSizes} from '../web/backend/live/lib/sizes.ts'
const opt=(name,price,more={})=>({name,price,mode:'none',paused:false,...more})
const group=(name,options,min=1,max=1)=>({name,type:'Especificações',required:min>0,min,max,options})
const now=Date.UTC(2026,11,18,18)
function setup(groups=[],price=0,priceMode='from'){
 const state=seed(now)
 const p=menuProducts(state)[0]
 editCatalog(state,{...p,kind:'editMenu',index:0,version:0,price,priceMode,groups})
 return state
}
const order=(state,more={})=>({kind:'create',key:'test-price-1',menuVersion:state.menuVersion,channel:0,person:0,method:0,q:[1,0,0],...more})
test('Minimum includes cheapest valid mandatory selections; excludes paused and pending options',()=>{
 assert.equal(minimumPrice(0,[group('Tamanho',[opt('P',1200),opt('M',1800),opt('Pausado',50,{paused:true})]),group('Extras',[opt('A',200),opt('B',100),opt('C',50,{mode:'pending'})],2,3)]),1500)
 assert.equal(minimumPrice(0,[]),null)
 assert.equal(minimumPrice(0,[group('Opcional',[opt('Grátis',0),opt('Pago',500)],0,1)]),500)
 assert.equal(minimumPrice(0,[group('Obrigatório',[opt('Pendente',100,{mode:'pending'})])]),null)
 assert.equal(minimumPrice(0,[group('Base',[opt('A',100,{mode:'base'})]),group('Outra',[opt('B',200,{mode:'base'}),opt('C',400)])]),500)
 assert.equal(minimumPrice(0,[group('Base',[opt('A',100,{mode:'base'})])],true),null)
})
test('Zero is allowed only in from pricing; legacy fixed price stays compatible',()=>{
 assert.throws(()=>setup([],0,'fixed'),/preço/)
 assert.throws(()=>setup([],100,'other'),/modalidade/)
 const s=setup()
 assert.equal(menuProducts(s)[0].price,0)
 assert.equal(menuProducts(s)[0].priceMode,'from')
 assert.equal(menuProducts(s)[1].priceMode,'fixed')
 assert.equal(view({state:s,team:{},customers:{}},'customer','owner').state.catalog[0].priceMode,'from')
})
test('Customer checkout validates each unit, ignores forged prices, preserves order and ledger snapshots',()=>{
 const s=setup([group('Recheio',[opt('Grátis',0),opt('Brigadeiro',500),opt('Brownie',700)],1,1)])
 const before=structuredClone(s)
 assert.throws(()=>mutate(s,order(s,{choices:[[[[0]]],[],[]]}),now),/maior que zero/)
 assert.deepEqual(s,before)
 assert.throws(()=>mutate(s,order(s,{q:[2,0,0],choices:[[[[1]]],[[[0]]],[]]}),now))
 assert.throws(()=>mutate(s,order(s,{q:[2,0,0],choices:[[[[1]],[[0]]],[],[]]}),now),/maior que zero/)
 assert.throws(()=>mutate(s,order(s,{choices:[[[[1,1]]],[],[]]}),now),/seleção/)
 assert.throws(()=>mutate(s,order(s),now),/seleção/)
 const store={state:s,team:{},customers:{}}
 const {id}=act(store,'customer','owner',order(s,{q:[2,0,0],choices:[[[[1]],[[2]]],[],[]],total:1,price:1}))
 const o=s.orders.find(o=>o.id===id)
 assert.equal(o.total,1700);assert.deepEqual(o.cups[0].map(c=>c.extra),[500,700])
 assert.equal(act(store,'customer','owner',order(s)).dup,true)
 const oldTotal=o.total
 editCatalog(s,{...menuProducts(s)[0],kind:'editMenu',index:0,version:s.menuVersion,price:1000})
 assert.equal(o.total,oldTotal)
 mutate(s,{kind:'acceptOrder',key:'accept-1',id},now)
 mutate(s,{kind:'advance',key:'advance-1',id,from:0},now)
 for(const g of o.preparation)for(const item of g.items)mutate(s,{kind:'preparationCheck',key:'check-prep-1',id,item:item.id,done:true},now)
 mutate(s,{kind:'advance',key:'advance-1',id,from:1},now)
 mutate(s,{kind:'dispatch',key:'dispatch-1',ids:[id],driver:1},now)
 mutate(s,{kind:'advance',key:'finish-1',id,from:3},now)
 assert.equal(s.cash[0].value,1700)
})
test('One product with two size selections preserves each size, customization, and stock consumption',()=>{
 const s=setup([group('Tamanho',[opt('300 ml',1000),opt('500 ml',1700)]),group('Extra',[opt('Brownie',400)],0,1)])
 setSizes(s,{index:0,version:s.menuVersion,rules:[{name:'300 ml',grams:200,pack:5},{name:'500 ml',grams:350,pack:5}]})
 const stock=s.stock[0], {id}=mutate(s,order(s,{q:[2,0,0],sizes:[[0,1],[],[]],choices:[[[0],],[[]]].length===2?[[[ [0] ],[ [] ]],[],[]]:[]}),now)
 const o=s.orders.find(o=>o.id===id)
 assert.equal(o.total,3600)
 assert.equal(s.stock[0],stock-550)
 assert.equal(o.catalog[0].size,'1× 300 ml, 1× 500 ml')
})
test('Zero on one selected size is rejected even if another size or delivery is paid',()=>{
 const s=setup([group('Tamanho',[opt('300 ml',0),opt('500 ml',1500)])])
 setSizes(s,{index:0,version:s.menuVersion,rules:[{name:'300 ml',grams:200,pack:5},{name:'500 ml',grams:350,pack:5}]})
 assert.throws(()=>mutate(s,order(s,{q:[2,0,0],sizes:[[0,1],[],[]]}),now),/maior que zero/)
 assert.equal(validUnitPrice(0,0),false)
})

test('Custom cup names survive checkout, analysis and rejection',()=>{
 const s=setup([group('Tamanho',[opt('300 ml',1000),opt('500 ml',1700)]),group('Extra',[opt('Brownie',400)],0,1)])
 setSizes(s,{index:0,version:s.menuVersion,rules:[{name:'300 ml',grams:200,pack:5},{name:'500 ml',grams:350,pack:5}]})
 const store={state:s,team:{},customers:{}}
 const custom={q:[2,0,0],sizes:[[0,1],[],[]],choices:[[[[0]],[[]]],[],[]],cupNames:[['Copo A','Copo B'],[],[]]}
 assert.throws(()=>act(store,'customer','owner',order(s,{...custom,cupNames:[['Copo A',''],[],[]]})),/nome de cada copo/)
 const {id}=act(store,'customer','owner',order(s,custom))
 const o=s.orders.find(o=>o.id===id)
 assert.deepEqual(o.cups[0].map(c=>c.labels[0]),['Nome no copo: Copo A · 300 ml','Nome no copo: Copo B · 500 ml'])
 act(store,'owner','owner',{kind:'rejectOrder',key:'test-refuse',id,reason:'Produto indisponível'})
 assert.equal(o.decision.status,'rejected')
 assert.deepEqual(view(store,'customer','owner').state.orders[0].cups[0].map(c=>c.labels[0]),['Nome no copo: Copo A · 300 ml','Nome no copo: Copo B · 500 ml'])
})
