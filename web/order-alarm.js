/** Sound and state for incoming orders. Nothing here modifies an order. */
export const ALARM_INTERVAL_MS = 2100;
export const canAlert = role => ['proprietário','gerente','atendimento'].includes(role);
export function pendingOrders(orders) {
  return (Array.isArray(orders) ? orders : [])
    .filter(o => o && o.status === 0 && o.decision?.status !== 'accepted' && o.decision?.status !== 'rejected')
    .sort((a,b) => (Number(a.created)||0)-(Number(b.created)||0) || Number(a.id)-Number(b.id));
}

/** A distinctive repeating call. A looping buffer keeps the cadence without JS timers. */
export function alarmBuffer(ctx) {
  const rate = ctx.sampleRate;
  const length = Math.round(rate * ALARM_INTERVAL_MS / 1000);
  const buffer = ctx.createBuffer(1, length, rate);
  const samples = buffer.getChannelData(0);
  const notes = [[0.02,0.30,760],[0.38,0.66,1000],[0.76,1.12,850]];
  for (const [start,end,hz] of notes) {
    for(let ix=Math.round(start*rate);ix<Math.min(length,Math.round(end*rate));ix++){
      const t=ix/rate-start, left=end-ix/rate;
      const envelope=Math.max(0,Math.min(1,t/.025,left/.05));
      samples[ix]=.40*envelope*(Math.sin(2*Math.PI*hz*t)+.16*Math.sin(4*Math.PI*hz*t));
    }
  }
  return buffer;
}

export function createOrderAlarm({AudioContextClass,onStatus=()=>{}}={}) {
  let ctx=null,buffer=null,loop=null,preview=null,pending=0,disposed=false,fault=false;
  function status() {
    if(disposed)return 'closed';
    if(!AudioContextClass)return 'unsupported';
    if(fault)return 'error';
    return ctx?.state==='running'?'ready':'blocked';
  }
  function report(){if(!disposed)onStatus(status());}
  function stopNode(node) {
    if(!node)return;
    try{node.onended=null;node.stop();}catch{}
    try{node.disconnect();}catch{}
  }
  function stopLoop(){const node=loop;loop=null;stopNode(node)}
  function stopPreview(){const node=preview;preview=null;stopNode(node)}
  function sound(repeat){
    const node=ctx.createBufferSource();
    node.buffer=buffer??(buffer=alarmBuffer(ctx));
    node.loop=repeat;
    node.connect(ctx.destination);
    try{node.start();}catch(e){stopNode(node);throw e}
    return node;
  }
  function sync() {
    if(disposed)return;
    if(!pending){stopLoop();return}
    stopPreview();
    if(ctx?.state!=='running'||loop)return;
    try{loop=sound(true);fault=false}catch{fault=true}
  }
  function update(count) {
    if(disposed)return;
    pending=Math.max(0,Number(count)||0);
    sync();report();
  }
  async function enable(test=false) {
    if(disposed||!AudioContextClass){report();return false}
    try{
      if(!ctx||ctx.state==='closed'){
        stopLoop();stopPreview();
        ctx=new AudioContextClass();buffer=null;
        ctx.onstatechange=()=>{sync();report()};
      }
      const current=ctx;
      // Call resume() from a real user gesture, before awaiting other work.
      if(current.state!=='running')await current.resume();
      if(disposed||ctx!==current)return false;
      fault=false;sync();
      if(test&&!pending&&current.state==='running'){
        stopPreview();preview=sound(false);
        const node=preview;
        node.onended=()=>{if(preview===node)preview=null;try{node.disconnect()}catch{}};
      }
      report();return status()==='ready';
    }catch{if(!disposed){fault=true;report()}return false}
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    stopLoop();stopPreview();
    if(ctx){ctx.onstatechange=null;try{Promise.resolve(ctx.close()).catch(()=>{})}catch{}}
    ctx=null;buffer=null;
  }
  return {update,enable,dispose,status};
}

