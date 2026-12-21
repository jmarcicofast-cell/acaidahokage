import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stockCostModel,blendedCost,cupCost,suggestedPrice,recipeCost,purchasePayload,createPricingCenter} from '../web/pricing-center.js'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {ingredients} from '../web/backend/live/lib/menu.ts'
const rows=[['Açaí','g',1000],['Nutella','g',100],['Copo','un',5]]
const now=Date.UTC(2026,11,19,12)
const receipt=(key,index,pack,count,total,time=now)=>({key,index,pack,count,total,time,supplier:'Fornecedor'})
const state={stock:[5000,1000,20],buying:{receipts:[receipt('a',0,1000,10,18000),receipt('b',0,5000,1,11000),receipt('c',1,1000,2,14000),receipt('d',2,50,1,3500)]}}
test('pondera totais e pesos de lotes, sem arredondar preço por grama',()=>{
 const m=stockCostModel(state,rows), b=blendedCost(m.rows)
 assert.equal(b.cents,43000);assert.equal(b.grams,17000)
 assert.equal(b.rate,43000/17000);assert.equal(m.rows[0].rate,29000/15000);assert.equal(m.rows[2].rate,70)
 assert.equal(blendedCost(m.rows,[1]).rate,29000/15000)
})
test('ignora cotação, encomenda, histórico manual duplicável e duplicidade de recebimento',()=>{
 const s=structuredClone(state);s.buying.receipts.push({...s.buying.receipts[0]})
 s.buying.offers=[{index:0,price:1,pack:99999}];s.buying.cards=[{index:0,qty:8000}]
 s.suppliers={purchases:[{item:'Açaí',total:18000}]}
 const m=stockCostModel(s,rows)
 assert.equal(m.entries.length,4);assert.equal(m.duplicates,1);assert.equal(m.manualPurchases,1);assert.equal(blendedCost(m.rows).grams,17000)
})
test('preço inexistente permanece desconhecido; não confunde custo com zero',()=>{
 const s={stock:[1000,200,10],moves:[{key:'manual-x',label:'Reposição',delta:[1000,0,0]}]}
 const m=stockCostModel(s,rows),b=blendedCost(m.rows)
 assert.equal(b.rate,null);assert.equal(b.missing.length,2);assert.equal(b.unknown,1);assert.equal(m.rows[2].rate,null)
 assert.equal(cupCost({rate:null,grams:500}),null)
})
test('correção de uma nota substitui valor e quantidade sem dupla contagem',()=>{
 const s=structuredClone(state),r=s.buying.receipts[0];r.total=20000;r.count=12
 const b=blendedCost(stockCostModel(s,rows).rows)
 assert.equal(b.cents,45000);assert.equal(b.grams,19000)
})
test('calcula copo, acessórios, perdas, despesas e taxa/margem sobre preço de venda',()=>{
 const c=cupCost({rate:2,grams:500,loss:20,packaging:[{rate:70,qty:1},{rate:15,qty:2}],extraCents:150})
 assert.equal(c.ingredients,1250);assert.equal(c.total,1500)
 assert.equal(suggestedPrice(c.total,30,20),3000)
 assert.equal(suggestedPrice(1000,30,0),1429)
 assert.equal(suggestedPrice(1000,30,''),null);assert.equal(suggestedPrice(1000,50,50),null)
 assert.equal(cupCost({rate:2,grams:500,packaging:[{rate:null,qty:1}]}),null)
})
test('ficha técnica usa custo individual de ingredientes e embalagem; sem preço não inventa custo',()=>{
 const m=stockCostModel(state,rows)
 const r=recipeCost([300,30,1],m.rows)
 assert.equal(r.grams,330);assert.equal(r.total,300*(29000/15000)+30*7+70)
 assert.equal(recipeCost([300,30,1],stockCostModel({stock:[300,30,1]},rows).rows).total,null)
})
test('entrada em quilo converte em gramas, preserva centavos e envia ação válida do estoque',()=>{
 const s=seed(now);const before=s.stock[0];const row=stockCostModel(s,ingredients).rows[0]
 const a=purchasePayload(row,{supplier:'Mercado',brand:'',date:'2026-12-19',unit:'kg',quantity:'2.5',value:'42.35',extra:'2.10',paid:'0'},0,'pricing-test-001')
 assert.equal(a.pack,2500);assert.equal(a.price,4235);assert.equal(a.extra,210);assert.equal(a.paid,0)
 mutate(s,a,now);assert.equal(s.stock[0],before+2500)
 assert.equal(blendedCost(stockCostModel(s,ingredients).rows).cents,4445)
 assert.equal(mutate(s,a,now).dup,true);assert.equal(s.stock[0],before+2500)
 const correction={...a,key:'pricing-test-002',version:1,mode:'correct',receipt:a.key,pack:3000,price:5000,extra:0}
 mutate(s,correction,now);assert.equal(s.stock[0],before+3000)
 assert.equal(blendedCost(stockCostModel(s,ingredients).rows).cents,5000)
})
test('valida entrada e unidade',()=>{
 const m=stockCostModel(state,rows),f={supplier:'Mercado',brand:'',date:'2026-12-19',unit:'kg',quantity:'1.0005',value:'10',extra:'0',paid:''}
 assert.throws(()=>purchasePayload(m.rows[0],f,0,'key'),/quantidade/)
 assert.throws(()=>purchasePayload(m.rows[2],{...f,unit:'un',quantity:'1',value:'10',paid:'12'},0,'key'),/pagamento/)
})
test('renderiza painel mesmo sem compras e com estoque completo',()=>{
 const React={createElement:(tag,props,...children)=>({tag,props,children}),useState:v=>[v,()=>{}],useRef:v=>({current:v})}
 const Panel=createPricingCenter(React,rows)
 for(const s of [state,{stock:[0,0,0]}]){
  const t=Panel({state:s,busy:false,send:async()=>true,onStock:()=>{}})
  assert.ok(JSON.stringify(t).includes('Custo médio dos ingredientes'))
  assert.ok(JSON.stringify(t).includes('Quanto cobrar'))
 }
})
test('controles interativos recalculam copo e preço, sem alterar preços do cardápio',()=>{
 const slots=[];let pos=0
 const React={
  createElement:(tag,props,...children)=>({tag,props,children}),
  useState:init=>{const i=pos++;if(!(i in slots))slots[i]=init;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v}]},
  useRef:init=>{const i=pos++;if(!(i in slots))slots[i]={current:init};return slots[i]}
 }
 const Panel=createPricingCenter(React,rows)
 const render=()=>{pos=0;return Panel({state,busy:false,send:async()=>assert.fail('A simulação não deve enviar mudanças'),onStock:()=>{}})}
 const nodes=(tree,predicate)=>[...(tree&&typeof tree==='object'&&!Array.isArray(tree)&&predicate(tree)?[tree]:[]),...(Array.isArray(tree)?tree.flatMap(v=>nodes(v,predicate)):tree?.children?.flatMap(v=>nodes(v,predicate))??[])]
 const change=(tree,label,value)=>{const field=nodes(tree,n=>n.tag==='label'&&n.children[0]===label)[0];nodes(field,n=>n.tag==='input')[0].props.onChange({target:{value}})}
 let dom=render()
 nodes(dom,n=>n.tag==='button'&&n.children[0]==='+ Adicionar')[0].props.onClick()
 dom=render();change(dom,'Peso do alimento (g)','700')
 dom=render();change(dom,'Margem desejada (%)','30')
 dom=render()
 const fees=nodes(dom,n=>n.tag==='label'&&n.children[0]==='Taxas (%)')
 nodes(fees[1],n=>n.tag==='input')[0].props.onChange({target:{value:'20'}})
 dom=render()
 const result=nodes(dom,n=>n.props?.className==='pc-total')[0].children[0]
 const expected=cupCost({rate:43000/17000,grams:700,packaging:[{rate:70,qty:1}]})
 assert.equal(result,(expected.total/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}))
 const channelValues=nodes(dom,n=>n.props?.className==='pc-channel').map(n=>nodes(n,x=>x.tag==='strong')[0].children[0])
 assert.equal(channelValues[1],(suggestedPrice(expected.total,30,20)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}))
 assert.equal(channelValues[2],'—')
})
