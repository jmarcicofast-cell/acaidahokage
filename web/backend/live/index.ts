import {shopping} from "./shopping.ts"
import {marketing,publish} from "./campaigns.ts"
import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {seed,Issue} from "./lib/logic.ts"
import {view,act,assign,type Store} from "./access.ts"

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

Deno.serve(async req => {
  if(req.method === "OPTIONS") return new Response(null,{headers})
  if(req.method !== "POST") return reply({error:"Método inválido."},405)
  try {
    const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]
    if(!token) return reply({error:"Entre novamente."},401)
    const {data:{user}} = await db.auth.getUser(token)
    if(!user?.email_confirmed_at || !user.email) return reply({error:"Confirme seu e-mail para entrar."},401)
    const raw = await req.text()
    if(raw.length > 280000) throw new Issue("Reduza a quantidade de fotos e opções deste produto.")
    const {action,portal} = JSON.parse(raw)
    const publicPortal=portal==="customer"
    if(raw.length>12000 && action?.kind!=="editMenu") throw new Issue("Pedido muito grande.")
    const uid = user.id
    for(let attempt=0;attempt<6;attempt++) {
      const {data:row,error} = await db.from("hokage_simulation").select("*").eq("id",1).single()
      if(error) throw error
      const claim = !publicPortal && !row.owner_id && row.owner_email === user.email.toLowerCase()
      const owner = claim ? uid : row.owner_id
      const store:Store = row.data ?? {state:seed(),team:{},customers:{}}
      let receipt = {}
      if(publicPortal&&action&&!["customerCheckout","orderChat"].includes(action.kind))throw new Issue("Acesso restrito ao portal do cliente.")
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
      } else if(action?.kind==="shopping"){
        shopping(store,uid,owner,action)
      } else if(action) {
        receipt = act(store,uid,owner,action,publicPortal)
      }
      let revision = row.revision
      if(action || claim || !row.data) {
        revision++
        const result = await db.from("hokage_simulation").update({data:store,owner_id:owner,revision})
          .eq("id",1).eq("revision",row.revision).select("revision")
        if(result.error) throw result.error
        if(!result.data.length) continue
      }
      const result=view(store,uid,owner,publicPortal)
      let tracking:Record<number,unknown>={}
      if(result.role==="cliente"){
        const ids=store.state.orders.filter(o=>o.status===3&&o.customerDelivery&&store.customers[o.id]===uid).map(o=>o.id)
        if(ids.length){
          const {data:positions,error:trackingError}=await db.from("hokage_tracking").select("order_id,latitude,longitude,captured_at,reported_at,picked_at").in("order_id",ids)
          if(!trackingError)tracking=Object.fromEntries((positions??[]).map(p=>[p.order_id,p]))
        }
      }
      return reply({...result,state:{...result.state,tracking,...(!publicPortal?{shopping:shopping(store,uid,owner),marketing:marketing(store,uid,owner,result.role)}:{})},revision,...receipt})
    }
    throw new Issue("A loja recebeu várias alterações. Atualize e tente de novo.")
  } catch(error) {
    if(error instanceof Issue) return reply({error:error.message},409)
    return reply({error:"Falha ao consultar a loja. Tente novamente."},503)
  }
})

