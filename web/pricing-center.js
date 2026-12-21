// Cents are kept as integers for purchases; unit costs remain unrounded until displayed.
export const money = cents => cents == null ? '—' : (cents / 100).toLocaleString('pt-BR', {style:'currency',currency:'BRL'})
export const perGram = cents => cents == null ? '—' : (cents / 100).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:4,maximumFractionDigits:6})
const num = (n, decimals=2) => Number(n).toLocaleString('pt-BR',{maximumFractionDigits:decimals})
const normalize = s => String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
const present = x => typeof x==='string' && x.trim()!=='' || typeof x==='number'
const positiveInteger = x => Number.isSafeInteger(x) && x>0
const today = (t=Date.now()) => new Date(t-10800000).toISOString().slice(0,10)
export function stockCostModel(state, baseRows) {
 const rows = [...baseRows.map(([name,unit,minimum])=>({name,unit,minimum})),...(state.extraStock??[]).map(r=>({...r,minimum:1}))].map((row,index)=>{
  const meta=state.stockMeta?.[index]
  return {...row,index,name:meta?.name??row.name,minimum:meta?.minimum??row.minimum,weight:meta?.weight??row.weight??null,stock:state.stock?.[index]??0,quantity:0,cents:0,count:0,unknown:0,rate:null,last:null}
 })
 const seen=new Set(), entries=[]
 let invalid=0,duplicates=0
 for(const r of state.buying?.receipts??[]) {
  const row=rows[r?.index], quantity=r?.pack*r?.count
  if(!row||!['g','un'].includes(row.unit)||!r.key||!Number.isFinite(r.time)||!positiveInteger(r.pack)||!positiveInteger(r.count)||!positiveInteger(quantity)||!positiveInteger(r.total)){invalid++;continue}
  if(seen.has(r.key)){duplicates++;continue}
  seen.add(r.key)
  row.quantity+=quantity;row.cents+=r.total;row.count++
  if(!row.last||r.time>row.last.time)row.last=r
  entries.push({...r,name:row.name,unit:row.unit,quantity})
 }
 for(const move of state.moves??[]) {
  if(!String(move.label??'').startsWith('Reposição')||String(move.key??'').startsWith('buy-')&&seen.has(String(move.key).slice(4)))continue
  rows.forEach(row=>{if(move.delta?.[row.index]>0)row.unknown++})
 }
 for(const row of rows)if(row.quantity>0)row.rate=row.cents/row.quantity
 entries.sort((a,b)=>(b.time??0)-(a.time??0))
 return {rows,entries,invalid,duplicates,manualPurchases:(state.suppliers?.purchases??[]).length}
}
export function blendedCost(rows,excluded=[]) {
 const chosen=rows.filter(r=>r.unit==='g'&&!excluded.includes(r.index))
 const known=chosen.filter(r=>r.rate!==null)
 const grams=known.reduce((s,r)=>s+r.quantity,0), cents=known.reduce((s,r)=>s+r.cents,0)
 const missing=chosen.filter(r=>r.rate===null&&r.stock>0)
 return {chosen,known,grams,cents,rate:grams>0?cents/grams:null,missing,unknown:chosen.reduce((s,r)=>s+r.unknown,0)}
}
export function cupCost({rate,grams,loss=0,packaging=[],extraCents=0}) {
 if(rate==null||!Number.isFinite(rate)||rate<0||!Number.isFinite(grams)||grams<=0||!Number.isFinite(loss)||loss<0||loss>=100||!Number.isFinite(extraCents)||extraCents<0)return null
 if(packaging.some(p=>p.rate==null||!Number.isFinite(p.rate)||p.rate<0||!positiveInteger(p.qty)))return null
 const ingredients=rate*grams/(1-loss/100)
 const packs=packaging.reduce((s,p)=>s+p.qty*p.rate,0)
 return {ingredients,packs,extra:extraCents,total:ingredients+packs+extraCents}
}
export function suggestedPrice(cost,margin,fee) {
 if(!Number.isFinite(cost)||cost<=0||!present(margin)||!present(fee))return null
 const m=Number(margin),f=Number(fee)
 if(!Number.isFinite(m)||!Number.isFinite(f)||m<0||f<0||m+f>=100)return null
 return Math.ceil(cost/(1-(m+f)/100)-1e-9)
}
// Cost of an actual configured recipe, independent from the blended cost.
export function recipeCost(use,rows) {
 const entries=Object.entries(use??{}).filter(([,q])=>q>0)
 if(!entries.length)return null
 const missing=entries.filter(([i])=>rows[Number(i)]?.rate==null).map(([i])=>rows[Number(i)]?.name??('Insumo '+i))
 const grams=entries.reduce((s,[i,q])=>s+(rows[Number(i)]?.unit==='g'?q:0),0)
 if(missing.length)return {missing,grams,total:null}
 return {missing,grams,total:entries.reduce((s,[i,q])=>s+q*rows[Number(i)].rate,0)}
}
export function purchasePayload(row,form,version,key,entryMode='editItem') {
 if(!row||!['g','un'].includes(row.unit)||!form.supplier?.trim())throw Error('Selecione o item e informe o fornecedor.')
 if((row.unit==='g'&&!['g','kg'].includes(form.unit))||(row.unit==='un'&&form.unit!=='un'))throw Error('Confira a unidade de medida do insumo.')
 if(!present(form.quantity)||!present(form.value))throw Error('Informe a quantidade e o valor da linha da nota.')
 const raw=Number(form.quantity),pack=Math.round(raw*(row.unit==='g'&&form.unit==='kg'?1000:1))
 const exact=raw*(row.unit==='g'&&form.unit==='kg'?1000:1)
 const price=Math.round(Number(form.value)*100),extra=Math.round(Number(form.extra||0)*100)
 if(!Number.isFinite(raw)||!positiveInteger(pack)||Math.abs(exact-pack)>1e-6||pack>999999||!positiveInteger(price)||price>99999999||!Number.isSafeInteger(extra)||extra<0||extra>99999999)throw Error('Confira a quantidade e os valores. Use gramas ou unidades inteiras.')
 const paid=form.paid===''||form.paid==null?undefined:Math.round(Number(form.paid)*100)
 if(paid!==undefined&&(!Number.isSafeInteger(paid)||paid<0||paid>price+extra))throw Error('O pagamento não pode superar o total.')
 const common={kind:'buy',key,version,index:row.index,supplier:form.supplier.trim(),brand:form.brand?.trim()||'Sem marca',pack,count:1,price,extra,paid}
 if(entryMode==='receive')return {...common,op:'receive'}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(form.date)||form.date>today()||form.date<'1900-01-01')throw Error('Confira a data da nota.')
 return {...common,op:'editItem',mode:'new',date:form.date,name:row.name,minimum:row.minimum,weight:row.weight??null}
}
const CSS = `
.hk-cost{display:grid;gap:18px;max-width:1500px;margin:0 auto;color:#241b35}
.hk-cost *{box-sizing:border-box}.hk-cost p{margin:5px 0;line-height:1.5}.hk-cost h2{font-size:20px;margin:0 0 5px}.hk-cost h3{font-size:15px;margin:0}.hk-cost .pc-muted{font-size:13px;color:#6e657d;line-height:1.45}
.hk-cost .pc-hero{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:stretch}
.hk-cost .pc-rate{background:linear-gradient(125deg,#38116a,#713bb4);border-radius:19px;padding:23px;color:#fff;display:flex;flex-direction:column;justify-content:space-between;gap:18px}
.hk-cost .pc-rate h2{color:#fff;font-size:15px}.hk-cost .pc-rate strong{font-size:clamp(29px,4vw,47px);letter-spacing:-1.5px;line-height:1.1}.hk-cost .pc-rate p,.hk-cost .pc-rate small{color:#eee4ff;font-size:13px}
.hk-cost .pc-hero-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.hk-cost .pc-metric{padding:17px;background:#fff;border:1px solid #e7e1ef;border-radius:15px;min-width:0}.hk-cost .pc-metric strong{display:block;font-size:clamp(18px,2vw,25px);margin-top:8px;overflow-wrap:anywhere;letter-spacing:-.3px}.hk-cost .pc-metric span{font-size:12px;color:#6d6479;display:block}
.hk-cost .pc-sheet{padding:20px;border-radius:17px;border:1px solid #e7e1ef;background:white;min-width:0}.hk-cost .pc-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.hk-cost .pc-actions{display:flex;gap:8px;flex-wrap:wrap}
.hk-cost .pc-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px;align-items:start}
.hk-cost .pc-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px;margin:14px 0}.hk-cost .pc-full{grid-column:1/-1}
.hk-cost label{display:grid;gap:5px;font-size:13px;font-weight:600;min-width:0}.hk-cost input:not([type=checkbox]),.hk-cost select{width:100%;min-width:0;padding:10px 11px;border:1px solid #dcd4e8;border-radius:9px;background:#fff;color:#221730;font:inherit;font-size:16px;height:43px}.hk-cost input:focus,.hk-cost select:focus{outline:2px solid #8a57c4;outline-offset:1px}
.hk-cost .pc-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 14px}.hk-cost .pc-chips button{padding:8px 11px;font-size:13px;background:#f4effb;color:#513282;border:1px solid #e9e0f6;border-radius:9px;cursor:pointer}.hk-cost .pc-chips button[aria-pressed=true]{background:#6632a4;color:white;border-color:#6632a4}
.hk-cost .pc-result{background:#f4eefc;border-radius:14px;padding:16px;margin:12px 0}.hk-cost .pc-result .pc-total{font-size:32px;color:#4d247d;font-weight:800;letter-spacing:-1px}.hk-cost .pc-breakdown{display:grid;gap:8px;margin-top:12px;font-size:13px}.hk-cost .pc-breakdown>div{display:flex;justify-content:space-between;gap:10px}
.hk-cost .pc-warning{padding:12px 14px;border:1px solid #f1d8ad;background:#fff9ed;color:#805617;border-radius:12px;font-size:13px;line-height:1.45}.hk-cost .pc-info{padding:12px 14px;background:#f3edf9;border-radius:12px;color:#573a7a;font-size:13px;line-height:1.45}
.hk-cost .pc-table{overflow:auto;margin-top:13px}.hk-cost table{width:100%;border-collapse:collapse;min-width:590px;font-size:13px}.hk-cost th{text-align:left;color:#6b6177;background:#f8f6fb;font-size:12px;font-weight:600;padding:11px;white-space:nowrap}.hk-cost td{padding:12px 11px;border-bottom:1px solid #eee9f3;vertical-align:middle;line-height:1.35}.hk-cost tr:last-child td{border-bottom:none}.hk-cost .pc-num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.hk-cost .pc-tag{display:inline-block;color:#916115;background:#fff3db;font-size:11px;border-radius:6px;padding:4px 6px;white-space:nowrap}
.hk-cost .pc-packs{display:grid;gap:8px;margin:11px 0}.hk-cost .pc-pack{display:grid;grid-template-columns:minmax(0,1fr) 70px 42px;gap:7px;align-items:end}.hk-cost .pc-pack button{height:43px;border:1px solid #e6dff0;background:#faf7ff;border-radius:9px;font-size:20px;color:#603596}
.hk-cost .pc-channel{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,115px) minmax(85px,auto);gap:9px;align-items:center;padding:10px 0;border-bottom:1px solid #eee9f3}.hk-cost .pc-channel strong{text-align:right;font-size:17px;color:#4f2881}.hk-cost .pc-channel:last-child{border:0}
.hk-cost .pc-check{display:flex;align-items:center;gap:8px;cursor:pointer}.hk-cost .pc-check input{width:17px;height:17px;accent-color:#713bb4;flex-shrink:0}.hk-cost .pc-empty{padding:24px 10px;text-align:center;color:#716581}.hk-cost .pc-search{max-width:280px}.hk-cost .pc-link{color:#6330a0;background:none;border:0;padding:5px 0;font-weight:700;cursor:pointer;text-align:left}
.hk-cost .pc-history{max-height:410px;overflow:auto}.hk-cost .pc-history th{position:sticky;top:0}.hk-cost .pc-details summary{cursor:pointer;font-weight:700;color:#53307c}.hk-cost .pc-status{font-size:13px;color:#22744e}
@media(max-width:900px){.hk-cost .pc-grid,.hk-cost .pc-hero{grid-template-columns:1fr}.hk-cost .pc-hero-summary{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:550px){.hk-cost .pc-hero-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.hk-cost .pc-sheet{padding:14px}.hk-cost .pc-rate{padding:17px}.hk-cost .pc-fields{gap:9px}.hk-cost .pc-channel{grid-template-columns:minmax(0,1fr) 83px 78px}.hk-cost .pc-channel strong{font-size:14px}}
`
export function createPricingCenter(React,baseRows) {
 const {createElement:h,useState,useRef}=React
 const field=(label,value,onChange,attrs={})=>h('label',null,label,h('input',{value,onChange:e=>onChange(e.target.value),...attrs}))
 const metric=(label,value)=>h('div',{className:'pc-metric'},h('span',null,label),h('strong',null,value))
 const cfg=({label,value,onChange,min=0,max,step='0.01'})=>field(label,value,onChange,{type:'number',min,max,step,inputMode:'decimal'})
 return function PricingCenter({state,busy,send,onStock,entryMode='editItem'}){
  const model=stockCostModel(state,baseRows)
  const [excluded,setExcluded]=useState([]),[grams,setGrams]=useState('500'),[loss,setLoss]=useState('0'),[extra,setExtra]=useState('0'),[margin,setMargin]=useState(''),[rates,setRates]=useState(['0','',''])
  const [packs,setPacks]=useState([]),[query,search]=useState(''),[tab,setTab]=useState('mass'),[showBuy,setShowBuy]=useState(false),[form,changeForm]=useState({index:'',supplier:'',brand:'',date:today(),unit:'kg',quantity:'',value:'',extra:'0',paid:''}),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const key=useRef(null),purchaseRef=useRef(null)
  const blended=blendedCost(model.rows,excluded),units=model.rows.filter(r=>r.unit==='un'),knownUnits=units.filter(r=>r.rate!=null)
  const selectedPacks=packs.map(p=>({...p,qty:Number(p.qty),rate:model.rows[Number(p.index)]?.rate??null}))
  const calculation=weight=>cupCost({rate:blended.rate,grams:Number(weight),loss:Number(loss),packaging:selectedPacks,extraCents:Math.round(Number(extra)*100)})
  const cup=calculation(grams),complete=!!cup&&!blended.missing.length&&packs.length>0
  const rows=model.rows.filter(r=>(tab==='mass'?r.unit==='g':r.unit==='un')&&normalize(r.name).includes(normalize(query)))
  const missing=blended.missing.length
  const amount=Number(form.quantity)*(form.unit==='kg'?1000:1)
  const total=Math.round(Number(form.value||0)*100)+Math.round(Number(form.extra||0)*100)
  const item=model.rows[Number(form.index)],ready=item&&form.index!==''
  const update=(k,v)=>{changeForm(old=>({...old,[k]:v}));setError('');setNotice('')}
  function openBuy(index){
   setShowBuy(true);setError('');setNotice('')
   if(index!=null){const row=model.rows[index];changeForm(f=>({...f,index:String(index),unit:row.unit==='g'?'kg':'un',quantity:'',value:'',extra:'0',paid:''}))}
   requestAnimationFrame(()=>purchaseRef.current?.scrollIntoView({behavior:'smooth',block:'start'}))
  }
  async function submit(e){
   e.preventDefault();if(busy||!ready)return
   setError('');setNotice('')
   try{
    if(!key.current)key.current=crypto.randomUUID()
    const payload=purchasePayload(item,form,state.buying?.version??0,key.current,entryMode)
    const duplicate=model.entries.some(r=>r.index===item.index&&today(r.time)===form.date&&normalize(r.supplier)===normalize(form.supplier)&&r.quantity===payload.pack&&r.total===payload.price+payload.extra)
    if(duplicate&&!confirm('Já existe uma entrada com a mesma data, fornecedor, quantidade e valor. É outra compra?'))return
    if(await send(payload,'Compra recebida e custo atualizado')){
     key.current=null
     changeForm(f=>({...f,quantity:'',value:'',extra:'0',paid:''}))
     setNotice('Entrada registrada. O custo médio foi atualizado automaticamente.')
    }else setError('Não foi possível registrar. Confira o aviso do painel e tente novamente.')
   }catch(e){setError(e.message||'Confira a compra.')}
  }
  const stockOption=r=>h('option',{key:r.index,value:String(r.index)},r.name+' · '+r.unit)
  const priceRows=['Venda direta','iFood','99Food'].map((channel,i)=>{
   const p=complete?suggestedPrice(cup.total,margin,rates[i]):null
   return h('div',{className:'pc-channel',key:channel},h('b',null,channel),field('Taxas (%)',rates[i],v=>setRates(old=>old.map((n,j)=>j===i?v:n)),{type:'number',step:'0.1',min:0,max:99.99,placeholder:'Informe'}),h('strong',null,money(p)))
  })
  const catalog=(state.catalog??[]).flatMap((p,i)=>{
   const variants=state.sizeOptions?.[i]??[]
   if(variants.length)return variants.filter(v=>!v.paused).map(v=>({key:i+':'+v.index,name:p.name+' · '+v.name,use:v.needsInput?null:v.use,grams:v.needsInput?null:recipeCost(v.use,model.rows)?.grams,price:v.price,priceMode:p.priceMode}))
   return [{key:String(i),name:p.name,use:p.use,grams:p.weightGrams||null,price:p.price,priceMode:p.priceMode}]
  })
  return h('div',{className:'hk-cost'},h('style',null,CSS),
   h('div',{className:'pc-hero'},
    h('section',{className:'pc-rate'},h('div',null,h('h2',null,'Custo médio dos ingredientes'),h('p',null,'Total das compras recebidas ÷ peso comprado')),h('div',null,h('strong',null,money(blended.rate==null?null:blended.rate*1000)),h('small',null,' / kg'),h('p',null,perGram(blended.rate)+' / g')),h('small',null,blended.rate==null?'Registre a primeira compra em gramas.':num(blended.known.length,0)+' insumos com preço · média histórica ponderada')),
    h('div',{className:'pc-hero-summary'},metric('Ingredientes comprados',num(blended.grams/1000,3)+' kg'),metric('Valor dos ingredientes',money(blended.cents)),metric('Compras recebidas',num(model.entries.length,0)),metric('Insumos sem preço',num(missing,0)))),
   (missing>0||blended.unknown>0||model.invalid>0)&&h('div',{className:'pc-warning',role:'status'},missing>0?'Custo parcial: '+blended.missing.map(r=>r.name).join(', ')+' sem compra precificada. ':null,blended.unknown>0?blended.unknown+' reposição(ões) sem preço ficaram de fora da média. ':null,model.invalid>0?model.invalid+' registro(s) com dados inválidos não foram incluídos.':null),
   h('div',{className:'pc-row'},h('div',null,h('h2',null,'Simular custo do copo'),h('p',{className:'pc-muted'},'Informe o peso real de alimento, não a capacidade em ml.')),h('div',{className:'pc-actions'},h('button',{type:'button',className:'soft',onClick:onStock},'Cadastrar insumo no estoque'),h('button',{type:'button',className:'primary',onClick:()=>openBuy()},'+ Registrar compra'))),
   showBuy&&h('section',{className:'pc-sheet',ref:purchaseRef},
    h('div',{className:'pc-row'},h('div',null,h('h2',null,'Registrar linha da nota'),h('p',{className:'pc-muted'},'Use somente compras que ainda não foram recebidas no estoque.')),h('button',{type:'button',className:'soft',disabled:busy,onClick:()=>setShowBuy(false)},'Fechar')),
    h('form',{onSubmit:submit},h('fieldset',{disabled:busy},
     h('div',{className:'pc-fields'},
      h('label',{className:'pc-full'},'Insumo do estoque',h('select',{required:true,value:form.index,onChange:e=>{const r=model.rows[Number(e.target.value)];changeForm(f=>({...f,index:e.target.value,unit:r?.unit==='un'?'un':'kg',quantity:''}));setError('')}},h('option',{value:''},'Selecione um item'),...model.rows.map(stockOption))),
      field('Fornecedor',form.supplier,v=>update('supplier',v),{required:true,maxLength:80,list:'pc-suppliers'}),field('Marca (opcional)',form.brand,v=>update('brand',v),{maxLength:80}),
      h('datalist',{id:'pc-suppliers'},...[...new Set([...(state.suppliers?.records??[]).map(s=>s.name),...model.entries.map(r=>r.supplier)].filter(Boolean))].map(s=>h('option',{key:s,value:s}))),
      entryMode==='editItem'&&field('Data da nota',form.date,v=>update('date',v),{type:'date',required:true,max:today(),min:'1900-01-01'}),
      h('label',null,'Unidade',h('select',{value:form.unit,onChange:e=>update('unit',e.target.value)},...(item?.unit==='un'?[h('option',{key:'un',value:'un'},'unidades')]:[h('option',{key:'kg',value:'kg'},'kg'),h('option',{key:'g',value:'g'},'gramas')]))),
      field('Quantidade total comprada',form.quantity,v=>update('quantity',v),{required:true,type:'number',min:form.unit==='kg'?.001:1,step:form.unit==='kg'?.001:1,inputMode:'decimal'}),
      field('Valor total da linha (R$)',form.value,v=>update('value',v),{required:true,type:'number',min:.01,step:.01,inputMode:'decimal'}),
      cfg({label:'Frete/extras rateados (R$)',value:form.extra,onChange:v=>update('extra',v)}),
      cfg({label:'Valor pago (opcional, R$)',value:form.paid,onChange:v=>update('paid',v)})),
     h('div',{className:'pc-info'},'Total da entrada: ',h('b',null,money(total)),ready&&amount>0&&total>0?' · '+money(total/amount*(item.unit==='g'?1000:1))+'/'+(item.unit==='g'?'kg':'un'):'',' · Esta operação também aumenta o estoque.'),
     error&&h('p',{className:'pc-warning',role:'alert'},error),notice&&h('p',{className:'pc-status',role:'status'},notice),
     h('button',{className:'primary',disabled:busy||!ready,type:'submit'},busy?'Salvando…':'Salvar e dar entrada')))),
   h('div',{className:'pc-grid'},
    h('section',{className:'pc-sheet'},h('h2',null,'Custo de produção'),h('div',{className:'pc-fields'},
     cfg({label:'Peso do alimento (g)',value:grams,onChange:setGrams,min:1,step:1}),cfg({label:'Perda de ingredientes (%)',value:loss,onChange:setLoss,max:99,step:0.1})),
     h('div',{className:'pc-chips'},...[250,300,400,500,700,1000].map(g=>h('button',{key:g,type:'button','aria-pressed':Number(grams)===g,onClick:()=>setGrams(String(g))},g+' g'))),
     h('div',{className:'pc-row'},h('h3',null,'Embalagens e acessórios'),h('button',{type:'button',className:'pc-link',disabled:!units.length,onClick:()=>setPacks(old=>[...old,{index:String(knownUnits[0]?.index??units[0].index),qty:'1'}])},'+ Adicionar')),
     !packs.length&&h('p',{className:'pc-muted'},'Adicione copo, tampa, colher e sacola para incluir seus custos.'),
     h('div',{className:'pc-packs'},...packs.map((p,i)=>h('div',{key:i,className:'pc-pack'},
      h('label',null,'Item',h('select',{value:p.index,onChange:e=>setPacks(old=>old.map((x,j)=>i===j?{...x,index:e.target.value}:x))},...units.map(r=>h('option',{key:r.index,value:String(r.index)},r.name+' · '+money(r.rate)+'/un')))),
      field('Qtd.',p.qty,v=>setPacks(old=>old.map((x,j)=>i===j?{...x,qty:v}:x)),{type:'number',min:1,step:1}),h('button',{type:'button','aria-label':'Remover embalagem',onClick:()=>setPacks(old=>old.filter((_,j)=>j!==i))},'×')))),
     cfg({label:'Outras despesas por copo (R$)',value:extra,onChange:setExtra}),
     h('div',{className:'pc-result'},h('span',{className:'pc-muted'},complete?'Custo estimado do copo':'Custo parcial / estimado'),h('div',{className:'pc-total','aria-live':'polite'},money(cup?.total)),
       h('div',{className:'pc-breakdown'},...[[ 'Ingredientes por peso',cup?.ingredients],['Embalagens',cup?.packs],['Outras despesas',cup?.extra]].map(([l,v])=>h('div',{key:l},h('span',null,l),h('b',null,money(v)))))),
     !complete&&h('p',{className:'pc-muted'},'Para calcular preços de venda, informe os custos dos ingredientes selecionados e pelo menos uma embalagem com preço.')),
    h('section',{className:'pc-sheet'},h('h2',null,'Quanto cobrar'),h('p',{className:'pc-muted'},'Margem é a porcentagem que sobra sobre o preço de venda depois dos custos e taxas informados.'),
     h('div',{className:'pc-fields'},cfg({label:'Margem desejada (%)',value:margin,onChange:setMargin,max:99,step:0.1})),
     ...priceRows,
     h('p',{className:'pc-muted'},'Informe comissões, impostos e taxas percentuais de cada canal. Inclua despesas fixas por copo no campo anterior. Valores não alteram o cardápio automaticamente.'),
     present(margin)&&rates.some(r=>present(r)&&Number(r)+Number(margin)>=100)&&h('p',{className:'pc-warning'},'A soma da margem com a taxa deve ser menor que 100%.'),
     h('details',{className:'pc-details'},h('summary',null,'Como o preço é calculado'),h('p',{className:'pc-muted'},'Custo total ÷ (1 − margem desejada − taxa do canal). O resultado é arredondado para cima aos centavos.')))),
   h('section',{className:'pc-sheet'},h('div',{className:'pc-row'},h('div',null,h('h2',null,'Custo por tamanho'),h('p',{className:'pc-muted'},'Mesmas embalagens, perdas e despesas do simulador. Use o peso líquido real.'))),
    h('div',{className:'pc-table'},h('table',null,h('thead',null,h('tr',null,...['Peso','Ingredientes','Custo estimado','Venda direta','iFood','99Food'].map((v,i)=>h('th',{key:v,className:i?'pc-num':''},v)))),
     h('tbody',null,...[250,300,400,500,700,1000].map(g=>{const c=calculation(g);return h('tr',{key:g},h('td',null,g+' g'),h('td',{className:'pc-num'},money(c?.ingredients)),h('td',{className:'pc-num'},h('b',null,money(c?.total))),...rates.map((r,i)=>h('td',{key:i,className:'pc-num'},money(c&&!missing&&packs.length?suggestedPrice(c.total,margin,r):null))))}))))),
   h('section',{className:'pc-sheet'},
    h('div',{className:'pc-row'},h('div',null,h('h2',null,'Custos por insumo'),h('p',{className:'pc-muted'},'Média ponderada de todas as entradas com valor, incluindo extras.')),h('input',{className:'pc-search',type:'search',value:query,onChange:e=>search(e.target.value),placeholder:'Buscar ingrediente…','aria-label':'Buscar insumo'})),
    h('div',{className:'pc-chips'},h('button',{type:'button','aria-pressed':tab==='mass',onClick:()=>setTab('mass')},'Ingredientes (g)'),h('button',{type:'button','aria-pressed':tab==='unit',onClick:()=>setTab('unit')},'Itens por unidade')),
    tab==='mass'&&h('p',{className:'pc-muted'},'Desmarque materiais que não entram na média alimentar, como produtos de limpeza. A seleção vale para esta simulação.'),
    h('div',{className:'pc-table'},h('table',null,h('thead',null,h('tr',null,...[tab==='mass'?'Insumo / incluir na média':'Item','Saldo atual','Total comprado','Valor comprado',tab==='mass'?'R$/kg':'R$/un',tab==='mass'?'R$/g':'Compras',''].map((v,i)=>h('th',{key:i,className:i>0&&i<6?'pc-num':''},v)))),
     h('tbody',null,...rows.map(r=>h('tr',{key:r.index},
      h('td',null,tab==='mass'?h('label',{className:'pc-check'},h('input',{type:'checkbox',checked:!excluded.includes(r.index),onChange:()=>setExcluded(old=>old.includes(r.index)?old.filter(i=>i!==r.index):[...old,r.index])}),r.name):h('b',null,r.name),r.rate==null&&h('span',{className:'pc-tag'},'Sem preço'),r.unknown>0&&h('div',{className:'pc-muted'},r.unknown+' entrada(s) sem valor')),
      h('td',{className:'pc-num'},num(r.stock,0)+' '+r.unit),h('td',{className:'pc-num'},r.unit==='g'?num(r.quantity/1000,3)+' kg':num(r.quantity,0)+' un'),
      h('td',{className:'pc-num'},money(r.cents)),h('td',{className:'pc-num'},h('b',null,money(r.rate==null?null:r.rate*(r.unit==='g'?1000:1)))),h('td',{className:'pc-num'},r.unit==='g'?perGram(r.rate):r.count),
      h('td',null,h('button',{type:'button',className:'pc-link',onClick:()=>openBuy(r.index)},'Dar entrada'))))))),
    !rows.length&&h('p',{className:'pc-empty'},'Nenhum item encontrado.')),
   h('section',{className:'pc-sheet'},h('h2',null,'Custo das fichas do cardápio'),h('p',{className:'pc-muted'},'Calcula o custo dos ingredientes e embalagens realmente configurados na ficha técnica, sem usar a média geral. Não inclui escolhas opcionais, despesas, perdas ou taxas.'),
    !catalog.length?h('p',{className:'pc-empty'},'Cadastre os produtos e suas fichas técnicas no cardápio.'):h('div',{className:'pc-table'},h('table',null,h('thead',null,h('tr',null,...['Produto / tamanho','Peso cadastrado','Custo da ficha','Preço base atual','Diferença bruta'].map((v,i)=>h('th',{key:v,className:i?'pc-num':''},v)))),
     h('tbody',null,...catalog.map(p=>{const cost=recipeCost(p.use,model.rows);return h('tr',{key:p.key},h('td',null,h('b',null,p.name),cost?.missing.length?h('div',{className:'pc-muted'},'Falta preço: '+cost.missing.join(', ')):!cost?h('div',{className:'pc-muted'},'Ficha sem consumo definido'):null),h('td',{className:'pc-num'},p.grams>0?num(p.grams,0)+' g':'—'),h('td',{className:'pc-num'},money(cost?.total)),h('td',{className:'pc-num'},p.priceMode==='from'?'A partir de '+money(p.price):money(p.price)),h('td',{className:'pc-num'},cost?.total!=null&&Number.isFinite(p.price)&&p.price>0&&p.priceMode!=='from'?money(p.price-cost.total):'—'))}))))),
   h('section',{className:'pc-sheet'},h('div',{className:'pc-row'},h('div',null,h('h2',null,'Histórico de entradas usadas no cálculo'),h('p',{className:'pc-muted'},'Compras confirmadas no estoque. Correções de reposição recalculam a média.')),h('button',{type:'button',className:'soft',onClick:onStock},'Ver estoque / corrigir')) ,
    model.manualPurchases>0&&h('p',{className:'pc-warning'},model.manualPurchases+' compra(s) manual(is) em Fornecedores não entram automaticamente na média, pois podem existir em duplicidade com o estoque ou não ter peso confirmado. Confira antes de registrar a entrada.'),
    !model.entries.length?h('p',{className:'pc-empty'},'Nenhuma compra precificada. Registre as linhas das notas para começar.'):h('div',{className:'pc-table pc-history'},h('table',null,h('thead',null,h('tr',null,...['Data','Insumo','Fornecedor','Quantidade','Total','Custo unitário'].map((v,i)=>h('th',{key:v,className:i>=3?'pc-num':''},v)))),
     h('tbody',null,...model.entries.map(r=>h('tr',{key:r.key},h('td',null,today(r.time).split('-').reverse().join('/')),h('td',null,r.name),h('td',null,r.supplier),h('td',{className:'pc-num'},r.unit==='g'?num(r.quantity/1000,3)+' kg':num(r.quantity,0)+' un'),h('td',{className:'pc-num'},money(r.total)),h('td',{className:'pc-num'},money(r.total/r.quantity*(r.unit==='g'?1000:1))+'/'+(r.unit==='g'?'kg':'un'))))))))
  )
 }
}
