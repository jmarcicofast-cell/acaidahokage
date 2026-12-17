import test from 'node:test'
import assert from 'node:assert/strict'
import {campaignTools} from '../app/campaigns.js'
test('Sugestões, rascunhos e revisão por público',async()=>{
 const values=[],sent=[]
 let i
 const {Clients}=campaignTools((tag,props,...children)=>({tag,props,children}),init=>{
  const k=i++
  if(!(k in values))values[k]=init
  return [values[k],v=>values[k]=v]
 })
 const clients=['Novos','Ativos','Inativos'].map(group=>({group,enabled:true,code:group,count:0}))
 function find(label){
  i=0
  const tree=Clients({state:{marketing:{clients,history:[]}},send:async a=>{sent.push(a);return true}})
  function visit(o){if(o?.tag===label||o?.children?.[0]===label||o?.props?.className===label||o?.props?.['aria-label']?.startsWith(label+' ·'))return o;return o?.children?.map(visit).find(Boolean)}
  return visit(tree)
 }
 const click=k=>find(k).props.onClick()
 const messages=new Set()
 for(const g of ['Todos','Ativos','Inativos','Novos']){
  click(g)
  assert.equal(find('ideas').children.length,3)
  for(const idea of find('ideas').children){
   idea.props.onClick()
   messages.add(find('textarea').props.value)
  }
 }
 assert.equal(messages.size,12)
 find('textarea').props.onChange({target:{value:'Meu texto'}})
 click('Ativos');click('Novos')
 assert.equal(find('textarea').props.value,'Meu texto')
 click('Revisar envio · 1')
 assert.equal(sent.length,0)
 clients[0].enabled=false
 assert.equal(find('Confirmar envio para 0').props.disabled,true)
 click('Voltar e editar')
 assert.equal(find('Revisar envio · 0').props.disabled,true)
 click('Todos');click('Revisar envio · 2')
 await click('Confirmar envio para 2')
 assert.equal(sent[0].total,2)
 assert.equal(sent[0].group,'Todos')
 assert.ok(find('Últimas campanhas'))
 click('Perfis');assert.ok(find('entries'))
})
