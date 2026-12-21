import test from 'node:test'
import assert from 'node:assert/strict'
import {formatCEP,lookupCEP,lookupLocation,requestPosition,createAddressFields} from '../web/delivery-address.js'
const response = data => async (url,opts)=>({ok:true,json:async()=>data})
test('máscara e limpeza',()=>{assert.equal(formatCEP('21340400'),'21340-400');assert.equal(formatCEP('21a340-400'),'21340-400');assert.equal(formatCEP('123456789'),'12345-678')})
test('CEP válido preenche endereço',async()=>{assert.deepEqual(await lookupCEP('21340-400',response({cep:'21340-400',logradouro:'Rua Teste',bairro:'Bairro Teste',localidade:'Rio de Janeiro',uf:'RJ'})),{cep:'21340-400',rua:'Rua Teste',bairro:'Bairro Teste',cidade:'Rio de Janeiro',uf:'RJ'})})
test('CEP genérico deixa rua e bairro editáveis',async()=>{const x=await lookupCEP('12345678',response({cep:'12345-678',localidade:'Cidade',uf:'RJ'}));assert.equal(x.rua,'');assert.equal(x.bairro,'')})
test('CEP inexistente',async()=>assert.rejects(lookupCEP('99999-999',response({erro:true})),/not-found/))
test('CEP incompleto não chama API',async()=>assert.rejects(lookupCEP('123',()=>assert.fail()),/incomplete/))
test('erro e resposta divergente',async()=>{await assert.rejects(lookupCEP('12345678',async()=>({ok:false})),/unavailable/);await assert.rejects(lookupCEP('12345678',response({cep:'99999999',localidade:'Cidade',uf:'RJ'})),/unavailable/)})
test('GPS sugere CEP/localidade sem inventar rua ou número',async()=>{const x=await lookupLocation({latitude:-22.9,longitude:-43.2},response({countryCode:'BR',postcode:'21340400',principalSubdivisionCode:'BR-RJ',city:'Rio de Janeiro'}));assert.deepEqual(x,{cep:'21340-400',rua:'',bairro:'',cidade:'Rio de Janeiro',uf:'RJ'})})
test('GPS sem código postal permite busca manual',async()=>{const x=await lookupLocation({latitude:-22.9,longitude:-43.2},response({countryCode:'BR',city:'Rio de Janeiro',principalSubdivisionCode:'BR-RJ'}));assert.equal(x.cep,'')})
test('GPS fora do Brasil e inválido',async()=>{await assert.rejects(lookupLocation({latitude:-22,longitude:-43},response({countryCode:'US'})),/outside-br/);await assert.rejects(lookupLocation({latitude:Infinity,longitude:10},()=>assert.fail()),/unavailable/)})

const coords={latitude:-22.9,longitude:-43.2,accuracy:40}
test('GPS tenta localização rápida e repete com alta precisão se necessário',async()=>{
 const options=[]
 const geo={getCurrentPosition(ok,error,config){
  options.push(config);if(options.length===1)error({code:3});else ok({coords})
 }}
 assert.deepEqual(await requestPosition(geo),coords)
 assert.deepEqual(options.map(o=>o.enableHighAccuracy),[false,true])
})
test('GPS negado não solicita repetidamente',async()=>{
 let attempts=0
 await assert.rejects(requestPosition({getCurrentPosition(ok,error){attempts++;error({code:1})}}),e=>e.code===1)
 assert.equal(attempts,1)
})
test('GPS aproximado tenta melhorar e mantém melhor leitura em caso de indisponibilidade',async()=>{
 const rough={...coords,accuracy:1200};let attempts=0
 assert.deepEqual(await requestPosition({getCurrentPosition(ok,error){++attempts===1?ok({coords:rough}):error({code:2})}}),rough)
 assert.equal(attempts,2)
})
test('GPS sem callback pode ser cancelado, ignorando resultado atrasado',async()=>{
 let success
 const controller=new AbortController()
 const pending=requestPosition({getCurrentPosition(ok){success=ok}},controller.signal)
 controller.abort()
 await assert.rejects(pending,{name:'AbortError'})
 success({coords})
})
test('GPS captura exceção síncrona do navegador',async()=>{
 await assert.rejects(requestPosition({getCurrentPosition(){throw new DOMException('Blocked','SecurityError')}}),{name:'SecurityError'})
})
test('GPS rejeita CEP retornado com mais de 8 dígitos',async()=>{
 const x=await lookupLocation(coords,response({countryCode:'BR',postcode:'123456789',city:'Rio de Janeiro',principalSubdivisionCode:'BR-RJ'}))
 assert.equal(x.cep,'')
})

