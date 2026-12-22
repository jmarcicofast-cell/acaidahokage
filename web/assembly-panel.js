
import {assemblyPlan,validatedChecks} from './backend/live/lib/assembly-plan.mjs'
const STYLE=
'.hkAssembly{--hkInk:#2b203a;--hkPurple:#6b32aa;--hkLine:#e5dcec;color:var(--hkInk);min-width:0;display:grid;gap:16px;text-align:left}'+
'.hkAssembly *{box-sizing:border-box}.hkAssembly .ha-title{margin:0;font-size:22px;letter-spacing:-.5px}.hkAssembly .ha-sub{font-size:13px;color:#655971;margin:4px 0;line-height:1.4;overflow-wrap:anywhere}'+
'.hkAssembly .ha-grid{display:grid;grid-template-columns:minmax(230px,290px) minmax(0,1fr);gap:18px;align-items:start}.hkAssembly .ha-queue,.hkAssembly .ha-sheet,.hkAssembly .ha-empty{background:white;border:1px solid var(--hkLine);border-radius:18px;padding:16px;min-width:0}'+
'.hkAssembly .ha-queue{display:grid;gap:10px}.hkAssembly .ha-queue-list{display:grid;gap:8px;max-height:480px;overflow:auto;overscroll-behavior:contain;padding:2px}.hkAssembly .ha-queue h2,.hkAssembly .ha-group h3{margin:0;font-size:17px;letter-spacing:-.3px}.hkAssembly .ha-filter{display:flex;gap:6px;flex-wrap:wrap}'+
'.hkAssembly .ha-filter button{padding:8px 10px;background:#f6f1fb;color:#59317c;border-radius:9px;font:600 13px system-ui}.hkAssembly .ha-filter button[aria-pressed=true]{background:#6732a4;color:white}'+
'.hkAssembly .ha-search{width:100%;border-radius:10px;border:1px solid var(--hkLine);padding:11px 12px;background:#fff;color:var(--hkInk);font:inherit}'+
'.hkAssembly .ha-order{display:grid;gap:6px;text-align:left;width:100%;border:1px solid #e8e2ed;background:#fff;color:var(--hkInk);padding:12px;border-radius:13px;min-height:76px;white-space:normal;overflow-wrap:anywhere}.hkAssembly .ha-order:hover,.hkAssembly .ha-order[aria-pressed=true]{border-color:#7948ba;background:#f4edff}.hkAssembly .ha-order[aria-pressed=true]{box-shadow:inset 3px 0 #7948ba}'+
'.hkAssembly .ha-line{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.hkAssembly .ha-tag{font-size:12px;font-weight:700;padding:5px 9px;background:#eee6fc;color:#6732a4;border-radius:20px}.hkAssembly .ha-tag.new{background:#ffefd8;color:#875311}.hkAssembly .ha-tag.ready{background:#e0f4e9;color:#13633b}'+
'.hkAssembly .ha-sheet{display:grid;gap:16px;padding:20px}.hkAssembly .ha-progress{padding:15px;border-radius:14px;background:#f6f2fb}.hkAssembly .ha-progress progress{width:100%;height:13px;margin-top:10px;accent-color:#31905c}.hkAssembly .ha-progress strong{color:#462176;font-size:20px;font-variant-numeric:tabular-nums}'+
'.hkAssembly .ha-groups{display:grid;gap:13px;min-width:0}.hkAssembly .ha-group{border:1px solid var(--hkLine);border-radius:13px;overflow:hidden;background:white;min-width:0}.hkAssembly .ha-group header{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:12px 14px;background:#f7f3fb;margin:0}.hkAssembly .ha-group[data-kind=dispatch] header{background:#eff7f3}.hkAssembly .ha-group[data-kind=pack] header{background:#fff8ed}'+
'.hkAssembly .ha-check{display:grid;grid-template-columns:24px minmax(0,1fr);align-items:start;gap:12px;padding:12px 14px;margin:0;border-top:1px solid #eee9f2;cursor:pointer;min-height:58px;line-height:1.4}.hkAssembly .ha-check input[type=checkbox]{display:block;margin:1px 0 0;width:22px;height:22px;accent-color:#268653;cursor:pointer}.hkAssembly .ha-check.checked{background:#f0faf4}.hkAssembly .ha-check.checked b{color:#206641}.hkAssembly .ha-check b{display:block;font-size:14px;font-weight:730;color:var(--hkInk);overflow-wrap:anywhere}.hkAssembly .ha-check span{display:block;color:#564b61;font-size:13px;margin-top:3px;overflow-wrap:anywhere;white-space:pre-wrap}.hkAssembly .ha-check.readonly{cursor:default;grid-template-columns:minmax(0,1fr)}'+
'.hkAssembly .ha-footer{display:grid;gap:9px;border-top:1px solid var(--hkLine);padding-top:14px}.hkAssembly .ha-footer .primary,.hkAssembly .ha-footer .soft{min-height:46px;font-size:14px;white-space:normal;width:100%;border-radius:11px}.hkAssembly .ha-footer .primary:not(:disabled){background:#217c4d;color:#fff}.hkAssembly .ha-footer .primary:disabled{opacity:.48}.hkAssembly .ha-footer .soft{border:1px solid #d9c8ea;background:#f9f5ff;color:#57308b}.hkAssembly .ha-warning{margin:0;padding:10px 12px;background:#fff6e2;border-radius:9px;color:#754e1c;font-size:13px;line-height:1.45}'+
'.hkAssembly .ha-empty{padding:35px 16px;text-align:center;color:#655971}.hkAssembly button:focus-visible,.hkAssembly input:focus-visible{outline:3px solid #9f75d4;outline-offset:2px}.hkAssembly .ha-pill{font-weight:700;color:#4e3970;font-size:12px}'+
'@media(max-width:950px){.hkAssembly .ha-grid{grid-template-columns:1fr}.hkAssembly .ha-queue{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}.hkAssembly .ha-queue>.ha-line,.hkAssembly .ha-queue>.ha-filter,.hkAssembly .ha-search,.hkAssembly .ha-queue-list{grid-column:1/-1}.hkAssembly .ha-queue-list{max-height:230px}}@media(max-width:550px){.hkAssembly .ha-sheet,.hkAssembly .ha-queue{padding:12px;border-radius:13px}.hkAssembly .ha-queue{grid-template-columns:1fr}.hkAssembly .ha-check{padding:12px;gap:9px}.hkAssembly .ha-title{font-size:20px}}'
export function createAssemblyPanel(React,{baseCatalog,placeFor,payments,channels}){
 const {createElement:h,useState,useEffect}=React
 const style=h('style',null,STYLE)
 const planFor=o=>assemblyPlan(o,baseCatalog,placeFor(o),payments)
 const awaitingReview=o=>o.status===0&&o.decision?.status!=='accepted'
 const awaitingPayment=o=>o.status===0&&o.payment?.mode==='online'&&o.payment?.status!=='paid'
 const status=o=>awaitingReview(o)?'Aguardando análise':awaitingPayment(o)?'Aguardando pagamento':o.status===0?'Aceito':o.status===1?'Em preparo':'Pronto'
 const tag=o=>h('span',{className:'ha-tag '+(o.status===0?'new':o.status===2?'ready':'')},status(o))
 const fmt=o=>new Date(o.created).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})
 function Checklist({order,send,busy,onReview,compact=false}){
  const plan=planFor(order),saved=validatedChecks(plan,order.assembly?.checks??[])??[],revision=order.assembly?.version??0
  // Keep unfinished touches per order in this browser tab. Saved progress is
  // shared by staff on the server, and a newer server revision invalidates old drafts.
  const draftKey='hokage.prep.draft.v1:'+order.id+':'+order.created
  function readDraft(){
   try{
    const cached=JSON.parse(sessionStorage.getItem(draftKey)||'null')
    const valid=cached?.version===revision&&validatedChecks(plan,cached.checks)
    if(valid)return {version:revision,checks:valid}
   }catch{}
   return {version:revision,checks:saved}
  }
  const [draft,set]=useState(readDraft)
  useEffect(()=>set(readDraft()),[order.id,revision])
  const checks=draft.version===revision?draft.checks:saved
  const active=order.status===1,done=checks.length,total=plan.ids.length,complete=active&&done===total&&plan.cupCount>0
  const unchanged=JSON.stringify(checks)===JSON.stringify(saved)
  function toggle(id,checked){
   set(old=>{
    const values=new Set(old.version===revision?old.checks:saved)
    if(checked)values.add(id);else values.delete(id)
    const next={version:revision,checks:plan.ids.filter(x=>values.has(x))}
    try{sessionStorage.setItem(draftKey,JSON.stringify(next))}catch{}
    return next
   })
  }
  async function run(kind){
   const ok=await send({kind,id:order.id,version:revision,checks},kind==='assemblyFinish'?'Montagem conferida · pedido pronto':'Conferência salva')
   if(ok)try{sessionStorage.removeItem(draftKey)}catch{}
  }
  const place=placeFor(order)
  const pending=awaitingReview(order),paymentPending=awaitingPayment(order)
  const startAction=pending?'Analisar pedido':paymentPending?'Aguardando pagamento':'Iniciar preparo'
  const start=()=>pending?onReview?.(order):send({kind:'advance',id:order.id,from:0},'Preparo iniciado')
  return h('section',{className:'hkAssembly'},style,h('div',{className:'ha-sheet'},
   h('div',{className:'ha-line'},h('div',null,h('h2',{className:'ha-title'},'Pedido #'+order.id),h('p',{className:'ha-sub'},[place?.name,channels[order.channel],fmt(order),plan.cupCount+' copo(s)'].filter(Boolean).join(' · '))),tag(order)),
   h('div',{className:'ha-progress','aria-live':'polite'},h('div',{className:'ha-line'},h('b',null,'Conferência do pedido'),h('strong',null,done+' / '+total)),h('progress',{value:done,max:Math.max(1,total),'aria-label':'Itens conferidos'})),
   !active&&h('div',{className:'ha-footer'},h('p',{className:'ha-warning'},pending?'Confira a ficha e analise o pedido antes de aceitar.':paymentPending?'O pagamento online precisa ser confirmado antes de iniciar a montagem.':'Pedido aceito. Inicie o preparo para marcar os itens.'),h('button',{type:'button',className:'primary',disabled:busy||paymentPending||(pending&&!onReview),onClick:start},startAction)),
   h('div',{className:'ha-groups'},...plan.groups.map(group=>{
    const count=group.rows.filter(r=>checks.includes(r.id)).length
    return h('section',{key:group.id,className:'ha-group','data-kind':group.kind},h('header',null,h('div',null,h('h3',null,group.title),group.subtitle&&h('p',{className:'ha-sub'},group.subtitle)),h('span',{className:'ha-pill'},count+' / '+group.rows.length)),
     ...group.rows.map(r=>h('label',{key:r.id,className:'ha-check'+(checks.includes(r.id)?' checked':'')+(!active?' readonly':'')},
      active&&h('input',{type:'checkbox',checked:checks.includes(r.id),disabled:busy,onChange:e=>toggle(r.id,e.target.checked)}),
      h('div',null,h('b',null,r.title),r.detail&&h('span',null,r.detail)))))
   })),
   active&&h('div',{className:'ha-footer'},
    h(React.Fragment,null,
     !complete&&h('p',{className:'ha-sub'},'Faltam '+Math.max(0,total-done)+' confirmações para liberar.'),
     h('button',{type:'button',className:'soft',disabled:busy||unchanged,onClick:()=>run('assemblySave')},'Salvar progresso'),
     h('button',{type:'button',className:'primary',disabled:busy||!complete,onClick:()=>run('assemblyFinish')},busy?'Aguarde…':'Finalizar montagem e marcar pronto')))))
 }
 function Panel({state,send,busy,onReview}){
  const [selected,select]=useState(null),[filter,setFilter]=useState('all'),[query,search]=useState('')
  const normalize=x=>String(x??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  const queue=state.orders.filter(o=>o.status===1||(o.status===0&&o.decision?.status!=='rejected')).sort((a,b)=>a.created-b.created||a.id-b.id)
  const found=queue.filter(o=>(filter==='all'||o.status===Number(filter))&&normalize('#'+o.id+' '+placeFor(o)?.name+' '+placeFor(o)?.street).includes(normalize(query.trim())))
  const current=found.find(o=>o.id===selected)??found[0]
  return h('div',{className:'hkAssembly'},style,
   h('div',{className:'ha-grid'},h('section',{className:'ha-queue'},
    h('div',{className:'ha-line'},h('h2',null,'Fila de montagem'),h('span',{className:'ha-tag'},queue.length+' pedidos')),
    h('input',{className:'ha-search',type:'search',value:query,placeholder:'Buscar nº ou cliente','aria-label':'Buscar pedido',onChange:e=>search(e.target.value)}),
    h('div',{className:'ha-filter'},...[['all','Todos'],['0','Novos'],['1','Em preparo']].map(([id,title])=>h('button',{key:id,type:'button','aria-pressed':filter===id,onClick:()=>setFilter(id)},title))),
    h('div',{className:'ha-queue-list'},...found.map(o=>{const p=planFor(o),place=placeFor(o),checked=validatedChecks(p,o.assembly?.checks??[])??[];return h('button',{key:o.id,type:'button',className:'ha-order',onClick:()=>select(o.id),'aria-pressed':current?.id===o.id},
     h('div',{className:'ha-line'},h('b',null,'#'+o.id),tag(o)),h('b',null,place?.name??'Cliente'),h('span',{className:'ha-sub'},[p.cupCount+' copo(s)',channels[o.channel],fmt(o)].join(' · ')),o.status===1&&h('span',{className:'ha-sub'},checked.length+' de '+p.ids.length+' conferências salvas'))}),
    !found.length&&h('p',{className:'ha-sub'},'Nenhum pedido nesta fila.'))),
    current?h(Checklist,{key:current.id,order:current,send,busy,onReview}):h('div',{className:'ha-empty'},h('h2',null,'Nenhum pedido para montar'),h('p',null,'Os novos pedidos aparecerão aqui automaticamente.'))))
 }
 function Icon(){return h('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('rect',{x:5,y:4,width:14,height:17,rx:2}),h('path',{d:'M9 4V2m6 2V2M8 10l2 2 4-4M8 16l2 2 4-4'}))}
 return {Panel,Checklist,Icon}
}
