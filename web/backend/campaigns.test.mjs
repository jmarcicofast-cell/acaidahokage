import assert from 'node:assert/strict'
import {marketing,publish} from './campaigns.ts'
const s={customers:{1:'a',2:'b',3:'b',4:'c',5:'d'},team:{staff:{role:'atendimento'}},state:{orders:[1,2,3,4,5].map(id=>({id,status:id===5?5:4,changed:Date.now()-(id===4?31:1)*86400000}))}}
for(const id of ['a','b','c'])publish(s,id,'owner',{kind:'subscribe',enabled:true})
const view=id=>marketing(s,id,'owner','cliente')
assert.deepEqual(marketing(s,'owner','owner','proprietário').clients.map(r=>r.group),['Novos','Ativos','Inativos','Novos'])
const msg={kind:'campaign',group:'Ativos',total:1,text:'Teste',key:'test-0001'}
assert.throws(()=>publish(s,'staff','owner',msg))
for(let i=0;i<2;i++)publish(s,'owner','owner',msg)
assert.equal(view('b').inbox.length,1)
assert.equal(view('a').inbox.length,0)
publish(s,'b','owner',{kind:'subscribe',enabled:false})
assert.throws(()=>publish(s,'owner','owner',{...msg,key:'test-0002'}))
publish(s,'owner','owner',{...msg,key:'test-0003',group:'Todos',total:2})
assert.equal(view('b').inbox.length,1)
assert.equal(view('d').inbox.length,0)
assert.equal(view('c').inbox.length,1)
