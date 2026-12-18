function hkDistance(a,b){
 const rad=Math.PI/180,dlat=(b.latitude-a.latitude)*rad,dlon=(b.longitude-a.longitude)*rad
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.sin(dlat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dlon/2)**2)))
}
function hkOrderPerson(o){
 const d=o.customerDelivery
 return d?{...d,street:d.street+', '+d.number+(d.complement?' · '+d.complement:'')}:ft[o.person]
}
function hkDestination(o){
 const d=o.customerDelivery
 return d?d.street+', '+d.number+', '+d.district+', '+d.city+', '+d.cep:''
}
function HkOrderChat({order,send,staff=false}){
 const h=Be.createElement,[message,set]=Be.useState(''),[busy,lock]=Be.useState(false),[error,fail]=Be.useState('')
 async function post(e){e.preventDefault();if(busy||!message.trim())return;lock(true);fail('');try{await send({kind:'orderChat',id:order.id,text:message.trim(),key:Sa()});set('')}catch(e){fail(e.message)}finally{lock(false)}}
 return h('section',{className:'hkChat'},h('h3',null,staff?'Conversa com cliente':'Chat com a loja'),
  h('div',{className:'hkMessages','aria-live':'polite'},...(order.messages||[]).map(m=>h('div',{key:m.key,className:'hkMessage '+(m.from===(staff?'loja':'cliente')?'mine':'')},h('small',null,m.from==='loja'?'Loja':'Cliente',' · ',new Date(m.at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})),h('p',null,m.text)))),
  error&&h('p',{role:'alert'},error),h('form',{onSubmit:post},h('label',null,'Mensagem',h('textarea',{maxLength:500,value:message,onChange:e=>set(e.target.value),required:true})),h('button',{className:'primary',disabled:busy||!message.trim()},busy?'Enviando…':'Enviar mensagem')))
}
function HkCustomerPortal({state,call,signOut}){
 const h=Be.createElement,[page,go]=Be.useState('menu'),[selected,select]=Be.useState(null),[busy,lock]=Be.useState(false),[error,fail]=Be.useState(''),key=Be.useRef(null)
 const config=state.customerConfig||{enabled:false,zones:[],methods:[1,2]},orders=state.orders||[]
 const chosen=orders.find(o=>o.id===selected)
 function details(id){select(id);go('detail');window.scrollTo(0,0)}
 async function submit(a){if(busy)return;lock(true);fail('');key.current ||= Sa();try{const result=await call({...a,kind:'customerCheckout',key:key.current});key.current=null;details(result.id)}catch(e){fail(e.message)}finally{lock(false)}}
 const whatsapp=id=>config.whatsapp?'https://wa.me/'+config.whatsapp+'?text='+encodeURIComponent(id?'Olá! Gostaria de falar sobre meu pedido #'+id:'Olá! Gostaria de falar com o Açaí da Hokage.'):null
 const status=['Pedido recebido','Em preparo','Pronto','Saiu para entrega','Entregue','Cancelado']
 const tracking=chosen&&state.tracking?.[chosen.id]
 return h('div',{className:'hkCustomerPortal'},h('header',{className:'hkClientHead'},h('img',{src:'./public/logo-hokage.webp',alt:'Açaí da Hokage'}),h('div',null,h('b',null,'Açaí da Hokage'),h('small',null,'Delivery')),h('nav',null,h('button',{className:page==='menu'?'primary':'soft',onClick:()=>go('menu')},'Cardápio'),h('button',{className:page!=='menu'?'primary':'soft',onClick:()=>go('orders')},'Meus pedidos'),h('button',{className:'link',onClick:signOut},'Sair'))),
  error&&h('p',{className:'error',role:'alert'},error),
  page==='menu'?h('main',null,h('div',{className:'hkClientHero'},h('h1',null,'Monte seu açaí'),h('p',null,'Escolha o tamanho e os complementos. Entregamos até você.')),h(Sp,{shop:true,config,submit,busy})):
  page==='orders'?h('main',{className:'hkClientHistory'},h('h1',null,'Meus pedidos'),!orders.length&&h('p',null,'Você ainda não tem pedidos.'),...orders.map(o=>h('button',{key:o.id,className:'hkClientOrder',onClick:()=>details(o.id)},h('b',null,'Pedido #'+o.id),h('span',null,status[o.status]),h('strong',null,ae(o.total)),h('small',null,new Date(o.created).toLocaleString('pt-BR'))))):
  h('main',{className:'hkClientHistory'},h('button',{className:'link',onClick:()=>go('orders')},'← Todos os pedidos'),chosen?h('div',{className:'sheet hkClientDetail'},h('h1',null,'Pedido #'+chosen.id),h('p',{className:'hkClientStatus'},status[chosen.status]),
   h('ol',{className:'hkProgress'},...status.slice(0,5).map((s,i)=>h('li',{key:i,className:chosen.status!==5&&i<=chosen.status?'done':''},s))),
   chosen.customerDelivery&&h('div',null,h('h3',null,'Endereço de entrega'),h('p',null,hkDestination(chosen)),h('p',null,chosen.customerDelivery.complement),chosen.customerDelivery.eta&&h('p',null,'Previsão inicial: '+chosen.customerDelivery.eta+' minutos')),
   h('h3',null,'Itens'),...chosen.q.map((qty,i)=>qty?h('div',{key:i,className:'hkConfiguredLine'},h('div',{className:'apart'},h('b',null,qty+' × '+(chosen.catalog?.[i]?.name||'Produto')),h('b',null,ae(qty*(chosen.catalog?.[i]?.price||0)+hkOrderExtras(chosen,i)))),h('small',null,chosen.catalog?.[i]?.size),hkCupText(chosen,i)):null),
   h('p',null,'Pagamento: '+['Pix','Cartão na entrega','Dinheiro na entrega'][chosen.method]),chosen.method===0&&h('p',null,config.pixInstructions||'Confirme o pagamento com a loja.'),
   chosen.customerDelivery&&h('p',null,'Frete: '+ae(chosen.customerDelivery.fee)),h('h2',null,'Total '+ae(chosen.total)),
   h('section',null,h('h3',null,'Rastrear entrega'),chosen.status===3?tracking&&Number.isFinite(tracking.latitude)&&Number.isFinite(tracking.longitude)?h('div',null,h('p',null,'Última localização recebida: '+new Date(tracking.reported_at||tracking.captured_at).toLocaleTimeString('pt-BR')),
   h('a',{className:'primary',target:'_blank',rel:'noopener noreferrer',href:'https://www.google.com/maps/search/?api=1&query='+tracking.latitude+','+tracking.longitude},'Ver localização do entregador no mapa')):h('p',null,'Aguardando o envio da localização pelo entregador.'):h('p',null,chosen.status===4?'Entrega concluída.':'O rastreio estará disponível quando o pedido sair para entrega.')),
   whatsapp(chosen.id)&&h('a',{className:'soft',target:'_blank',rel:'noopener noreferrer',href:whatsapp(chosen.id)},'Falar pelo WhatsApp'),chosen.customerDelivery&&h(HkOrderChat,{order:chosen,send:call})):h('p',null,'Carregando pedido…')),
  whatsapp()&&page!=='detail'&&h('a',{className:'hkClientWhatsApp',href:whatsapp(),target:'_blank',rel:'noopener noreferrer'},'WhatsApp da loja'))
}
function HkCustomerStaff({state,call,role}){
 const h=Be.createElement,[open,show]=Be.useState(false),[data,set]=Be.useState(null),[selected,select]=Be.useState(null),[error,fail]=Be.useState(''),[saving,lock]=Be.useState(false)
 const cfg=state.customerConfig,canEdit=['proprietário','gerente'].includes(role),orders=(state.orders||[]).filter(o=>o.customerDelivery)
 const order=orders.find(o=>o.id===selected)
 function refresh(){call().catch(e=>fail(e.message))}
 Be.useEffect(()=>{if(!open)return;const i=setInterval(refresh,8000);return()=>clearInterval(i)},[open])
 async function save(e){e.preventDefault();if(saving)return;lock(true);fail('');try{await call({kind:'customerSettings',config:data,key:Sa()});set(null)}catch(e){fail(e.message)}finally{lock(false)}}
 return h('div',{className:'hkCustomerStaff'},h('button',{className:'soft',onClick:()=>{show(!open);set(null)}},'Pedidos online e configuração'),open&&h('section',{className:'sheet'},h('div',{className:'apart'},h('h2',null,'Delivery online'),h('button',{className:'link',onClick:()=>show(false)},'Fechar')),error&&h('p',{role:'alert'},error),
  canEdit&&cfg&&h('button',{className:'soft',onClick:()=>set({...cfg,methods:[...cfg.methods],zones:cfg.zones||[]})},'Configurar entrega e pagamento'),
  data&&h('form',{onSubmit:save},h('h3',null,'Configuração do delivery'),h('p',null,'Confirme a localização GPS estando no endereço da loja.'),
   h('label',null,'WhatsApp com DDD',h('input',{value:data.whatsapp,onChange:e=>set({...data,whatsapp:e.target.value})})),
   h('label',null,'Instruções do Pix (sem pagamento automático)',h('textarea',{value:data.pixInstructions,onChange:e=>set({...data,pixInstructions:e.target.value})})),
   ...[0,1,2].map(i=>h('label',{key:i},h('input',{type:'checkbox',checked:data.methods.includes(i),onChange:e=>set({...data,methods:e.target.checked?[...data.methods,i]:data.methods.filter(x=>x!==i)})}),['Pix','Cartão na entrega','Dinheiro na entrega'][i])),
   h('p',null,'Raio de 5 km · R$ 5,00 · 45 min até 1,5 km; 60 min até 3,5 km; 80 min até 4 km; 90 min até 5 km.'),
   h('button',{type:'button',className:'soft',onClick:()=>{if(!navigator.geolocation){fail('GPS indisponível.');return}navigator.geolocation.getCurrentPosition(p=>set(old=>({...old,origin:{latitude:p.coords.latitude,longitude:p.coords.longitude}})),()=>fail('Permita o GPS no endereço da loja.'),{enableHighAccuracy:true,timeout:15000})}},data.origin?'Atualizar GPS da loja':'Confirmar GPS da loja (esteja no endereço)'),
   data.origin&&h('p',null,'Localização da loja cadastrada.'),h('label',null,h('input',{type:'checkbox',checked:data.enabled,onChange:e=>set({...data,enabled:e.target.checked})}),'Abrir pedidos online'),
   h('button',{className:'primary',disabled:saving},'Salvar configuração')),
  h('h3',null,'Pedidos de clientes'),!orders.length&&h('p',null,'Nenhum pedido real recebido.'),...orders.map(o=>h('button',{className:'hkClientOrder',key:o.id,onClick:()=>select(o.id)},h('b',null,'#'+o.id+' · '+o.customerDelivery.name),h('span',null,hkDestination(o)),h('strong',null,ae(o.total)))),
  order&&h('div',null,h('p',null,hkDestination(order)),h('p',null,'Telefone: '+order.customerDelivery.phone),h(HkOrderChat,{order,send:call,staff:true}))))
}