export function makeIncomingAlarm(React) {
 const h=React.createElement;
 return function IncomingAlarm({orders,loaded,onReview,busy}){
   const pending=pendingOrders(orders),ids=pending.map(o=>o.id).join(',');
   const [audio,setAudio]=React.useState('blocked');
   const [permission,setPermission]=React.useState(()=>typeof Notification==='function'?Notification.permission:'unsupported');
   const [notificationError,setNotificationError]=React.useState(false);
   const controller=React.useRef(null),notification=React.useRef(null),title=React.useRef('');
   React.useEffect(()=>{
     const c=createOrderAlarm({AudioContextClass:window.AudioContext||window.webkitAudioContext,onStatus:setAudio});
     controller.current=c;title.current=document.title;
     const unlock=()=>{if(c.status()!=='ready'&&c.status()!=='unsupported')void c.enable(false)};
     window.addEventListener('pointerdown',unlock,{capture:true,passive:true});
     window.addEventListener('keydown',unlock,true);
     setAudio(c.status());
     return ()=>{
       window.removeEventListener('pointerdown',unlock,true);
       window.removeEventListener('keydown',unlock,true);
       c.dispose();controller.current=null;
       notification.current?.close();notification.current=null;
       if(title.current)document.title=title.current;
     }
   },[]);
   React.useEffect(()=>{
     controller.current?.update(pending.length);
     if(title.current)document.title=pending.length?'('+pending.length+') Pedido'+(pending.length===1?'':'s')+' aguardando · '+title.current:title.current;
   },[ids]);
   React.useEffect(()=>{
     notification.current?.close();notification.current=null;
     if(!pending.length||permission!=='granted')return;
     try{
       const n=new Notification(pending.length===1?'Novo pedido aguardando análise':pending.length+' pedidos aguardando análise',{
         body:'Abra o painel da Açaí da Hokage para aceitar ou recusar.',
         tag:'hokage-pedidos-pendentes',requireInteraction:true,renotify:false,silent:true
       });
       notification.current=n;
       n.onclick=()=>{window.focus();n.close()};
       setNotificationError(false);
     }catch{setNotificationError(true)}
     return ()=>{notification.current?.close();notification.current=null};
   },[ids,permission]);
   async function allowNotification(){
     if(typeof Notification!=='function')return;
     try{setPermission(await Notification.requestPermission())}catch{setNotificationError(true)}
   }
   function enable(){void controller.current?.enable(true)}
   if(!loaded)return null;
   const count=pending.length,ready=audio==='ready';
   return h('section',{className:'hkIncomingAlarm'+(count?' hkAlarmPending':''),
                           'aria-label':'Alertas de novos pedidos'},
     h('div',{className:'hkAlarmIcon','aria-hidden':true},h('svg',{width:24,height:24,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'},h('path',{d:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4'}))),
     h('div',{className:'hkAlarmCopy',role:count?'alert':'status'},
       h('strong',null,count?count===1?'1 pedido aguardando análise':count+' pedidos aguardando análise':'Alertas de novos pedidos'),
       h('p',null,count?(ready?'Alarme tocando até aceitar ou recusar todos os pedidos.':'Ative o som para ouvir o alarme contínuo.'):(ready?'Som ativado. Mantenha o painel aberto.':'Ative e teste o som antes de receber pedidos.')),
       (audio==='unsupported'||audio==='error')&&h('p',{className:'hkAlarmWarning'},'Não foi possível reproduzir som. Confira o navegador e o volume.'),
       notificationError&&h('p',{className:'hkAlarmWarning'},'Notificações do sistema indisponíveis neste navegador.')),
     h('div',{className:'hkAlarmActions'},
       count>0&&h('button',{type:'button',className:'hkAlarmReview',disabled:busy,onClick:()=>onReview(pending[0].id)},'Analisar pedido'+(count>1?'s':'')),
       audio!=='unsupported'&&(!ready||!count)&&h('button',{type:'button',className:'hkAlarmSound',onClick:enable},ready?'Testar som':'Ativar som'),
       permission==='default'&&h('button',{type:'button',className:'hkAlarmNotification',onClick:allowNotification},'Ativar notificações')));
 }
}
