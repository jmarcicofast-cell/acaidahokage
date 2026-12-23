import {orderDateParts,orderDateLabel,parseOrderDate} from "./backend/live/lib/order-date.mjs"
export function createOrderDatePanel(React){
 const {createElement:h,useState}=React
 const style=h("style",null,`
 .hkDateBox{border:1px solid #e3d9ed;border-radius:16px;background:#faf7fd;padding:16px;display:grid;gap:12px}
 .hkDateBox .hkDateHeader{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between}
 .hkDateBox .hkDateValue{display:grid;gap:4px;color:#2c203a}
 .hkDateBox .hkDateValue strong{font-size:17px;line-height:1.3;color:#542886}
 .hkDateBox .hkDateValue small,.hkDateBox .hkDateHint{color:#665c72;font-size:12px;line-height:1.4;overflow-wrap:anywhere}
 .hkDateBox button{min-height:44px;padding:10px 14px;display:flex;align-items:center;justify-content:center;gap:7px;white-space:normal}
 .hkDateBox .hkDateGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,148px),1fr));gap:12px}
 .hkDateBox form{display:grid;gap:12px}
 .hkDateBox label{display:grid;gap:6px;margin:0;font-weight:700;min-width:0}
 .hkDateBox input,.hkDateBox textarea{width:100%;min-width:0;min-height:44px;box-sizing:border-box;padding:10px;font-size:16px;border:1px solid #d7cbe4;border-radius:9px;background:white;color:#2c203a}
 .hkDateBox textarea{resize:vertical;min-height:72px}
 .hkDateBox .hkDateButtons{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
 .hkDateBox .hkDateLog{display:grid;gap:6px;border-top:1px solid #e7deee;padding-top:9px}
 .hkDateBox summary{cursor:pointer;font-size:13px;font-weight:700;color:#542886}
 .hkDateBox .hkDateEntry{font-size:13px;padding:8px 0;border-bottom:1px solid #e7deee;overflow-wrap:anywhere}
 .hkDateBox .hkDateError{color:#a22338;font-size:13px}
 `)
 const icon=h("svg",{viewBox:"0 0 24 24",width:18,height:18,stroke:"currentColor",fill:"none",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},h("rect",{x:3,y:5,width:18,height:16,rx:2}),h("path",{d:"M16 3v4M8 3v4M3 10h18m-12 5h2m3 0h2"}))
 function Form({order,send,busy,close}){
  const [initial]=useState(()=>({created:order.created,version:order.dateHistory?.length??0,...orderDateParts(order.created)}))
  const [date,setDate]=useState(initial.date),[time,setTime]=useState(initial.time),[reason,setReason]=useState(""),[error,setError]=useState("")
  const changed=order.created!==initial.created||(order.dateHistory?.length??0)!==initial.version
  const dirty=date!==initial.date||time!==initial.time
  const valid=parseOrderDate(date,time)!==null
  async function save(event){
   event.preventDefault()
   if(busy||changed||!dirty||!valid||!reason.trim())return
   setError("")
   if(await send({kind:"orderDate",id:order.id,date,time,reason:reason.trim(),expectedCreated:initial.created,expectedVersion:initial.version},"Data e horário atualizados"))close()
   else setError("Não foi possível salvar. Confira o aviso do sistema.")
  }
  return h("form",{onSubmit:save},
   h("div",{className:"hkDateGrid"},
    h("label",null,"Data do pedido",h("input",{type:"date",required:true,min:"2000-01-01",max:orderDateParts(Date.now()).date,value:date,disabled:busy,onChange:e=>{setDate(e.target.value);setError("")}})),
    h("label",null,"Horário do pedido",h("input",{type:"time",required:true,value:time,disabled:busy,onChange:e=>{setTime(e.target.value);setError("")}}))),
   h("label",null,"Motivo da alteração",h("textarea",{value:reason,required:true,maxLength:300,rows:2,disabled:busy,placeholder:"Ex.: pedido cadastrado com horário incorreto",onChange:e=>setReason(e.target.value)})),
   h("p",{className:"hkDateHint"},"A correção muda a data de registro do pedido. Não muda a data da entrega, o pagamento ou as movimentações do caixa e do estoque."),
   changed?h("p",{className:"hkDateError",role:"alert"},"Outra pessoa alterou este registro. Cancele e abra a edição novamente."):!valid?h("p",{className:"hkDateError",role:"alert"},"Informe data e horário válidos, sem agendar para o futuro."):error?h("p",{className:"hkDateError",role:"alert"},error):null,
   h("div",{className:"hkDateButtons"},
    h("button",{className:"soft",type:"button",disabled:busy,onClick:close},"Cancelar"),
    h("button",{className:"primary",type:"submit",disabled:busy||changed||!dirty||!valid||!reason.trim()},busy?"Salvando…":"Salvar data e horário")))
 }
 return function OrderDatePanel({order,role,send,busy}){
  const [editing,edit]=useState(false)
  const manager=["proprietário","gerente"].includes(role)
  const history=order.dateHistory??[]
  return h("section",{className:"hkDateBox","aria-label":"Data e horário do pedido"},style,
   h("div",{className:"hkDateHeader"},
    h("div",{className:"hkDateValue"},h("small",null,"Data e horário do pedido"),h("strong",null,orderDateLabel(order.created)),history.length>0&&h("small",null,"Corrigido · "+history.length+(history.length===1?" alteração":" alterações"))),
    manager&&!editing&&h("button",{className:"soft",type:"button",disabled:busy,onClick:()=>edit(true)},icon,"Editar data e horário")),
   editing&&manager?h(Form,{order,send,busy,close:()=>edit(false)}):null,
   order.changed!=null&&(order.status>0||order.decision)&&h("small",{className:"hkDateHint"},(order.status===4?"Conclusão: ":order.status===5?"Cancelamento/recusa: ":"Última movimentação: ")+orderDateLabel(order.changed)),
   manager&&history.length>0&&h("details",{className:"hkDateLog"},
    h("summary",null,"Histórico de alterações"),
    h("p",{className:"hkDateHint"},"Registro original: "+orderDateLabel(history[0].from)),
    ...history.slice().reverse().map(x=>h("div",{className:"hkDateEntry",key:x.key},h("b",null,orderDateLabel(x.from)+" → "+orderDateLabel(x.to)),h("div",null,x.reason),h("small",{className:"hkDateHint"},"Alterado em "+orderDateLabel(x.at))))))
 }
}
