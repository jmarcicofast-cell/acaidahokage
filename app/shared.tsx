"use client"
import {platform} from "./platform"
import {useState} from "react"
import {Check,FlaskConical,Minus,Plus,ReceiptText,ShoppingBag} from "lucide-react"
import {empty,items,pay,sum,subtotal,money,places,type Basket} from "@/lib/menu"
export const token=()=>crypto.randomUUID()
export function Notice(){return <span className="test"><FlaskConical/>Modo teste</span>}
export async function request(path:string,body?:object){
 if(platform.call)return platform.call(body)
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),11000)
 try{
  const r=await fetch(path,{signal:controller.signal,cache:'no-store',...body?{method:'POST',headers:{'content-type':'application/json','x-hokage':'demo'},body:JSON.stringify(body)}:{}})
  const data=await r.json() as any
  if(!r.ok||data.error)throw new Error(data.error||"Tente novamente.")
  return data
 }catch(e){
  if(e instanceof Error && e.name==='Error')throw e
  throw new Error("Não foi possível conectar. Recarregue ou tente novamente.")
 }finally{clearTimeout(timeout)}
}
export function Options({label,value,list,set}:{label:string,value:number,list:readonly string[],set:(v:number)=>void}){
 return <label>{label}<select value={value} onChange={e=>set(Number(e.target.value))}>{list.map((l,i)=><option key={i} value={i}>{l}</option>)}</select></label>
}
export function BasketForm({submit,busy,shop=false}:{submit:(b:Basket)=>void,busy:boolean,shop?:boolean}){
 const [b,set]=useState(empty)
 const count=sum(b.q)
 function adjust(index:number,n:number){set({...b,q:b.q.map((qty,i)=>index===i?qty+n:qty)})}
 const p=places[b.person],fee=count?p.fee:0
 return <div className={shop?'ordering shopgrid':'ordering'}>
 <section>{shop&&<h2>Escolha seu açaí</h2>}
 {items.map((a,i)=><div className="product" key={i}>{shop&&<img src={platform.assets+a.art+'.svg'} alt=""/>}
 <div className="grow"><b>{a.name}</b> <small>{a.size}</small>{shop&&<p>{a.desc}</p>}<strong>{money(a.price)}</strong></div>
 <div className="stepper"><button type="button" aria-label={'Remover '+a.name} onClick={()=>adjust(i,-1)} disabled={busy||!b.q[i]}><Minus/></button><b>{b.q[i]}</b><button type="button" aria-label={'Adicionar '+a.name} onClick={()=>adjust(i,1)} disabled={busy||count>=10}><Plus/></button></div>
 </div>)}</section>
 <section className={shop?'sheet checkout':''}>
 {shop&&<h2 className="row"><ShoppingBag/> Seu pedido</h2>}
 <Options label="Cliente de teste" list={places.map(v=>v.name+' · '+v.district)} value={b.person} set={person=>set({...b,person})}/>
 <p className="caption">{p.street} · {p.district}</p>
 <Options label="Forma de pagamento simulada" list={pay} value={b.method} set={method=>set({...b,method})}/>
 <div className="summary">
 <div>Itens ({count})<span>{money(subtotal(b.q))}</span></div>
 <div>Entrega<span>{money(fee)}</span></div>
 <div><b>Total</b><b>{money(subtotal(b.q)+fee)}</b></div></div>
 <button className="primary wide" disabled={busy||!count} onClick={()=>submit(b)}><ReceiptText/>{busy?'Registrando…':'Simular pedido'}</button>
 {shop&&<p className="caption center">Sem cobrança ou envio real.</p>}</section></div>
}
export function Shop(){
 const [receipt,set]=useState<number|null>(null), [busy,loading]=useState(false), [error,fail]=useState(""), [key,id]=useState('')
 async function submit(b:Basket){
  if(busy)return
  loading(true);fail('')
  const ref=key||token()
  id(ref)
  try{const r=await request('/api/pedir',{...b,key:ref,kind:'create'});set(r.id);id('')}
  catch(e){fail((e as Error).message)}
  finally{loading(false)}
 }
 return <div className="shop"><header><div className="row"><img className="brandLogo" src={platform.assets+"logo-hokage.webp"} alt="Açaí da Hokage"/></div><Notice/></header>
 <div className="hero"><div><span>SOMENTE DELIVERY</span><h1>Açaí da Hokage</h1><p>Cardápio de teste. Use os perfis fictícios para simular uma entrega.</p></div><img src={platform.assets+"casa.svg"} alt="Tigela de açaí com banana, granola e morangos"/></div>
 {error&&<div role="alert" className="error">{error}</div>}
 {receipt?<div className="success sheet"><Check/><h2>Pedido de teste #{receipt} registrado</h2><p>Não haverá entrega ou cobrança.</p><button className="primary" onClick={()=>set(null)}>Nova simulação</button></div>:<BasketForm shop busy={busy} submit={submit}/>}</div>
}
