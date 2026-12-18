// One catalog card per product; each cart entry stores its own size and choices.
function HkOrderForm({submit,busy,shop=false,config=null}){
 const h=Be.createElement,[cart,setCart]=Be.useState([]),[person,setPerson]=Be.useState(0),[method,setMethod]=Be.useState(0),[edit,setEdit]=Be.useState(null)
 const [address,setAddress]=Be.useState({name:"",phone:"",cep:"",street:"",number:"",complement:"",district:"",city:"Rio de Janeiro",notes:""}),[geoError,setGeoError]=Be.useState("")
 const dialog=Be.useRef(null),checkout=Be.useRef(null)
 const [visible,show]=Be.useState(false)
 Be.useEffect(()=>{if(!checkout.current)return;const obs=new IntersectionObserver(([e])=>show(e.isIntersecting),{threshold:.16});obs.observe(checkout.current);return()=>obs.disconnect()},[])
 Be.useEffect(()=>{if(edit!==null&&!dialog.current?.open)dialog.current?.showModal();if(edit===null&&dialog.current?.open)dialog.current.close()},[edit])
 const real=!!config
 const zone=real&&config.zones?.find(z=>z.district===address.district&&z.city===address.city)
 const km=real&&config.origin&&Number.isFinite(address.latitude)?hkDistance(config.origin,address):null
 const tier=km!==null?(config.tiers||[]).find(t=>km<=t.km):null
 const validArea=real&&(config.origin?!!tier:!!zone)
 const complete=real&&config.enabled&&validArea&&config.methods.includes(method)&&["name","phone","cep","street","number","district","city"].every(k=>address[k].trim())&&address.cep.replace(/\D/g,"").length===8
 const count=cart.length,fee=count?(real?(tier?.fee??zone?.fee??0):ft[person].fee):0,subtotal=cart.reduce((s,line)=>s+line.total,0)
 function options(p){return (p.sizeOptions||[]).filter(v=>!v.paused)}
 function start(index,existing){
  const p=kt[index],variants=options(p)
  setEdit(existing?{...existing,choices:structuredClone(existing.choices)}:{index,id:Sa(),variant:variants.length?null:undefined,choices:(p.groups||[]).map(()=>[])})
 }
 function calculate(d){
  const p=kt[d.index],sizes=p.sizeOptions||[],groups=p.groups||[]
  const size=sizes.find(v=>v.index===d.variant),sized=sizes.length>0
  let valid=!sized||!!size&&!size.paused&&!size.needsInput,extra=0,replacements=0
  const base=sized?(size?.price??0):p.price
  groups.forEach((g,j)=>{
   const ids=d.choices[j]||[],min=g.min??(g.required?1:0),max=g.max??(g.type==='Especificações'?1:Math.max(1,g.options.length))
   if(ids.length<min||ids.length>max)valid=false
   for(const k of ids){
    const x=g.options[k]
    if(!x||!availableOption(g,x,sized)){valid=false;continue}
    extra+=x.price;if(x.mode==='base')replacements++
   }
  })
  return {total:base+extra,valid:valid&&replacements<=1&&validUnitPrice(base,extra),size}
 }
 function priceInfo(p){
  const sizes=p.sizeOptions||[],groups=p.groups||[]
  const values=sizes.length?sizes.filter(v=>!v.paused&&!v.needsInput).map(v=>minimumPrice(v.price,groups,true)):[minimumPrice(p.price,groups)]
  const available=values.filter(v=>v!==null)
  return {blocked:!available.length,label:!available.length?'Indisponível':pricingMode(p.priceMode)==='from'||sizes.length?'A partir de '+ae(Math.min(...available)):ae(p.price)}
 }
 function finish(){
  if(!edit||busy)return
  const result=calculate(edit)
  if(!result.valid)return
  if(!cart.some(x=>x.id===edit.id)&&cart.length>=10)return
  const line={...edit,total:result.total}
  setCart(old=>old.some(x=>x.id===line.id)?old.map(x=>x.id===line.id?line:x):[...old,line]);setEdit(null)
 }
 function send(){
  if(!cart.length||busy||real&&!complete||!cart.every(x=>calculate(x).valid))return
  const q=kt.map(()=>0),sizes=kt.map(()=>[]),choices=kt.map(()=>[])
  for(const line of cart){q[line.index]++;if(line.variant!=null)sizes[line.index].push(line.variant);choices[line.index].push(line.choices)}
  submit({person,method,q,sizes,choices,menuVersion:kt[0]?.menuVersion??0,...(real?{address,configVersion:config.version}:{})})
 }
 function card(p,i){
  const info=priceInfo(p),n=cart.filter(x=>x.index===i).length
  return h('article',{key:i,className:'flavor '+p.art+(n?' picked':'')},
   h('div',{className:'drawing'},h('img',{src:p.photo||ve.assets+p.art+'.svg',alt:p.photo?p.name:'',className:p.photo?'hcSavedPhoto':''})),
   h('div',{className:'details'},
    p.suggestion&&h('small',{style:{color:'#652885',fontWeight:700}},'Para você · '+p.suggestion.reason),
    h('h3',null,p.name),h('p',null,p.desc),
    h('div',{className:'apart'},h('strong',null,info.label),h('button',{type:'button',className:'addFlavor',disabled:busy||count>=10||info.blocked,onClick:()=>start(i)},info.blocked?'Indisponível':'Escolher opções'+(n?' ('+n+' no pedido)':'')))))
 }
 const current=edit&&kt[edit.index],calc=edit&&calculate(edit)
 const selection=edit&&h('dialog',{ref:dialog,className:'hkCustomizeDialog',onCancel:e=>{e.preventDefault();setEdit(null)},onClick:e=>{if(e.target===dialog.current)setEdit(null)}},
  h('header',null,h('h2',null,current.name),h('button',{type:'button',className:'soft','aria-label':'Fechar personalização',onClick:()=>setEdit(null)},'×')),
  h('div',{className:'hkCustomizeBody'},
   current.photo&&h('img',{className:'hkCustomizePhoto',src:current.photo,alt:current.name}),h('p',null,current.desc),
   (current.sizeOptions||[]).length>0&&h('section',{className:'hkCup'},h('b',null,'Tamanho'),h('small',null,'Obrigatório · escolha 1'),
    ...options(current).map(v=>h('button',{type:'button',key:v.index,disabled:busy||v.needsInput,'aria-pressed':edit.variant===v.index,onClick:()=>setEdit({...edit,variant:v.index})},h('span',null,v.name),h('small',null,v.needsInput?'Indisponível':ae(v.price))))),
   ...(current.groups||[]).map((g,j)=>{
    if(!g.required&&!g.options.length)return null
    const ids=edit.choices[j]||[],min=g.min??(g.required?1:0),max=g.max??(g.type==='Especificações'?1:Math.max(1,g.options.length))
    return h('section',{key:j,className:'hkCup'},h('b',null,g.name),h('small',null,min?'Obrigatório · '+min+' a '+max:'Opcional · até '+max),
     ...g.options.map((x,k)=>{
      if(x.paused)return null
      const checked=ids.includes(k),available=availableOption(g,x,!!current.sizeOptions?.length)
      return h('button',{type:'button',key:k,disabled:busy||!available||(!checked&&max>1&&ids.length>=max),'aria-pressed':checked,onClick:()=>{
       const next=structuredClone(edit.choices);next[j]=checked?ids.filter(i=>i!==k):max===1?[k]:[...ids,k];setEdit({...edit,choices:next})
      }},x.image&&h('img',{src:x.image,alt:''}),h('span',null,x.name),h('small',null,!available?'Indisponível':x.price?'+'+ae(x.price):'Incluído'))
     }))
   })),
  h('footer',null,h('div',{'aria-live':'polite'},h('small',null,'Total deste item'),h('strong',null,ae(calc.total))),
   h('button',{type:'button',className:'primary',disabled:busy||!calc.valid,onClick:finish},cart.some(x=>x.id===edit.id)?'Salvar alterações':'Adicionar ao pedido'),
   !calc.valid&&h('small',null,'Complete as escolhas obrigatórias e selecione um valor positivo.')))
 const checkoutPanel=h('section',{ref:checkout,className:'sheet checkout',tabIndex:-1},
  h('h2',null,'Seu pedido'),h('div',{className:'linesCart','aria-live':'polite'},count?cart.map(line=>{const p=kt[line.index],size=(p.sizeOptions||[]).find(v=>v.index===line.variant);return h('article',{key:line.id,className:'hkConfiguredLine'},h('div',{className:'apart'},h('b',null,p.name+(size?' · '+size.name:'')),h('strong',null,ae(line.total))),h('small',null,(p.groups||[]).map((g,j)=>(line.choices[j]||[]).map(k=>g.options[k]?.name).filter(Boolean).join(', ')).filter(Boolean).join(' · ')),h('div',{className:'row'},h('button',{type:'button',className:'link',disabled:busy,onClick:()=>start(line.index,line)},'Editar'),h('button',{type:'button',className:'link',disabled:busy,onClick:()=>setCart(old=>old.filter(x=>x.id!==line.id))},'Remover')))}):h('p',null,'Adicione um açaí para começar.')),
  real?h('div',{className:'hkDeliveryFields'},
   h('h3',null,'Dados de entrega'),
   ...[['name','Nome completo'],['phone','Telefone com DDD'],['cep','CEP'],['street','Rua'],['number','Número'],['complement','Complemento (opcional)']].map(([k,label])=>h('label',{key:k},label,h('input',{value:address[k],required:!['complement'].includes(k),inputMode:k==='phone'||k==='cep'?'numeric':undefined,onChange:e=>setAddress({...address,[k]:e.target.value,...(['cep','street','number'].includes(k)?{latitude:undefined,longitude:undefined}:{})})}))),
   config.origin?h('div',null,...[['district','Bairro'],['city','Cidade']].map(([k,label])=>h('label',{key:k},label,h('input',{value:address[k],onChange:e=>setAddress({...address,[k]:e.target.value,latitude:undefined,longitude:undefined})}))),
     h('button',{type:'button',className:'soft',onClick:()=>{setGeoError('Localizando…');navigator.geolocation?.getCurrentPosition(p=>{setAddress(old=>({...old,latitude:p.coords.latitude,longitude:p.coords.longitude}));setGeoError('Localização confirmada. Confira o endereço acima.')},()=>setGeoError('Não foi possível confirmar o GPS. Autorize a localização no navegador.'),{enableHighAccuracy:true,timeout:15000})}},'Confirmar localização neste endereço'),
     geoError&&h('p',{role:'status'},geoError),km!==null&&h('p',null,tier?km.toFixed(1)+' km · previsão '+tier.minutes+' min':'Fora do raio de 5 km')):
     h('label',null,'Bairro e cidade',h('select',{value:address.district+'|'+address.city,onChange:e=>{const [district,city]=e.target.value.split('|');setAddress({...address,district,city})}},h('option',{value:'|Rio de Janeiro'},'Selecione'),...(config.zones||[]).map(z=>h('option',{key:z.district+'|'+z.city,value:z.district+'|'+z.city},z.district+' · '+z.city+' · '+ae(z.fee))))),
   h('label',null,'Referência / observações',h('textarea',{value:address.notes,maxLength:200,onChange:e=>setAddress({...address,notes:e.target.value})})),
   h('label',null,'Forma de pagamento',h('select',{value:config.methods.includes(method)?method:'',onChange:e=>setMethod(Number(e.target.value))},h('option',{value:'',disabled:true},'Selecione'),...config.methods.map(i=>h('option',{key:i,value:i},['Pix','Cartão na entrega','Dinheiro na entrega'][i])))),
   method===0&&config.pixInstructions&&h('p',null,config.pixInstructions),
   !config.enabled&&h('p',{role:'status'},'Pedidos online temporariamente fechados.')):h(Be.Fragment,null,h(cs,{label:'Cliente de teste',list:ft.map(p=>p.name+' · '+p.district),value:person,set:setPerson}),
  h('p',{className:'caption'},ft[person].street+' · '+ft[person].district),
  h(cs,{label:'Forma de pagamento simulada',list:Gt,value:method,set:setMethod})),
  h('div',{className:'summary'},h('div',null,'Subtotal',h('span',null,ae(subtotal))),h('div',null,'Entrega',h('span',null,ae(fee))),h('div',null,h('b',null,'Total'),h('b',null,ae(subtotal+fee)))),
  h('button',{type:'button',className:'primary wide',disabled:busy||!count||real&&!complete||!cart.every(x=>calculate(x).valid),onClick:send},busy?'Registrando…':real?'Confirmar pedido':'Simular pedido'))
 const sorted=kt.map((p,i)=>({p,i})).sort((x,y)=>(y.p.suggestion?.score??0)-(x.p.suggestion?.score??0)||(x.p.category??'').localeCompare(y.p.category??'','pt-BR'))
 return h('div',{className:shop?'shopgrid':'ordering'},h('section',{id:'sabores'},h('div',{className:'apart'},h('h2',null,'Escolha seu açaí'),h('small',null,count+' de 10 itens')),...sorted.map(({p,i})=>card(p,i))),checkoutPanel,selection,shop&&!!count&&!visible&&h('button',{className:'cartJump',onClick:()=>checkout.current?.scrollIntoView({block:'start'})},'Ver pedido ('+count+')',h('b',null,ae(subtotal+fee))))
}
