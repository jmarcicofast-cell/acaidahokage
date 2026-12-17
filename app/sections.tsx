"use client"
import {useState,useMemo,useEffect,useRef} from "react"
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
 <StreetMap stops={r.stops}/>
 {r.stops.map((o,i)=><div key={o.id} className="stop"><span>{i+1}</span><div><b>{places[o.person].street}</b><p>#{o.id} · {places[o.person].district} · {places[o.person].name}</p></div></div>)}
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

type Point = [number,number]
let leafletReady: Promise<any> | undefined
function loadLeaflet(){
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

function StreetMap({stops}:{stops:{person:number}[]}){
 const box=useRef<HTMLDivElement>(null)
 const [retry,reload]=useState(0)
 const [error,fail]=useState(false)
 const [message,report]=useState("")
 // Localização aproximada somente para os perfis fictícios do simulador.
 const points:Point[]=[[-22.880,-43.352],...stops.map(({person})=>{
  const {x,y}=places[person]
  return [+(-22.880+y/111).toFixed(5),+(-43.352+x/102.6).toFixed(5)] as Point
 })]
 const path=points.map(([lat,lng])=>lng+","+lat).join(";")
 useEffect(()=>{
  let active=true,map:any,watch:ResizeObserver|undefined,delay:number,timeout:number
  const cancel=new AbortController()
  fail(false)
  report(points.length>1?"Calculando percurso pelas ruas…":"Selecione pedidos para ver o percurso.")
  loadLeaflet().then(L=>{
   if(!active||!box.current)return
   map=L.map(box.current,{scrollWheelZoom:false,attributionControl:true})
   let loaded=0
   const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19,referrerPolicy:"origin"
   })
   tiles.on("loading",()=>{loaded=0}).on("tileload",()=>{loaded++}).on("load",()=>{if(active)fail(!loaded)})
   tiles.addTo(map)
   const fit=(coords:Point[])=>map.fitBounds(coords,{padding:[42,42],maxZoom:15,animate:false})
   fit(points)
   watch=new ResizeObserver(()=>{map.invalidateSize()})
   watch.observe(box.current)
   const pins=points.map((pt,i)=>{
    const label=i?String(i):"Loja"
    const width=i?30:50
    const icon=L.divIcon({className:"delivery-pin",iconSize:[width,30],html:'<div style="border:2px solid white;background:'+(i?'#7325be':'#301542')+';color:white;border-radius:18px;line-height:26px;text-align:center;font:bold 14px/26px system-ui;box-shadow:0 1px 5px #3217">'+label+'</div>'})
    const info=document.createElement("strong")
    info.textContent=i?i+" · "+places[stops[i-1].person].street+" (simulação)":"Loja simulada · Oswaldo Cruz"
    return L.marker(pt,{icon,title:info.textContent}).bindPopup(info).addTo(map)
   })
   if(points.length===1)return
   delay=window.setTimeout(async()=>{
    try{
     timeout=window.setTimeout(()=>cancel.abort(),10000)
     const res=await fetch("https://router.project-osrm.org/route/v1/driving/"+path+"?overview=full&geometries=geojson",{signal:cancel.signal})
     if(!res.ok)throw Error()
     const {routes,waypoints}=await res.json()
     if(!active)return
     const route=routes[0]
     const line=route.geometry.coordinates.map(([x,y]:Point)=>[y,x])
     L.polyline(line,{color:"white",weight:9}).addTo(map)
     L.polyline(line,{color:"#7826bd",weight:5}).addTo(map)
     pins.forEach((pin,i)=>pin.setLatLng(waypoints[i].location.slice().reverse()))
     fit(line)
     report((route.distance/1000).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" km pelas ruas · cerca de "+Math.ceil(route.duration/60)+" min de carro · OSRM, sem trânsito")
    }catch{if(active)report("Percurso indisponível. Confira as paradas no Google Maps.")}
    finally{clearTimeout(timeout)}
   },550)
  }).catch(()=>{if(active){fail(true);report("")}})
  return ()=>{active=false;clearTimeout(delay);clearTimeout(timeout);cancel.abort();watch?.disconnect();map?.remove()}
 },[path,retry])
 const links=[]
 for(let i=0;i<points.length-1;i+=4){
  const segment=points.slice(i,i+5)
  const params=new URLSearchParams({api:"1",origin:String(segment[0]),destination:String(segment[segment.length-1]),travelmode:"driving"})
  if(segment.length>2)params.set("waypoints",segment.slice(1,-1).join("|"))
  links.push(<a key={i} className="soft" style={{display:"inline-flex",margin:"6px 6px 8px 0"}} target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/dir/?"+params}>Abrir no Google Maps{points.length>5?" · trecho "+(i/4+1):""}</a>)
 }
 return <>
 <p>Simulação em Oswaldo Cruz, RJ. Loja e paradas fictícias. A ordem usa distância em linha reta.</p>
 <div ref={box} aria-label="Mapa das entregas simuladas" style={{height:error?0:320,borderRadius:16,isolation:"isolate",margin:"14px 0",visibility:error?"hidden":"visible"}}/>
 {error&&<button className="soft" onClick={()=>{fail(false);reload(retry+1)}}>Mapa indisponível · Tentar novamente</button>}
 <p aria-live="polite">{message}</p>{links}
 <h3>{stops.length} {stops.length===1?"parada":"paradas"}</h3>
 </>
}
