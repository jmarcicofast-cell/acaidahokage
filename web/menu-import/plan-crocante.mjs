/** Prévia da importação; não altera pedidos, estoque, cardápio ativo ou banco. */
export function planCrocante(s){
 const groups=s.groups;
 if(!Array.isArray(groups)||!Number.isSafeInteger(s.basePriceCents)||s.basePriceCents<=0)throw Error('Dados do cardápio inválidos');
 const sizes=groups.find(g=>g.name==='Tamanho');if(!sizes||sizes.min!==1||sizes.max!==1)throw Error('Tamanho obrigatório');
 const pending=groups.filter(g=>g.max===null||g.maxRequiresConfirmation===true).map(g=>g.name);
 return {name:s.name,base:s.basePriceCents,priceBySize:sizes.options.map(o=>({name:o.name,price:s.basePriceCents+o.price,paused:o.paused===true})),groups:groups.map(g=>({...g,options:g.options.map(o=>({...o,paused:o.paused===true,mode:g.type==='Ingredientes'?'pending':'none',grams:0,stockIndex:null,image:'',code:''}))})),pending,missingGroups:Math.max(0,(s.confirmedPersonalizationCount??s.sourcePersonalizationCount)-groups.length),paused:true};
}
export function quoteCrocante(p,picks){
 if(p.pending.length||p.missingGroups)throw Error('Revise os grupos não confirmados');
 let total=p.base;
 for(const g of p.groups){const selected=picks[g.name]??[];if(!Array.isArray(selected)||selected.length<g.min||selected.length>g.max||new Set(selected).size!==selected.length)throw Error('Confira '+g.name);for(const k of selected){const o=g.options[k];if(!Number.isInteger(k)||!o||o.paused)throw Error('Opção indisponível');total+=o.price}}
 return total;
}
