// Production rules are server-side; the browser cannot activate or approve payment.
import type {Order,State} from "./lib/logic.ts"
import type {Store} from "./access.ts"

export type PaymentMode="online"|"card_delivery"|"cash_delivery"
export type PaymentStatus="awaiting"|"creating"|"pending"|"paid"|"received"|"failed"|"canceled"|"refunded"|"review"
export type RealPayment={mode:PaymentMode,status:PaymentStatus,reference:string,providerId?:string,url?:string,updated?:number,paidAt?:number}
export class ProductionError extends Error{}
function ensure(ok:unknown,message:string):asserts ok {if(!ok)throw new ProductionError(message)}

export function newPayment(action:any, reference=crypto.randomUUID()):RealPayment{
 const modes=["online","card_delivery","cash_delivery"]
 ensure(Number.isInteger(action.method)&&modes[action.method]===action.paymentMode,"Escolha uma forma de pagamento válida.")
 return {mode:action.paymentMode,status:"awaiting",reference}
}

export function guardProduction(store:Store, action:any, destination:unknown, ready:boolean){
 if(!store.state.production||!action)return
 if(action.kind==="create"){
  ensure(ready,"A loja está finalizando a configuração de produção. Tente novamente mais tarde.")
  ensure(action.checkout===true&&!!destination&&action.channel===0,"Em produção, registre pedidos apenas pelo cardápio com endereço real.")
  newPayment(action)
 }else if(action.kind==="ifoodUpdate"){
  throw new ProductionError("A integração oficial com iFood ainda não está habilitada.")
 }else if(action.kind==="deliverySettings"&&action.enabled){
  ensure(ready,"Configure o Mercado Pago e a operação real antes de abrir as entregas.")
 }else if(action.kind==="deliveryQuote"){
  ensure(ready,"A loja está finalizando a configuração de produção.")
 }
}
export function guardProgress(state:State,order:Order, action:any){
 if(!state.production)return
 ensure(order.payment&&order.channel===0,"Pedido de teste não pode ser movimentado na operação real.")
 const p=order.payment
 if(action.kind==="cancel"&&p.mode==="online"){
  ensure(["awaiting","failed","canceled","refunded"].includes(p.status),
    "Cancele ou reembolse a cobrança no Mercado Pago e atualize o pagamento antes de cancelar o pedido.")
 }
 if(action.kind==="advance"||action.kind==="pickupComplete"){
  if(p.mode==="online")ensure(p.status==="paid","Aguarde a confirmação do pagamento pelo Mercado Pago.")
  else if(order.status===3||action.kind==="pickupComplete"){
   ensure(action.paymentReceived===true,"Confirme que recebeu o pagamento.")
   p.status="received";p.paidAt=Date.now()
  }
 }
}
export function mayStartPayment(order:Order|undefined, owns:boolean){
 ensure(owns&&order?.payment?.mode==="online","Pagamento não disponível.")
 ensure(order.status===0&&order.decision?.status==="accepted","Aguarde a loja aceitar o pedido.")
 ensure(["awaiting","creating","pending"].includes(order.payment.status),"Não crie outra cobrança. Confira a situação do pagamento.")
 return order
}



