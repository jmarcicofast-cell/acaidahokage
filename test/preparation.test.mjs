import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {menuProducts,editCatalog} from '../web/backend/live/lib/menuCatalog.ts'
import {setSizes} from '../web/backend/live/lib/sizes.ts'
import {view,act} from '../web/backend/live/access.ts'
import {buildPreparation,preparationProgress,preparationGroups} from '../web/backend/live/lib/preparation.ts'
import {createPreparationPanel} from '../web/preparation-panel.js'
import {items} from '../web/backend/live/lib/menu.ts'

test('Personalização de cada copo é congelada; checklist não mistura tamanhos, nomes ou complementos',()=>{
 const s=seed()
 const group=(name,names,min=1)=>({name,type:'Especificações',required:min>0,min,max:1,options:names.map(name=>({name,price:0,mode:'none',paused:false}))})
 const product=menuProducts(s)[0]
 editCatalog(s,{...product,kind:'editMenu',index:0,version:0,price:2000,groups:[group('Tamanho',['300 ml','500 ml']),group('Creme',['Nutella','Ninho']),group('Complemento',['Brownie','Granola'])]})
 setSizes(s,{index:0,version:s.menuVersion,rules:[{name:'300 ml',grams:200,pack:5},{name:'500 ml',grams:350,pack:5}]})
 const store={state:s,team:{staff:{role:'atendimento'},cash:{role:'caixa'}},customers:{}}
 const run=(user,a)=>act(store,user,'owner',{key:'prep-test-01',...a})
 const {id}=run('buyer',{kind:'create',person:0,channel:0,method:0,q:[2,0,0],sizes:[[0,1],[],[]],choices:[[[[0],[0]],[[1],[1]]],[],[]],cupNames:[['Yan','Juliana'],[],[]],menuVersion:s.menuVersion})
 const o=s.orders.find(o=>o.id===id),groups=o.preparation
 const labels=g=>g.items.map(i=>i.label).join(' / ')
 assert.match(labels(groups[0]),/Yan.*300 ml.*Nutella.*Brownie/)
 assert.doesNotMatch(labels(groups[0]),/Juliana|Ninho|Complemento · Granola|500 ml/)
 assert.match(labels(groups[1]),/Juliana.*500 ml.*Ninho.*Granola/)
 assert.doesNotMatch(labels(groups[1]),/Yan|Nutella|Brownie|300 ml/)
 assert.match(labels(groups[2]),/2 × embalagem de papel.*2 × colher.*2 × guardanapo.*Fini.*sacolinha/)
 assert.match(labels(groups[3]),/rua, número.*forma de pagamento/)
 assert.ok(view(store,'staff','owner').state.orders.find(x=>x.id===id).preparation)
 assert.equal(view(store,'buyer','owner').state.orders[0].preparation,undefined)
 const frozen=structuredClone(groups)
 editCatalog(s,{...menuProducts(s)[0],kind:'editMenu',index:0,version:s.menuVersion,name:'Outro nome'})
 assert.deepEqual(o.preparation,frozen)
 const first=groups[0].items[0].id
 const check=(item,done=true)=>({kind:'preparationCheck',id,item,done})
 assert.throws(()=>run('staff',check(first)),/durante o preparo/)
 run('staff',{kind:'acceptOrder',id})
 run('staff',{kind:'advance',id,from:0})
 for(const user of ['buyer','cash'])assert.throws(()=>run(user,check(first)),/Acesso restrito/)
 assert.throws(()=>run('staff',check('inventado')),/inválido/)
 assert.throws(()=>run('staff',{kind:'advance',id,from:1}),/checklist/)
 run('staff',check(first))
 assert.equal(run('staff',check(first)).dup,true)
 assert.equal(preparationProgress(o,items).done,1)
 const persisted=JSON.parse(JSON.stringify(store))
 assert.equal(preparationProgress(persisted.state.orders.find(x=>x.id===id),items).done,1)
 const stock=s.stock.slice(),cash=s.cash.slice()
 for(const g of groups)for(const item of g.items)run('staff',check(item.id))
 run('staff',check(first,false))
 assert.throws(()=>run('staff',{kind:'advance',id,from:1}),/checklist/)
 run('staff',check(first))
 assert.equal(preparationProgress(o,items).complete,true)
 run('staff',{kind:'advance',id,from:1})
 assert.equal(o.status,2)
 assert.throws(()=>run('staff',check(first,false)),/durante o preparo/)
 assert.deepEqual(stock,s.stock);assert.deepEqual(cash,s.cash)
})
test('Legacy prep uses recorded labels; panel rows show real destination and payment and send exactly one check',()=>{
 const o={id:12,status:1,q:[1,0,0],cups:{0:[{labels:['Nome no copo: Ana','Creme · Ninho']}]},preparationDone:[]}
 const labels=buildPreparation(o,items).flatMap(g=>g.items.map(i=>i.label))
 assert.ok(labels.includes('Creme · Ninho'))
 const h=(type,props,...children)=>({type,props:props??{},children:children.flat(Infinity).filter(Boolean)})
 const panel=createPreparationPanel(h,preparationGroups,preparationProgress)
 let sent
 const dom=panel({order:o,products:items,place:{street:'Rua de teste, 12',district:'Bairro fictício',name:'Ana',phone:'0000'},payment:'Pix',total:'R$ 20,00',send:a=>sent=a,busy:false})
 const walk=(node,p)=>typeof node==='object'?[...(p(node)?[node]:[]),...node.children.flatMap(c=>walk(c,p))]:[]
 const input=walk(dom,x=>x.type==='input')[0]
 assert.equal(input.props.checked,false)
 input.props.onChange({target:{checked:true}})
 assert.deepEqual(sent,{kind:'preparationCheck',id:12,item:'cup-0-0-product',done:true})
 assert.match(JSON.stringify(dom),/Rua de teste, 12.*Bairro fictício/)
 assert.match(JSON.stringify(dom),/Pix · R\$ 20,00/)
})
test('Static published HTML contains panel and routes preparing orders to it',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 assert.ok(html.includes('HkPreparationPanel'))
 assert.ok(html.includes('preparationProgress(e,Li).complete'))
 assert.ok(html.includes('V.kind!=="preparationCheck"'))
})

