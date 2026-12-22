
import test from 'node:test'
import assert from 'node:assert/strict'
import {assemblyPlan,validatedChecks,assemblyDecision} from '../web/backend/live/lib/assembly-plan.mjs'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {act,view} from '../web/backend/live/access.ts'

const example=()=>({
 id:100,created:1000,status:1,channel:0,method:0,total:4598,q:[2],destination:{name:'Cliente fictício',street:'Rua Teste, 100',district:'Bairro Teste',phone:'21900000000'},note:'Entregar na portaria',
 catalog:[{name:'Trufado',size:'2× tamanhos',desc:'Açaí e creme'}], 
 cups:{0:[{labels:['Nome no copo: Ana · 300 ml','Creme · Ninho','Complementos · Fini','Deseja descartáveis · Sim'],extra:100},{labels:['Nome no copo: Bia · 500 ml','Creme · Nutella','Complementos · Granola','Deseja descartáveis · Não'],extra:200}]},
 prepRecipe:{0:[{size:'300 ml',items:['Açaí · 250 g','Embalagem · 1 un']},{size:'500 ml',items:['Açaí · 400 g','Embalagem · 1 un']}]}
})
test('cada copo tem tamanho, identificação, receita e apenas suas próprias escolhas',()=>{
 const plan=assemblyPlan(example())
 assert.equal(plan.cupCount,2)
 const [a,b]=plan.groups
 assert.match(a.rows[0].title,/300 ml/)
 assert.match(b.rows[0].title,/500 ml/)
 assert(a.rows.some(r=>r.title.includes('250 g')))
 assert(a.rows.some(r=>r.detail.includes('Ana')))
 assert(b.rows.some(r=>r.detail.includes('Bia')))
 assert(a.rows.some(r=>r.title==='Creme: Ninho'))
 assert(!a.rows.some(r=>r.title==='Creme: Nutella'))
 assert(b.rows.some(r=>r.title==='Creme: Nutella'))
 assert(!b.rows.some(r=>r.title==='Creme: Ninho'))
 assert.equal(new Set(plan.ids).size,plan.ids.length)
})
test('expedição contempla descartáveis, embalagem, Fini, endereço, pagamento e observação',()=>{
 const plan=assemblyPlan(example()),pack=plan.groups.at(-2).rows,dispatch=plan.groups.at(-1).rows
 assert(pack.some(r=>r.title==='Sacolinha'))
 assert(pack.some(r=>r.title==='Embalagem de papel'))
 for(const title of ['Colher','Guardanapo']){
  const r=pack.find(r=>r.title===title)
  assert.match(r.detail,/1 copo\(s\) solicitaram/)
  assert.match(r.detail,/1 copo\(s\) dispensaram/)
 }
 assert.match(pack.find(r=>r.title==='Fini').detail,/Copo 1: Fini/)
 assert.match(dispatch.find(r=>r.id==='exp-address').detail,/Rua Teste, 100/)
 assert.match(dispatch.find(r=>r.id==='exp-order').detail,/Cliente fictício/)
 assert.match(dispatch.find(r=>r.id==='exp-pay').detail,/Pix/)
 assert.match(dispatch.find(r=>r.id==='exp-note').detail,/portaria/)
})
test('Fini e descartáveis não são presumidos se não foram solicitados',()=>{
 const order=example()
 order.cups={0:[{labels:['Descartáveis · Não','Complementos · Sem Fini']},{labels:['Colher · Sim','Guardanapo · Não']}]}
 const p=assemblyPlan(order).groups.at(-2).rows
 assert.match(p.find(r=>r.id==='pack-fini').detail,/não inclua automaticamente/)
 assert.match(p.find(r=>r.id==='pack-spoon').detail,/1 copo\(s\) solicitaram/)
 assert.match(p.find(r=>r.id==='pack-napkin').detail,/2 copo\(s\) dispensaram/)
})
test('pedido antigo conserva nome, descrição e opções registradas sem presumir tamanhos',()=>{
 const order=example();delete order.prepRecipe
 const [a,b]=assemblyPlan(order).groups
 assert.match(a.rows[1].detail,/300 ml/)
 assert.match(b.rows[1].detail,/500 ml/)
 assert.match(a.rows[0].detail,/Açaí e creme/)
})
test('validação não aceita ID extra, check duplicado, lista incompleta ou versão antiga',()=>{
 const order=example(),plan=assemblyPlan(order),checks=plan.ids
 assert.equal(validatedChecks(plan,[...checks,checks[0]],true),null)
 assert.equal(validatedChecks(plan,[...checks,'forged'],true),null)
 assert(assemblyDecision(order,{kind:'assemblyFinish',version:0,checks:checks.slice(1)}).error)
 assert(assemblyDecision(order,{kind:'assemblyFinish',version:1,checks}).error)
 assert.deepEqual(assemblyDecision(order,{kind:'assemblyFinish',version:0,checks}),{checks,version:1,complete:true})
})
const owner='owner',manager='manager',att='atendimento',customer='customer',driver='driver'
function setup(){
 const state=seed()
 const o=state.orders.find(o=>o.status===1)
 Object.assign(o,example(),{id:o.id,created:o.created,person:o.person,key:o.key})
 const store={state,team:{[manager]:{role:'gerente',email:'gerente@test.invalid'},[att]:{role:'atendimento',email:'att@test.invalid'},[driver]:{role:'entregador',driver:0,email:'driver@test.invalid'}},customers:{[o.id]:customer}}
 return {store,o,checks:assemblyPlan(o).ids}
}
test('só equipe autorizada salva checklist e acesso direto não pula conferência',()=>{
 const {store,o,checks}=setup()
 assert.throws(()=>act(store,customer,owner,{kind:'assemblySave',key:'12345678',id:o.id,version:0,checks}),/restrito/)
 assert.throws(()=>act(store,driver,owner,{kind:'assemblyFinish',key:'12345678',id:o.id,version:0,checks}),/restrito/)
 assert.throws(()=>act(store,owner,owner,{kind:'advance',key:'12345678',id:o.id,from:1}),/montagem/i)
 assert.throws(()=>act(store,att,owner,{kind:'assemblyFinish',key:'12345678',id:o.id,version:0,checks:[]}),/Confira/)
 assert.equal(o.status,1)
 act(store,att,owner,{kind:'assemblySave',key:'12345678',id:o.id,version:0,checks:checks.slice(0,3)})
 assert.equal(o.assembly.version,1)
 assert.equal(o.assembly.checks.length,3)
 assert.equal(o.status,1)
 assert.throws(()=>act(store,manager,owner,{kind:'assemblySave',id:o.id,key:'12345678',version:0,checks}),/Outro operador/)
 assert.equal(view(store,att,owner).state.orders.find(x=>x.id===o.id).assembly.version,1)
 assert.equal(view(store,customer,owner).state.orders.find(x=>x.id===o.id).assembly,undefined)
 assert.equal(view(store,customer,owner).state.orders.find(x=>x.id===o.id).prepRecipe,undefined)
})
test('finalizar move para Prontos, preserva estoque e caixa, não atribui motoboy e é idempotente',()=>{
 const {store,o,checks}=setup()
 const before=JSON.stringify([store.state.stock,store.state.cash])
 const action={kind:'assemblyFinish',key:'12345678',id:o.id,version:0,checks}
 act(store,att,owner,action)
 assert.equal(o.status,2)
 assert.equal(o.driver,undefined)
 assert(o.assembly.completedAt>0)
 assert.equal(JSON.stringify([store.state.stock,store.state.cash]),before)
 assert.equal(act(store,att,owner,action).dup,true)
})
test('pedidos novos congelam receita e tamanho, sem depender de edição futura do catálogo',()=>{
 const s=seed()
 s.stock=s.stock.map(()=>100000)
 const result=mutate(s,{kind:'create',key:'snapshot-test',person:0,q:[1,0,0],method:0,channel:0,cupNames:[['Cliente Teste'],[],[]]})
 const o=s.orders.find(x=>x.id===result.id)
 assert.equal(o.prepRecipe[0][0].size,'300 ml')
 assert(o.prepRecipe[0][0].items.some(x=>x.includes('250 g')))
 assert.match(o.cups[0][0].labels[0],/Cliente Teste/)
 assert(o.catalog[0].name)
})

