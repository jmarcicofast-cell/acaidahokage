// Administrative controls for the fixed delivery fee.
function HKDeliveryRates({state,send,busy}){
 const h=Be.createElement,policy=state.deliverySettings||{version:0,enabled:false}
 const [enabled,setEnabled]=Be.useState(policy.enabled)
 Be.useEffect(()=>{setEnabled(policy.enabled)},[policy.version])
 async function save(e){e.preventDefault();await send({kind:'deliverySettings',version:policy.version,enabled},'Configuração de entrega salva')}
 return h('section',{className:'sheet pad',style:{maxWidth:650,margin:'0 auto'}},
  h('div',{className:'apart'},h('h2',null,'Taxa de entrega'),h('span',{className:'test'},policy.enabled?'Ativada':'Desativada')),
  h('div',{className:'apart',style:{background:'#f2ebff',padding:'18px',borderRadius:12,margin:'16px 0'}},h('b',null,'Frete fixo por pedido'),h('strong',{style:{fontSize:'1.5rem'}},'R$ 5,00')),
  h('p',null,'O valor independe da distância e da quantidade de copos. Confira o endereço e a viabilidade da entrega antes de aceitar o pedido.'),
  h('form',{onSubmit:save},
   h('label',{style:{display:'flex',gap:10,alignItems:'center',margin:'16px 0'}},h('input',{type:'checkbox',checked:enabled,disabled:busy,onChange:e=>setEnabled(e.target.checked)}),'Habilitar entregas no cardápio'),
   h('button',{className:'primary',disabled:busy,type:'submit'},busy?'Salvando…':'Salvar configurações')))
}
