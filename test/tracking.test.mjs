import test from 'node:test'
import assert from 'node:assert/strict'
import {createHokageCRM} from '../web/customer-club.js'
globalThis.location={pathname:'/acaidahokage/',hash:'#'+'a'.repeat(64)}
const date=Date.now()
function render(data,error='',loading=false,refreshing=false){
 let i=0,states=[data,error,loading,refreshing]
 const React={
  createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!==false&&x!=null&&x!=='')}),
  useState:()=>[states[i++],()=>{}],
  useEffect:()=>{},useRef:x=>({current:x}),Fragment:Symbol('fragment')
 }
 const component=createHokageCRM(React,{})
 const element=component.PublicPage({type:'rastreio'})
 return element.type(element.props)
}
function elements(node,pred){
 if(typeof node!=='object'||!node)return []
 return [...(pred(node)?[node]:[]),...node.children.flatMap(x=>elements(x,pred))]
}
function text(node){return typeof node==='object'&&node?node.children.map(text).join(' '):String(node??'')}
function select(node,cls){return elements(node,n=>String(n.props.className??'').split(' ').includes(cls))}
function status(data){return {...{id:1053,updated:date,delivery:'pickup',location:null},...data}}
function assertStep(tree,label){const current=elements(tree,n=>n.props['aria-current']==='step');assert.equal(current.length,1);assert.match(text(current[0]),new RegExp(label))}
test('pickup ready: strong instruction, four stages plus receipt/acceptance, address and safe Maps link',()=>{
 const tree=render(status({stage:2,status:'Pronto para retirada'})),hero=select(tree,'hk-track-status')[0]
 assert.match(text(hero),/Pronto para retirada!/);assert.match(text(tree),/Pode vir buscar seu açaí/)
 assertStep(tree,'Pronto para retirada')
 assert.equal(select(tree,'complete').length,3);assert.equal(select(tree,'hk-track-step').length,5)
 const [maps]=elements(tree,n=>n.type==='a'&&String(n.props.href).includes('maps/dir/'))
 assert.ok(maps.props.href.includes('Jaba%C3%ADra'))
 assert.equal(maps.props.referrerPolicy,'no-referrer')
 assert.equal(maps.props.rel,'noopener noreferrer')
 assert.ok(!maps.props.href.includes('aaaaaa'))
})
test('pending, accepted and preparation distinguish the active stage',()=>{
 const pending=render(status({stage:0,status:'Aguardando aceite'}));assertStep(pending,'Confirmação da loja');assert.match(text(pending),/Aguarde a confirmação do aceite/)
 const accepted=render(status({stage:0,status:'Aceito pela loja'}));assertStep(accepted,'Confirmação da loja');assert.match(text(accepted),/Pedido aceito!/);assert.match(text(accepted),/Pedido aceito pela loja/)
 const prep=render(status({stage:1,status:'Em preparo'}));assertStep(prep,'Em preparo');assert.match(text(prep),/Aguarde a confirmação de que está pronto/)
})
test('delivery never shows pickup address, displays live GPS only in active stage',()=>{
 const ready=render(status({delivery:'store',stage:2,status:'Pronto para entrega'}));assertStep(ready,'Pronto para entrega');assert.doesNotMatch(text(ready),/Rua Jabaíra/)
 const location={latitude:-22.8,longitude:-43.3,updated:date}
 const driving=render(status({delivery:'store',stage:3,status:'Saiu para entrega',location}));assertStep(driving,'Saiu para entrega')
 assert.equal(elements(driving,n=>n.type==='a'&&String(n.props.href).includes('maps/search/')).length,1)
 const stale=render(status({delivery:'store',stage:3,status:'Saiu para entrega',location:{...location,updated:date-125000}}));assert.match(text(stale),/A localização ainda não está disponível/)
 assert.equal(elements(stale,n=>n.type==='a'&&String(n.props.href).includes('maps/search/')).length,0)
 const ifood=render(status({delivery:'ifood',stage:3,status:'Saiu para entrega',location}));assert.match(text(ifood),/aplicativo do iFood/);assert.equal(elements(ifood,n=>n.type==='a'&&String(n.props.href).includes('maps/search/')).length,0)
})
test('completed pickup and delivery show all steps checked and new order CTA',()=>{
 for(const [delivery,stage,statusLabel,count] of [['pickup',4,'Retirado',5],['store',4,'Entregue',6]]){const tree=render(status({delivery,stage,status:statusLabel}));assert.equal(select(tree,'complete').length,count);assert.match(text(tree),/Fazer novo pedido/);assert.doesNotMatch(text(tree),/Rua Jabaíra/)}
})
test('rejected and canceled orders have no active progress or pickup instruction',()=>{
 for(const label of ['Recusado','Cancelado']){const tree=render(status({stage:5,status:label}));assert.match(text(tree),new RegExp('Pedido '+label.toLowerCase()));assert.equal(select(tree,'hk-track-steps').length,0);assert.doesNotMatch(text(tree),/Rua Jabaíra/)}
})
test('expired link, loading and refresh controls',()=>{
 const expired=render(null,'Link inválido ou expirado.');assert.match(text(expired),/Peça à loja um novo link/);assert.equal(select(expired,'hk-track-id').length,0)
 const waiting=render(null,'',true);assert.match(text(waiting),/Buscando seu pedido/)
 const refreshing=render(status({stage:0,status:'Aguardando aceite'}),'',false,true)
 assert.equal(elements(refreshing,n=>n.type==='button'&&n.props.disabled).length,1)
})
