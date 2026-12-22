"use client"
import {syncStock} from "./stockLink"
import {platform} from "./platform"
import {useEffect,useState,useRef,type ReactNode} from "react"
import {Bike,Bot,Boxes,Check,ChefHat,CircleCheck,ClipboardList,Clock3,History,Inbox,LayoutGrid,Link2,MapPin,PackageCheck,Plus,RefreshCw,Route,Search,ShoppingBag,Store,Truck,Users,Wallet,WalletCards,X} from "lucide-react"
import {items,places,pay,sum,time,day,channels,drivers,ingredients,stages,money,type Basket} from "@/lib/menu"
import {replayPlacement,canDispatch,driverBusy,type Order,type State} from "@/lib/logic"
import {WaitBadge,Cash,Stock,Trips,TransferDelivery,type Ops} from "./sections"
import {BasketForm,Notice,request,token} from "./shared"

import {createElement} from "react"
import {preparationGroups,preparationProgress} from "../web/backend/live/lib/preparation.ts"
import {createPreparationPanel} from "../web/preparation-panel.js"
const PreparationPanel=createPreparationPanel(createElement,preparationGroups,preparationProgress)
import {Suppliers} from "./suppliers"
import {MenuEditor} from "./menuEditor"
import {salesComponents} from "./sales"
const originalItems=items.map(x=>({...x}))
const {Sales,SalesIcon}=salesComponents(createElement,useState,items,ingredients,money,day)
import {campaignTools} from "./campaigns"
const {Clients}=campaignTools(createElement,useState)
import {createPricingCenter} from "../web/pricing-center.js"
const PricingCenter=createPricingCenter({createElement,useState,useRef},ingredients.map(([name,unit,min])=>[name,unit,min] as const))
const tabs=['Pedidos','Entregas','Caixa','Estoque','Vendas','Cardápio','Fornecedores','Clientes','Precificação']
const navIcons=[ClipboardList,Bike,Wallet,Boxes,SalesIcon,ClipboardList,Truck,Users,WalletCards]
const actions=['Iniciar preparo','Marcar pronto','Despachar','Concluir entrega']
const waLabels:Record<string,string>={sending:'Envio em andamento · confira no WhatsApp se persistir',submitted:'Mensagem enviada à API do WhatsApp',failed:'Envio não aceito pelo WhatsApp',uncertain:'Envio não confirmado · verifique no WhatsApp antes de reenviar',not_configured:'WhatsApp Business ainda não configurado',no_consent:'Sem autorização de WhatsApp neste pedido'}
function pending(o:Order){return o.status===0&&o.decision?.status!=='accepted'}
function statusTitle(o:Order){return o.decision?.status==='rejected'?'Recusado':pending(o)?'Aguardando análise':o.status===0?'Aceito · aguardando preparo':stages[o.status]}
function actionTitle(o:Order){if(pending(o))return 'Analisar pedido';if(o.status===1)return 'Abrir checklist';return o.delivery==='ifood'&&o.status===2?'Simular coleta':o.delivery==='ifood'&&o.status===3?'Simular entrega':actions[o.status]}
const stageIcon=[Inbox,ChefHat,PackageCheck,Bike]
function Source({channel:c}:{channel:number}){
 const Icon=[Link2,Store,Bot][c]
 return <span className={'source src'+c}><Icon/>{channels[c]}</span>
}
function Modal({title,close,children}:{title:string,close:()=>void,children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=dialog.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={dialog} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
 <div className="inside"><div className="apart"><h2>{title}</h2><button className="icon" aria-label="Fechar" onClick={close}><X/></button></div>{children}</div></dialog>
}
function strip(t:string){return t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
function Card({o,view,next,busy}:{o:Order,view:()=>void,next:()=>void,busy:boolean}){
 const p=places[o.person]
 return <article className="ticket">
 <button className="summaryButton" onClick={view} aria-label={'Ver pedido '+o.id}>
 <div className="apart"><b className="num">#{o.id}</b><Source channel={o.channel}/></div>
 <h3>{p.name}</h3>
 <div className="where"><MapPin/>{p.district}</div>
 <div className="lines">{o.q.map((n,i)=>n>0&&<div key={i}><b>{n}×</b> {(o.catalog??originalItems)[i].name} <small>{(o.catalog??originalItems)[i].size}</small></div>)}</div>
 {o.status===0&&<p className="note">{statusTitle(o)}</p>}{o.status===1&&<p className="note">{preparationProgress(o,originalItems).done} / {preparationProgress(o,originalItems).total} itens conferidos</p>}<WaitBadge order={o}/><div className="apart foot"><span className="row"><Clock3/>{time(o.created)}</span><strong>{money(o.total)}</strong></div>
 {(o.channel===1||o.status===3)&&<div className="where carrier"><Bike/> {o.delivery==='ifood'?'Entrega pelo iFood':o.status===3?drivers[o.driver!]:'Entrega pela loja'}</div>}
 </button>
 {platform.tracking?.(o,true)}
 <button className="move" disabled={busy} onClick={next}>{actionTitle(o)}</button></article>
}
function Board({state:s,open,send,busy}:{state:State,open:(o:Order)=>void,send:Ops['send'],busy:boolean}){
 const [query,search]=useState(''),[channel,select]=useState(-1),[history,show]=useState(false)
 const filtered=s.orders.filter(o=>(channel<0||o.channel===channel)&&strip('#'+o.id+' '+places[o.person].name+' '+places[o.person].district).includes(strip(query.trim())))
 const active=filtered.filter(o=>o.status<4).sort((a,b)=>a.created-b.created||a.id-b.id), past=filtered.filter(o=>o.status>=4).sort((a,b)=>b.changed-a.changed)
 const today=day(Date.now())
 const sold=s.orders.filter(o=>o.status===4&&day(o.changed)===today)
 const stats=[
 {label:"Pedidos hoje",value:s.orders.filter(o=>day(o.created)===today).length,icon:ShoppingBag},
 {label:"Em andamento",value:s.orders.filter(o=>o.status<4).length,icon:Clock3},
 {label:"Entregues hoje",value:sold.length,icon:CircleCheck},
 {label:"Vendas hoje",value:money(sum(sold.map(o=>o.total))),icon:WalletCards}]
 return <>
 <section className="stats sheet">{stats.map(({label,value,icon:Icon},i)=><div key={label} className={'metric metric'+i}><span><Icon/></span><div>{label}<strong>{value}</strong></div></div>)}</section>
 <div className="tools apart"><div className="switch"><button aria-pressed={!history} onClick={()=>show(false)}><LayoutGrid/>Quadro</button><button aria-pressed={history} onClick={()=>show(true)}><History/>Histórico</button></div>
 <div className="filters row"><div className="search"><Search/><input type="search" aria-label="Buscar pedido" placeholder="Nome ou número" value={query} onChange={e=>search(e.target.value)}/></div>
 <select aria-label="Canal" value={channel} onChange={e=>select(Number(e.target.value))}><option value="-1">Todos os canais</option>{channels.map((c,i)=><option key={i} value={i}>{c}</option>)}</select></div></div>
 {history?<section className="sheet list">{past.length===0&&<p>Nenhum pedido encontrado.</p>}{past.map(o=><button key={o.id} className="listRow" onClick={()=>open(o)}><b>#{o.id} · {places[o.person].name}</b><Source channel={o.channel}/><span>{day(o.changed).split('-').reverse().join('/')} · {time(o.changed)}</span><span className={o.status===4?'green':'red'}>{o.decision?.status==='rejected'?'Recusado':stages[o.status].slice(0,-1)}</span><b>{money(o.total)}</b></button>)}</section>:
 <section className="board">{stages.slice(0,4).map((stage,i)=>{
 const orders=active.filter(o=>o.status===i), Icon=stageIcon[i]
 return <div key={stage} className={'column col'+i}><div className="colTitle"><Icon/>{i===0?'Recebidos':stage}<span>{orders.length}</span></div>
 {orders.map(o=><Card key={o.id} o={o} view={()=>open(o)} busy={busy} next={async()=>{if(i>=1||pending(o))open(o);else if(await send({kind:'advance',id:o.id,from:i},'Preparo iniciado'))open(o)}}/>)}
 {!orders.length&&<div className="empty">Sem pedidos</div>}</div>})}</section>}
 </>
}
function Details({o,state,send,busy,close,go}:{o:Order,state:State,send:Ops['send'],busy:boolean,close:()=>void,go:()=>void}){
 const [cancel,ask]=useState(false),[driver,assign]=useState(0),[reason,setReason]=useState('')
 const review=pending(o)
 const p=places[o.person]
 const outside=o.delivery==='ifood'
 const eventStep=outside&&o.status>=2
 const blocked=o.status===2&&!outside&&(!canDispatch(o)||driverBusy(state,driver))
 const sales=state.cash?.filter(r=>r.key==='order'+o.id).length
 const moves=state.moves?.filter(r=>r.key==='start'+o.id).length
 const count=state.orders.filter(r=>r.key===o.key).length
 return <Modal close={close} title={'Pedido #'+o.id}>
 <div className="apart gap"><Source channel={o.channel}/><span>{time(o.created)} · {statusTitle(o)}</span></div>
 <div className="note"><b>{p.name}</b><p>{p.street} · {p.district}</p>{o.channel===1&&<p>{outside?'Entrega pelo iFood · Fora das rotas da loja':'Entrega pela loja'}</p>}{o.driver!==undefined&&<p>Entregador · {drivers[o.driver]}</p>}</div>
 {!cancel&&platform.tracking?.(o)}
 <div className="summary">
 {o.q.map((n,i)=>n>0&&<div key={i}><span>{n}× {(o.catalog??originalItems)[i].name} · {(o.catalog??originalItems)[i].size}</span><span>{money((o.catalog??originalItems)[i].price*n)}</span></div>)}
 <div>Entrega<span>{money(p.fee)}</span></div><div><b>Total · {pay[o.method]}</b><b>{money(o.total)}</b></div></div>
 {o.status===1&&!cancel&&<PreparationPanel order={o} products={originalItems} place={p} payment={pay[o.method]} total={money(o.total)} busy={busy} send={send}/>}
 {o.status===2&&outside&&!cancel&&<p className="note">Aguardando a coleta pelo iFood. Simule o aviso de retirada para acompanhar a entrega no painel.</p>}
 {o.status===2&&!outside&&!cancel&&<><label>Entregador<select value={driver} onChange={e=>assign(+e.target.value)}>{drivers.map((d,i)=><option key={i} value={i} disabled={driverBusy(state,i)}>{d}{driverBusy(state,i)?' · em entrega':''}</option>)}</select></label>
 <button className="link wide" onClick={go}><Route/>Montar rota com outros pedidos</button></>}
 {blocked&&!cancel&&<p className="note">{!canDispatch(o)?'Pedido já vinculado a uma rota ou entregador.':'Entregador ocupado. Escolha outro.'}</p>}
 {o.status===3&&!cancel&&<><p className="note">Ao concluir, o total será lançado no caixa de teste.</p><TransferDelivery key={o.id+':'+o.driver+':'+o.trip} order={o} state={state} busy={busy} send={send}/></>}
 {o.decision&&<p className="note">{o.decision.message}</p>}
 {o.whatsapp&&<div className="note"><b>WhatsApp</b><p>{waLabels[o.whatsapp.status]}</p>{['failed','not_configured'].includes(o.whatsapp.status)&&<button className="soft wide" disabled={busy} onClick={()=>send({kind:'retryWhatsApp',id:o.id},'Envio solicitado · consulte o status')}>Tentar envio novamente</button>}</div>}
 {review&&(cancel?<form onSubmit={e=>{e.preventDefault();if(reason.trim())send({kind:'rejectOrder',id:o.id,reason:reason.trim()},'Pedido recusado')}}>
 <label>Motivo da recusa<textarea className="hkRejectReason" required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Informe o motivo que será enviado ao cliente"/></label>
 <button className="danger wide" disabled={busy||!reason.trim()}>Confirmar recusa</button><button type="button" className="link wide" onClick={()=>ask(false)}>Voltar</button>
 </form>:<><p className="note">Confira todos os itens, endereço e pagamento antes de aceitar.</p><button className="primary wide" disabled={busy} onClick={()=>send({kind:'acceptOrder',id:o.id},'Pedido aceito')}>Aceitar pedido</button><button className="link red wide" disabled={busy} onClick={()=>ask(true)}>Recusar pedido</button></>)}
 {!review&&o.status<4&&(cancel?<><p className="note">Cancelar este pedido? {o.status!==0?'O estoque utilizado continuará baixado.':'A baixa do pedido será estornada.'}</p><button className="danger wide" disabled={busy} onClick={()=>send({kind:'cancel',id:o.id,from:o.status},'Pedido cancelado')}>Confirmar cancelamento</button><button className="link wide" onClick={()=>ask(false)}>Voltar</button></>:<>
 <button className="primary wide" disabled={busy||blocked||(o.status===1&&!preparationProgress(o,originalItems).complete)} onClick={()=>send(eventStep?{kind:'ifoodUpdate',id:o.id,from:o.status}:{kind:'advance',id:o.id,from:o.status,driver},o.status===3?'Entrega concluída e venda registrada':'Pedido atualizado')}>{o.status===1?"Marcar pedido pronto":actionTitle(o)}</button><button className="link red wide" disabled={busy} onClick={()=>ask(true)}>Cancelar pedido</button></>)}
 {o.channel===1&&o.eventId&&!cancel&&<section className="event"><div className="apart"><b>Evento de teste do iFood</b><small>#{o.id}</small></div>{state.cash && <p>{count} pedido · {moves} {moves===1?'baixa':'baixas'} · {sales} {sales===1?'venda':'vendas'}</p>}<button className="soft wide" disabled={busy} onClick={()=>send(replayPlacement(o),'Evento recebido')}><RefreshCw/>Reenviar evento do iFood</button></section>}
 </Modal>
}
function Simulate({close,busy,send}:{close:()=>void,busy:boolean,send:Ops['send']}){
 const [channel,select]=useState(1)
 const [delivery,assign]=useState("ifood")
 const [key,ref]=useState(token)
 return <Modal close={close} title="Simular pedido"><div className="switch gap">{channels.map((c,i)=><button key={i} aria-pressed={i===channel} onClick={()=>{select(i);ref(token())}}>{c}</button>)}</div>
 {channel===0?<><p className="note">Abra o cardápio separado e use um perfil de teste. O pedido aparecerá no quadro.</p><a className="primary wide" href={platform.menu} target="_blank" rel="noopener">Abrir cardápio</a></>:<>
 <p className="note">{channel===1?'Exemplo de recebimento do iFood. A integração oficial está pendente.':'Teste manual do canal do agente de IA. Nenhuma conversa ou mensagem é enviada.'}</p>
 {channel===1&&<label>Quem faz a entrega?<select value={delivery} onChange={e=>assign(e.target.value)}><option value="ifood">Entrega pelo iFood</option><option value="store">Entrega pela loja</option></select></label>}
 <BasketForm busy={busy} submit={(b:Basket)=>send({...b,kind:'create',key,channel,...(channel===1?{delivery,eventId:'placed-'+key}:{})},'Pedido registrado')}/></>}</Modal>
}
export default function Home(){
 const [tab,select]=useState(platform.tabs[0]),[data,set]=useState<State|null>(null),[busy,lock]=useState(false),[loading,load]=useState(true),[error,fail]=useState(''),[msg,toast]=useState('')
 const [popup,open]=useState<number|'add'|null>(null),rev=useRef(0), pending=useRef(false)
 const [now,clock]=useState<number>(0)
 const close=()=>{if(!pending.current){open(null);fail('')}}
 function accept(res:{state:State,revision:number}){if(res.revision>=rev.current){rev.current=res.revision;syncStock(ingredients,res.state);set(res.state)}clock(Date.now())}
 async function refresh(quiet=false){
  if(!quiet){load(true);fail('')}
  try{accept(await request('/api/painel'));if(!quiet)fail('')}
  catch(e){if(!quiet||!rev.current)fail((e as Error).message)}
  finally{load(false)}
 }
 useEffect(()=>{refresh();const id=setInterval(()=>{if(!document.hidden&&!pending.current)refresh(true)},tab===1?5000:14000)
 const front=()=>{if(!pending.current)refresh(true)}
 window.addEventListener('focus',front)
 return ()=>{clearInterval(id);window.removeEventListener('focus',front)}},[tab])
 useEffect(()=>{if(msg){const timer=setTimeout(()=>toast(""),3500);return ()=>clearTimeout(timer)}},[msg])
 const send:Ops["send"]=async(a,title)=>{
  if(pending.current)return false
  pending.current=true;lock(true);fail('');toast('')
  try{
   const r=await request('/api/painel',{key:token(),...a})
   accept(r);if(a.kind!=='preparationCheck'&&!(a.kind==='advance'&&a.from===0))open(null)
   if(a.kind!=='preparationCheck')toast(r.dup?(r.id?'Evento repetido · Pedido #'+r.id+' sem alteração':'Movimento já registrado'):title+(r.id?' · #'+r.id:''))
   return true
  }catch(e){fail((e as Error).message);refresh(true);return false}
  finally{pending.current=false;lock(false)}
 }
 const current=data?.orders.find(o=>o.id===popup)
 function change(i:number){close();select(i)}
 const low=data?.stock?.filter((x,i)=>x<=ingredients[i][2]).length
 const ops=data?{state:data,send,busy,now}:null
 const alert=error?<div className="error" role="alert">{error}<button aria-label="Dispensar aviso" onClick={()=>fail('')}><X/></button></div>:null
 return <div className="app">
 <aside><div className="brand"><img className="brandLogo" src={platform.assets+"logo-hokage.webp"} alt="Açaí da Hokage"/></div>
 <div className="navtitle">GESTÃO</div>
 <nav>{tabs.map((label,i)=>{if(!platform.tabs.includes(i))return null;const Icon=navIcons[i];return <button key={i} aria-current={tab===i?'page':undefined} onClick={()=>change(i)}><Icon/>{label}{i===3&&!!low&&<em>{low}</em>}</button>})}</nav>
 <a className="storeLink" target="_blank" rel="noopener" href={platform.menu}><img src={platform.assets+"casa.svg"} alt=""/><b>Cardápio de teste</b><span><Link2/> Abrir cardápio</span></a>
 {platform.account ?? (
  <div className="account"><span>{platform.call?platform.name.slice(0,2).toUpperCase():"JM"}</span><div>{platform.name}<small>{platform.role}</small></div></div>
 )}</aside>
 <main>
 <header className="apart"><div><div className="row"><h1>{tabs[tab]}</h1><Notice/></div><p className="date">{now?new Date(now).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Sao_Paulo'}):''}</p></div>
 <div className="row actions"><button className="icon" aria-label="Atualizar painel" disabled={loading||busy} onClick={()=>refresh()}><RefreshCw className={loading?'spin':''}/></button>
 {tab===0&&<button className="primary" onClick={()=>open('add')} disabled={!data}><Plus/>Simular pedido</button>}
 <a className="mobileLink icon" href={platform.menu} target="_blank" rel="noopener" aria-label="Abrir cardápio"><Link2/></a></div></header>
 
 {popup===null&&alert}
 {!ops?<section className="sheet center fallback">{loading?'Abrindo painel…':<button onClick={()=>refresh()} className="primary">Tentar novamente</button>}</section>:tab===0?<Board {...ops} open={o=>open(o.id)}/>:tab===1?<Trips {...ops}/>:tab===2?<Cash {...ops}/>:tab===4?<Sales state={ops.state}/>:tab===5?<MenuEditor {...ops}/>:tab===7?<Clients {...ops}/>:tab===6?<Suppliers {...ops}/>:tab===8?<PricingCenter {...ops} onStock={()=>change(3)} entryMode={platform.call?'editItem':'receive'}/>:<Stock {...ops}/>}
 <footer>Dados fictícios · Nenhum pedido real · Horário de Brasília</footer>
 </main>
 {popup==='add'?<Simulate close={close} busy={busy} send={send}/>:current?<Details key={current.id+':'+(current.decision?.status??'pending')} o={current} state={data!} close={close} go={()=>change(1)} busy={busy} send={send}/>:null}
 {popup!==null&&error&&<Modal title="Confira os dados" close={()=>fail('')}>{alert}</Modal>}
 {msg&&<div className="toast" role="status"><Check/>{msg}</div>}</div>
}


