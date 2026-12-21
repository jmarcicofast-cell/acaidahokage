import {Issue} from "./lib/logic.ts"
export type DeliveryPolicy={version:number,radiusKm:number,fees:(number|null)[],enabled:boolean}
export type DeliveryQuote={version:number,fee:number,distanceMeters:number}
export const DEFAULT_DELIVERY:DeliveryPolicy={version:0,radiusKm:4,fees:[null,null,null,null],enabled:false}
export function configureDelivery(current:DeliveryPolicy|undefined, action:any, manager:boolean):DeliveryPolicy{
 if(!manager)throw new Issue("Acesso restrito ao proprietário e gerente.")
 const before=current??DEFAULT_DELIVERY
 if(action.version!==before.version)throw new Issue("As taxas mudaram. Atualize antes de salvar.")
 if(!Number.isSafeInteger(action.radiusKm)||action.radiusKm<1||action.radiusKm>4||!Array.isArray(action.fees)||action.fees.length!==4||typeof action.enabled!=="boolean")throw new Issue("Confira o raio e as quatro faixas.")
 const fees=action.fees.map((v:unknown)=>{if(v===null)return null;if(!Number.isSafeInteger(v)||Number(v)<0||Number(v)>100000)throw new Issue("Informe taxas válidas em centavos.");return Number(v)})
 if(action.enabled&&fees.slice(0,action.radiusKm).some((v:number|null)=>v===null))throw new Issue("Preencha todas as taxas do raio selecionado antes de ativar.")
 return {version:before.version+1,radiusKm:action.radiusKm,fees,enabled:action.enabled}
}
export function deliveryQuote(policy:DeliveryPolicy|undefined,distanceMeters:number):DeliveryQuote{
 const p=policy??DEFAULT_DELIVERY
 if(!p.enabled)throw new Issue("A loja ainda não habilitou a entrega neste cardápio.")
 if(!Number.isFinite(distanceMeters)||distanceMeters<0)throw new Issue("Não foi possível calcular a distância.")
 if(distanceMeters>p.radiusKm*1000)throw new Issue("Seu endereço está fora da área de entrega de "+p.radiusKm+" km.")
 const fee=p.fees[Math.max(0,Math.ceil(distanceMeters/1000)-1)]
 if(fee===null||!Number.isSafeInteger(fee)||fee<0)throw new Issue("Taxa de entrega indisponível para este endereço.")
 return {version:p.version,fee,distanceMeters:Math.ceil(distanceMeters)}
}
type Point={lat:number,lng:number}
export function radiusMeters(a:Point,b:Point){
 for(const p of [a,b])if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||Math.abs(p.lat)>90||Math.abs(p.lng)>180)throw new Issue("Localização inválida.")
 const rad=Math.PI/180,dLat=(b.lat-a.lat)*rad,dLng=(b.lng-a.lng)*rad
 const k=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2
 return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,k)))
}
export const STORE_ADDRESS={rua:"Rua Jabaira",numero:"342",bairro:"Oswaldo Cruz",cidade:"Rio de Janeiro",uf:"RJ",cep:"21340400"}
export async function geocodeDelivery(address:any,key:string|undefined,request:typeof fetch=fetch):Promise<Point>{
 if(!key)throw new Issue("O cálculo de entrega ainda não está conectado. Fale com a loja.")
 if(!address||!address.rua||!address.numero||!address.cidade||!address.uf||!/^[0-9]{8}$/.test(address.cep))throw new Issue("Confira rua, número, cidade e CEP.")
 const url=new URL("https://maps.googleapis.com/maps/api/geocode/json")
 url.searchParams.set("address",[address.rua+" "+address.numero,address.bairro,address.cidade,address.uf,address.cep,"Brasil"].filter(Boolean).join(", "))
 url.searchParams.set("components","country:BR");url.searchParams.set("language","pt-BR");url.searchParams.set("key",key)
 let result:any
 try{const response=await request(url,{signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error();result=await response.json()}catch{throw new Issue("Não foi possível consultar a localização. Tente novamente.")}
 const match=result?.status==="OK"&&result.results?.length===1?result.results[0]:null
 const part=(type:string)=>match?.address_components?.find((x:any)=>x.types?.includes(type))
 const clean=(v:any)=>String(v??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"")
 if(!match||match.partial_match||!["ROOFTOP","RANGE_INTERPOLATED"].includes(match.geometry?.location_type)||
   part("country")?.short_name!=="BR"||part("administrative_area_level_1")?.short_name!==address.uf||
   clean(part("street_number")?.long_name)!==clean(address.numero)||
   clean(part("postal_code")?.long_name)!==clean(address.cep))throw new Issue("Não conseguimos localizar esse número com segurança. Confira o endereço.")
 const point=match.geometry.location;radiusMeters(point,point);return point
}
export function verifyQuote(current:DeliveryQuote,client:any){
 if(!client||client.version!==current.version||client.fee!==current.fee||client.distanceMeters!==current.distanceMeters)throw new Issue("A taxa ou distância mudou. Calcule novamente antes de confirmar.")
}
