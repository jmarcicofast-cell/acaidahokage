/** Converts the owner-approved iFood combo to a paused draft, never a live sale. */
export function planCombo(state, source, photo) {
  if (!state || !Array.isArray(state.catalog) || !Array.isArray(state.stock)) throw Error('Cardápio indisponível.');
  if (source.cups !== 2 || source.volumePerCupMl !== 400 || !source.allowRepeatedFlavor || source.choices.length !== 2 || source.choices.some(c=>c.sourcePriceCents !== 2290) || source.priceCents !== 4580) throw Error('Confira os dados do combo.');
  if (!state.menuCategories?.includes(source.category)) throw Error('Categoria não cadastrada.');
  if (state.catalog.some(p=>p.name.trim().toLowerCase()===source.name.trim().toLowerCase())) throw Error('Combo já cadastrado.');
  const rules=source.choices.map(c=>{
    const i=state.catalog.findIndex(p=>p.name===c.existingProduct);
    const r=state.sizeSetup?.[i]?.rules?.find(r=>r.name==='400 ml');
    if (i<0 || !r || !Number.isSafeInteger(r.grams) || r.grams<=0 || !Number.isSafeInteger(r.pack) || r.pack<=0 || r.pack>=state.stock.length) throw Error('Confira a ficha de 400 ml de '+c.name);
    return r;
  });
  if (rules.some(r=>r.grams!==rules[0].grams||r.pack!==rules[0].pack)) throw Error('Os sabores têm fichas diferentes; configure o consumo por sabor antes de importar.');
  if (typeof photo!=='string'||photo.length>40000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo)) throw Error('Foto inválida.');
  const index=state.catalog.length, baseGrams=2*rules[0].grams, packagingIndex=rules[0].pack;
  const use=state.stock.map(()=>0); use[0]=baseGrams; use[packagingIndex]=2;
  const option=(name,mode)=>({name,mode,price:0,grams:0,stockIndex:null,code:'',paused:false,image:''});
  const groups=[1,2].map(n=>({name:`Sabor do copo ${n}`,type:'Especificações',required:true,min:1,max:1,options:source.choices.map(c=>option(c.name,'pending'))}));
  groups.push({name:'Deseja descartáveis?',type:'Especificações',required:false,min:0,max:1,options:[option('Colher','none')]});
  // Peso provisório = soma da polpa nas fichas existentes; não é o peso final.
  const product={name:source.name,desc:source.description,category:source.category,size:'2 × 400 ml',price:source.priceCents,priceMode:'fixed',serves:2,weightGrams:baseGrams,baseGrams,packagingIndex,complements:[],use,art:'casa',special:false};
  return {index,product,groups,photo,paused:true,blockers:['Ficha de consumo de cada sabor (gramas de creme e complementos)','Confirmar que a ficha e o editor preservam duas embalagens por combo','Campo livre de observação (140 caracteres)']};
}