// Exercise the real component's event handlers and state without a network,
// browser permissions, personal information, account or an order.
function mount(t,{geo,fetcher,profile={},secure=true,policy}={}){
 const descriptors={}
 for(const [name,value] of Object.entries({navigator:{geolocation:geo},fetch:fetcher??(()=>assert.fail('unexpected fetch')),isSecureContext:secure,document:{permissionsPolicy:policy}})){
  descriptors[name]=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{configurable:true,value})
 }
 t.after(()=>{for(const [name,desc] of Object.entries(descriptors)){if(desc)Object.defineProperty(globalThis,name,desc);else delete globalThis[name]}})
 let cursor=0,cleanup,validity=''
 const slots=[]
 const react={
  Fragment:'fragment',
  createElement:(tag,props,...children)=>({tag,props:props??{},children:children.flat()}),
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v]},
  useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i]},
  useEffect(effect){if(!cleanup)cleanup=effect()}
 }
 const Component=createAddressFields(react)
 function render(){
  cursor=0
  const tree=Component({profile,busy:false})
  const nodes=[]
  function visit(node){if(node&&typeof node==='object'){nodes.push(node);node.children.forEach(visit)}}
  visit(tree)
  nodes.find(n=>n.props.name==='cep').props.ref.current={setCustomValidity(value){validity=value}}
  return nodes
 }
 const button=label=>render().find(n=>n.tag==='button'&&n.children.some(s=>typeof s==='string'&&s.includes(label)))
 const field=name=>render().find(n=>n.props.name===name)
 const message=()=>render().find(n=>['status','alert'].includes(n.props.role))?.children[0]??''
 t.after(()=>cleanup?.())
 return {button,field,message,validity:()=>validity}
}
const locationData={countryCode:'BR',postcode:'21340400',city:'Rio de Janeiro',principalSubdivisionCode:'BR-RJ'}
const cepData={cep:'21340-400',logradouro:'Rua Teste',bairro:'Bairro Teste',localidade:'Rio de Janeiro',uf:'RJ'}
const geoOK={getCurrentPosition(ok){ok({coords})}}
test('botão GPS preenche endereço válido e devolve controle ao cliente',async t=>{
 const m=mount(t,{geo:geoOK,fetcher:async url=>({ok:true,json:async()=>url.includes('bigdatacloud')?locationData:cepData})})
 await m.button('Usar minha').props.onClick()
 assert.equal(m.field('rua').props.value,'Rua Teste')
 assert.equal(m.field('cep').props.value,'21340-400')
 assert.match(m.message(),/Confira/)
 assert.equal(m.button('Usar minha').props.disabled,false)
 assert.equal(m.validity(),'')
})
test('GPS recusado ou bloqueado permite continuar, com orientação útil',async t=>{
 const m=mount(t,{geo:{getCurrentPosition(ok,error){error({code:1})}}})
 await m.button('Usar minha').props.onClick()
 assert.match(m.message(),/Chrome ou Safari/)
 assert.equal(m.validity(),'')
 assert.equal(m.button('Usar minha').props.disabled,false)
})
test('contexto sem HTTPS não chama GPS e não bloqueia endereço',async t=>{
 const m=mount(t,{secure:false,geo:{getCurrentPosition(){assert.fail()}}})
 await m.button('Usar minha').props.onClick()
 assert.match(m.message(),/HTTPS/)
 assert.equal(m.validity(),'')
})
test('GPS bloqueado pela política do navegador não fica pendente',async t=>{
 const m=mount(t,{policy:{allowsFeature:()=>false},geo:{getCurrentPosition(){assert.fail()}}})
 await m.button('Usar minha').props.onClick()
 assert.match(m.message(),/Localização bloqueada/)
 assert.equal(m.validity(),'')
})
test('cliente cancela GPS pendente e resultado atrasado não altera CEP',async t=>{
 let success
 const m=mount(t,{geo:{getCurrentPosition(ok){success=ok}}})
 const lookup=m.button('Usar minha').props.onClick()
 assert.equal(m.button('Buscando endereço').props.disabled,true)
 m.button('Cancelar e preencher').props.onClick()
 assert.equal(m.validity(),'')
 await lookup
 success({coords})
 assert.equal(m.field('cep').props.value,'')
 assert.equal(m.button('Usar minha').props.disabled,false)
})
test('permissão de GPS que nunca responde expira mesmo sem callback do navegador',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const m=mount(t,{geo:{getCurrentPosition(){}}})
 const lookup=m.button('Usar minha').props.onClick()
 t.mock.timers.tick(30000)
 await lookup
 assert.match(m.message(),/demorou demais/)
 assert.equal(m.validity(),'')
 assert.equal(m.button('Usar minha').props.disabled,false)
})
test('falha no geocodificador não apaga endereço salvo nem impede envio',async t=>{
 const m=mount(t,{geo:geoOK,fetcher:async()=>({ok:false}),profile:{cep:'21340400',rua:'Rua existente',bairro:'Bairro existente'}})
 await m.button('Usar minha').props.onClick()
 assert.equal(m.field('rua').props.value,'Rua existente')
 assert.equal(m.field('cep').props.value,'21340-400')
 assert.match(m.message(),/Digite o CEP/)
 assert.equal(m.validity(),'')
})
test('localização aproximada sem precisão não insere CEP potencialmente incorreto',async t=>{
 const m=mount(t,{geo:{getCurrentPosition(ok){ok({coords:{...coords,accuracy:900}})}},fetcher:response(locationData)})
 await m.button('Usar minha').props.onClick()
 assert.equal(m.field('cep').props.value,'')
 assert.equal(m.field('cidade').props.value,'Rio de Janeiro')
 assert.match(m.message(),/sem precisão/)
 assert.equal(m.validity(),'')
})
test('ViaCEP indisponível após GPS mantém os dados existentes e desbloqueia formulário',async t=>{
 const m=mount(t,{geo:geoOK,profile:{cep:'12345678',rua:'Rua salva'},fetcher:async url=>url.includes('bigdatacloud')?{ok:true,json:async()=>locationData}:{ok:false}})
 await m.button('Usar minha').props.onClick()
 assert.equal(m.field('cep').props.value,'12345-678')
 assert.equal(m.field('rua').props.value,'Rua salva')
 assert.match(m.message(),/mantido/)
 assert.equal(m.validity(),'')
})
test('consulta externa que não responde tem limite de tempo e ignora resposta tardia',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 let complete
 const m=mount(t,{geo:geoOK,fetcher:()=>new Promise(resolve=>{complete=resolve})})
 const lookup=m.button('Usar minha').props.onClick()
 await new Promise(resolve=>queueMicrotask(resolve))
 assert.match(m.message(),/Localização recebida/)
 t.mock.timers.tick(10000)
 assert.match(m.message(),/demorou demais/)
 assert.equal(m.validity(),'')
 complete({ok:true,json:async()=>locationData})
 await lookup
 assert.equal(m.field('cep').props.value,'')
 assert.equal(m.button('Usar minha').props.disabled,false)
})
test('editar CEP durante localização cancela GPS e permite consultar normalmente',async t=>{
 let success
 const m=mount(t,{geo:{getCurrentPosition(ok){success=ok}},fetcher:response(cepData)})
 const lookup=m.button('Usar minha').props.onClick()
 m.field('cep').props.onChange({target:{value:'21340400'}})
 await lookup
 success({coords})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(m.field('rua').props.value,'Rua Teste')
 assert.equal(m.validity(),'')
})
