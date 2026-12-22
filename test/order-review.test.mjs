import test from 'node:test'
import assert from 'node:assert/strict'
import * as basic from '../lib/logic.ts'
import * as live from '../web/backend/live/lib/logic.ts'
import * as basicAccess from '../web/backend/access.ts'
import * as liveAccess from '../web/backend/live/access.ts'

for (const [label,logic,access] of [['base',basic,basicAccess],['live',live,liveAccess]]) {
 const now=Date.UTC(2026,11,21,15)
 const setup=()=>{
  const store={state:logic.seed(now),team:{staff:{role:'atendimento',email:'staff@example.test'},cash:{role:'caixa',email:'cash@example.test'}},customers:{}}
  const run=(user,action)=>access.act(store,user,'owner',{key:'test-review-001',...action})
  const customer='00000000-0000-0000-0000-000000000001'
  const other='00000000-0000-0000-0000-000000000002'
  const order={kind:'create',channel:0,person:0,q:[1,0,0],method:0}
  return {store,run,customer,other,order}
 }
 test(label+' · pedidos exigem análise autorizada antes de preparar; aceite idempotente',()=>{
  const {store,run,customer,other,order}=setup()
  const {id}=run(customer,order),o=store.state.orders.find(x=>x.id===id)
  assert.equal(o.status,0);assert.equal(o.decision,undefined)
  for(const user of [customer,other,'cash']){
   assert.throws(()=>run(user,{kind:'acceptOrder',id}),/Acesso restrito/)
   assert.throws(()=>run(user,{kind:'rejectOrder',id,reason:'Teste'}),/Acesso restrito/)
  }
  const before=structuredClone(store.state)
  assert.throws(()=>run('staff',{kind:'advance',id,from:0}),/Analise/)
  assert.throws(()=>run('staff',{kind:'cancel',id,from:0}),/Analise/)
  assert.deepEqual(store.state,before)
  run('staff',{kind:'acceptOrder',id})
  assert.equal(o.status,0)
  assert.equal(o.decision.status,'accepted')
  assert.match(o.decision.message,/foi aceito/)
  assert.deepEqual(store.state.stock,before.stock)
  assert.equal(run('owner',{kind:'acceptOrder',id}).dup,true)
  assert.throws(()=>run('owner',{kind:'rejectOrder',id,reason:'Teste'}),/já foi analisado/)
  assert.equal(access.view(store,customer,'owner').state.orders[0].decision.message,o.decision.message)
  assert.equal(access.view(store,other,'owner').state.orders.length,0)
  run('staff',{kind:'advance',id,from:0})
  assert.equal(o.status,1)
  assert.deepEqual(store.state.stock,before.stock)
  assert.equal(store.state.moves.filter(x=>x.key==='start'+id).length,1)
  assert.equal(run(customer,order).dup,true)
  assert.equal(o.decision.status,'accepted')
 })
 test(label+' · recusa exige motivo, estorna reserva uma vez, não gera venda e notifica só o cliente',()=>{
  const {store,run,customer,other,order}=setup()
  const stock=store.state.stock.slice(),cash=store.state.cash.length
  const {id}=run(customer,order),o=store.state.orders.find(x=>x.id===id)
  for(const reason of ['', '   ',undefined,'a'.repeat(501)]){
   const before=structuredClone(store.state)
   assert.throws(()=>run('staff',{kind:'rejectOrder',id,reason}),/motivo/)
   assert.deepEqual(store.state,before)
  }
  run('staff',{kind:'rejectOrder',id,reason:'  Produto indisponível  '})
  assert.equal(o.status,5)
  assert.equal(o.decision.status,'rejected')
  assert.equal(o.decision.reason,'Produto indisponível')
  assert.match(o.decision.message,/Produto indisponível/)
  assert.deepEqual(store.state.stock,stock)
  assert.equal(store.state.cash.length,cash)
  assert.equal(run('owner',{kind:'rejectOrder',id,reason:'Produto indisponível'}).dup,true)
  assert.throws(()=>run('owner',{kind:'rejectOrder',id,reason:'Outro motivo'}),/já foi analisado/)
  assert.throws(()=>run('owner',{kind:'acceptOrder',id}),/já foi analisado/)
  assert.equal(store.state.moves.filter(x=>x.key==='return'+id).length,1)
  assert.equal(access.view(store,customer,'owner').state.orders[0].decision.reason,'Produto indisponível')
  assert.equal(access.view(store,other,'owner').state.orders.length,0)
 })
}
