import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {CART_KEY,cartSignature,createCartStorage,restoreCartLine} from '../web/cart-persistence.js'
const storage=()=>{let map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
const product={name:'Açaí Teste',size:'300 g',price:1500,priceMode:'fixed',menuVersion:1,sizeOptions:[{index:0,name:'300 ml',price:1500},{index:1,name:'500 ml',price:2000}],groups:[{name:'Complementos',type:'Ingredientes',min:0,max:2,options:[{name:'Ninho',price:100,mode:'none'},{name:'Brownie',price:300,mode:'none'}]}]}
const cup={index:0,id:'copo-1',cupName:'Ana',variant:1,choices:[[1]],total:2300}
const line={...cup,signature:cartSignature(product)}
const p2=structuredClone(product)
p2.menuVersion=2;p2.groups[0].options=[{name:'Granola',price:200},{name:'Brownie',price:400},{name:'Ninho',price:100}]
const calculate=(p,d)=>{const size=p.sizeOptions.find(v=>v.index===d.variant),opts=d.choices[0].map(k=>p.groups[0].options[k]);return {valid:!!size&&opts.every(x=>x&&!x.paused),total:(size?.price??0)+opts.reduce((sum,x)=>sum+(x?.price??0),0)}}
test('guest cart survives new auth instance, reload and local storage loss',()=>{
 const l=storage(),s=storage(),factory=()=>createCartStorage({getLocal:()=>l,getSession:()=>s})
 assert.equal(factory().save([cup],[],null,[product]),true)
 assert.deepEqual(factory().load().cart,[line])
 l.removeItem(CART_KEY)
 assert.deepEqual(factory().load().cart,[line])
})
test('legacy storage recovered, drafts retained, expiry respected',()=>{
 const l=storage(),s=storage(),now=1_000_000
 l.setItem(CART_KEY,JSON.stringify({cart:[line],cups:[cup],active:cup.id,version:1,until:now+86400000,cupUntil:now+3600000}))
 const factory=t=>createCartStorage({getLocal:()=>l,getSession:()=>s,now:()=>t})
 assert.deepEqual(factory(now).load().cart,[line]);assert.equal(factory(now).load().active,cup.id)
 assert.deepEqual(factory(now+3600001).load().cups,[])
 assert.equal(factory(now+86400001).load(),null)
})
test('successful checkout/intentional removal does not resurrect stale backup',()=>{
 const l=storage(),s=storage(),a=createCartStorage({getLocal:()=>l,getSession:()=>s})
 a.save([cup],[],null,[product]);const old=s.getItem(CART_KEY);a.save([]);s.setItem(CART_KEY,old)
 assert.equal(createCartStorage({getLocal:()=>l,getSession:()=>s}).load(),null)
})
test('session storage and in-memory fallback when browser blocks storage',()=>{
 const denied=()=>{throw Error('denied')},s=storage()
 const a=createCartStorage({getLocal:denied,getSession:()=>s});assert.ok(a.save([cup],[],null,[product]));assert.deepEqual(a.load().cart,[line])
 const b=createCartStorage({getLocal:denied,getSession:denied});assert.equal(b.save([cup],[],null,[product]),false);assert.deepEqual(b.load().cart,[line])
})
test('unchanged item preserves size, name, toppings, quantity and price',()=>{
 const items=[product]
 const r=restoreCartLine(line,items,1,d=>calculate(items[d.index],d))
 assert.equal(r.valid,true);assert.equal(r.priceChanged,false);assert.deepEqual(r.line,line)
})
test('menu rename/reorder and price change never silently replace selected option',()=>{
 const reordered=structuredClone(p2)
 reordered.groups[0].options.reverse()
 reordered.sizeOptions.reverse();reordered.sizeOptions[0].index=8
 const list=[{...product,name:'Outro'},reordered]
 const r=restoreCartLine(line,list,1,d=>calculate(list[d.index],d))
 assert.equal(r.valid,true);assert.equal(r.priceChanged,true);assert.equal(r.line.index,1)
 assert.equal(r.line.variant,8);assert.equal(r.line.total,2400);assert.equal(reordered.groups[0].options[r.line.choices[0][0]].name,'Brownie')
})
test('unavailable item kept as pending with original signature through reload',()=>{
 const paused=structuredClone(p2);paused.groups[0].options[1].paused=true
 const r=restoreCartLine(line,[paused],1,d=>calculate(paused,d))
 assert.equal(r.valid,false);assert.equal(r.line.needsReview,true);assert.equal(r.line.signature,line.signature)
 const l=storage(),s=createCartStorage({getLocal:()=>l})
 s.save([r.line],[],null,[paused])
 assert.equal(s.load().cart[0].signature,line.signature)
 assert.equal(restoreCartLine(s.load().cart[0],[product],1,d=>calculate(product,d)).valid,true)
})
test('actual published form restores persisted cart and blocks unavailable items',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 const source=html.slice(html.indexOf('function HkOrderForm('),html.indexOf('function fS(){'))
 for(const [menu,valid] of [[product,true],[p2,true],[{...p2,groups:[{...p2.groups[0],options:p2.groups[0].options.map(x=>x.name==='Brownie'?{...x,paused:true}:x)}]},false]]){
  const saved=[];const state=[];let cursor=0,submitted
  const Be={createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!=null&&x!==false)}),useContext:c=>c==='gate'?null:{review:true,destination:{name:'Cliente',street:'Rua',district:'Bairro'}},useState:init=>{const i=cursor++;if(!(i in state))state[i]=typeof init==='function'?init():init;return [state[i],x=>state[i]=typeof x==='function'?x(state[i]):x]},useEffect:()=>{},useLayoutEffect:()=>{},useRef:()=>({current:null})}
  const form=runInNewContext(source+'\nHkOrderForm',{Be,kt:[menu],ae:n=>'R$ '+(n/100).toFixed(2),ft:[{fee:500}],Gt:['Pix'],cs:'select',ve:{assets:'/'},Sa:()=> 'next',structuredClone,restoreCartLine,hkSignature:cartSignature,hkDraft:()=>({cart:[line],version:1,cups:[]}),hkSave:x=>saved.push(x),hkGate:'gate',hkDelivery:'delivery',HKCheckout:{CouponEntry:'coupon',PaymentTest:'payment'},validUnitPrice:(b,x)=>b+x>0,availableOption:(g,x)=>!x.paused,minimumPrice:()=>100,pricingMode:x=>x})
  cursor=0;const tree=form({shop:true,busy:false,submit:x=>submitted=x})
  const walk=(node,pred)=>node&&typeof node==='object'?[...(pred(node)?[node]:[]),...node.children.flatMap(x=>walk(x,pred))]:[]
  const label=node=>typeof node==='object'?node.children.map(label).join(' '):String(node)
  assert.ok(label(tree).includes('Copo de Ana'))
  const confirm=walk(tree,n=>n.type==='button'&&label(n).includes('Confirmar pedido de teste'))[0]
  assert.equal(confirm.props.disabled,!valid)
  if(valid){assert.ok(label(tree).includes('Brownie'));assert.ok(label(tree).includes('500 ml'));confirm.props.onClick();assert.equal(submitted.cupNames[0][0],'Ana');assert.equal(submitted.sizes[0][0],1)}
  else assert.ok(label(tree).includes('continua salvo'))
 }
 assert.match(html,/createCartStorage\(\{getLocal:/)
 assert.match(html,/N1\.catalog\|\|hkDraft\(\)\?\.cart.length/)
})
