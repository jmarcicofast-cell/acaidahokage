import {useState} from "react"
import {Banknote,ShoppingBag,ReceiptText,Package,CalendarDays,ChevronDown,Clock3,Download,ArrowUpRight,ArrowDownRight,Utensils} from "lucide-react"
import {day,money,channels} from "../lib/menu.ts"
import {platform} from "./platform"
import {period,report,months} from "./salesReport.js"

const modes=[["1","Hoje"],["7","7 dias"],["30","30 dias"],["month","Mês"],["year","Ano"]]
const metrics=[["total","Faturamento",Banknote,money],["count","Pedidos entregues",ShoppingBag,String],["average","Ticket médio",ReceiptText,money],["units","Itens vendidos",Package,String]]
const colors=["#713bc1","#f29253","#239d91"]
const number=n=>n.toLocaleString("pt-BR",{maximumFractionDigits:1})
const quantity=n=>n+(n===1?" pedido":" pedidos")
const cash=n=>(n/100).toFixed(2).replace(".",",")
function download(rows){
  const lines=[["Pedido","Data do caixa","Hora","Canal","Pagamento","Itens","Produtos (R$)","Frete (R$)","Total (R$)"],
    ...rows.map(r=>[r.id,day(r.at),r.time,r.channel,r.payment,r.qty,cash(r.value),cash(r.freight),cash(r.total)])]
  const url=URL.createObjectURL(new Blob(["\uFEFF"+lines.map(row=>row.join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}))
  const a=document.createElement("a")
  a.href=url; a.download="vendas-"+day(rows.at(-1).at)+"-a-"+day(rows[0].at)+".csv"
  a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
function Delta({value,prior}){
  if(!prior)return <small>Sem base anterior</small>
  const diff=(value-prior)*100/prior
  return <small><b aria-label={(diff>0?"Aumento de ":diff<0?"Queda de ":"Variação de ")+number(Math.abs(diff))+"%"} className={diff>0?"up":diff<0?"down":"flat"}>{diff>0?<ArrowUpRight/>:diff<0?<ArrowDownRight/>:null}{number(Math.abs(diff))}%</b> vs. anterior</small>
}
function Trend({bins,unit,onMonth}){
  const [metric,choose]=useState("total"), [active,focus]=useState(null)
  const amounts=bins.map(row=>row[metric])
  const max=Math.max(1,...amounts)
  const top=amounts.indexOf(max)
  const selected=active??top
  const shown=bins[selected]
  const count=metric==="count"
  const step=Math.max(1,Math.ceil(max/4/(count?1:100)))*(count?1:100)
  const tick=v=>count?v:"R$ "+number(v/100)
  const stride=bins.length>12?Math.ceil(bins.length/6):1
  return <section className="vsBox vsTrend">
    <div className="vsTitle"><h2>Evolução das vendas</h2>
      <div className="vsToggle">{[["total","Valor"],["count","Pedidos"]].map(([k,v])=><button key={k} aria-pressed={metric===k} onClick={()=>choose(k)}>{v}</button>)}</div>
    </div>
    {shown?<div className="vsFocus" aria-live="polite"><i/>{shown.name}<b>{money(shown.total)}</b><span>{quantity(shown.count)}</span></div>:<p>Sem vendas neste período</p>}
    <div className="vsGraph">
      <div className="vsAxis">{[4,3,2,1,0].map(n=><span key={n}>{tick(step*n)}</span>)}</div>
      <div className="vsPlot" onMouseLeave={()=>focus(null)}>
        {[0,1,2,3,4].map(n=><i key={n} style={{bottom:n*25+"%"}}/>)}
        {bins.map((b,i)=><button key={b.time} type="button" className={selected===i?"hot":""}
          aria-label={b.name+" · "+money(b.total)+" · "+quantity(b.count)+(unit==="month"?" · Abrir mês":"")}
          onFocus={()=>focus(i)} onBlur={()=>focus(null)} onMouseEnter={()=>focus(i)}
          onClick={()=>unit==="month"?onMonth(i):focus(i)}>
          <span style={{height:100*amounts[i]/(4*step)+"%",minHeight:amounts[i]?3:0}}/>
          {i%stride===0&&<small className={(i/stride)%2&&bins.length===12?"vsSkip":""}>{b.name}</small>}
        </button>)}
      </div>
    </div>
    <div className="vsTrendFoot">{unit==="month"?"Selecione uma coluna para abrir o mês.":unit==="hour"?"Por hora de lançamento no caixa":"Por dia de lançamento no caixa"}</div>
  </section>
}
function Split({data}){
  const [view,set]=useState("bySource")
  const rows=data[view],total=data.now.total
  let end=0
  const stops=rows.map((r,i)=>{
    const start=end;end+=total?r.total/total*100:0
    return colors[i]+" "+start+"% "+end+"%"
  })
  return <section className="vsBox vsSplit">
    <div className="vsTitle"><h2>Faturamento por</h2><select aria-label="Agrupar faturamento" value={view} onChange={e=>set(e.target.value)}><option value="bySource">Canal</option><option value="byMethod">Pagamento</option></select></div>
    <div className="vsRing" style={{background:total?"conic-gradient("+stops.join(",")+")":"#efedf4"}}><div><b>{data.now.count}</b><span>{data.now.count===1?"pedido":"pedidos"}</span></div></div>
    <div className="vsKey">{rows.map((r,i)=><div key={r.name}><i style={{background:colors[i]}}/><span>{r.name}</span><b>{money(r.total)}</b><small>{total?number(r.total*100/total)+"%":"—"}</small></div>)}</div>
  </section>
}
function Ranking({data,artwork}){
  const [type,setType]=useState(0),[all,show]=useState(false)
  const rows=data.ranks[type]
  return <section className="vsBox">
    <div className="vsTitle"><h2>Mais vendidos</h2><select aria-label="Ranking do cardápio" value={type} onChange={e=>{setType(+e.target.value);show(false)}}>{["Produtos","Complementos","Especiais","Tamanhos"].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></div>
    <div className="vsRank">
      <div className="vsRankHead"><span>{type===1?"Complemento":"Item"}</span><span>Unid.</span><span>{type===1?"Peso total":"Em produtos"}</span></div>
      {rows.slice(0,all?rows.length:5).map(r=><div key={r.name}>
        <div className="vsProduct">{r.art?<img alt="" src={artwork?.[r.art]??platform.assets+r.art+".svg"}/>:<Utensils/>}<div><b>{r.name}</b><div className="vsTrack"><i style={{width:100*r.qty/rows[0].qty+"%"}}/></div></div></div>
        <span>{r.qty}</span><b>{type===1?number(r.value)+" g":money(r.value)}</b>
      </div>)}
      {!rows.length&&<p className="vsBlank">Nenhum item nesta seleção.</p>}
    </div>
    {rows.length>5&&<button className="vsMore" onClick={()=>show(!all)}>{all?"Mostrar menos":"Ver todos ("+rows.length+")"}</button>}
  </section>
}
function Peak({hours}){
  const max=Math.max(...hours)
  const peaks=hours.map((qty,h)=>({h,qty})).filter(r=>r.qty).sort((a,b)=>b.qty-a.qty||a.h-b.h)
  const time=h=>String(h).padStart(2,"0")+"h"
  return <section className="vsBox vsPeak">
    <div className="vsTitle"><h2>Horários de pico</h2><Clock3/></div>
    <p>Hora de entrada dos pedidos entregues</p>
    {peaks.slice(0,4).map(({h,qty})=><div className="vsHour" key={h}><div><b>{time(h)} – {time((h+1)%24)}</b><span>{quantity(qty)}</span></div><div className="vsTrack"><i style={{width:qty*100/max+"%"}}/></div></div>)}
    {!max&&<p className="vsBlank">Nenhum pedido entregue.</p>}
  </section>
}
export function Sales({state,artwork,previewTime}){
  const time=previewTime??Date.now(), today=day(time)
  const [mode,setMode]=useState("7"),[channel,setChannel]=useState(-1)
  const [year,setYear]=useState(+today.slice(0,4)),[month,setMonth]=useState(+today.slice(5,7)-1)
  const range=period(mode,time,year,month)
  const data=report(state,range,channel)
  const years=[...new Set([...data.years,+today.slice(0,4)])].sort((a,b)=>b-a)
  const [limit,setLimit]=useState(8)
  const calendar=mode==="year"||mode==="month"
  return <div className="vsDash">
    <div className="vsTools">
      <div className="vsModes" role="group" aria-label="Período de vendas">{modes.map(([key,label])=><button key={key} aria-pressed={mode===key} onClick={()=>{setMode(key);setLimit(8)}}>{label}</button>)}</div>
      <div className="vsFilter">
        {mode==="month"&&<select value={month} aria-label="Mês das vendas" onChange={e=>setMonth(+e.target.value)}>{months.map((m,i)=><option key={m} value={i}>{m}</option>)}</select>}
        {calendar&&<select aria-label="Ano das vendas" value={year} onChange={e=>setYear(+e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select>}
        <select aria-label="Canal de vendas" value={channel} onChange={e=>{setChannel(+e.target.value);setLimit(8)}}><option value="-1">Todos os canais</option>{channels.map((c,i)=><option key={c} value={i}>{c}</option>)}</select>
        <button className="vsExport" disabled={!data.now.count} onClick={()=>download(data.sales)}><Download/>Exportar CSV</button>
      </div>
    </div>
    <div className="vsDates"><CalendarDays/>{range.label}<span>·</span> Somente entregues</div>
    <div className="vsMetrics">{metrics.map(([k,label,Icon,fmt])=><div className="vsMetric" key={k}>
      <div><span><Icon/></span>{label}</div>
      <strong>{fmt(data.now[k])}</strong>
      <Delta value={data.now[k]} prior={data.before[k]}/>
    </div>)}</div>
    <div className="vsPair">
      <Trend key={[mode,year,month,channel].join("-")} bins={data.bins} unit={range.unit} onMonth={m=>{setMonth(m);setMode("month")}}/>
      <Split data={data}/>
      <Ranking data={data} artwork={artwork}/>
      <Peak hours={data.hours}/>
    </div>
    <section className="vsBox vsHistory">
      <div className="vsTitle"><h2>Pedidos entregues</h2><span>{quantity(data.now.count)}</span></div>
      <div className="vsSummary"><span>Produtos <b>{money(data.subtotal)}</b></span><span>Frete <b>{money(data.freight)}</b></span><span>Total <b>{money(data.now.total)}</b></span></div>
      <div className="vsScroll"><table><thead><tr>{["Pedido","Data e hora","Canal","Pagamento","Itens","Frete","Total"].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{data.sales.slice(0,limit).map(r=><tr key={r.id}><td>#{r.id}</td><td>{r.date} · {r.time}</td><td>{r.channel}</td><td>{r.payment}</td><td>{r.qty}</td><td>{money(r.freight)}</td><td>{money(r.total)}</td></tr>)}</tbody>
      </table></div>
      {!data.now.count&&<p className="vsBlank">Nenhuma entrega concluída neste período e canal.</p>}
      {data.sales.length>limit&&<button className="vsMore" onClick={()=>setLimit(limit+20)}>Ver mais pedidos <ChevronDown/></button>}
    </section>
    <p className="vsNote">Faturamento e ticket médio incluem o frete. A comparação usa o período anterior até o mesmo horário de Brasília, pela data do caixa.</p>
  </div>
}
