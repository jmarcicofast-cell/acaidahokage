/** Prepara a revisão dos produtos existentes; não persiste nem libera venda. */
export function planTrufados(state, source, template) {
  if (!Array.isArray(state?.catalog) || !Array.isArray(source?.products) || !Array.isArray(template?.groups)) throw Error('Cardápio inválido');
  const groups = template.groups;
  if (groups.length !== 8 || groups.find(g=>g.name==='Complementos')?.max!==5 || groups.find(g=>g.name==='Deixe sua sobremesa em Modo Sábio')?.max!==5) throw Error('Modelo de personalizações inválido');
  const used = new Set();
  return source.products.map(p=>{
    const matches = state.catalog.map((product,index)=>({product,index})).filter(({product})=>product.name===p.existingName||product.name===p.name);
    if(matches.length!==1||used.has(matches[0].index)) throw Error('Confirme um único cadastro existente de '+p.name);
    const {product,index}=matches[0]; used.add(index);
    if(product.category!==source.category) throw Error('Confira a categoria de '+p.name);
    const confirmed = Number.isSafeInteger(p.basePriceCents)&&p.basePriceCents>0;
    if(p.basePriceCents!==null&&!confirmed) throw Error('Preço inválido');
    const proposedGroups=groups.map(g=>({...g,options:g.options.map(o=>{
      const existing=state.menuGroups?.[index]?.find(old=>old.name===g.name)?.options?.find(old=>old.name===o.name);
      const mapped = g.type==='Ingredientes' && existing && ['base','add'].includes(existing.mode) && Number.isSafeInteger(existing.stockIndex) && existing.stockIndex>=0 && existing.stockIndex<(state.stock?.length??0) && Number.isFinite(existing.grams) && existing.grams>0;
      return {...o,paused:o.paused===true,mode:g.type==='Ingredientes'?(mapped?existing.mode:'pending'):'none',grams:mapped?existing.grams:0,stockIndex:mapped?existing.stockIndex:null,code:existing?.code??'',image:existing?.image??''};
    })}));
    const sizeGroup=proposedGroups.find(g=>g.name==='Tamanho');
    const currentSizeGroup=state.menuGroups?.[index]?.find(g=>g.name==='Tamanho');
    const proposedPrices=confirmed?sizeGroup.options.map(o=>({name:o.name,price:p.basePriceCents+o.price,paused:o.paused})):null;
    // Preserve the current price setup until the owner confirms standalone prices.
    if (!confirmed) {
      if (!currentSizeGroup) throw Error('Tamanhos atuais não encontrados');
      for (const option of sizeGroup.options) {
        const old=currentSizeGroup.options.find(o=>o.name===option.name);
        if(!old||!Number.isSafeInteger(old.price)||old.price<0)throw Error('Confira o preço atual de '+option.name);
        option.price=old.price;
      }
    }
    return {
      index, status:'draft', paused:true,
      product:{...structuredClone(product),name:p.name,desc:p.description,...(confirmed?{price:p.basePriceCents,priceMode:'fixed'}:{})},
      groups:proposedGroups, proposedPrices,
      existingPricing:{price:product.price,priceMode:product.priceMode,sizes:structuredClone(currentSizeGroup?.options??[])},
      sizeSetup:structuredClone(state.sizeSetup?.[index]??null),
      preservePhoto:true,
      blockers:[...(!confirmed?['Confirmar preços individuais']:[]),...(groups.some(g=>g.maxRequiresConfirmation)?['Confirmar limite de caldas']:[]),'Revisar ficha técnica e vínculo dos ingredientes ao estoque']
    };
  });
}
