import {identity,reply,update} from "@/lib/server"
import {items,places,pay} from "@/lib/menu"
import {Issue} from "@/lib/logic"

const catalog={name:"cardapio_teste",description:"Consulte os produtos, valores em centavos, perfis fictícios e formas de pagamento para simular o delivery de Açaí da Hokage. Nenhum pedido real.",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:{readOnlyHint:true}}
const order={name:"simular_pedido",description:"Após confirmar com a pessoa, registre somente uma simulação de pedido do agente IA usando os índices de cardapio_teste. Reutilize a mesma referência nas tentativas do mesmo pedido. Não use dados pessoais. Não cobra nem envia.",inputSchema:{type:"object",properties:{referencia:{type:"string",pattern:"^[a-zA-Z0-9_-]{8,80}$",description:"ID opaco único do pedido de teste, por exemplo um UUID."},perfil:{type:"integer",minimum:0,maximum:places.length-1},pagamento:{type:"integer",minimum:0,maximum:2},quantidades:{type:"array",items:{type:"integer",minimum:0,maximum:10},minItems:3,maxItems:3,description:"Uma quantidade por produto em ordem, de 1 a 10 unidades no total."}},required:["referencia","perfil","pagamento","quantidades"],additionalProperties:false},annotations:{destructiveHint:false,idempotentHint:true,openWorldHint:false}}
export async function POST(req:Request){
 let rpc: {id?:string|number,method?:string,params?:{name?:string,protocolVersion?:string,arguments?:Record<string,unknown>}}
 try{rpc=await req.json() as typeof rpc}catch{return reply({jsonrpc:'2.0',id:null,error:{code:-32700,message:"JSON inválido"}})}
 const id=rpc?.id??null
 const ok=(result:unknown)=>reply({jsonrpc:'2.0',id,result})
 const tool=(data:unknown,isError=false)=>ok({content:[{type:"text",text:JSON.stringify(data)}],isError})
 if(rpc?.method==="server/discover")return ok({supportedVersions:["2026-07-28"],capabilities:{tools:{}}})
 if(rpc?.method==="initialize")return ok({protocolVersion:rpc.params?.protocolVersion||'2025-06-18',capabilities:{tools:{}},serverInfo:{name:"hokage-demo",version:"1.0.0"}})
 if(rpc?.method==="notifications/initialized")return new Response(null,{status:202})
 if(rpc?.method==="tools/list")return ok({tools:[catalog,order]})
 if(rpc?.method!=="tools/call")return reply({jsonrpc:'2.0',id,error:{code:-32601,message:'Método inexistente'}})
 const uid=identity(req)
 if(!uid)return reply({error:"Autenticação necessária"},401)
 if(rpc.params?.name===catalog.name)return tool({produtos:items.map(({name,size,price},id)=>({id,name,size,price})),perfis:places.map(({name,district,fee},id)=>({id,name,district,fee})),pagamentos:pay.map((nome,id)=>({id,nome}))})
 if(rpc.params?.name!==order.name)return tool('Ferramenta desconhecida',true)
 try{
  const {referencia,perfil,pagamento,quantidades}=rpc.params.arguments||{}
  const result=await update(uid,{kind:"create",channel:2,key:typeof referencia==="string"?referencia:"",person:perfil,method:pagamento,q:quantidades})
  return tool({simulacao:true,pedido:result.id,repetido:result.dup})
 }catch(e){return tool(e instanceof Issue?e.message:"Falha ao simular o pedido.",true)}
}
