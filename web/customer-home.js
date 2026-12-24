// Customer-only navigation and status display. The existing menu/checkout stays mounted.
export function describeOrder(order){
 const pickup=order.delivery==='pickup',status=Number(order.status),decision=order.decision?.status
 if(status===5||decision==='rejected')return {title:decision==='rejected'?'Pedido recusado':'Pedido cancelado',short:decision==='rejected'?'Recusado':'Cancelado',detail:'Consulte os detalhes em Meus pedidos.',tone:'closed',step:-1,active:false}
 const steps=[
  ['Aguardando confirmação','A loja recebeu seu pedido e vai confirmar o aceite.'],
  ['Pedido aceito','Seu pedido foi aceito. Em breve iniciaremos o preparo.'],
  ['Em preparo','Estamos preparando seu açaí.'],
  [pickup?'Pronto para retirada':'Pronto para entrega',pickup?'Seu pedido está pronto! Você já pode retirar na loja.':'Seu pedido está pronto e aguarda o entregador.'],
  [pickup?'Aguardando retirada':'Saiu para entrega',pickup?'Seu pedido está pronto para retirada.':'Seu pedido está a caminho.'],
  [pickup?'Pedido retirado':'Pedido entregue',pickup?'Retirada concluída.':'Entrega concluída. Bom apetite!']
 ]
 const step=status===0?(decision==='accepted'?1:0):status===1?2:status===2?3:status===3?4:status===4?5:-1
 if(step<0)return {title:'Status em atualização',short:'Em atualização',detail:'Acompanhe as atualizações do pedido.',tone:'waiting',step:-1,active:false}
 const [title,detail]=steps[step]
 return {title,short:title,detail,tone:step===5?'success':step===0?'waiting':'active',step,active:step<5}
}
export function selectOrders(orders){
 const sorted=[...(orders||[])].sort((a,b)=>(Number(b.created)||0)-(Number(a.created)||0)||Number(b.id)-Number(a.id))
 const active=sorted.filter(o=>describeOrder(o).active)
 return {active,history:sorted.filter(o=>!describeOrder(o).active)}
}
// Keep recent refusal/cancellation visible even when no order is in progress.
export function selectNotice(orders,now=Date.now()){
 const {active,history}=selectOrders(orders)
 const recent=history[0],age=now-Number(recent?.created)
 return active[0]||(recent&&describeOrder(recent).tone==='closed'&&age>=0&&age<86400000?recent:null)
}
const css=`
.hk-customer{--hc-purple:#512483;--hc-dark:#30194a;--hc-muted:#6a5c78;--hc-line:#e7deec;--hc-orange:#ff9a26;color:var(--hc-dark);font-family:Nunito,system-ui,sans-serif;min-width:0}
.hk-customer *{box-sizing:border-box}
.hk-customer .hc-shell{width:min(100%,1100px);margin:0 auto;padding:16px 22px 0}
.hk-customer .hc-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;background:#fff;padding:5px;border:1px solid var(--hc-line);border-radius:18px;box-shadow:0 3px 12px #401b6d0a}
.hk-customer .hc-nav button{display:flex;align-items:center;justify-content:center;gap:9px;min-width:0;min-height:52px;border-radius:13px;color:#665274;font:850 15px/1.2 Nunito,system-ui,sans-serif;background:transparent;border:0;padding:8px 7px;box-shadow:none;white-space:normal;text-align:center}
.hk-customer .hc-nav button:hover{background:#f6effb;color:var(--hc-purple)}
.hk-customer .hc-nav button[aria-pressed=true]{background:var(--hc-purple);color:white}
.hk-customer .hc-nav-count{font-size:11px;line-height:1;min-width:20px;height:20px;display:inline-grid;place-items:center;padding:2px 5px;border-radius:20px;background:#f1e5fc;color:#512483;font-weight:900}
.hk-customer .hc-nav button[aria-pressed=true] .hc-nav-count{background:#ffbf6b;color:#30194a}
.hk-customer .hc-nav-icon{font-size:19px;line-height:1;display:block}
.hk-customer .hc-panel[hidden]{display:none!important}
.hk-customer .hc-menu .shop>header{display:none}
.hk-customer .hc-menu .shop{padding-top:0}
.hk-customer .hc-menu .shop .hero{margin-top:16px}
.hk-customer .hc-notice{background:#fff;border:1px solid var(--hc-line);border-left:5px solid #7e42b3;border-radius:16px;display:grid;grid-template-columns:46px minmax(0,1fr) auto;align-items:center;gap:14px;padding:15px 17px;margin-top:12px;box-shadow:0 3px 12px #401b6d08}
.hk-customer .hc-notice.waiting{border-left-color:#d68a22}
.hk-customer .hc-notice.closed{border-left-color:#b44e49}
.hk-customer .hc-notice.closed .hc-notice-icon{background:#fce9e8;color:#8a302f}
.hk-customer .hc-notice-icon{background:#f2e8fa;color:var(--hc-purple);display:grid;place-items:center;width:46px;height:46px;border-radius:14px;font-size:24px;font-weight:900}
.hk-customer .hc-notice.waiting .hc-notice-icon{background:#fff2d9;color:#995710}
.hk-customer .hc-notice-copy{display:grid;gap:3px;min-width:0}
.hk-customer .hc-eyebrow{font-size:11px;line-height:1.2;font-weight:900;text-transform:uppercase;letter-spacing:.045em;color:var(--hc-muted)}
.hk-customer .hc-notice-copy strong{font-size:19px;line-height:1.18;color:var(--hc-dark);font-weight:900}
.hk-customer .hc-notice-copy p{font-size:13px;color:var(--hc-muted);margin:0;line-height:1.4}
.hk-customer .hc-button{min-height:44px;display:inline-flex;gap:8px;align-items:center;justify-content:center;background:#f4ebfb;color:var(--hc-purple);border:1px solid #e1d1ef;border-radius:11px;font:850 14px/1.2 Nunito,system-ui,sans-serif;padding:10px 15px;text-align:center;box-shadow:none;cursor:pointer}
.hk-customer .hc-button:hover{background:#eadcf6}
.hk-customer .hc-button.primary{background:var(--hc-purple);border-color:var(--hc-purple);color:white}
.hk-customer .hc-button.primary:hover{background:#3e1b68}
.hk-customer .hc-content{width:min(100%,1100px);margin:0 auto;padding:24px 22px 44px}
.hk-customer .hc-content h1,.hk-customer .hc-content h2,.hk-customer .hc-content h3{font-family:inherit;letter-spacing:-.025em;text-transform:none;color:var(--hc-dark);line-height:1.2;margin:0;font-weight:900}
.hk-customer .hc-content h1{font-size:clamp(25px,3.2vw,34px)}
.hk-customer .hc-content h2{font-size:20px;margin:0 0 12px}
.hk-customer .hc-page-title{margin-bottom:20px}
.hk-customer .hc-page-title p{color:var(--hc-muted);margin:6px 0 0;font-size:14px}
.hk-customer .hc-group{display:grid;gap:11px;margin-bottom:26px}
.hk-customer .hc-group h2{margin:0}
.hk-customer .hc-card{background:#fff;border:1px solid var(--hc-line);border-radius:18px;padding:18px;min-width:0;box-shadow:0 4px 14px #35174806}
.hk-customer .hc-order-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.hk-customer .hc-order-head h3{font-size:19px}
.hk-customer .hc-order-head small{color:var(--hc-muted);font-size:12px;display:block;margin-top:3px}
.hk-customer .hc-order-head b{font-size:17px;color:var(--hc-dark);white-space:nowrap}
.hk-customer .hc-status{display:inline-flex;align-items:center;gap:7px;border-radius:8px;color:#512483;background:#f1e7f9;font-weight:900;font-size:13px;padding:7px 10px;margin:12px 0 6px}
.hk-customer .hc-status:before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.hk-customer .hc-status.waiting{background:#fff2d9;color:#86510b}
.hk-customer .hc-status.success{background:#e1f3e9;color:#186644}
.hk-customer .hc-status.closed{background:#fce9e8;color:#8a302f}
.hk-customer .hc-order-copy{font-size:14px;color:var(--hc-muted);line-height:1.5;margin:3px 0 0;overflow-wrap:anywhere}
.hk-customer .hc-steps{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;list-style:none;padding:0;margin:19px 0 13px;gap:5px}
.hk-customer .hc-steps li{min-width:0;text-align:center;color:#746781;font-size:11px;font-weight:750;display:flex;flex-direction:column;gap:6px;line-height:1.25;position:relative}
.hk-customer .hc-steps li:before{content:"";height:5px;background:#eee8f2;border-radius:10px}
.hk-customer .hc-steps li.done:before{background:#a982c7}
.hk-customer .hc-steps li.current:before{background:#ff9a26}
.hk-customer .hc-steps li.current{color:#4d237a;font-weight:900}
.hk-customer .hc-order-detail{display:grid;gap:4px;padding-top:12px;border-top:1px solid var(--hc-line);margin-top:12px}
.hk-customer .hc-order-detail p{margin:0;color:var(--hc-muted);font-size:13px;overflow-wrap:anywhere}
.hk-customer .hc-order-detail strong{color:var(--hc-dark)}
.hk-customer .hc-order-detail .hc-saving{color:#226643;font-weight:850}
.hk-customer .hc-empty{padding:28px 22px;text-align:center}
.hk-customer .hc-empty h3{font-size:20px;margin-bottom:8px}
.hk-customer .hc-empty p{font-size:14px;margin:0 0 17px;color:var(--hc-muted)}
.hk-customer .hc-reward-hero{background:linear-gradient(112deg,#351a58,#63339b);color:white;border-radius:21px;padding:23px;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:19px;align-items:center;margin-bottom:20px;box-shadow:0 7px 21px #3f1d6a20}
.hk-customer .hc-reward-hero h2{color:#fff;font-size:25px;margin:0 0 6px}
.hk-customer .hc-reward-hero p{color:#f0e5fa;margin:0;font-size:14px}
.hk-customer .hc-reward-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.hk-customer .hc-reward-stat{display:grid;gap:4px;min-width:0;padding:13px 11px;border-radius:13px;background:#ffffff15;border:1px solid #ffffff26}
.hk-customer .hc-reward-stat b{font-weight:900;font-size:clamp(19px,3vw,27px);line-height:1.15;color:#ffd18e;overflow-wrap:anywhere}
.hk-customer .hc-reward-stat span{font-size:12px;color:#f1e7fa;font-weight:800}
.hk-customer .hc-reward-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:11px}
.hk-customer .hc-badge{display:grid;grid-template-columns:43px minmax(0,1fr);gap:12px;align-items:start}
.hk-customer .hc-badge-icon{width:43px;height:43px;background:#f2e7fc;border-radius:13px;display:grid;place-items:center;font-size:25px}
.hk-customer .hc-badge.locked .hc-badge-icon{filter:grayscale(.8);background:#f3eff6}
.hk-customer .hc-badge h3{font-size:16px;margin:1px 0 4px;overflow-wrap:anywhere}
.hk-customer .hc-badge small{display:block;color:var(--hc-muted);font-size:12px;font-weight:800}
.hk-customer .hc-badge.unlocked small{color:#197040}
.hk-customer .hc-badge p{margin:6px 0 0;font-size:13px;color:var(--hc-muted);overflow-wrap:anywhere}
.hk-customer .hc-badge progress{width:100%;height:9px;border-radius:15px;accent-color:#6d3da2;margin:8px 0 2px}
.hk-customer .hc-load{min-height:100px;display:grid;align-content:center;gap:12px}
.hk-customer .hc-load p{margin:0;line-height:1.45;color:var(--hc-muted)}
.hk-customer button:focus-visible{outline:3px solid #ffae45;outline-offset:3px}
@media(max-width:700px){
 .hk-customer .hc-shell{padding:12px 13px 0}
 .hk-customer .hc-nav{gap:3px;border-radius:15px;padding:4px}
 .hk-customer .hc-nav button{font-size:12px;flex-wrap:wrap;gap:5px;padding:7px 3px;min-height:53px;border-radius:11px}
 .hk-customer .hc-nav-icon{font-size:17px}
 .hk-customer .hc-nav-count{font-size:10px;min-width:17px;height:17px}
 .hk-customer .hc-notice{grid-template-columns:38px minmax(0,1fr);gap:9px 11px;padding:13px;margin-top:10px}
 .hk-customer .hc-notice-icon{width:38px;height:38px;border-radius:11px;font-size:20px}
 .hk-customer .hc-notice-copy strong{font-size:17px}
 .hk-customer .hc-notice .hc-button{grid-column:2;justify-self:start;padding:8px 12px;min-height:40px}
 .hk-customer .hc-content{padding:19px 13px 36px}
 .hk-customer .hc-page-title{margin-bottom:16px}
 .hk-customer .hc-card{padding:15px;border-radius:15px}
 .hk-customer .hc-reward-hero{grid-template-columns:1fr;padding:18px;gap:14px;border-radius:18px}
 .hk-customer .hc-reward-hero h2{font-size:23px}
 .hk-customer .hc-reward-grid{grid-template-columns:1fr}
 .hk-customer .hc-steps li{font-size:10px}
}
@media(max-width:365px){
 .hk-customer .hc-nav-icon{display:none}
 .hk-customer .hc-nav button{font-size:11.5px}
 .hk-customer .hc-order-head b{font-size:15px}
}
`
export function createCustomerHome(React,client){
 const {createElement:h,useState,useEffect,useRef}=React
 const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((Number(n)||0)/100)
 const dates=n=>{const d=new Date(n);return Number.isFinite(d.getTime())?d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):''}
 const metric=(n,m)=>m==='spend'?money(n):n+' pedido'+(n===1?'':'s')
 function Action({children,onClick,primary=false}){return h('button',{type:'button',className:'hc-button'+(primary?' primary':''),onClick},children)}
 function OrderCard({order,placeFor}){
  const v=describeOrder(order),pickup=order.delivery==='pickup',place=placeFor?.(order)||order.destination||{}
  const labels=['Recebido','Aceito','Preparo','Pronto',pickup?'Retirada':'Entrega']
  const current=v.step===5?4:Math.min(v.step,4)
  const message=v.tone==='closed'?(order.decision?.status==='rejected'?order.decision.message:null)||'O pedido foi encerrado.':v.detail
  return h('article',{className:'hc-card'},
   h('div',{className:'hc-order-head'},h('div',null,h('h3',null,'Pedido #'+order.id),h('small',null,dates(order.created))),Number.isFinite(order.total)&&h('b',null,money(order.total))),
   h('span',{className:'hc-status '+v.tone},v.title),h('p',{className:'hc-order-copy'},message),
   v.active&&h('ol',{className:'hc-steps','aria-label':'Etapas do pedido'},...labels.map((label,i)=>h('li',{key:label,className:i<current?'done':i===current?'current':'',...(i===current?{'aria-current':'step'}:{})},label))),
   h('div',{className:'hc-order-detail'},
    h('p',null,h('strong',null,pickup?'Retirada na loja':order.delivery==='ifood'?'Entrega iFood':'Entrega'),place.street?' · '+place.street:''),
    place.district&&h('p',null,place.district),
    order.coupon&&h('p',{className:'hc-saving'},'Cupom '+order.coupon.code+' · Economia de '+money(order.coupon.discount))))
 }
 function Orders({orders,placeFor,onMenu}){
  const {active,history}=selectOrders(orders)
  return h('div',{className:'hc-content'},h('header',{className:'hc-page-title'},h('h1',null,'Meus pedidos'),h('p',null,'Acompanhe o andamento e consulte os pedidos anteriores.')),
   !active.length&&!history.length?h('section',{className:'hc-card hc-empty'},h('h3',null,'Você ainda não fez pedidos'),h('p',null,'Escolha seu açaí favorito e monte seu primeiro pedido.'),h(Action,{primary:true,onClick:onMenu},'Ver cardápio')):
   h(React.Fragment,null,active.length>0&&h('section',{className:'hc-group'},h('h2',null,'Em andamento'),...active.map(o=>h(OrderCard,{key:o.id,order:o,placeFor}))),
    history.length>0&&h('section',{className:'hc-group'},h('h2',null,'Histórico'),...history.map(o=>h(OrderCard,{key:o.id,order:o,placeFor})))))
 }
 function Rewards(){
  const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),refreshRef=useRef(()=>{})
  useEffect(()=>{
   let alive=true,inFlight=false
   async function refresh(){
    if(inFlight||!alive)return
    inFlight=true;setLoading(true)
    try{
     const {data:res,error:problem}=await client.functions.invoke('hokage-crm',{body:{kind:'self'}})
     if(problem||res?.error||!res?.club)throw Error('Não foi possível consultar suas conquistas. Confira a conexão.')
     if(alive){setData(res.club);setError('')}
    }catch(e){if(alive)setError(e.message||'Não foi possível consultar suas conquistas.')}
    finally{inFlight=false;if(alive)setLoading(false)}
   }
   refreshRef.current=refresh;refresh();const timer=setInterval(refresh,30000)
   return()=>{alive=false;clearInterval(timer);refreshRef.current=()=>{}}
  },[])
  const badges=data?.badges||[],earned=badges.filter(b=>b.unlocked),locked=badges.filter(b=>!b.unlocked)
  function badge(b){
   const progress=Math.max(0,Math.min(Number(b.current)||0,Number(b.threshold)||0))
   return h('article',{className:'hc-card hc-badge '+(b.unlocked?'unlocked':'locked'),key:b.id},
    h('div',{className:'hc-badge-icon','aria-hidden':true},b.icon||'🏆'),h('div',null,h('h3',null,b.name),h('small',null,b.unlocked?'✓ Conquistado':'Em progresso'),
    !b.unlocked&&h(React.Fragment,null,h('progress',{max:b.threshold,value:progress,'aria-label':'Progresso de '+b.name}),h('small',null,metric(progress,b.metric)+' de '+metric(b.threshold,b.metric))),b.benefit&&h('p',null,b.benefit)))
  }
  return h('div',{className:'hc-content'},h('header',{className:'hc-page-title'},h('h1',null,'Clube de recompensas'),h('p',null,'Cada pedido concluído ajuda você a conquistar novos emblemas.')),
   error&&h('div',{className:'hc-card hc-load',role:'alert'},h('p',null,error),h(Action,{onClick:()=>refreshRef.current()},'Tentar novamente')),
   !data&&loading&&!error&&h('div',{className:'hc-card hc-load',role:'status'},h('p',null,'Carregando suas recompensas…')),
   data&&h(React.Fragment,null,h('section',{className:'hc-reward-hero'},h('div',null,h('h2',null,'Suas conquistas'),h('p',null,earned.length+' de '+badges.length+' emblemas conquistados')),h('div',{className:'hc-reward-stats'},h('div',{className:'hc-reward-stat'},h('b',null,data.orders),h('span',null,'Pedidos concluídos')),h('div',{className:'hc-reward-stat'},h('b',null,money(data.spend)),h('span',null,'Total em produtos')))),
    locked.length>0&&h('section',{className:'hc-group'},h('h2',null,'Próximas conquistas'),h('div',{className:'hc-reward-grid'},...locked.map(badge))),
    earned.length>0&&h('section',{className:'hc-group'},h('h2',null,'Emblemas conquistados'),h('div',{className:'hc-reward-grid'},...earned.map(badge))),
    !badges.length&&h('section',{className:'hc-card hc-empty'},h('h3',null,'Em breve, novas conquistas'),h('p',null,'Não há emblemas ativos no momento.'))))
 }
 function Home({orders,menu,placeFor,checkout=false}){
  const [view,setView]=useState('menu')
  const {active}=selectOrders(orders)
  const shown=checkout?'menu':view,latest=selectNotice(orders),v=latest&&describeOrder(latest)
  function navigate(next){setView(next);window.scrollTo(0,0)}
  const tabs=[['menu','Cardápio','🍇'],['orders','Meus pedidos','▤'],['rewards','Recompensas','🏆']]
  return h('main',{className:'hk-customer'},h('style',null,css),
   !checkout&&h('div',{className:'hc-shell'},
    h('nav',{className:'hc-nav','aria-label':'Área do cliente'},...tabs.map(([key,label,icon])=>h('button',{key,type:'button','aria-pressed':shown===key,onClick:()=>navigate(key)},h('span',{className:'hc-nav-icon','aria-hidden':true},icon),h('span',null,label),key==='orders'&&active.length>0&&h('span',{className:'hc-nav-count','aria-label':active.length+' em andamento'},active.length)))),
    shown==='menu'&&latest&&h('section',{className:'hc-notice '+v.tone,'aria-label':'Atualização do pedido'},h('span',{className:'hc-notice-icon','aria-hidden':true},v.tone==='closed'?'×':v.step===0?'…':v.step===1?'✓':'→'),h('div',{className:'hc-notice-copy',role:'status','aria-live':'polite'},h('span',{className:'hc-eyebrow'},'Pedido #'+latest.id+(active.length>1?' · '+active.length+' em andamento':'')),h('strong',null,v.title),h('p',null,v.detail)),h(Action,{onClick:()=>navigate('orders')},v.tone==='closed'?'Ver detalhes →':'Acompanhar pedido →'))),
   h('div',{className:'hc-panel hc-menu',hidden:shown!=='menu'},menu),
   shown==='orders'&&h(Orders,{orders,placeFor,onMenu:()=>navigate('menu')}),
   shown==='rewards'&&h(Rewards))
 }
 return {Home}
}
