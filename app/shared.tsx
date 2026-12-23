"use client"
import {platform} from "./platform"
import {useState,useEffect,useRef} from "react"
import {Bike,MapPin,ArrowRight,CreditCard,Banknote,QrCode,Check,FlaskConical,Minus,Plus,ReceiptText,ShoppingBag} from "lucide-react"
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
 const [saved,set]=useState(empty)
 const [pickup,setPickup]=useState(false)
 const b={...saved,q:items.map((_,i)=>saved.q[i]??0)}
 const count=sum(b.q)
 function adjust(index:number,n:number){set({...b,q:b.q.map((qty,i)=>index===i?qty+n:qty)})}
 const p=places[b.person],fee=count&&!pickup?p.fee:0
 const checkout=useRef<HTMLElement>(null)
 const [visible,show]=useState(false)
 useEffect(()=>{
  if(!checkout.current)return
  const observer=new IntersectionObserver(([entry])=>show(entry.isIntersecting),{threshold:0.16})
  observer.observe(checkout.current)
  return ()=>observer.disconnect()
 },[])
 if(shop){
  const total=money(subtotal(b.q)+fee)
  return <div className="shopgrid">
   <section id="sabores">
    <div className="apart"><h2>Escolha seu açaí</h2><small>{count===10?"Limite atingido":count+" de 10 itens"}</small></div>
    {items.map((a,i)=>({a,i})).sort((x,y)=>(y.a.suggestion?.score??0)-(x.a.suggestion?.score??0)||(x.a.category??"").localeCompare(y.a.category??"","pt-BR")).map(({a,i})=><article key={i} className={"flavor "+a.art+(b.q[i]?" picked":"")}>
     <div className="drawing"><img src={platform.assets+a.art+'.svg'} alt=""/></div>
     <div className="details">{a.suggestion&&<small style={{color:"#652885",fontWeight:700}}>Para você · {a.suggestion.reason}</small>}
      <div className="row"><h3>{a.name}</h3><small>{a.size}</small></div>
      <p>{a.desc}</p>
      {a.category&&<p className="caption">{a.category} · {a.weightGrams} g · Serve {a.serves} pessoa(s)</p>}
      <div className="apart"><strong>{money(a.price)}</strong>
       {b.q[i]?<div className="stepper">
        <button aria-label={'Remover '+a.name} disabled={busy} onClick={()=>adjust(i,-1)}><Minus/></button>
        <b>{b.q[i]}</b>
        <button aria-label={'Adicionar '+a.name} disabled={busy||count>=10} onClick={()=>adjust(i,1)}><Plus/></button>
       </div>:<button className="addFlavor" aria-label={'Adicionar '+a.name} disabled={busy||count>=10} onClick={()=>adjust(i,1)}><Plus/>Adicionar</button>}
      </div>
     </div>
    </article>)}
   </section>
   <section ref={checkout} className="sheet checkout" tabIndex={-1}>
    <h2 className="row"><ShoppingBag/>Seu pedido</h2>
    <div className="linesCart" aria-live="polite">
     {count?items.map((a,i)=>b.q[i]?<div className="apart" key={i}><span><b>{b.q[i]}×</b> {a.name}</span>{money(a.price*b.q[i])}</div>:null):<p>Adicione um açaí para começar.</p>}
    </div>
    <fieldset disabled={busy}>
     <div className="payTitle">Como quer receber?</div>
     <div className="payments"><button aria-pressed={!pickup} onClick={()=>setPickup(false)}>Delivery</button><button aria-pressed={pickup} onClick={()=>setPickup(true)}>Retirada grátis</button></div>
     <Options label="Cliente de teste" list={places.map(v=>v.name+' · '+v.district)} value={b.person} set={person=>set({...b,person})}/>
     <p className="caption row"><MapPin/>{pickup?"Retirada na loja":p.street+" · "+p.district}</p>
     <div className="payTitle">Pagamento simulado</div>
     <div className="payments">{pay.map((method,i)=>{
      const Icon=[QrCode,CreditCard,Banknote][i]
      return <button key={method} aria-pressed={i===b.method} onClick={()=>set({...b,method:i})}><Icon/>{method}</button>
     })}</div>
    </fieldset>
    <div className="summary">
     <div>Subtotal<span>{money(subtotal(b.q))}</span></div>
     <div>{pickup?"Retirada":"Entrega"}<span>{pickup?"Grátis":money(fee)}</span></div>
     <div><b>Total</b><b>{total}</b></div>
    </div>
    <button className="primary wide" disabled={busy||!count} onClick={()=>submit({...b,...(pickup?{delivery:"pickup"}:{})})}>{busy?'Registrando…':'Simular pedido'}<ArrowRight/></button>
    <p className="caption center">Sem cobrança ou entrega real.</p>
   </section>
   {!!count&&!visible&&<button className="cartJump" onClick={()=>{checkout.current?.focus({preventScroll:true});checkout.current?.scrollIntoView({block:'start'})}}><ShoppingBag/>Ver pedido ({count})<b>{total}</b></button>}
  </div>
 }
 return <div className='ordering'>
 <section>
 {items.map((a,i)=><div className="product" key={i}>
 <div className="grow"><b>{a.name}</b> <small>{a.size}</small><strong>{money(a.price)}</strong></div>
 <div className="stepper"><button type="button" aria-label={'Remover '+a.name} onClick={()=>adjust(i,-1)} disabled={busy||!b.q[i]}><Minus/></button><b>{b.q[i]}</b><button type="button" aria-label={'Adicionar '+a.name} onClick={()=>adjust(i,1)} disabled={busy||count>=10}><Plus/></button></div>
 </div>)}</section>
 <section>
 <Options label="Cliente de teste" list={places.map(v=>v.name+' · '+v.district)} value={b.person} set={person=>set({...b,person})}/>
 <p className="caption">{p.street} · {p.district}</p>
 <Options label="Forma de pagamento simulada" list={pay} value={b.method} set={method=>set({...b,method})}/>
 <div className="summary">
 <div>Itens ({count})<span>{money(subtotal(b.q))}</span></div>
 <div>Entrega<span>{money(fee)}</span></div>
 <div><b>Total</b><b>{money(subtotal(b.q)+fee)}</b></div></div>
 <button className="primary wide" disabled={busy||!count} onClick={()=>submit(b)}><ReceiptText/>{busy?'Registrando…':'Simular pedido'}</button>
 </section></div>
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
 useEffect(()=>{if(receipt||error)window.scrollTo(0,0)},[receipt,error])
 return <div className="shop">
 <header><div className="row"><img src={platform.assets+"logo-hokage.webp"} alt="Açaí da Hokage"/><span>Açaí da Hokage<small><Bike/> Delivery e retirada</small></span></div><Notice/></header>
 <div className="hero"><div><span>CARDÁPIO</span><h1>Qual vai ser o seu?</h1><p>Escolha o sabor e a quantidade para simular seu pedido.</p></div><img src={platform.assets+"casa.svg"} alt=""/></div>
 {error&&<div role="alert" className="error">{error}</div>}
 {receipt?<div className="success sheet"><Check/><h2>Pedido de teste #{receipt} registrado</h2><p>Aguardando análise da loja. Não haverá entrega ou cobrança neste teste.</p><button className="primary" onClick={()=>set(null)}>Nova simulação</button></div>:<BasketForm shop busy={busy} submit={submit}/>}</div>
}


