import React,{useState,useRef} from "react"
import {money,pay} from "../lib/menu"
import {quoteDelivery} from "../lib/realDelivery"
const emptyAddress={name:"",phone:"",cep:"",street:"",number:"",complement:"",district:"",city:"",state:"RJ"}
export function RealShop({data,call}){
 const config=data.deliveryConfig,catalog=data.state.catalog
 const [cart,setCart]=useState({}),[address,setAddress]=useState(emptyAddress),[method,setMethod]=useState(config.methods[0])
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[receipt,setReceipt]=useState(null)
 const pending=useRef(null),sending=useRef(false)
 const count=Object.values(cart).reduce((a,b)=>a+b,0)
 let quote=null
 try{quote=quoteDelivery(config,address.cep)}catch{}
 const q=catalog.map((_,i)=>cart[i]||0)
 const sub=q.reduce((v,n,i)=>v+n*catalog[i].price,0)
 function adjust(i,delta){setCart(old=>({...old,[i]:Math.max(0,(old[i]||0)+delta)}))}
 async function submit(e){
  e.preventDefault()
  if(sending.current||!count||!quote||sub<=0)return
  const draft={kind:"realCheckout",address,q,method,expectedTotal:sub+quote.fee,menuVersion:data.state.menuVersion??0}
  const body=JSON.stringify(draft)
  if(pending.current?.body!==body)pending.current={body,key:crypto.randomUUID(),draft}
  sending.current=true;setBusy(true);setMessage("")
  try{
   const r=await call({...pending.current.draft,key:pending.current.key})
   if(!Number.isInteger(r.id))throw Error("Recebimento não confirmado. Tente novamente.")
   setReceipt(r.id);setCart({});pending.current=null
  }catch(err){setMessage(err.message??"Não foi possível confirmar o pedido. Tente novamente.")}
  finally{sending.current=false;setBusy(false)}
 }
 const fields=[["name","Nome completo","name"],["phone","Telefone com DDD","tel"],["cep","CEP","postal-code"],["street","Rua","address-line1"],["number","Número",""],["complement","Complemento (opcional)","address-line2"],["district","Bairro","address-level3"],["city","Cidade","address-level2"],["state","UF","address-level1"]]
 return <div className="shop"><header><div className="row"><img src="./public/logo-hokage.webp" alt="Açaí da Hokage"/><span>Açaí da Hokage<small>Somente delivery</small></span></div></header>
 {receipt&&<section className="sheet pad" role="status"><h2>Pedido #{receipt} recebido!</h2><p>Veja a atualização em Meus pedidos. Pagamento na entrega.</p><button className="soft" onClick={()=>setReceipt(null)}>Novo pedido</button></section>}
 <div className="shopgrid"><section><h2>Cardápio</h2>{catalog.map((p,i)=><article key={i} className="flavor"><div className="drawing"><img src={"./public/"+(p.art||"casa")+".svg"} alt=""/></div><div className="details"><h3>{p.name}</h3><p>{p.desc}</p><p>{p.size}</p><div className="apart"><strong>{money(p.price)}</strong><div className="stepper"><button disabled={busy||!cart[i]} onClick={()=>adjust(i,-1)} aria-label={"Remover "+p.name}>−</button><b>{cart[i]||0}</b><button disabled={busy||count>=10||p.price<=0} onClick={()=>adjust(i,1)} aria-label={"Adicionar "+p.name}>+</button></div></div></div></article>)}</section>
 <form className="sheet checkout" onSubmit={submit}><h2>Seu pedido</h2><p>{count} item(ns) · {money(sub)}</p><fieldset disabled={busy}>{fields.map(([key,label,auto])=><label key={key}>{label}<input required={key!=="complement"} autoComplete={auto||undefined} maxLength={key==="state"?2:150} value={address[key]} onChange={e=>setAddress(old=>({...old,[key]:e.target.value}))}/></label>)}<label>Pagamento na entrega<select value={method} onChange={e=>setMethod(Number(e.target.value))}>{config.methods.map(m=><option key={m} value={m}>{pay[m]}</option>)}</select></label></fieldset><div className="summary"><div>Subtotal<span>{money(sub)}</span></div><div>Entrega<span>{quote?money(quote.fee):"Informe um CEP atendido"}</span></div><div><b>Total</b><b>{quote?money(sub+quote.fee):"—"}</b></div></div>
 {message&&<p className="error" role="alert">{message}</p>}<button className="primary wide" disabled={busy||!count||!quote||sub<=0}>{busy?"Enviando…":"Confirmar pedido"}</button></form></div></div>
}
