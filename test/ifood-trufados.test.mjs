import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planTrufados} from '../web/menu-import/plan-trufados.mjs';
const load=name=>JSON.parse(readFileSync(new URL('../web/menu-import/'+name,import.meta.url)));
const source=load('trufados-naruto-sasuke.json');
const template=load('crocante-possessao-sombras.json');
function state(){
  const sizes=template.groups.find(g=>g.name==='Tamanho').options.map((o,i)=>({...o,price:[1999,2299,2599,2799][i]}));
  return {catalog:[...source.products.map((p,i)=>({name:p.existingName,category:source.category,price:i?0:2699,priceMode:i?'from':'fixed',use:[300,1]})),{name:'Outro produto'}],stock:[{},{}],menuGroups:{0:[{name:'Tamanho',options:sizes}],1:[{name:'Tamanho',options:sizes}]},menuPhotos:{0:'foto-naruto',1:'foto-sasuke'},sizeSetup:{0:{rules:[{name:'300 ml',grams:200,pack:1}]},1:{rules:[{name:'300 ml',grams:200,pack:1}]}}};
}
test('atualiza os cadastros existentes sem duplicar e preserva fotos e fichas',()=>{
 const s=state(),before=structuredClone(s),plans=planTrufados(s,source,template);
 assert.deepEqual(plans.map(p=>p.index),[0,1]);
 assert.deepEqual(plans.map(p=>p.product.name),source.products.map(p=>p.name));
 assert(plans.every(p=>p.preservePhoto&&p.paused));
 assert.deepEqual(plans[0].sizeSetup,s.sizeSetup[0]);
 assert.deepEqual(s,before);
});
test('oito grupos, cinco complementos, cinco adicionais e pausas compartilhadas',()=>{
 for(const p of planTrufados(state(),source,template)){
  assert.equal(p.groups.length,8);
  for(const original of template.groups){
   const g=p.groups.find(g=>g.name===original.name);
   assert.equal(g.min,original.min); assert.equal(g.max,original.max);assert.equal(g.required,original.required);
   assert.deepEqual(g.options.map(o=>[o.name,o.paused]),original.options.map(o=>[o.name,o.paused===true]));
   if(g.name!=='Tamanho')assert.deepEqual(g.options.map(o=>o.price),original.options.map(o=>o.price));
  }
 }
});
test('preserva valores existentes sem confirmação, nunca adivinha preço do combo',()=>{
 const s=state();const plans=planTrufados(s,source,template);
 for(const p of plans){
   assert.equal(p.proposedPrices,null); assert.equal(p.product.price,s.catalog[p.index].price);
   assert.equal(p.product.priceMode,s.catalog[p.index].priceMode);
   assert.deepEqual(p.groups.find(g=>g.name==='Tamanho').options.map(o=>o.price),[1999,2299,2599,2799]);
   assert(p.blockers.includes('Confirmar preços individuais'));
 }
});
test('preço confirmado usa adicionais de tamanho uma única vez; ingredientes sem ficha ficam pendentes',()=>{
 const c=structuredClone(source);c.products[0].basePriceCents=1999;
 const [p]=planTrufados(state(),c,template);
 assert.deepEqual(p.proposedPrices.map(o=>o.price),[1999,2394,2494,2794]);
 assert.equal(p.product.price,1999);assert.equal(p.product.priceMode,'fixed');
 assert(p.groups.filter(g=>g.type==='Ingredientes').every(g=>g.options.every(o=>o.mode==='pending'&&o.grams===0)));
});
test('bloqueia duplicatas e produto ausente',()=>{
 const s=state();s.catalog.push(structuredClone(s.catalog[0]));
 assert.throws(()=>planTrufados(s,source,template),/único cadastro/);
 s.catalog.splice(0,1); s.catalog.pop();
 assert.throws(()=>planTrufados(s,source,template),/único cadastro/);
});
