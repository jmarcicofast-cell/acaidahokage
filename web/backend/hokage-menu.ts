import {productPaused,optionPaused} from "./lib/availability.ts"
// Supabase hokage-menu: deploy as index.ts with the same lib/ files as hokage-store.
import {sizeView,sized} from "./lib/sizes.ts"
import {menuProducts} from "./lib/menuCatalog.ts"
import type {State} from "./lib/logic.ts"
import {createClient} from "npm:@supabase/supabase-js@2.120.1"
import {seed,Issue} from "./lib/logic.ts"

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
    const {data,error}=await db.from("hokage_simulation").select("data->state").eq("id",1).single()
    if(error) throw error
    const state:State=data.state??seed()
    const products=menuProducts(state)
    const choiceGroups=products.map((_,i)=>(state.menuGroups?.[i]??[])
      .filter(g=>g.options!==sized(state,i))
      .map(({name,type,required,min,max,options})=>({name,type,required,min,max,
        options:options.map(o=>({name:o.name,price:o.price,paused:optionPaused(state,{type,name},o),image:o.image,mode:o.mode}))})))
    return reply({
      storePaused:!!state.availability?.closed,
      catalog:products.map(({name,size,desc,price,priceMode,category,weightGrams,serves,art},i)=>({name,size,desc,price,priceMode,category,weightGrams,serves,art,paused:productPaused(state,i)})),
      menuPhotos:products.map((_,i)=>state.menuPhotos?.[i]),
      menuVersion:state.menuVersion??0,sizeOptions:sizeView(state,false),choiceGroups
    })
  }catch{return reply({error:"Cardápio temporariamente indisponível."},503)}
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
