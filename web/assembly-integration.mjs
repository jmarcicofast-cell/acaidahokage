// Integrate the panel into the current GitHub Pages production bundle without rebuilding the older preview.
export function integrateAssembly(source){
 function replace(a,b){
  if(source.split(a).length!==2)throw new Error('Unexpected bundle anchor: '+a.slice(0,100))
  source=source.replace(a,b)
 }
 replace('import {createPricingCenter} from "./web/pricing-center.js";','import {createPricingCenter} from "./web/pricing-center.js";\nimport {createAssemblyPanel} from "./web/assembly-panel.js?v=20261222-1";')
 replace(',"Clientes","Precificação","Taxas de entrega"],C1=[hn,ka,wr,Gs,x1,hn,$s,hi,hkPricingIcon,ka]',',"Clientes","Precificação","Taxas de entrega","Montagem"],C1=[hn,ka,wr,Gs,x1,hn,$s,hi,hkPricingIcon,ka,()=>HKAssembly.Icon()]')
 replace('w1=["Iniciar preparo","Marcar pronto","Despachar","Concluir entrega"]','w1=["Iniciar preparo","Conferir montagem","Despachar","Concluir entrega"]')
 replace('var k1=[oi,ei,li,ka];','const HKAssembly=createAssemblyPanel(Be,{baseCatalog:Li,placeFor:hkPlace,payments:Gt,channels:Xa});var k1=[oi,ei,li,ka];')
 replace('next:()=>p>1||hkPending(L)?t(L):a({kind:"advance",id:L.id,from:p},p?"Pedido pronto":"Preparo iniciado")','next:()=>p>0||hkPending(L)?t(L):a({kind:"advance",id:L.id,from:p},"Preparo iniciado")')
 const action='(0,C.jsx)("button",{className:"primary wide",disabled:r||d,onClick:()=>a(f?{kind:"ifoodUpdate",id:e.id,from:e.status}:{kind:"advance",id:e.id,from:e.status,driver:i},e.status===3?"Entrega conclu\\xEDda e venda registrada":"Pedido atualizado"),children:NS(e)})'
 replace(action,'e.status===1?(0,C.jsx)(HKAssembly.Checklist,{key:e.id,order:e,send:a,busy:r,compact:!0}):'+action)
 replace('return v(F),d(null),h(F.dup?','return v(F),V.kind==="assemblySave"||d(null),h(F.dup?')
 replace('e===1?5e3:14e3','e===1||e===10?5e3:14e3')
 replace('e===9?(0,C.jsx)(HKDeliveryRates,{...D}):(0,C.jsx)(SS,{...D})','e===9?(0,C.jsx)(HKDeliveryRates,{...D}):e===10?(0,C.jsx)(HKAssembly.Panel,{...D,onReview:V=>d(V.id)}):(0,C.jsx)(SS,{...D})')
 replace('Hc={gerente:[0,1,2,3,4,5,6,7,8,9],propriet\\u00E1rio:[0,1,2,3,4,5,6,7,8,9],atendimento:[0,1],caixa:[2],estoque:[3]}','Hc={gerente:[0,10,1,2,3,4,5,6,7,8,9],propriet\\u00E1rio:[0,10,1,2,3,4,5,6,7,8,9],atendimento:[0,10,1],caixa:[2],estoque:[3]}')
 replace('children:OS.map((V,T)=>{if(!ve.tabs.includes(T))return null;','children:[0,10,1,2,3,4,5,6,7,8,9].map(T=>{let V=OS[T];if(!ve.tabs.includes(T))return null;')
 return source
}
