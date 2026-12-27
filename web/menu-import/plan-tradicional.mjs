export function confirmedMenu(source){
  if (!Array.isArray(source.sizes) || source.sizes.length!==4) throw Error('Confira os tamanhos.');
  return source.sizes.map(size=>{
    if(!size.verifiedGroups || !Number.isSafeInteger(size.complementMax) || size.complementMax<0 || size.complementMax>6) return {...size,readyForStockSetup:false,groups:null,paused:true};
    const groups=source.groups200ml.map(g=>({name:g.name,type:g.type,required:g.min>0,min:g.min,max:g.name==='Complementos'?size.complementMax:g.max,options:g.options.map(o=>({name:o.name,price:o.priceCents,mode:g.type==='Ingredientes'?'pending':'none',grams:0,stockIndex:null,code:'',paused:false,image:''}))}));
    return {...size,readyForStockSetup:true,groups,paused:true};
  });
}
export function quoteTraditional(size, picks){
  if(!size.groups||!Array.isArray(picks)||picks.length!==size.groups.length)throw Error('Personalização não confirmada.');
  return size.priceCents+size.groups.reduce((sum,g,i)=>{
    const p=picks[i]; if(!Array.isArray(p)||p.length<g.min||p.length>g.max||new Set(p).size!==p.length||p.some(k=>!Number.isInteger(k)||!g.options[k]))throw Error('Confira '+g.name);
    return sum+p.reduce((n,k)=>n+g.options[k].price,0);
  },0);
}
