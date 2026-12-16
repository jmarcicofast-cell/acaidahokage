"use client"
import {useState,useMemo} from "react"
import {Bike,Check,Plus,Route,Wallet,Boxes,TriangleAlert} from "lucide-react"
import {drivers,places,ingredients,day,time,sum,money,pay,categories,reasons} from "@/lib/menu"
import {route,storeQueue,type State} from "@/lib/logic"
import {Options,token} from "./shared"

export type Ops={state:State,busy:boolean,now:number,send:(action:Record<string,unknown>,message:string)=>Promise<boolean>}
function stamp(t:number){return day(t).slice(5).split('-').reverse().join('/')+' · '+time(t)}
export function Trips({state,send,busy}:Ops){
 const ready=storeQueue(state,2)
 const out=storeQueue(state,3).sort((a,b)=>(a.trip??0)-(b.trip??0)||(a.position??0)-(b.position??0))
 const [driver,assign]=useState(1),[chosen,set]=useState<number[]|null>(null)
 const selected=ready.filter(o=>!chosen||chosen.includes(o.id)).slice(0,8)
 const current=selected.map(o=>o.id)
 const r=useMemo(()=>route(selected),[current.join(',')])
 const active=out.some(o=>o.driver===driver)
 return <div className="cols"><div className="stack"><section className="sheet pad"><h2 className="row"><Route/>Montar rota</h2>
 <p>Selecione até 8 pedidos prontos com entrega pela loja. Entregas pelo iFood ficam em Pedidos.</p>
 {!ready.length&&<div className="empty">Não há pedidos prontos.</div>}
 {ready.map(o=>{const p=places[o.person];return <label key={o.id} className="checkline"><input type="checkbox" checked={current.includes(o.id)} disabled={selected.length===8&&!current.includes(o.id)} onChange={e=>set(e.target.checked?[...current,o.id]:current.filter(x=>x!==o.id))}/><div><b>#{o.id} · {p.name}</b><p>{p.street} · {p.district}</p></div></label>})}
 <Options label="Entregador" list={drivers.map((d,i)=>d+(out.some(o=>o.driver===i)?' · em entrega':''))} value={driver} set={assign}/>
 {active&&<p className="caption">Este entregador já está em outra rota.</p>}
 </section>
 <section className="sheet pad"><h2 className="row"><Bike/>Em entrega ({out.length})</h2>
 {!out.length&&<p>Nenhum pedido a caminho.</p>}
 {out.map(o=><div className="delivery" key={o.id}><div className="grow"><b>#{o.id} · {places[o.person].name}</b><p>{places[o.person].street} · {places[o.person].district}</p><p>{drivers[o.driver!]} {o.trip&&'· Rota '+o.trip+' · Parada '+o.position} · {pay[o.method]} · {money(o.total)}</p></div>
 <button disabled={busy} className="soft" onClick={()=>send({kind:'advance',id:o.id,from:3},'Entrega concluída e venda registrada')}>Concluir</button></div>)}</section></div>
 <section className="sheet pad"><h2>Sequência sugerida</h2>
 <p>Menor percurso em linha reta a partir da loja, sem retorno.</p>
 <div className="map"><svg viewBox="0 0 330 198" role="img" aria-label="Diagrama esquemático de paradas">
 {r.stops.map((o,i)=>{const p=places[o.person],last=i?places[r.stops[i-1].person]:{x:0,y:0}
 return <line key={i} x1={147+last.x*60} y1={99-last.y*46} x2={147+p.x*60} y2={99-p.y*46} stroke="#813ad4" strokeWidth="3" strokeDasharray="6 3"/>})}
 <rect x={126} y={87} width={42} height={24} fill="#301542" rx={7}/><text x={147} y={104}>Loja</text>
 {r.stops.map((o,i)=>{const p=places[o.person];return <g key={i} transform={'translate('+(147+p.x*60)+' '+(99-p.y*46)+')'}><circle r="12" fill="#8036d3"/><text y="5">{i+1}</text></g>})}
 </svg></div>
 <h3>{r.stops.length} {r.stops.length===1?'parada':'paradas'} · {r.km.toLocaleString('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1})} km</h3>
 {r.stops.map((o,i)=><div key={o.id} className="stop"><span>{i+1}</span><div><b>{places[o.person].street}</b><p>#{o.id} · {places[o.person].district} · {places[o.person].name}</p></div></div>)}
 <p className="note">Trajeto ilustrativo com endereços fictícios. Sem mapa de ruas ou trânsito.</p>
 <button className="primary wide" disabled={busy||!selected.length} onClick={async()=>{if(await send({kind:'dispatch',ids:r.stops.map(o=>o.id),driver},'Rota iniciada por '+drivers[driver]))set(null)}}><Bike/>Iniciar rota com {drivers[driver]}</button></section></div>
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
export function Stock({state:s,busy,send}:Ops){
 const [index,pick]=useState(0),[reason,select]=useState(0),[value,edit]=useState(''),[key,id]=useState(token)
 const unit=ingredients[index][1]
 return <div className="cols"><section className="sheet pad"><h2 className="row"><Boxes/>Ingredientes e embalagens</h2>
 <p>A quantidade é descontada quando começa o preparo.</p>
 {ingredients.map(([label,u,min],i)=><button key={i} className="ledger ingredient" aria-pressed={index===i} onClick={()=>{pick(i);edit('')}}><div><b>{label}</b><p>Mínimo · {min.toLocaleString('pt-BR')} {u}</p></div><div><b>{s.stock[i].toLocaleString('pt-BR')} {u}</b>{s.stock[i]<=min?<p className="red row"><TriangleAlert/>Repor</p>:<p className="green">Em dia</p>}</div></button>)}</section>
 <div className="stack"><form className="sheet pad" onSubmit={async e=>{e.preventDefault();if(await send({kind:'stock',index,reason,value:Number(value),key},'Estoque atualizado')){edit('');id(token())}}}>
 <h2>Movimentar estoque</h2>
 <Options label="Item" value={index} list={ingredients.map(v=>v[0])} set={n=>{pick(n);edit('')}}/>
 <Options label="Motivo" list={reasons} value={reason} set={select}/>
 <label>Quantidade ({unit})<input required type="number" inputMode="numeric" step="1" min="1" max="999999" placeholder="0" value={value} onChange={e=>edit(e.target.value)}/></label>
 <button className="primary wide" disabled={busy}><Check/>Salvar movimento</button></form>
 <section className="sheet pad"><h2>Últimos movimentos</h2>
 {s.moves.slice(0,8).map(m=><details key={m.key}><summary>{m.label} · {stamp(m.time)}</summary>{m.delta.map((d,i)=>d!==0&&<p key={i}>{ingredients[i][0]} · {d>0?'+':''}{d} {ingredients[i][1]}</p>)}</details>)}</section></div></div>
}
