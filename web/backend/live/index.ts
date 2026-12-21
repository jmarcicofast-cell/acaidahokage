import {shopping} from "./shopping.ts"
import {marketing,publish} from "./campaigns.ts"
import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {seed,Issue} from "./lib/logic.ts"
import {view,act,assign,type Store} from "./access.ts"
import {configureDelivery,deliveryQuote,geocodeDelivery,radiusMeters,STORE_ADDRESS,verifyQuote} from "./delivery.ts"
import {validateCustomerCreate} from "./checkout-guard.ts"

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
    const {action} = JSON.parse(raw)
    if(raw.length>12000 && action?.kind!=="editMenu") throw new Issue("Pedido muito grande.")
    const uid = user.id
    let destination, profile
    let distance: number|undefined
    if(action?.kind==='deliveryQuote' || (action?.kind==='create' && action.checkout===true)){
      const session=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
        global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}
      })
      const {data:p,error}=await session.rpc('hokage_profile')
      if(error||!p)throw new Issue('Complete seu cadastro antes de confirmar.')
      profile=p
      destination={name:p.nome,street:[p.rua,p.numero,p.complemento].filter(Boolean).join(', '),district:p.bairro+' · '+p.cidade+' / '+p.uf+' · CEP '+p.cep,phone:p.whatsapp}
      if(action.kind==='create' && JSON.stringify(destination)!==JSON.stringify(action.destination)){
        const d=action.destination
        if(!d||Object.entries(destination).some(([k,v])=>d[k]!==v))throw new Issue('O endereço mudou. Atualize e confira antes de confirmar.')
      }
      // The legacy numeric index remains for simulation only, never determines the quoted fee.
      action.person=0
      if(action.kind==='create')action.channel=0
    }
    for(let attempt=0;attempt<6;attempt++) {
      const {data:row,error} = await db.from("hokage_simulation").select("*").eq("id",1).single()
      if(error) throw error
      const claim = !row.owner_id && row.owner_email === user.email.toLowerCase()
      const owner = claim ? uid : row.owner_id
      const store:Store = row.data ?? {state:seed(),team:{},customers:{}}
      validateCustomerCreate(store,uid,owner,action,destination)
      let receipt:Record<string,unknown> = {}
      if(action?.kind==="deliverySettings"){
        store.state.deliverySettings=configureDelivery(store.state.deliverySettings,action,uid===owner||store.team[uid]?.role==="gerente")
      } else if(action?.kind==="deliveryQuote" || (action?.kind==="create"&&action.checkout===true)){
        // Validate the policy before making any external location request.
        if(!store.state.deliverySettings?.enabled)throw new Issue("A loja ainda não habilitou a entrega neste cardápio.")
        if(distance===undefined){
          const apiKey=Deno.env.get("HOKAGE_GEOCODING_API_KEY")
          const [origin,target]=await Promise.all([geocodeDelivery(STORE_ADDRESS,apiKey),geocodeDelivery(profile,apiKey)])
          distance=radiusMeters(origin,target)
        }
        const quote=deliveryQuote(store.state.deliverySettings,distance)
        if(action.kind==="deliveryQuote")receipt={quote}
        else{
          verifyQuote(quote,action.quote)
          receipt=act(store,uid,owner,action,quote)
          if('id' in receipt&&typeof receipt.id==='number'&&store.customers[receipt.id]===uid){
            const privateStore=store as Store & {destinations?:Record<string,unknown>}
            const addresses=privateStore.destinations??={}
            addresses[receipt.id]??=destination
          }
        }
      } else if(action?.kind === "assign") {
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
        receipt = act(store,uid,owner,action)
        if(destination && 'id' in receipt && typeof receipt.id==='number' && store.customers[receipt.id]===uid){
          const privateStore=store as Store & {destinations?:Record<string,unknown>}
          const addresses=privateStore.destinations??={}
          addresses[receipt.id]??=destination
        }
      }
      let revision = row.revision
      if((action&&action.kind!=="deliveryQuote") || claim || !row.data) {
        revision++
        const result = await db.from("hokage_simulation").update({data:store,owner_id:owner,revision})
          .eq("id",1).eq("revision",row.revision).select("revision")
        if(result.error) throw result.error
        if(!result.data.length) continue
      }
      const result=view(store,uid,owner)
      const addresses=(store as Store & {destinations?:Record<string,unknown>}).destinations
      if(addresses && ['cliente','proprietário','gerente','atendimento','entregador'].includes(result.role)){
        result.state={...result.state,orders:result.state.orders.map(o=>addresses[o.id]?{...o,destination:addresses[o.id]}:o)}
      }
      return reply({...result,state:{...result.state,shopping:shopping(store,uid,owner),marketing:marketing(store,uid,owner,result.role)},revision,...receipt})
    }
    throw new Issue("A loja recebeu várias alterações. Atualize e tente de novo.")
  } catch(error) {
    if(error instanceof Issue) return reply({error:error.message},409)
    return reply({error:"Falha ao consultar a loja. Tente novamente."},503)
  }
})

