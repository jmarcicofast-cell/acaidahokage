import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {CUP_LIMIT,newCup,pendingCup,saveCup,cupBasket} from '../web/multi-cup.js'
const option=(name,price)=>({name,price,mode:'none',paused:false})
const menu=[{name:'Trufado',desc:'Açaí',price:0,art:'casa',size:'300 ml',sizeOptions:[{name:'300 ml',index:0,price:1699},{name:'500 ml',index:1,price:2499}],groups:[{name:'Complementos',type:'Ingredientes',min:0,max:3,options:[option('Paçoca',100),option('Confete',200)]}]}]
test('repeat same size, fresh independent name and choices, never overwrite equal product',()=>{
 const first={...newCup(menu[0],0,'a',0),cupName:'Ana',choices:[[0]],total:1799}
 const second=newCup(menu[0],0,'b',first.variant)
 assert.equal(second.variant,0);assert.equal(second.cupName,'');assert.deepEqual(second.choices,[[]])
 second.cupName='Bia';second.choices[0].push(1);second.total=1899
 let cart=saveCup([],first);cart=saveCup(cart,second)
 assert.equal(cart.length,2);assert.deepEqual(cart.map(c=>c.choices),[[[0]],[[1]]])
 second.choices[0].push(0)
 assert.deepEqual(cart[1].choices,[[1]])
 assert.deepEqual(cupBasket(menu,cart),{q:[2],sizes:[[0,0]],choices:[[[[0]],[[1]]]],cupNames:[['Ana','Bia']]})
 const next=saveCup(cart,{...cart[0],cupName:'Ana revisado'})
 assert.equal(next.length,2);assert.equal(next[1].cupName,'Bia')
})
test('ten-cup cap still allows modifying existing cup; paused size not inherited',()=>{
 const cart=Array.from({length:CUP_LIMIT},(_,i)=>({...newCup(menu[0],0,'cup'+i,0),cupName:'Nome '+i,total:1699}))
 assert.equal(saveCup(cart,newCup(menu[0],0,'new',0)),cart)
 assert.equal(saveCup(cart,{...cart[0],cupName:'Edited'}).length,CUP_LIMIT)
 assert.equal(newCup({...menu[0],sizeOptions:[{...menu[0].sizeOptions[0],paused:true}]},0,'new',0).variant,null)
 assert.equal(pendingCup([cart[0],{...cart[0],id:'new'}],cart,0).id,'new')
})
test('actual published form: add and mount another keeps size, clears only next cup and sends independent choices',()=>{
 const index=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 const source=index.slice(index.indexOf('function HkOrderForm('),index.indexOf('function fS(',index.indexOf('function HkOrderForm(')))
 const state=[];let cursor=0,serial=0,submitted
 const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!=null&&x!==false)})
 const useState=init=>{const i=cursor++;if(!(i in state))state[i]=typeof init==='function'?init():init;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v}]}
 const useRef=init=>useState(()=>({current:init}))[0]
 const Be={createElement:h,useState,useRef,useEffect:()=>{},useLayoutEffect:()=>{},useContext:()=>null,Fragment:'fragment'}
 const context=vm.createContext({Be,kt:menu,hkGate:{},hkDelivery:{},hkDraft:()=>null,hkSignature:()=>'',hkSave:()=>true,Sa:()=>('id-'+(++serial)),CUP_LIMIT,newCup,pendingCup,saveCup,cupBasket,structuredClone,
   availableOption:(_g,x)=>!x.paused,minimumPrice:base=>base,pricingMode:()=> 'from',validUnitPrice:(b,e)=>b+e>0,
   ft:[{name:'Cliente',district:'Bairro',street:'Rua',fee:500}],ve:{assets:'./'},Gt:['Pix','Cartão','Dinheiro'],cs:()=>null,ae:v=>'R$ '+(v/100).toFixed(2)})
 const Form=vm.runInContext(source+'\nHkOrderForm',context)
 let tree
 function render(){cursor=0;tree=Form({submit:x=>submitted=JSON.parse(JSON.stringify(x)),busy:false,shop:true});return tree}
 function collect(node,pred){if(!node||typeof node!=='object')return [];return [...(pred(node)?[node]:[]),...(node.children||[]).flatMap(x=>collect(x,pred))]}
 function text(node){return typeof node==='object'&&node?node.children.map(text).join(' '):String(node??'')}
 function one(pred,label){const el=collect(tree,pred)[0];assert.ok(el,label);return el}
 function click(label){const el=one(x=>x.type==='button'&&text(x).includes(label),label);assert.ok(!el.props.disabled,label+' disabled');el.props.onClick();render()}
 function name(v){one(x=>x.type==='input'&&x.props.placeholder==='Ex.: Juliana','name').props.onChange({target:{value:v}});render()}
 function bag(){return collect(tree,x=>x.props.className==='hkBagItem')}
 render();click('Montar copo');name('Ana');click('300 ml');click('Paçoca');click('Adicionar e montar outro')
 assert.equal(bag().length,1)
 const dialog=one(x=>x.type==='dialog','second dialog')
 assert.equal(collect(dialog,x=>x.type==='input'&&x.props.placeholder==='Ex.: Juliana')[0].props.value,'')
 assert.equal(collect(dialog,x=>x.type==='button'&&text(x).includes('300 ml'))[0].props['aria-pressed'],true)
 assert.equal(collect(dialog,x=>x.type==='button'&&text(x).includes('Paçoca'))[0].props['aria-pressed'],false)
 name('Bia');click('Confete');click('Adicionar ao pedido')
 assert.equal(bag().length,2);assert.match(text(bag()[0]),/Ana.*Paçoca/);assert.match(text(bag()[1]),/Bia.*Confete/)
 const repeat=collect(tree,x=>x.type==='button'&&x.props.className==='hkMultiRepeat')[0];repeat.props.onClick();render();name('Caio');click('Paçoca');click('Adicionar ao pedido')
 assert.equal(bag().length,3)
 click('Simular pedido')
 assert.deepEqual(submitted.q,[3]);assert.deepEqual(submitted.sizes,[[0,0,0]]);assert.deepEqual(submitted.choices,[[[[0]],[[1]],[[0]]]])
 assert.deepEqual(submitted.cupNames,[['Ana','Bia','Caio']])
})
