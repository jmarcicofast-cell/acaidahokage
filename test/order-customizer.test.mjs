import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {minimumPrice,pricingMode,validUnitPrice,availableOption} from '../web/backend/live/lib/pricing.mjs'
const source=readFileSync(new URL('../web/orderCustomizer.js',import.meta.url),'utf8')
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const product={name:'Açaí Sasuke',desc:'Com brigadeiro',art:'casa',price:0,priceMode:'from',menuVersion:2,sizeOptions:[{index:0,name:'300 ml',price:2699},{index:1,name:'400 ml',price:2999}],groups:[{name:'Recheio',required:true,min:1,max:1,type:'Especificações',options:[{name:'Brownie',price:400,mode:'none'}]}]}
function harness(shop){
 const state=[];let cursor=0,received
 const Be={createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(Boolean)}),useState:init=>{const i=cursor++;if(!(i in state))state[i]=init;return [state[i],x=>state[i]=typeof x==='function'?x(state[i]):x]},useRef:()=>({current:null}),useEffect:()=>{}}
 const form=runInNewContext(source+'\nHkOrderForm',{Be,kt:[product],ae:n=>'R$ '+(n/100).toFixed(2),ft:[{name:'Teste',district:'Bairro',street:'Rua',fee:500}],Gt:['Pix'],cs:'select',ve:{assets:'/'},Sa:()=>String(Math.random()),structuredClone,minimumPrice,pricingMode,validUnitPrice,availableOption})
 const render=()=>{cursor=0;return form({busy:false,shop,submit:x=>received=x})}
 const all=(node,pred)=>node&&typeof node==='object'?[...(pred(node)?[node]:[]),...node.children.flatMap(c=>all(c,pred))]:[]
 const label=node=>typeof node==='object'?node.children.map(label).join(' '):String(node)
 const click=(tree,text)=>{const button=all(tree,n=>n.type==='button'&&label(n).includes(text))[0];assert.ok(button,text);assert.ok(!button.props.disabled,text);button.props.onClick()}
 return {render,all,label,click,get received(){return received}}
}
for(const shop of [true,false])test('One catalog card; configure size and extras; per-item total in '+(shop?'customer menu':'sales panel'),()=>{
 const t=harness(shop)
 let tree=t.render()
 assert.equal(t.all(tree,n=>n.type==='article'&&n.props.className.startsWith('flavor')).length,1)
 assert.ok(t.label(tree).includes('A partir de R$ 30.99'))
 t.click(tree,'Escolher opções');tree=t.render()
 assert.ok(t.all(tree,n=>n.type==='button'&&t.label(n).includes('Adicionar ao pedido'))[0].props.disabled)
 t.click(tree,'400 ml');tree=t.render();t.click(tree,'Brownie');tree=t.render()
 assert.ok(t.label(tree).includes('R$ 33.99'))
 t.click(tree,'Adicionar ao pedido');tree=t.render()
 assert.ok(t.label(tree).includes('R$ 38.99'))
 t.click(tree,'Simular pedido')
 assert.deepEqual(JSON.parse(JSON.stringify(t.received)),{person:0,method:0,q:[1],sizes:[[1]],choices:[[[[0]]]],menuVersion:2})
})
test('Published artifact contains the exact maintained component',()=>assert.ok(html.includes(source)))
