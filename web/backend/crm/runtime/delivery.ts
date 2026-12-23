import {Issue} from "./lib/logic.ts"

export const FIXED_DELIVERY_FEE=500 // R$ 5,00, in cents, once per order.
export type DeliveryPolicy={version:number,enabled:boolean}
export type DeliveryQuote={version:number,fee:number,mode?:"pickup"}
export const DEFAULT_DELIVERY:DeliveryPolicy={version:0,enabled:false}

export function configureDelivery(current:DeliveryPolicy|undefined, action:any, manager:boolean):DeliveryPolicy{
 if(!manager)throw new Issue("Acesso restrito ao proprietário e gerente.")
 const before=current??DEFAULT_DELIVERY
 if(action.version!==before.version)throw new Issue("A configuração mudou. Atualize antes de salvar.")
 if(typeof action.enabled!=="boolean")throw new Issue("Confira a disponibilidade das entregas.")
 return {version:before.version+1,enabled:action.enabled}
}

export function deliveryQuote(policy:DeliveryPolicy|undefined,mode:unknown="store"):DeliveryQuote{
 const p=policy??DEFAULT_DELIVERY
 if(mode==="pickup")return {version:p.version,fee:0,mode:"pickup"}
 if(mode!=="store")throw new Issue("Escolha entrega ou retirada.")
 if(!p.enabled)throw new Issue("A loja ainda não habilitou a entrega neste cardápio.")
 return {version:p.version,fee:FIXED_DELIVERY_FEE}
}

export function validateDeliveryAddress(profile:any){
 const required=["nome","whatsapp","rua","numero","bairro","cidade","uf","cep"]
 if(!profile||!required.every(field=>typeof profile[field]==="string"&&profile[field].trim().length>0)||
    !/^[A-Z]{2}$/.test(profile.uf)||!/^[0-9]{8}$/.test(profile.cep))
  throw new Issue("Complete seu cadastro e confirme seu endereço de entrega.")
}

export function verifyQuote(current:DeliveryQuote,client:any){
 if(!client||client.version!==current.version||client.fee!==current.fee||(client.mode??"store")!==(current.mode??"store"))throw new Issue("A taxa de entrega mudou. Atualize e confira o total antes de confirmar.")
}


