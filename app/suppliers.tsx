"use client"
import {useState,type FormEvent,type InputHTMLAttributes} from "react"
import {Plus,Search,MessageCircle,MapPin,Phone,ReceiptText,Wallet,Truck} from "lucide-react"
import type {Ops} from "./sections"
import {supplierBook,supplierHistory,supplierNameKey,unregisteredSuppliers,whatsappNumber,type Supplier} from "@/lib/suppliers"
import {day,money} from "@/lib/menu"
import {token} from "./shared"

const currency=(v:string)=>Math.round(Number(v)*100)
const dateLabel=(v:string)=>v.split("-").reverse().join("/")
const balanceLabel=(v:number)=>v>0?"Dívida a pagar":v<0?"Crédito a favor":"Sem pendências"
type Mode="create"|"edit"|"purchase"|"movement"
type Draft={mode:Mode,id?:string,name:string,address:string,phone:string,item:string,quantity:string,unit:string,unitPrice:string,paid:string,date:string,direction:string,amount:string,note:string,key:string,version:number}
export function Suppliers({state,busy,send,now}:Ops){
 const book=supplierBook(state)
 const [query,setQuery]=useState("")
 const [selected,select]=useState<string|null>(null)
 const [draft,setDraft]=useState<Draft|null>(null)
 const records=[...book.records].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"))
 const histories=records.map(s=>({s,...supplierHistory(state,s)}))
 const filtered=histories.filter(({s})=>supplierNameKey([s.name,s.address,s.phone,...s.aliases].join(" ")).includes(supplierNameKey(query)))
 const current=filtered.find(({s})=>s.id===selected)??filtered[0]
 const missing=unregisteredSuppliers(state)
 const today=day(now||Date.now())
 const start=(mode:Mode,s?:Supplier,name="")=>setDraft({mode,id:s?.id,name:s?.name??name,address:s?.address??"",phone:s?.phone??"",item:"",quantity:"1",unit:"un",unitPrice:"",paid:"",date:today,direction:"credit",amount:"",note:"",key:token(),version:book.version})
 const patch=(key:keyof Draft,value:string)=>setDraft(d=>d?{...d,[key]:value}:null)
 const total= draft?.mode==="purchase" ? Math.round(Number(draft.quantity)*currency(draft.unitPrice)) : 0
 async function save(e:FormEvent<HTMLFormElement>){
   e.preventDefault()
   if(!draft||busy||draft.version!==book.version)return
   const {mode,id,key,version,name,address,phone,item,quantity,unit,unitPrice,paid,date,direction,amount,note}=draft
   const fields=mode==="create"||mode==="edit"?{name,address,phone}:mode==="purchase"?{item,quantity:Number(quantity),unit,unitPrice:currency(unitPrice),paid:currency(paid),date}:{direction,amount:currency(amount),note,date}
   if(await send({kind:"supplier",op:mode,id,key,version,...fields},mode==="purchase"?"Compra registrada":mode==="movement"?"Saldo atualizado":"Fornecedor salvo")){
     if(mode==="create"){select(key);setQuery("")}
     setDraft(null)
   }
 }
 const field=(label:string,k:keyof Draft,options:InputHTMLAttributes<HTMLInputElement>={})=><label>{label}<input required value={draft?.[k]??""} onChange={e=>patch(k,e.target.value)} {...options}/></label>
 const editing=draft?.mode==="create"||draft?.mode==="edit"
 return <div className="hkSuppliers">
  <section className="hkSupplierStats">
   <div className="sheet"><small>Fornecedores cadastrados</small><strong>{records.length}</strong></div>
   <div className="sheet"><small>Total de compras</small><strong>{money(histories.reduce((v,h)=>v+h.total,0))}</strong></div>
   <div className="sheet"><small>Dívidas a pagar</small><strong className="red">{money(histories.reduce((v,h)=>v+Math.max(0,h.balance),0))}</strong></div>
   <div className="sheet"><small>Créditos a favor</small><strong className="green">{money(histories.reduce((v,h)=>v+Math.max(0,-h.balance),0))}</strong></div>
  </section>
  <div className="hkSupplierLayout">
   <section className="sheet pad hkSupplierList">
    <div className="apart"><h2>Fornecedores</h2><button className="primary" type="button" disabled={busy||!!draft} onClick={()=>start("create")}><Plus/>Novo</button></div>
    <label>Buscar fornecedor<div className="search"><Search/><input type="search" placeholder="Nome, telefone ou endereço" value={query} onChange={e=>{setQuery(e.target.value);select(null)}}/></div></label>
    {!filtered.length&&<p>{query?"Nenhum fornecedor encontrado.":"Cadastre seu primeiro fornecedor."}</p>}
    {filtered.map(({s,balance})=><button type="button" className="hkSupplierChoice" key={s.id} aria-pressed={current?.s.id===s.id} disabled={!!draft||busy} onClick={()=>select(s.id)}>
      <span><b>{s.name}</b><small>{s.phone}</small></span>
      <span className={balance>0?"red":balance<0?"green":""}><b>{money(Math.abs(balance))}</b><small>{balanceLabel(balance)}</small></span>
    </button>)}
    {!!missing.length&&<div className="hkSupplierMissing"><h3>Fornecedores de reposições anteriores</h3><p>Cadastre os dados para vincular o histórico existente.</p>
     {missing.map(name=><button className="soft" type="button" key={name} disabled={busy||!!draft} onClick={()=>start("create",undefined,name)}><Plus/>{name}</button>)}
    </div>}
   </section>
   <div className="stack">
   {draft?<form className="sheet pad hkSupplierForm" onSubmit={save}>
    <div className="apart"><h2>{draft.mode==="create"?"Novo fornecedor":draft.mode==="edit"?"Editar fornecedor":draft.mode==="purchase"?"Registrar compra":"Lançar pagamento, crédito ou dívida"}</h2><button type="button" className="soft" disabled={busy} onClick={()=>setDraft(null)}>Cancelar</button></div>
    {!editing&&<p>{draft.name}</p>}
    <fieldset disabled={busy} className="hkSupplierFields">
    {editing?<>{field("Nome do fornecedor","name",{maxLength:80})}{field("Endereço","address",{maxLength:240})}{field("Telefone / WhatsApp (com DDD)","phone",{type:"tel",maxLength:30,placeholder:"(11) 99999-9999"})}</>:
     draft.mode==="purchase"?<>
      {field("Item comprado","item",{maxLength:120})}
      <div className="hkSupplierFormGrid">{field("Quantidade","quantity",{type:"number",min:.001,max:999999,step:.001})}{field("Unidade (un, kg, caixa…)","unit",{maxLength:24})}</div>
      <div className="hkSupplierFormGrid">{field("Valor por item (R$)","unitPrice",{type:"number",min:.01,max:9999999.99,step:.01})}{field("Data da compra","date",{type:"date",min:"1900-01-01",max:today})}</div>
      <div className="hkBuyBanner"><b>Valor total</b><strong>{money(total)}</strong></div>
      {field("Valor já pago (R$)","paid",{type:"number",min:0,step:.01,max:Math.max(0,total/100),placeholder:"0,00"})}
      <p>O restante será somado à dívida. Para compras já recebidas pelo estoque, use o histórico abaixo; este lançamento não movimenta estoque nem caixa.</p>
     </>:<>
      <label>Tipo de lançamento<select value={draft.direction} onChange={e=>patch("direction",e.target.value)}><option value="credit">Pagamento / adiantamento / crédito</option><option value="debt">Dívida adicional / ajuste devedor</option></select></label>
      <div className="hkSupplierFormGrid">{field("Valor (R$)","amount",{type:"number",min:.01,max:9999999.99,step:.01})}{field("Data","date",{type:"date",min:"1900-01-01",max:today})}</div>
      {field("Descrição","note",{maxLength:160,placeholder:"Ex.: pagamento Pix, saldo inicial, devolução"})}
      <p>Crédito reduz a dívida e pode gerar saldo a favor. Dívida adicional aumenta o valor a pagar. O caixa é independente.</p>
     </>}
    </fieldset>
    {draft.version!==book.version&&<p role="alert" className="red">O cadastro foi alterado em outra sessão. Cancele e reabra o formulário.</p>}
    <button className="primary wide gap" type="submit" disabled={busy||draft.version!==book.version}>Salvar</button>
   </form>:current?<><section className="sheet pad hkSupplierDetail">
    <div className="apart"><h2>{current.s.name}</h2><button type="button" className="soft" disabled={busy} onClick={()=>start("edit",current.s)}>Editar</button></div>
    <p className="row"><MapPin/>{current.s.address}</p><p className="row"><Phone/>{current.s.phone}</p>
    <a className="hkWhatsApp" href={"https://wa.me/"+whatsappNumber(current.s.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle/>Abrir WhatsApp</a>
    <div className="hkBuyBanner"><div><small>{balanceLabel(current.balance)}</small><strong className={current.balance>0?"red":current.balance<0?"green":""}>{money(Math.abs(current.balance))}</strong></div><button type="button" className="soft" disabled={busy} onClick={()=>start("movement",current.s)}><Wallet/>Lançar saldo</button></div>
   </section>
   <section className="sheet pad">
    <div className="apart hkSupplierHeading"><h2 className="row"><ReceiptText/>Compras realizadas</h2><button type="button" className="primary" disabled={busy} onClick={()=>start("purchase",current.s)}><Plus/>Registrar compra</button></div>
    <p>Total comprado: <b>{money(current.total)}</b>. As reposições registradas no estoque aparecem automaticamente aqui.</p>
    {!current.purchases.length?<p className="gap">Nenhuma compra registrada para este fornecedor.</p>:<div className="hkSupplierTable"><table><thead><tr><th>Data / origem</th><th>Item</th><th>Quantidade</th><th>Valor por item</th><th>Extras</th><th>Total</th><th>Valor pago</th></tr></thead><tbody>
      {current.purchases.map(p=><tr key={p.source+p.key}><td>{dateLabel(p.date)}<small>{p.source}</small></td><td>{p.item}</td><td>{p.quantity.toLocaleString("pt-BR")} {p.unit}</td><td>{money(p.unitPrice)}</td><td>{money(p.extra)}</td><td><b>{money(p.total)}</b></td><td>{p.paid===undefined?"Não informado":money(p.paid)}</td></tr>)}
    </tbody></table></div>}
    {current.purchases.some(p=>p.paid===undefined)&&<p>Reposições antigas sem valor pago registrado não alteram o saldo. Lance o saldo inicial se houver valor em aberto.</p>}
   </section>
   <section className="sheet pad"><h2>Histórico de créditos, pagamentos e dívidas</h2>
    {!current.movements.length?<p>Nenhum lançamento de saldo.</p>:current.movements.map(m=><div className="ledger" key={m.key}><div><b>{m.note}</b><p>{dateLabel(m.date)} · {m.amount<0?"Crédito / pagamento":"Dívida / ajuste"}</p></div><b className={m.amount<0?"green":"red"}>{m.amount<0?"−":"+"}{money(Math.abs(m.amount))}</b></div>)}
   </section></>:<section className="sheet pad center"><Truck/><h2>Novo cadastro</h2><p>Adicione um fornecedor para acompanhar compras, pagamentos e créditos.</p><button className="primary gap" type="button" disabled={busy} onClick={()=>start("create")}><Plus/>Cadastrar fornecedor</button></section>}
   </div>
  </div>
 </div>
}
