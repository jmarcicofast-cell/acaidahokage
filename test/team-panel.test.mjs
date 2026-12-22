import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createTeamPanel} from '../web/team-panel.js'
import * as base from '../web/backend/access.ts'
import * as live from '../web/backend/live/access.ts'
import {seed as baseSeed} from '../lib/logic.ts'
import {seed as liveSeed} from '../web/backend/live/lib/logic.ts'

const team={staff:{email:'staff@example.test',role:'atendimento'},driver:{email:'driver@example.test',role:'entregador',driver:1}}
function harness(role='proprietário'){
 let cursor=0;const state=[],actions=[]
 const React={createElement:(type,props,...children)=>({type,props:props??{},children:children.flat(Infinity).filter(x=>x!==false&&x!=null)}),
  useState:init=>{const i=cursor++;if(!(i in state))state[i]=typeof init==='function'?init():init;return [state[i],v=>state[i]=typeof v==='function'?v(state[i]):v]}}
 const Panel=createTeamPanel(React)
 const render=()=>{cursor=0;return Panel({team,role,ownerEmail:'owner@example.test',drivers:['Duda','Marcos','João'],busy:false,send:async a=>{actions.push(a);return true}})}
 const all=(node,p)=>node&&typeof node==='object'?[...(p(node)?[node]:[]),...node.children.flatMap(n=>all(n,p))]:[]
 const label=n=>typeof n==='object'?n.children.map(label).join(' '):String(n)
 const button=(node,text)=>all(node,n=>n.type==='button'&&label(n)===text)[0]
 const input=(node,p)=>all(node,n=>n.type==='input'&&p(n.props))[0]
 return {render,all,label,button,input,actions}
}
test('Owner sees dedicated team panel, adds a confirmed account and selects a role',async()=>{
 const t=harness()
 let dom=t.render()
 assert.match(t.label(dom),/owner@example.test/)
 assert.match(t.label(dom),/staff@example.test/)
 t.button(dom,'Adicionar usuário').props.onClick()
 dom=t.render()
 t.input(dom,x=>x.type==='email').props.onChange({target:{value:'new@example.test'}})
 t.input(dom,x=>x.placeholder==='Código em Minha conta').props.onChange({target:{value:'00000000-0000-4000-8000-000000000001'}})
 dom=t.render()
 const role=t.all(dom,n=>n.type==='select'&&n.props.value==='atendimento')[0]
 role.props.onChange({target:{value:'caixa'}})
 dom=t.render()
 await t.all(dom,n=>n.type==='form')[0].props.onSubmit({preventDefault(){}})
 assert.deepEqual(t.actions[0],{kind:'assign',email:'new@example.test',target:'00000000-0000-4000-8000-000000000001',role:'caixa'})
})
test('Edit and revoke work; removal requires explicit confirmation; non-owner cannot see list',async()=>{
 const t=harness();let dom=t.render()
 t.button(dom,'Editar').props.onClick();dom=t.render()
 const role=t.all(dom,n=>n.type==='select'&&n.props.value==='entregador')[0]??t.all(dom,n=>n.type==='select'&&n.props.value==='atendimento')[0]
 role.props.onChange({target:{value:'estoque'}})
 dom=t.render();await t.all(dom,n=>n.type==='form')[0].props.onSubmit({preventDefault(){}})
 assert.equal(t.actions[0].role,'estoque')
 dom=t.render();t.button(dom,'Remover acesso').props.onClick()
 assert.equal(t.actions.length,1)
 dom=t.render();await t.button(dom,'Confirmar remoção').props.onClick()
 assert.equal(t.actions[1].role,'cliente')
 const denied=harness('gerente'),d=denied.render()
 assert.match(denied.label(d),/Somente a conta proprietária/)
 assert.doesNotMatch(denied.label(d),/staff@example.test/)
})
for(const [name,api,seed] of [['base',base,baseSeed],['live',live,liveSeed]])test(name+' · team list and occupied delivery protection',()=>{
 const state=seed(),store={state,team:{},customers:{}}
 api.assign(store,'staff','staff@example.test','gerente')
 assert.equal(api.view(store,'staff','owner').team,undefined)
 assert.ok(api.view(store,'owner','owner').team.staff)
 const current=state.orders.find(o=>o.status===3&&o.delivery!=='ifood')
 api.assign(store,'driver','driver@example.test','entregador',current.driver)
 assert.throws(()=>api.assign(store,'driver','driver@example.test','cliente'),/Transfira as entregas/)
 assert.throws(()=>api.assign(store,'driver','driver@example.test','caixa'),/Transfira as entregas/)
 current.status=4
 api.assign(store,'driver','driver@example.test','cliente')
 assert.equal(store.team.driver,undefined)
})
test('published HTML wires the tab to the owner and existing assignment action',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 assert.ok(html.includes('HKTeamPanel'))
 assert.ok(html.includes('setTeam(V.team??null)'))
 assert.ok(html.includes('e===10?Be.createElement(HKTeamPanel'))
 assert.ok(html.includes('propriet\\u00E1rio:[0,1,2,3,4,5,6,7,8,9,10]'))
})
