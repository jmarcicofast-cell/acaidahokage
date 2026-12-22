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

Deno.serve(async req => {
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
        options:options.map(({name,price,paused,image,mode})=>({name,price,paused,image,mode}))})))
    return reply({
      production:state.production===true,
      catalog:products.map(({name,size,desc,price,priceMode,category,weightGrams,serves,art})=>({name,size,desc,price,priceMode,category,weightGrams,serves,art})),
      menuPhotos:products.map((_,i)=>state.menuPhotos?.[i]),
      menuVersion:state.menuVersion??0,sizeOptions:sizeView(state,false),choiceGroups
    })
  }catch{return reply({error:"Cardápio temporariamente indisponível."},503)}
})
