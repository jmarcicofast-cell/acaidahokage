// Administrative delivery policy. Values stay blank until an operator saves them.
function HKDeliveryRates({state,send,busy}){
 const h=Be.createElement,policy=state.deliverySettings||{version:0,radiusKm:4,fees:[null,null,null,null],enabled:false}
 const formData=()=>({radiusKm:policy.radiusKm,fees:policy.fees.map(v=>v===null?'':(v/100).toFixed(2).replace('.',',')),enabled:policy.enabled})
 const [draft,set]=Be.useState(formData),[error,fail]=Be.useState('')
 Be.useEffect(()=>{set(formData());fail('')},[policy.version])
 const parse=v=>/^(?:\d{1,4})(?:[,.]\d{1,2})?$/.test(v.trim())?Math.round(Number(v.replace(',','.'))*100):null
 async function save(e){e.preventDefault();fail('')
  const fees=draft.fees.map(v=>v.trim()===''?null:parse(v))
  if(draft.fees.some((v,i)=>v.trim()!==''&&fees[i]===null)){fail('Confira os valores em reais.');return}
  if(draft.enabled&&fees.slice(0,draft.radiusKm).some(v=>v===null)){fail('Preencha todas as faixas atendidas para ativar.');return}
  await send({kind:'deliverySettings',version:policy.version,radiusKm:draft.radiusKm,fees,enabled:draft.enabled},'Configuração de entrega salva')
 }
 return h('section',{className:'sheet pad',style:{maxWidth:850,margin:'0 auto'}},
 h('div',{className:'apart'},h('h2',null,'Área de entrega e taxas'),h('span',{className:'test'},policy.enabled?'Ativada':'Desativada')),
 h('p',null,'O raio é medido em linha reta a partir da loja. O cliente vê a taxa antes de confirmar.'),
 h('form',{onSubmit:save},h('label',null,'Raio máximo atendido',h('select',{value:draft.radiusKm,disabled:busy,onChange:e=>set({...draft,radiusKm:Number(e.target.value)})},...[1,2,3,4].map(n=>h('option',{key:n,value:n},n+' km')))),
 h('div',{style:{display:'grid',gap:10,margin:'20px 0'}},h('div',{className:'apart'},h('b',null,'Faixa de distância'),h('b',null,'Taxa de entrega')),
 ...draft.fees.map((v,i)=>h('div',{key:i,style:{display:'grid',gridTemplateColumns:'1fr minmax(125px,180px)',gap:12,alignItems:'center',borderTop:'1px solid #ded6e7',paddingTop:10,opacity:i>=draft.radiusKm ? 0.5 : 1}},h('div',null,h('b',null,i===0?'Até 1 km':'Acima de '+i+' até '+(i+1)+' km'),i>=draft.radiusKm&&h('p',{className:'caption'},'Fora da área selecionada')),h('label',null,h('span',null,'R$'),h('input',{value:v,placeholder:'Não definida',inputMode:'decimal',disabled:busy||i>=draft.radiusKm,'aria-label':'Taxa até '+(i+1)+' km',onChange:e=>set({...draft,fees:draft.fees.map((x,j)=>j===i?e.target.value:x)})})))),
 h('label',{style:{display:'flex',gap:10,alignItems:'center'}},h('input',{type:'checkbox',checked:draft.enabled,disabled:busy,onChange:e=>set({...draft,enabled:e.target.checked})}),'Ativar área de entrega')),
 h('p',{className:'caption'},'Pedidos fora do raio ou sem taxa definida não serão confirmados. Use R$ 0,00 para frete grátis.'),
 error&&h('p',{role:'alert',className:'error'},error),h('button',{className:'primary',disabled:busy,type:'submit'},busy?'Salvando…':'Salvar configurações')))
}
