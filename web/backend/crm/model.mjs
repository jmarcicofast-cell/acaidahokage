const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const isUUID=x=>typeof x==='string'&&UUID.test(x)
export class CRMError extends Error{}
export function check(pass,msg){if(!pass)throw new CRMError(msg)}
export const defaultBadges=[
 {id:'primeiro',name:'Primeira missão',icon:'🍇',metric:'orders',threshold:1,benefit:'',active:true},
 {id:'genin',name:'Genin',icon:'🥷',metric:'orders',threshold:3,benefit:'',active:true},
 {id:'chunin',name:'Chunin',icon:'⭐',metric:'orders',threshold:5,benefit:'',active:true},
 {id:'jounin',name:'Jounin',icon:'⚡',metric:'orders',threshold:10,benefit:'',active:true},
 {id:'hokage',name:'Hokage',icon:'🔥',metric:'orders',threshold:20,benefit:'',active:true}
]
export const icons=['🍇','🥷','⭐','⚡','🔥','🏆','🎁','💜','🍨','👑']
export function crm(store){return store.crm??={customers:[],links:{},tracking:[],badges:structuredClone(defaultBadges),version:0}}
export function roleOf(store,uid,owner){return uid===owner?'proprietário':store.team?.[uid]?.role??'cliente'}
export const manage=role=>['proprietário','gerente'].includes(role)
export const handle=role=>manage(role)||role==='atendimento'
export const phone=x=>{
 let p=String(x??'').replace(/\D/g,'')
 if(p.startsWith('55')&&p.length>=12)p=p.slice(2)
 check(/^[1-9]\d{9,10}$/.test(p),'Informe o WhatsApp com DDD (10 ou 11 dígitos).')
 return p
}
const field=(x,max,label,required=false)=>{
 check(x==null||typeof x==='string','Confira '+label+'.')
 const t=(x??'').trim()
 check(t.length<=max&&(!required||t.length>0)&&!/[\x00-\x1f\x7f]/.test(t),'Confira '+label+'.')
 return t
}
export function normalizeCustomer(x){
 check(x&&typeof x==='object','Confira o cadastro.')
 const nome=field(x.nome,100,'o nome',true),whatsapp=phone(x.whatsapp),email=field(x.email,160,'o e-mail')
 check(!email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'E-mail inválido.')
 const p={nome,whatsapp,email,rua:field(x.rua,150,'a rua'),numero:field(x.numero,20,'o número'),complemento:field(x.complemento,100,'o complemento'),bairro:field(x.bairro,90,'o bairro'),cidade:field(x.cidade,90,'a cidade'),uf:field(x.uf,2,'a UF').toUpperCase(),cep:field(x.cep,12,'o CEP').replace(/\D/g,'')}
 check(!p.uf||/^[A-Z]{2}$/.test(p.uf),'UF inválida.')
 check(!p.cep||/^\d{8}$/.test(p.cep),'CEP inválido.')
 return p
}
export function toDestination(p){check(p&&['nome','whatsapp','rua','numero','bairro','cidade','uf','cep'].every(k=>typeof p[k]==='string'&&p[k].trim())&&/^[A-Z]{2}$/.test(p.uf)&&/^\d{8}$/.test(p.cep),'Complete o endereço de entrega deste cliente.');return {name:p.nome,phone:phone(p.whatsapp),street:[p.rua,p.numero,p.complemento].filter(Boolean).join(', '),district:p.bairro+' · '+p.cidade+' / '+p.uf+' · CEP '+p.cep}}
export function saveCustomer(book,raw,profiles=[],id=crypto.randomUUID(),now=Date.now()){
 const before=raw.id&&book.customers.find(c=>c.id===raw.id)
 check(!raw.id||before,'Cadastro não encontrado.')
 const p=normalizeCustomer(raw)
 check(!book.customers.some(c=>c.id!==before?.id&&c.whatsapp===p.whatsapp),'Já existe um cadastro manual com este WhatsApp.')
 // Não vincula contas automaticamente com base em um telefone não verificado.
 if(!before)check(!profiles.some(c=>c.whatsapp===p.whatsapp),'Já existe uma conta com este WhatsApp. Selecione o cliente da conta cadastrada.')
 const row={...p,id:before?.id??id,created:before?.created??now,updated:now}
 if(before)Object.assign(before,row);else book.customers.push(row)
 return row
}
export function saveBadges(book,rules,version){
 check(version===book.version,'As regras mudaram. Atualize antes de salvar.')
 check(Array.isArray(rules)&&rules.length<=30,'Cadastre até 30 emblemas.')
 const ids=new Set()
 const normalized=rules.map(r=>{
  const id=field(r.id,50,'o código do emblema',true)
  check(/^[a-zA-Z0-9_-]+$/.test(id)&&!ids.has(id),'Código de emblema repetido.');ids.add(id)
  check(icons.includes(r.icon),'Escolha um emblema.')
  check(['orders','spend'].includes(r.metric),'Escolha o critério.')
  check(Number.isSafeInteger(r.threshold)&&r.threshold>0&&r.threshold<=(r.metric==='orders'?100000:100000000),'Informe uma meta válida.')
  check(typeof r.active==='boolean','Confira se o emblema está ativo.')
  return {id,name:field(r.name,80,'o nome do emblema',true),icon:r.icon,metric:r.metric,threshold:r.threshold,benefit:field(r.benefit,180,'o benefício'),active:r.active}
 })
 book.badges=normalized;book.version++
}
export function customerKey(store,order){
 if(!order)return null
 const uid=store.customers?.[order.id]
 if(isUUID(uid))return 'account:'+uid
 const l=store.crm?.links?.[order.id]
 return l&&l.created===order.created?l.key:null
}
export function eligible(o){return o?.status===4&&!String(o.key??'').includes('seed-demo-')&&!['refunded','canceled','review','failed'].includes(o.payment?.status)}
export function rewards(store,key){
 const book=store.crm, seen=new Set(),orders=(store.state?.orders??[]).filter(o=>{
  if(!eligible(o)||customerKey(store,o)!==key||seen.has(o.id))return false
  seen.add(o.id);return true
 })
 const spend=orders.reduce((sum,o)=>sum+Math.max(0,Number.isSafeInteger(o.total)&&Number.isSafeInteger(o.deliveryFee)?o.total-o.deliveryFee:0),0)
 return {orders:orders.length,spend,badges:(book?.badges??defaultBadges).filter(r=>r.active).map(r=>{const current=r.metric==='spend'?spend:orders.length;return {...r,current,unlocked:current>=r.threshold}})}
}
export function attach(store,order,customerKeyValue,p){
 check(order&&!String(order.key??'').includes('seed-demo-'),'Pedido de exemplo não pode ser vinculado.')
 check(order.status!==5,'Pedido cancelado não pode ser vinculado.')
 check(!store.customers?.[order.id]||customerKey(store,order)===customerKeyValue,'Este pedido pertence a uma conta. Não é possível transferi-lo.')
 const book=crm(store),existing=customerKey(store,order)
 check(!existing||existing===customerKeyValue,'Este pedido já está vinculado a outro cliente.')
 // Preserve a real delivery address already present, never silently replace it.
 const dest=store.destinations?.[order.id]
 const pDest=dest??toDestination(p)
 book.links[order.id]={key:customerKeyValue,created:order.created}
 ;(store.destinations??={})[order.id]??=pDest
}
export function publicStatus(o){
 if(o.status===5)return o.decision?.status==='rejected'?'Recusado':'Cancelado'
 if(o.status===0)return o.decision?.status==='accepted'?'Aceito pela loja':'Aguardando aceite'
 if(o.delivery==="pickup"&&o.status===2)return "Pronto para retirada"
 if(o.delivery==="pickup"&&o.status===4)return "Retirado"
 return ['','Em preparo','Pronto para entrega','Saiu para entrega','Entregue'][o.status]??'Em atualização'
}
export async function digest(token){
 const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))
 return Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('')
}
export function randomToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')}
export const validToken=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)
export async function issueTracking(store,o,now=Date.now()){
 check(o&&!String(o.key??'').includes('seed-demo-'),'Pedido não encontrado.')
 check(store.destinations?.[o.id]?.name&&customerKey(store,o),'Vincule o pedido ao cliente antes de gerar o link.')
 const book=crm(store),token=randomToken(),expires=now+48*3600000
 book.tracking=book.tracking.filter(l=>l.expires>now&&l.order!==o.id)
 book.tracking.push({hash:await digest(token),order:o.id,created:o.created,expires})
 return {token,expires,phone:store.destinations[o.id].phone??''}
}
export async function trackingOrder(store,token,now=Date.now()){
 if(!validToken(token))return null
 const hash=await digest(token),entry=store.crm?.tracking?.find(l=>l.hash===hash&&l.expires>now)
 if(!entry)return null
 return store.state.orders.find(o=>o.id===entry.order&&o.created===entry.created)??null
}
export function publicLocation(o,gps,now=Date.now()){
 if(o?.status!==3||(o.delivery==='ifood'||o.delivery==='pickup')||!gps?.picked_at||!gps?.captured_at||!gps?.reported_at)return null
 const captured=Date.parse(gps.captured_at),reported=Date.parse(gps.reported_at),picked=Date.parse(gps.picked_at)
 if(![captured,reported,picked].every(Number.isFinite)||captured<picked||captured>now+5000||reported>now+5000||now-captured>120000||now-reported>120000)return null
 const {latitude,longitude}=gps
 return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180?{latitude,longitude,updated:captured}:null
}
export async function issueClub(store,key,phoneValue,now=Date.now()){
 const book=crm(store),token=randomToken(),expires=now+7*86400000
 book.clubLinks=(book.clubLinks??[]).filter(x=>x.expires>now&&x.key!==key)
 book.clubLinks.push({hash:await digest(token),key,expires})
 return {token,expires,phone:phone(phoneValue)}
}
export async function publicClub(store,token,now=Date.now()){
 if(!validToken(token))return null
 const hash=await digest(token),entry=store.crm?.clubLinks?.find(l=>l.hash===hash&&l.expires>now)
 return entry?rewards(store,entry.key):null
}