test('cada escolha guarda a porção real da hora da compra e fica separada por copo',()=>{
 const s=seed();s.stock=s.stock.map(()=>100000)
 s.menuGroups={0:[{name:'Creme',type:'Ingredientes',min:1,max:1,options:[{name:'Ninho',mode:'add',stockIndex:4,grams:25,price:50},{name:'Nutella',mode:'add',stockIndex:4,grams:40,price:90}]}]}
 const result=mutate(s,{kind:'create',key:'cup-options-test',person:0,q:[2,0,0],method:0,channel:0,cupNames:[['Ana','Bia'],[],[]],choices:[[[[0]],[[1]]],[],[]]})
 const o=s.orders.find(x=>x.id===result.id)
 const [a,b]=assemblyPlan(o).groups
 assert(a.rows.some(r=>r.title==='Creme: Ninho'&&r.detail==='25 g'))
 assert(b.rows.some(r=>r.title==='Creme: Nutella'&&r.detail==='40 g'))
 assert(!a.rows.some(r=>r.title==='Creme: Nutella'))
 s.menuGroups[0][0].options[0].name='Outro creme';s.menuGroups[0][0].options[0].grams=99
 assert(assemblyPlan(o).groups[0].rows.some(r=>r.title==='Creme: Ninho'&&r.detail==='25 g'))
})
test('pedidos aguardando aceite não podem concluir montagem',()=>{
 const {store,o,checks}=setup();o.status=0
 assert.throws(()=>act(store,owner,owner,{kind:'assemblyFinish',key:'12345678',id:o.id,version:0,checks}),/mais em preparo/)
 assert.equal(o.status,0)
})
test('pagamento online, frete e status real aparecem na ficha se registrados',()=>{
 const order=example();order.payment={mode:'online',status:'paid'};order.deliveryFee=650
 const row=assemblyPlan(order).groups.at(-1).rows.find(r=>r.id==='exp-pay')
 assert.match(row.detail,/Mercado Pago/)
 assert.match(row.detail,/Pagamento confirmado/)
 assert.match(row.detail,/6,50/)
})
