import {Issue} from "../../lib/logic.ts"
import type {Store} from "./access.ts"

import {menuProducts,menuComplements} from "../../lib/menuCatalog.ts"
import type {Listing} from "../../lib/logic.ts"

export function recommendations(s:Store,id:string){
 const names=new Map(menuComplements(s.state).map(c=>[c.id,c.name]))
 const original=menuProducts({...s.state,catalog:undefined})
 function flavors(p:Listing){
  const found=new Set<string>()
  const add=(v:string)=>found.add(v.trim().toLowerCase().replace(/\bnutela\b/g,"nutella"))
  for(const c of p.complements??[])if(c.grams>0&&names.has(c.id))add(names.get(c.id)!)
  for(const m of p.name.matchAll(/\b(nutell?a|chocolate branco|morango)\b/gi))
   if(!/\bsem\s*$/i.test(p.name.slice(0,m.index)))add(m[0])
  return found
 }
 const hits=new Map<string,number>()
 for(const o of s.state.orders){
  if(o.status!==4||s.customers[o.id]!==id||!Array.isArray(o.q))continue
  const seen=new Set<string>()
  o.q.forEach((qty,i)=>{
   const p=(o.catalog??original)[i]
   if(qty&&p)for(const f of flavors(p))seen.add(f)
  })
  for(const f of seen)hits.set(f,(hits.get(f)??0)+1)
 }
 return menuProducts(s.state).map((p,i)=>{
  const matches=[...flavors(p)].filter(f=>hits.has(f)).sort((a,b)=>hits.get(b)!-hits.get(a)!)
  return {i,reason:matches[0],score:matches.reduce((v,f)=>v+hits.get(f)!,0)}
 }).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,3)
}
type Campaign={key:string,group:string,text:string,at:number,to:string[]}
type Data=Store & {whatsapp?:Record<string,string>,subscriptions?:Record<string,boolean>,campaigns?:Campaign[]}

function audience(s:Data,owner:string,now:number){
 const rows=new Map<string,{id:string,count:number,last:number}>()
 function add(id:string){
  if(!id||id===owner||s.team[id])return
  if(!rows.has(id))rows.set(id,{id,count:0,last:0})
  return rows.get(id)
 }
 for(const id of Object.keys({...s.subscriptions,...s.whatsapp}))add(id)
 for(const o of s.state.orders){
  const row=add(s.customers[o.id])
  if(row&&o.status===4){row.count++;row.last=Math.max(row.last,o.changed)}
 }
 return Array.from(rows.values(),r=>({...r,enabled:s.subscriptions?.[r.id]===true,
  group:r.count&&now-r.last>30*86400000?'Inativos':r.count>1?'Ativos':'Novos'}))
}
export function marketing(s:Data,id:string,owner:string,role:string){
 const list=s.campaigns??[]
 if(role==='gerente'||role==='proprietário')return {
  clients:audience(s,owner,Date.now()).map(({id,...r})=>({...r,whatsapp:s.whatsapp?.[id],code:id.slice(0,8)})),
  history:list.slice(0,10).map(({to,...c})=>({...c,total:to.length}))
 }
 if(role==='cliente')return {suggestions:recommendations(s,id),whatsapp:s.whatsapp?.[id],enabled:s.subscriptions?.[id]===true,
  inbox:list.filter(c=>c.to.includes(id)).slice(0,10).map(c=>({at:c.at,text:c.text}))}
}
export function publish(s:Data,id:string,owner:string,a:any){
 const role=id===owner?'proprietário':s.team[id]?.role??'cliente'
 if(a.kind==='subscribe'&&role==='cliente'&&typeof a.enabled==='boolean'){
  if(a.channel==='whatsapp'){
   if(!a.enabled){if(s.whatsapp)delete s.whatsapp[id];return {}}
   const digits=String(a.phone??'').replace(/[\s()+-]/g,'')
   const phone=digits.length===11?'55'+digits:digits
   if(!/^55[1-9]\d9\d{8}$/.test(phone))throw new Issue('Confira o celular com DDD.')
   ;(s.whatsapp??={})[id]=phone
   return {}
  }
  (s.subscriptions??={})[id]=a.enabled
  return {}
 }
 if(a.kind!=='campaign'||!['gerente','proprietário'].includes(role))throw new Issue('Acesso restrito.')
 const now=Date.now(),text=typeof a.text==='string'?a.text.trim():''
 if(!text||text.length>500||!['Todos','Ativos','Inativos','Novos'].includes(a.group)||typeof a.key!=='string'||!/^[-a-zA-Z0-9_]{8,80}$/.test(a.key))throw new Issue('Revise a campanha.')
 const list=s.campaigns??=[]
 if(list.some(c=>c.key===a.key))return {}
 const to=audience(s,owner,now).filter(r=>r.enabled&&(a.group==='Todos'||r.group===a.group)).map(r=>r.id)
 if(!to.length||to.length!==a.total)throw new Issue('O público mudou. Atualize e revise a campanha.')
 if(list.some(c=>now-c.at<60000&&c.text===text&&c.group===a.group))throw new Issue('Esta campanha já foi enviada há menos de um minuto.')
 s.campaigns=[{at:now,to,key:a.key,text,group:a.group},...list.slice(0,49)]
 return {}
}
