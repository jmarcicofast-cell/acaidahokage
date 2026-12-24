import test from 'node:test'
import assert from 'node:assert/strict'
import {describeOrder,selectOrders,selectNotice} from '../web/customer-home.js'
const order=(status,extra={})=>({id:1,status,created:1000,total:1998,delivery:'store',...extra})
test('customer accepts and tracks all stages, never reusing stale acceptance notice',()=>{
 const accepted={decision:{status:'accepted',message:'Aceito'}}
 assert.equal(describeOrder(order(0)).title,'Aguardando confirmação')
 assert.equal(describeOrder(order(0,accepted)).title,'Pedido aceito')
 for(const [stage,title] of [[1,'Em preparo'],[2,'Pronto para entrega'],[3,'Saiu para entrega'],[4,'Pedido entregue'],[5,'Pedido cancelado']]){
  const v=describeOrder(order(stage,accepted));assert.equal(v.title,title);assert.equal(v.active,stage<4)
 }
 assert.equal(describeOrder(order(2,{delivery:'pickup'})).title,'Pronto para retirada')
 assert.equal(describeOrder(order(4,{delivery:'pickup'})).title,'Pedido retirado')
 assert.equal(describeOrder(order(5,{decision:{status:'rejected'}})).title,'Pedido recusado')
 assert.equal(describeOrder(order(0,{decision:{status:'rejected'}})).active,false)
})
test('recent active orders take priority and history stays ordered, input untouched',()=>{
 const orders=[order(1,{id:1,created:100}),order(4,{id:2,created:1000}),order(0,{id:3,created:450})]
 const r=selectOrders(orders)
 assert.deepEqual(r.active.map(o=>o.id),[3,1]);assert.deepEqual(r.history.map(o=>o.id),[2])
 assert.equal(selectNotice(orders).id,3);assert.deepEqual(orders.map(o=>o.id),[1,2,3])
 assert.equal(selectNotice([order(4)],1001),null)
 assert.equal(selectNotice([order(5)],1001).id,1)
 assert.equal(selectNotice([order(5)],86401000),null)
 assert.equal(selectNotice([]),null)
})
test('navigation keeps the same menu subtree mounted, hides it on other tabs and hides navigation during checkout',async()=>{
 const {createCustomerHome}=await import('../web/customer-home.js')
 let selected='menu'
 const React={Fragment:Symbol('Fragment'),createElement:(type,props,...children)=>({type,props:props||{},children}),useState:()=>[selected,v=>selected=v],useEffect:()=>{},useRef:()=>({current:null})}
 const {Home}=createCustomerHome(React,{})
 const menu=React.createElement('section',{id:'existing-shop'})
 const props={orders:[order(1)],menu}
 const flatten=(node)=>node&&typeof node==='object'?[node,...(node.children||[]).flatMap(flatten)]:[]
 const has=(tree,condition)=>flatten(tree).find(condition)
 const nav=tree=>has(tree,n=>n.type==='nav')
 const panel=tree=>has(tree,n=>n.props?.className==='hc-panel hc-menu')
 const old=globalThis.window
 globalThis.window={scrollTo(){}}
 try{
  let tree=Home(props);assert.ok(nav(tree));assert.equal(panel(tree).props.hidden,false);assert.equal(panel(tree).children[0],menu)
  nav(tree).children[1].props.onClick();tree=Home(props);assert.equal(selected,'orders');assert.equal(panel(tree).props.hidden,true);assert.equal(panel(tree).children[0],menu)
  nav(tree).children[2].props.onClick();tree=Home(props);assert.equal(selected,'rewards');assert.equal(panel(tree).props.hidden,true)
  nav(tree).children[0].props.onClick();tree=Home(props);assert.equal(panel(tree).props.hidden,false)
  tree=Home({...props,checkout:true});assert.equal(nav(tree),undefined);assert.equal(panel(tree).props.hidden,false);assert.equal(panel(tree).children[0],menu)
 }finally{if(old===undefined)delete globalThis.window;else globalThis.window=old}
})
