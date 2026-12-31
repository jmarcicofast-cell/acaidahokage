import {marketing,publish} from "./campaigns.ts"
import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {seed,Issue} from "../../lib/logic.ts"
import {view,act,assign,type Store,type Destination} from "./access.ts"

const db = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
  auth:{persistSession:false,autoRefreshToken:false}
})
const headers = {
  "Access-Control-Allow-Origin":"https://jmarcicofast-cell.github.io",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Cache-Control":"no-store"
}
const reply = (body:object,status=200) => Response.json(body,{status,headers})

async function hokageHandler(req: Request): Promise<Response> {
  if(req.method === "OPTIONS") return new Response(null,{headers})
  if(req.method !== "POST") return reply({error:"Método inválido."},405)
  try {
    const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]
    if(!token) return reply({error:"Entre novamente."},401)
    const {data:{user}} = await db.auth.getUser(token)
    if(!user?.email_confirmed_at || !user.email) return reply({error:"Confirme seu e-mail para entrar."},401)
    const raw = await req.text()
    if(raw.length > 12000) throw new Issue("Pedido muito grande.")
    const {action} = JSON.parse(raw)
    const uid = user.id
    let destination:Destination|undefined
    if(action?.kind==='create' && action.checkout===true){
      const session=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
        global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}
      })
      const {data:p,error}=await session.rpc('hokage_profile')
      if(error||!p)throw new Issue('Complete seu cadastro antes de confirmar.')
      destination={name:p.nome,street:[p.rua,p.numero,p.complemento].filter(Boolean).join(', '),district:p.bairro+' · '+p.cidade+' / '+p.uf+' · CEP '+p.cep,phone:p.whatsapp}
      if(JSON.stringify(destination)!==JSON.stringify(action.destination)){
        const d=action.destination
        if(!d||Object.entries(destination).some(([k,v])=>d[k]!==v))throw new Issue('O endereço mudou. Atualize e confira antes de confirmar.')
      }
      // Preserve the existing simulation fee. The numeric index is only for simulated routing.
      action.person=0
    }
    for(let attempt=0;attempt<6;attempt++) {
      const {data:row,error} = await db.from("hokage_simulation").select("*").eq("id",1).single()
      if(error) throw error
      const claim = !row.owner_id && row.owner_email === user.email.toLowerCase()
      const owner = claim ? uid : row.owner_id
      let store:Store = row.data ?? {state:seed(),team:{},customers:{}}
      let receipt:{dup?:boolean,id?:number} = {}
      if(action?.kind === "assign") {
        if(uid !== owner || action.target === owner || !/^[0-9a-f-]{36}$/.test(action.target))
          throw new Issue("Confira o código da conta.")
        const {data:{user:target}} = await db.auth.admin.getUserById(action.target)
        if(!target || target.id === owner || (action.role !== "cliente" && (!target.email_confirmed_at || !target.email ||
           target.email.toLowerCase() !== action.email?.trim().toLowerCase())))
          throw new Issue("Confira o e-mail e o código da conta confirmada.")
        assign(store,target.id,target.email ?? "",action.role,action.driver)
      } else if(action?.kind==='campaign'||action?.kind==='subscribe'){
        receipt=publish(store,uid,owner,action)
      } else if(action) {
        receipt = act(store,uid,owner,action)
        if(destination && receipt.id && store.customers[receipt.id]===uid){
          (store.destinations??={})[receipt.id]??=destination
        }
      }
      let revision = row.revision
      if(action || claim || !row.data) {
        revision++
        const result = await db.from("hokage_simulation").update({data:store,owner_id:owner,revision})
          .eq("id",1).eq("revision",row.revision).select("revision")
        if(result.error) throw result.error
        if(!result.data.length) continue
      }
      const result=view(store,uid,owner)
      const addresses=store.destinations
      if(addresses && ['cliente','proprietário','gerente','atendimento','entregador'].includes(result.role)){
        result.state={...result.state,orders:result.state.orders.map(o=>addresses[o.id]?{...o,destination:addresses[o.id]}:o)}
      }
      return reply({...result,state:{...result.state,marketing:marketing(store,uid,owner,result.role)},revision,...receipt})
    }
    throw new Issue("A loja recebeu várias alterações. Atualize e tente de novo.")
  } catch(error) {
    if(error instanceof Issue) return reply({error:error.message},409)
    return reply({error:"Falha ao consultar a loja. Tente novamente."},503)
  }
}

// Keep old Pages access and allow the exact custom domain; no auth rules change.
const hokageAllowedOrigins = new Set(["https://jmarcicofast-cell.github.io","https://acaidahokage.com.br","https://www.acaidahokage.com.br"])
Deno.serve(async (req: Request) => {
  const response = await hokageHandler(req)
  const origin = req.headers.get("Origin")
  const responseHeaders = new Headers(response.headers)
  if (origin && hokageAllowedOrigins.has(origin)) responseHeaders.set("Access-Control-Allow-Origin", origin)
  else if (origin) responseHeaders.delete("Access-Control-Allow-Origin")
  responseHeaders.append("Vary", "Origin")
  return new Response(response.body, {status: response.status, statusText: response.statusText, headers: responseHeaders})
})
