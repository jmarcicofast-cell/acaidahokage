// The order's commercial registration date is editable; operational and financial timestamps are not.
const offset=3*60*60*1000
export function orderDateParts(timestamp){
 if(!Number.isFinite(timestamp))return {date:"",time:""}
 const d=new Date(timestamp-offset)
 if(!Number.isFinite(d.getTime()))return {date:"",time:""}
 const iso=d.toISOString()
 return {date:iso.slice(0,10),time:iso.slice(11,16)}
}
export function orderDateLabel(timestamp){
 const {date,time}=orderDateParts(timestamp)
 return date?date.split("-").reverse().join("/")+" às "+time:"Não informado"
}
export function parseOrderDate(date,time,now=Date.now()){
 if(typeof date!=="string"||typeof time!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)||date<"2000-01-01")return null
 const timestamp=Date.parse(date+"T"+time+":00-03:00")
 const check=orderDateParts(timestamp)
 if(!Number.isSafeInteger(timestamp)||check.date!==date||check.time!==time||timestamp>now)return null
 return timestamp
}
export function correctOrderDate(order,action,actor,now=Date.now()){
 const reject=error=>({error})
 if(!order)return reject("Pedido não encontrado.")
 if(typeof action.key!=="string"||!/^[a-zA-Z0-9_-]{8,80}$/.test(action.key))return reject("Referência da alteração inválida.")
 const history=Array.isArray(order.dateHistory)?order.dateHistory:[]
 const reason=typeof action.reason==="string"?action.reason.trim():""
 const next=parseOrderDate(action.date,action.time,now)
 if(next===null)return reject("Informe uma data e horário válidos, não posteriores ao momento atual.")
 if(!reason||reason.length>300)return reject("Informe o motivo da alteração (até 300 caracteres).")
 const previous=history.find(record=>record.key===action.key&&record.by===actor)
 if(previous){
  return previous.to===next&&previous.reason===reason?{dup:true,id:order.id}:reject("Esta referência já foi utilizada para outra alteração.")
 }
 if(action.expectedCreated!==order.created||action.expectedVersion!==history.length)return reject("A data do pedido mudou. Atualize e confira antes de salvar.")
 const current=orderDateParts(order.created)
 if(current.date===action.date&&current.time===action.time)return {dup:true,id:order.id}
 if(history.length>=200)return reject("Este pedido atingiu o limite de correções. Consulte o histórico.")
 order.dateHistory=[...history,{key:action.key,by:actor,at:now,from:order.created,to:next,reason}]
 order.created=next
 return {dup:false,id:order.id}
}
