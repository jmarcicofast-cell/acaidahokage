export function consumptionProfiles(clients,orders,menu=[]){
 const names=new Map(menu.map(c=>[c.id,c.name]))
 const stock=['','Banana','Granola','Morango','Leite em pó']
 // Original recipes for orders placed before the first catalog edit.
 const original=[[1,2],[3,4],[1,2,3,4]]
 function record(row,o){
  const found=new Map()
  function add(name){
   if(!name?.trim())return
   const clean=name.trim().replace(/\s+/g,' ')
   found.set(clean.toLocaleLowerCase('pt-BR').replace(/\bnutela\b/g,'nutella'),clean)
  }
  o.q.forEach((qty,i)=>{
   if(!qty)return
   if(!o.catalog){original[i]?.forEach(j=>add(stock[j]));return}
   const product=o.catalog[i]
   if(!product)return
   if(product.complements?.length){
    for(const c of product.complements)if(c.grams>0)add(names.get(c.id)??(/^stock-[1-4]$/.test(c.id)?stock[c.id.slice(-1)]:null))
   }else stock.forEach((name,j)=>{if(product.use?.[j]>0)add(name)})
   for(const m of (product.name||'').matchAll(/\b(nutell?a|chocolate branco|morango)\b/gi)){
    if(!/\bsem\s*$/i.test(product.name.slice(0,m.index)))add(/^nut/i.test(m[0])?'Nutella':/^ch/i.test(m[0])?'Chocolate branco':'Morango')
   }
  })
  for(const [key,name] of found){
   if(!row.tastes.has(key))row.tastes.set(key,{name,hits:0})
   row.tastes.get(key).hits++
  }
 }
 const profiles=new Map()
 for(const client of clients){
  const id=client.code
  profiles.set(id,profiles.has(id)?null:{counts:[0,0,0],tastes:new Map(),account:null,n:0})
 }
 for(const o of orders){
  if(o.status!==4||o.channel!==0||!Array.isArray(o.q))continue
  // The store prefixes direct order keys with the authenticated account UUID.
  const match=/^hokage-demo:0:([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})-/i.exec(o.key)
  if(!match)continue
  const code=match[1].slice(0,8), row=profiles.get(code)
  if(!row)continue
  if(row.account && row.account!==match[1]){profiles.set(code,null);continue}
  row.account=match[1]
  const units=o.q.reduce((a,b)=>a+b,0)
  if(!Number.isInteger(units)||units<1)continue
  row.counts[Math.min(units,3)-1]++
  record(row,o)
  row.n++
 }
 return clients.map(({code,count})=>{
  const row=profiles.get(code)
  if(!count)return {label:'Aguardando primeira entrega'}
  if(!row||row.n!==count)return {label:'Histórico incompleto'}
  const {counts,n}=row, max=Math.max(...counts)
  const label=max*2<=n?'Variado':['Individual','Dupla / casal','Grupo · família ou trabalho'][counts.indexOf(max)]
  const favorites=[...row.tastes.values()].sort((a,b)=>b.hits-a.hits||a.name.localeCompare(b.name,'pt-BR')).slice(0,3)
  return {label,counts,n,favorites}
 })
}
export function campaignTools(h,useState){
 const css=h('style',null,`
 .hkmsg{display:grid;gap:16px;color:#321f46;font-size:15px;text-align:left;min-width:0}
 .hkmsg article,.hkmail{background:white;padding:20px;border-radius:18px;border:1px solid #e7deef;min-width:0}
 .hkmsg h2,.hkmail summary{font-size:18px;font-weight:700;margin:0 0 10px}
 .hkmsg p,.hkmail p{margin:8px 0;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
 .hkmsg small,.hkmail small{color:#695b76;font-size:13px}
 .hkmsg .groups{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
 .hkmsg .groups button{display:grid;gap:5px;text-align:left;justify-content:start;background:white;border:1px solid #ddd1ec;color:#56327f;padding:16px}
 .hkmsg .groups b{font-size:26px}
 .hkmsg .groups button[aria-pressed=true]{background:#58258e;color:white}
 .hkmsg .cols{display:grid;grid-template-columns:1.2fr 1fr;gap:16px;align-items:start}
 .hkmsg textarea{display:block;width:100%;min-height:140px;resize:vertical;border:1px solid #d6cbe2;border-radius:12px;padding:14px;font:inherit;color:#291838;background:#fff;margin:14px 0}
 .hkmsg .sample{padding:14px;background:#f6f0fc;border-radius:12px}
 .hkmsg .actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
 .hkmsg .entry,.hkmail section{padding:12px 0;border-top:1px solid #eee7f4;overflow-wrap:anywhere}
 .hkmsg .entries{max-height:330px;overflow:auto}
 .hkmail{max-width:900px;margin:12px auto;color:#321f46}
 .hkmail summary{cursor:pointer;margin:0}
 @media(max-width:760px){.hkmsg .cols{grid-template-columns:100%}.hkmsg .groups{grid-template-columns:1fr 1fr}}
 `)
 const date=t=>new Date(t).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})
 const button=(title,click,disabled=false,primary=false)=>h('button',{type:'button',className:primary?'primary':'soft',disabled,onClick:click},title)
 function Clients({state,send,busy}){
  const [group,choose]=useState('Todos'),[msg,write]=useState(''),[review,set]=useState(null)
  const data=state.marketing
  if(!data?.clients)return h('p',null,'Carregando clientes…')
  const profiles=consumptionProfiles(data.clients,state.orders||[],state.menuComplements)
  const byClient=new Map(data.clients.map((r,i)=>[r,profiles[i]]))
  function profile({label,counts,n,favorites}){
   return h('div',{style:{marginTop:7}},
    h('strong',{style:{color:'#602990',fontSize:14}},label+(counts&&n<3?' · inicial':'')),
    counts&&h('div',null,h('small',null,'1 item: '+counts[0]+'  ·  2 itens: '+counts[1]+'  ·  3 ou mais: '+counts[2])),
    favorites?.length>0&&h('div',{style:{marginTop:8}},
     h('b',null,'Sabores e complementos mais pedidos'),
     ...favorites.map(({name,hits})=>h('div',{key:name,style:{display:'flex',alignItems:'center',gap:8,marginTop:5}},
      h('span',{style:{flex:1}},name),
      h('progress',{'aria-label':name,value:hits,max:n,style:{width:'28%',accentColor:'#7534a3'}}),
      h('small',null,hits+' de '+n)))) )
  }
  const filter=g=>data.clients.filter(r=>g==='Todos'||r.group===g)
  const rows=filter(group),total=rows.filter(r=>r.enabled).length
  const samples={'Boas-vindas':'Boas-vindas ao Açaí da Hokage! Monte seu açaí com os seus complementos favoritos.','Promoção':'Tem oferta nova na Hokage! Confira as condições no cardápio de hoje.','Reativação':'Que saudade! Que tal repetir seu açaí favorito hoje?'}
  async function confirm(){
   if(await send({kind:'campaign',group,total,text:msg.trim(),key:review.key},'Campanha enviada para '+total+' cliente(s)'))write('')
   set(null)
  }
  return h('div',{className:'hkmsg'},css,
   h('div',{className:'groups'},...['Todos','Novos','Ativos','Inativos'].map(g=>h('button',{key:g,disabled:!!review,'aria-pressed':group===g,onClick:()=>choose(g)},g,h('b',null,filter(g).length),filter(g).filter(r=>r.enabled).length+' com permissão'))),
   h('small',null,'Novos têm até uma compra. Ativos têm duas ou mais. Após mais de 30 dias sem comprar, quem já comprou passa a inativo. Só contam pedidos concluídos.'),
   h('div',{className:'cols'},
    h('article',null,h('h2',null,review?'Revisar campanha':'Nova campanha'),h('small',null,'Mensagens no app · '+group+' · '+total+' destinatário(s)'),
     review?h('p',{className:'sample'},msg.trim()):h('div',null,
      h('div',{className:'actions'},...Object.keys(samples).map(k=>button(k,()=>write(samples[k])))),
      h('textarea',{'aria-label':'Mensagem',placeholder:'Escreva sua mensagem…',maxLength:500,value:msg,onChange:e=>write(e.target.value)}),h('small',null,msg.length+'/500')),
     !total&&h('p',null,'Nenhum cliente deste público autorizou promoções no app.'),
     review&&review.total!==total&&h('p',null,'O público mudou. Volte e revise.'),
     h('div',{className:'actions'},review?button('Editar',()=>set(null),busy):null,review?button('Confirmar envio para '+total,confirm,busy||total!==review.total,true):button('Revisar envio',()=>set({total,key:crypto.randomUUID()}),!total||!msg.trim()||busy,true))),
    h('article',null,h('h2',null,group+' · '+rows.length),h('small',null,'Perfil estimado pelo tamanho de mais da metade dos pedidos entregues. Sem maioria, o perfil é variado. Até duas entregas, a estimativa é inicial. Sabores estimados pelas receitas e nomes dos produtos. Cada sabor conta uma vez por pedido, inclusive em combos.'),
     h('div',{className:'entries'},!rows.length&&h('p',null,'Nenhum cliente neste grupo.'),...rows.map(r=>h('div',{className:'entry',key:r.code},h('b',null,'#'+r.code+' · '+r.group),h('br'),h('small',null,r.count+' compra(s)'+(r.last?' · Última em '+date(r.last):'')+' · '+(r.enabled?'Autorizado':'Sem permissão')),profile(byClient.get(r))))))),
   h('article',null,h('h2',null,'Últimas campanhas'),!data.history.length&&'Nenhuma campanha enviada.',...data.history.map(c=>h('div',{className:'entry',key:c.key},h('small',null,date(c.at)+' · '+c.group+' · '+c.total+' destinatário(s)'),h('p',null,c.text)))))
 }
 function Mail({data,run}){
  const [busy,set]=useState(false)
  if(!data?.inbox)return null
  return h('details',{className:'hkmail'},css,h('summary',null,'Mensagens e ofertas'+(data.inbox.length?' ('+data.inbox.length+')':'')),
   h('p',null,data.enabled?'Você recebe promoções da Hokage aqui no app.':'Quer receber novidades e promoções aqui no app?'),
   button(data.enabled?'Parar de receber':'Quero receber ofertas',async()=>{set(true);try{await run({kind:'subscribe',enabled:!data.enabled})}finally{set(false)}},busy,true),
   ...data.inbox.map(c=>h('section',{key:c.at},h('small',null,date(c.at)),h('p',null,c.text))))
 }
 return {Clients,Mail}
}
