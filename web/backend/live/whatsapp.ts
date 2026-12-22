// Transactional notices only, with explicit checkout consent.
// The committed "sending" claim prevents concurrent decisions/retries from sending twice.
export type WhatsAppStatus='sending'|'submitted'|'failed'|'uncertain'|'not_configured'|'no_consent'
export type WhatsAppNotice={status:WhatsAppStatus,at:number}
export type Destination={name:string,street:string,district:string,phone:string}
type NoticeOrder={id:number,decision?:{status:'accepted'|'rejected',reason?:string},whatsapp?:WhatsAppNotice}
type NoticeStore={state:{orders:NoticeOrder[]},destinations?:Record<number,Destination>,whatsappOptIns?:Record<number,true>}
type Config={version:string,phoneId:string,token:string,acceptTemplate:string,rejectTemplate:string}
type Job={id:number,phone:string,decision:NonNullable<NoticeOrder['decision']>,claim:number}
export function phoneBR(value:unknown){
 if(typeof value!=='string')return null
 const n=value.replace(/[^0-9]/g,'')
 const full=n.length===10||n.length===11?'55'+n:n
 return /^55[1-9][0-9][0-9]{8,9}$/.test(full)?full:null
}
export function whatsappConfig(get:(key:string)=>string|undefined):Config|null{
 if(get('HOKAGE_WHATSAPP_ENABLED')!=='true')return null
 const version=get('WHATSAPP_GRAPH_VERSION'),phoneId=get('WHATSAPP_PHONE_NUMBER_ID'),token=get('WHATSAPP_ACCESS_TOKEN')
 const acceptTemplate=get('WHATSAPP_ACCEPT_TEMPLATE'),rejectTemplate=get('WHATSAPP_REJECT_TEMPLATE')
 if(!version||!/^v\d+\.\d+$/.test(version)||!phoneId||!/^\d+$/.test(phoneId)||!token||
    !acceptTemplate||!rejectTemplate||![acceptTemplate,rejectTemplate].every(s=>/^[a-z0-9_]+$/.test(s)))return null
 return {version,phoneId,token,acceptTemplate,rejectTemplate}
}
export function prepareNotice(store:NoticeStore,id:number,config:Config|null,retry=false,now=Date.now()):Job|null{
 const o=store.state.orders.find(x=>x.id===id)
 if(!o?.decision)return null
 // Never resend a submitted or ambiguous request. Lack of configuration and
 // explicit API rejection can be retried by staff after correcting the cause.
 if(o.whatsapp && (!retry||!['failed','not_configured'].includes(o.whatsapp.status)))return null
 const phone=phoneBR(store.destinations?.[id]?.phone)
 if(!store.whatsappOptIns?.[id]||!phone){o.whatsapp={status:'no_consent',at:now};return null}
 if(!config){o.whatsapp={status:'not_configured',at:now};return null}
 o.whatsapp={status:'sending',at:now}
 return {id,phone,decision:o.decision,claim:now}
}
export async function sendNotice(config:Config,job:Job,fetcher=fetch):Promise<WhatsAppStatus>{
 const accepted=job.decision.status==='accepted'
 const parameters=[{type:'text',text:String(job.id)}]
 if(!accepted)parameters.push({type:'text',text:(job.decision.reason??'').replace(/\s+/g,' ').trim()})
 try{
  const response=await fetcher('https://graph.facebook.com/'+config.version+'/'+config.phoneId+'/messages',{
   method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},
   body:JSON.stringify({messaging_product:'whatsapp',to:job.phone,type:'template',template:{
    name:accepted?config.acceptTemplate:config.rejectTemplate,language:{code:'pt_BR'},
    components:[{type:'body',parameters}]
   }}),signal:AbortSignal.timeout(10000)
  })
  if(!response.ok)return response.status>=400&&response.status<500&&response.status!==408?'failed':'uncertain'
  const result=await response.json()
  return typeof result.messages?.[0]?.id==='string'?'submitted':'uncertain'
 }catch{return 'uncertain'}
}
export async function recordNotice(db:any,job:Job,status:WhatsAppStatus){
 // Update only the claim that was actually sent; never replace unrelated changes.
 for(let i=0;i<6;i++){
  const {data:row,error}=await db.from('hokage_simulation').select('*').eq('id',1).single()
  if(error||!row?.data)return null
  const order=row.data.state.orders.find((o:NoticeOrder)=>o.id===job.id)
  if(order?.whatsapp?.status!=='sending'||order.whatsapp.at!==job.claim)return row
  order.whatsapp={status,at:Date.now()}
  const revision=row.revision+1
  const update=await db.from('hokage_simulation').update({data:row.data,revision}).eq('id',1).eq('revision',row.revision).select('revision')
  if(update.error)return null
  if(update.data.length)return {...row,revision}
 }
 return null
}
