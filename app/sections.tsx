"use client"
import React,{useEffect,useState} from "react"
import {Bike,Check,Plus,Route,Wallet,Boxes,TriangleAlert} from "lucide-react"
import {drivers,places,ingredients,day,time,sum,money,pay,categories,reasons} from "@/lib/menu"
import {storeQueue,driverBusy,type State,type Order} from "@/lib/logic"
import {Options,token} from "./shared"
import {platform} from "./platform"

import {roundTripTools} from "./roundTrip"
export const {WaitBadge,Circuit,DriverTrip,LiveMap,canGroup}=roundTripTools(React,places,loadLeaflet)
export type Ops={state:State,busy:boolean,now:number,send:(action:Record<string,unknown>,message:string)=>Promise<boolean>}
function stamp(t:number){return day(t).slice(5).split('-').reverse().join('/')+' · '+time(t)}
export function Trips({state,send,busy}:Ops){
 const ready=state.orders.filter(canGroup)
 const out=storeQueue(state,3).sort((a,b)=>(a.trip??0)-(b.trip??0)||(a.position??0)-(b.position??0))
 const [driver,assign]=useState(1),[chosen,set]=useState<number[]>([])
 const selected=ready.filter(o=>chosen.includes(o.id)).slice(0,8)
 const current=selected.map(o=>o.id)
 const active=driverBusy(state,driver)
 useEffect(()=>{set(ids=>ids.filter(id=>state.orders.some(o=>o.id===id&&canGroup(o))))},[state.orders])
 return <div className="cols"><div className="stack"><section className="sheet pad"><h2 className="row"><Route/>Montar rota</h2>
 <LiveMap orders={state.orders} current={current} set={set}/>
 <label>Entregador<select value={driver} onChange={e=>assign(+e.target.value)}>{drivers.map((d,i)=><option key={i} value={i} disabled={driverBusy(state,i)}>{d}{driverBusy(state,i)?' · em entrega':''}</option>)}</select></label>
 {active&&<p className="caption">Este entregador já está em outra rota.</p>}
 </section>
 <section className="sheet pad"><h2 className="row"><Bike/>Em entrega ({out.length})</h2>
 {!out.length&&<p>Nenhum pedido a caminho.</p>}
 {out.map(o=><div className="delivery" key={o.id}><div className="grow"><b>#{o.id} · {places[o.person].name}</b><p>{places[o.person].street} · {places[o.person].district}</p><p>{drivers[o.driver!]} {o.trip&&'· Rota '+o.trip+' · Parada '+o.position} · {pay[o.method]} · {money(o.total)}</p></div>
 <div className="deliveryActions"><button disabled={busy} className="soft" onClick={()=>send({kind:'advance',id:o.id,from:3},'Entrega concluída e venda registrada')}>Concluir</button><TransferDelivery key={o.id+':'+o.driver+':'+o.trip} order={o} state={state} busy={busy} send={send}/></div>
 {platform.tracking?.(o,"row")}</div>)}</section></div>
 <section className="sheet pad"><h2>Circuito de entregas</h2>
 <Circuit key={selected.map(o=>o.id+"-"+o.person).join(",")} orders={selected} driver={drivers[driver]} busy={busy||active||selected.some(o=>o.status!==2)} start={async(ids:number[])=>{if(await send({kind:'dispatch',ids,driver},'Rota iniciada por '+drivers[driver]))set([])}}/></section></div>
}
export function TransferDelivery({order:o,state,busy,send}:{order:Order,state:State,busy:boolean,send:Ops["send"]}){
 const [open,show]=useState(false),[target,choose]=useState(-1)
 const available=drivers.some((_,i)=>i!==o.driver&&!driverBusy(state,i))
 if(o.driver==null||o.delivery==="ifood"||o.status!==3)return null
 return open?<div>
 <label>Novo entregador<select value={target} onChange={e=>choose(+e.target.value)} disabled={busy}><option value={-1}>Selecione</option>{drivers.map((d,i)=><option key={i} value={i} disabled={i===o.driver||driverBusy(state,i)}>{d}{i===o.driver?' · atual':driverBusy(state,i)?' · em entrega':''}</option>)}</select></label>
 <p>Transferir o pedido #{o.id} de {drivers[o.driver]}{target>=0?' para '+drivers[target]:''}? Será retirado da rota anterior e iniciará uma nova rota.</p>
 <button className="primary" disabled={busy||target<0||target===o.driver||driverBusy(state,target)} onClick={async()=>{if(await send({kind:'transfer',id:o.id,fromDriver:o.driver,fromTrip:o.trip??null,driver:target},'Entrega transferida'))show(false)}}>Confirmar transferência</button>
 <button className="link" disabled={busy} onClick={()=>show(false)}>Voltar</button>
 </div>:<><button className="link" disabled={busy||!available} onClick={()=>show(true)}>Transferir entrega</button>{!available&&<small>Nenhum outro entregador livre.</small>}</>
}
export function Cash({state:s,busy,send,now}:Ops){
 const today=day(now),[date,pick]=useState(''),dateKey=date||today
 const rows=s.cash.filter(a=>day(a.time)===dateKey)
 const incoming=sum(rows.map(r=>Math.max(0,r.value))),outgoing=sum(rows.map(r=>Math.max(0,-r.value)))
 const [reason,set]=useState(2),[method,select]=useState(2),[value,edit]=useState(''),[key,id]=useState(token)
 const closed=s.closed.includes(dateKey),past=dateKey!==today
 const [confirm,ask]=useState(false)
 return <><div className="apart tools top"><div className="row"><h2>Movimento do dia</h2><span className="test">{past?'Consulta':closed?'Fechado':'Aberto'}</span></div><input type="date" aria-label="Data do caixa" max={today} value={dateKey} onChange={e=>{pick(e.target.value);ask(false)}}/></div>
 <div className="cols"><section className="sheet pad">
 <div className="balances">{['Entradas','Saídas','Saldo do dia'].map((v,i)=><div key={v}>{v}<b className={['green','red',''][i]}>{money([incoming,outgoing,incoming-outgoing][i])}</b></div>)}</div>
 <div className="summary">{pay.map((v,i)=><div key={v}>{v}<b>{money(sum(rows.filter(a=>a.method===i).map(a=>a.value)))}</b></div>)}</div>
 <h2>Lançamentos</h2>
 {!rows.length&&<p>Sem lançamentos neste dia.</p>}
 {rows.map(r=><div className="ledger" key={r.key}><div><b>{r.label}</b><p>{time(r.time)} · {pay[r.method]}</p></div><strong className={r.value<0?'red':'green'}>{money(r.value)}</strong></div>)}</section>
 <section className="sheet pad">
 {!closed&&!past&&<form onSubmit={async e=>{e.preventDefault();if(await send({kind:'cash',value:Math.round(Number(value.replace(',','.'))*100),reason,method,key},'Lançamento salvo')){edit('');id(token())}}}>
 <h2 className="row"><Wallet/>Novo lançamento</h2>
 <Options label="Categoria" list={categories.map((x,i)=>(i<2?'Entrada · ':'Saída · ')+x)} value={reason} set={set}/>
 <Options label="Meio" list={pay} value={method} set={select}/>
 <label>Valor (R$)<input required type="number" inputMode="decimal" min="0.01" step="0.01" max="99999.99" placeholder="0,00" value={value} onChange={e=>edit(e.target.value)}/></label>
 <button disabled={busy} className="primary wide"><Plus/>Registrar {reason<2?'entrada':'saída'}</button></form>}
 <p className="note">{past?'Consulta de dia anterior.':closed?'Reabra o caixa para concluir entregas ou fazer lançamentos.':'As vendas são registradas ao concluir a entrega. O saldo inclui o fundo de caixa e os lançamentos manuais.'}</p>
 {!past&&(confirm?<><p>Confirmar {closed?'reabertura':'fechamento'} do caixa de hoje?</p><div className="row gap"><button className="primary" disabled={busy} onClick={async()=>{if(await send({kind:closed?'reopen':'close',date:dateKey},closed?'Caixa reaberto':'Caixa fechado'))ask(false)}}>Confirmar</button><button className="soft" onClick={()=>ask(false)}>Voltar</button></div></>:<button className="soft wide" onClick={()=>ask(true)}>{closed?'Reabrir caixa':'Fechar caixa'}</button>)}
 </section></div></>
}
import {purchaseTools} from "./purchases"
export const {Purchases:Stock}=purchaseTools(React,ingredients,money,Inventory)
function Inventory({state:s,busy,send,onReceive,lastInfo}:Ops & {onReceive:(i:number)=>void,lastInfo:(i:number)=>string}){
 const [index,pick]=useState(0),[reason,select]=useState(0),[value,edit]=useState(''),[key,id]=useState(token)
 const unit=ingredients[index][1]
 return <div className="cols"><section className="sheet pad"><h2 className="row"><Boxes/>Ingredientes e embalagens</h2>
 <p>A quantidade é descontada quando começa o preparo.</p>
 {ingredients.map(([label,u,min],i)=><button key={i} className="ledger ingredient" aria-pressed={index===i} onClick={()=>{pick(i);edit('')}}><div><b>{label}</b><p>Mínimo · {min.toLocaleString('pt-BR')} {u}</p><small>{lastInfo(i)}</small></div><div><b>{s.stock[i].toLocaleString('pt-BR')} {u}</b>{s.stock[i]<=min?<p className="red row"><TriangleAlert/>Repor</p>:<p className="green">Em dia</p>}</div></button>)}</section>
 <div className="stack"><form className="sheet pad" onSubmit={async e=>{e.preventDefault();if(reason===0){onReceive(index);return}if(await send({kind:'stock',index,reason,value:Number(value),key},'Estoque atualizado')){edit('');id(token())}}}>
 <h2>Movimentar estoque</h2>
 <Options label="Item" value={index} list={ingredients.map(v=>v[0])} set={n=>{pick(n);edit('')}}/>
 <Options label="Motivo" list={reasons} value={reason} set={select}/>
 {reason!==0&&<label>Quantidade ({unit})<input required type="number" inputMode="numeric" step="1" min="1" max="999999" placeholder="0" value={value} onChange={e=>edit(e.target.value)}/></label>}
 <button className="primary wide" disabled={busy}><Check/>{reason===0?"Detalhar reposição":"Salvar movimento"}</button></form>
 <section className="sheet pad"><h2>Últimos movimentos</h2>
 {s.moves.slice(0,8).map(m=><details key={m.key}><summary>{m.label} · {stamp(m.time)}</summary>{m.delta.map((d,i)=>d!==0&&<p key={i}>{ingredients[i][0]} · {d>0?'+':''}{d} {ingredients[i][1]}</p>)}</details>)}</section></div></div>
}


let leafletReady: Promise<any> | undefined
export function loadLeaflet(){
 if(!leafletReady){
  leafletReady=Promise.all(["css","js"].map(ext=>new Promise<void>((resolve,reject)=>{
   const css=ext==="css"
   const url="https://unpkg.com/leaflet@1.9.4/dist/leaflet."+ext
   const tag=document.createElement(css?"link":"script")
   const timer=setTimeout(()=>reject(Error("Tempo esgotado")),12000)
   Object.assign(tag,css?{rel:"stylesheet",href:url}:{src:url},{
    crossOrigin:"anonymous",
    integrity:"sha256-"+(css?"p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=":"20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="),
    onload:()=>{clearTimeout(timer);resolve()},onerror:()=>{clearTimeout(timer);tag.remove();reject(Error("Leaflet"))}
   })
   document.head.appendChild(tag)
  }))).then(()=>(window as any).L).catch(err=>{leafletReady=undefined;throw err})
 }
 return leafletReady
}


