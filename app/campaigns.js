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
export function whatsappAudience(rows,byClient,flavor){
 const phones=new Set()
 return rows.filter(r=>{
  if(!/^55[1-9]\d9\d{8}$/.test(r.whatsapp)||phones.has(r.whatsapp))return false
  if(flavor&&!byClient.get(r)?.favorites?.some(f=>f.name.toLowerCase()===flavor))return false
  phones.add(r.whatsapp)
  return true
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

 .hkmsg{--ink:#2b183f;--violet:#6628ae;gap:20px;container-type:inline-size;color:var(--ink)}
 .hkmsg button{white-space:normal;line-height:1.4;transition:background .15s,border-color .15s}
 .hkmsg button:focus-visible{outline:3px solid #ac7ee5;outline-offset:2px}
 .hkmsg .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
 .hkmsg .tabs{display:flex;gap:18px;border-bottom:1px solid #ded7e8;overflow:auto}
 .hkmsg .tabs button{flex:none;border-radius:0;border-bottom:3px solid transparent;padding:10px 2px;color:#675d73;background:none}
 .hkmsg .tabs button[aria-pressed=true]{border-color:var(--violet);color:var(--violet);font-weight:750}
 .hkmsg .step{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:18px;letter-spacing:-.4px}
 .hkmsg .step i{font:700 14px/26px system-ui;text-align:center;background:#eadcfb;color:#632aa3;border-radius:50%;width:26px;height:26px}
 .hkmsg .groups{grid-template-columns:repeat(4,minmax(0,1fr))}
 .hkmsg .groups button,.hkmsg .idea{border-radius:15px;padding:15px;display:flex;flex-direction:column;align-items:stretch;gap:6px;border:1px solid #e2daec;background:#fff;color:var(--ink);text-align:left;min-width:0}
 .hkmsg .groups button[aria-pressed=true]{background:linear-gradient(120deg,#46206d,#762fbb);color:#fff;border-color:transparent}
 .hkmsg .groups span{font-size:13px;font-weight:450;opacity:.87}
 .hkmsg .groups b{font-size:22px}
 .hkmsg .ideas{display:grid;gap:12px;grid-template-columns:repeat(3,minmax(0,1fr))}
 .hkmsg .idea:hover,.hkmsg .groups button:hover{border-color:#9764cd;background-color:#fcf9ff}
 .hkmsg .idea[aria-pressed=true]{background:#f8f3ff;border-color:#8443c2;box-shadow:inset 0 0 0 1px #8443c2}
 .hkmsg .idea span{font-weight:400;font-size:14px;line-height:1.5;color:#50475c;overflow-wrap:anywhere}
 .hkmsg .idea strong{font-size:13px;color:var(--violet);margin-top:auto;padding-top:6px}
 .hkmsg .compose{display:grid;grid-template-columns:1.18fr 1fr;padding:0;overflow:hidden}
 .hkmsg .pad{padding:22px;min-width:0}
 .hkmsg .preview{background:linear-gradient(140deg,#f1e6ff,#f9f5ff 75%);display:flex;flex-direction:column;gap:12px}
 .hkmsg .bubble{background:white;box-shadow:0 5px 18px #40116b0c;border-radius:15px;padding:16px}
 .hkmsg .brand{display:flex;align-items:center;gap:10px}
 .hkmsg .brand img{width:42px;height:36px;object-fit:contain}
 .hkmsg .hint{background:#fff8e8;border-radius:10px;padding:10px 13px;font-size:13px;color:#694510}
 .hkmsg .subtle{background:transparent;color:#672aa4;padding:4px;font-size:13px}
 .hkmsg .entries{max-height:none}
 .hkmsg .tabs button,.hkmsg .idea b{font-size:15px}
 .hkmsg textarea{margin:0 0 6px;min-height:125px}
 .hkmsg .primary{width:100%;margin-top:12px}
 @container(max-width:820px){.hkmsg .groups{grid-template-columns:1fr 1fr}.hkmsg .ideas,.hkmsg .compose{grid-template-columns:100%}.hkmsg .pad{padding:16px}.hkmsg .idea{gap:4px}.hkmsg .tabs{gap:12px}.hkmsg .tabs button{font-size:14px}}
 `)
 const date=t=>new Date(t).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})
 const button=(title,click,disabled=false,primary=false)=>h('button',{type:'button',className:primary?'primary':'soft',disabled,onClick:click},title)
 const plans={
  Todos:['Toda a base','Divulgar o cardápio',[
   ['Pausa para o açaí','Bateu aquela vontade de um doce gelado? 💜 Abra o cardápio da Hokage e escolha o açaí da sua pausa de hoje.'],
   ['Para compartilhar','Quem vai dividir um açaí com você hoje? Chame a turma, escolha os sabores e faça o pedido pelo app.'],
   ['Descobrir sabores','Frutas ou uma combinação bem cremosa? Explore o cardápio da Hokage e encontre seu próximo favorito.']]],
  Novos:['Até 1 compra recente ou nenhuma','Apresentar a loja e incentivar um pedido',[
   ['Boas-vindas','Boas-vindas à Hokage! 💜 Comece pelo cardápio, escolha o tamanho do seu açaí e descubra as combinações da casa.'],
   ['Ajuda para escolher','Na dúvida sobre o que pedir? Comece pelo sabor que você mais gosta e confira os ingredientes de cada opção no cardápio.'],
   ['Conhecer a casa','Já conhece as combinações da Hokage? Dê uma olhada no cardápio e escolha uma para provar hoje.']]],
  Ativos:['2 ou mais compras e última em até 30 dias','Valorizar quem volta e incentivar a recompra',[
   ['Repetir o favorito','Hoje é dia daquele açaí que você já conhece e adora? 💜 Abra o cardápio da Hokage e peça seu favorito.'],
   ['Agradecimento','Que bom ter você sempre por aqui! Obrigado por escolher a Hokage. Quando der vontade de açaí, a gente te espera no app.'],
   ['Experimentar algo novo','Que tal sair um pouquinho do pedido de sempre? Escolha uma combinação que você ainda não provou e descubra outro favorito.']]],
  Inativos:['Última compra há mais de 30 dias','Convidar o cliente a voltar',[
   ['Saudade','Faz tempo que a gente não se encontra por aqui! 💜 Que tal matar a saudade com um açaí da Hokage hoje?'],
   ['Voltar ao cardápio','Já faz um tempinho desde o seu último pedido. Dê uma olhada no cardápio e veja o que combina com você hoje.'],
   ['Relembrar o favorito','Lembra daquele açaí que deixou saudade? Abra o app da Hokage e escolha o sabor que você quer repetir.']]]
 }
 function Clients({state,send,busy}){
  const [group,choose]=useState('Todos'),[drafts,save]=useState({}),[tab,open]=useState('Campanhas'),[review,set]=useState(null)
  const [taste,pick]=useState(''),[wa,type]=useState('')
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
  const [description,goal,ideas]=plans[group]
  const msg=drafts[group]??ideas[0][1]
  const write=value=>save({...drafts,[group]:value})
  const recipients=rows.filter(r=>r.enabled).map(r=>r.code).sort().join(',')
  const changed=review&&review.recipients!==recipients
  const reach=total===1?'1 destinatário':total+' destinatários'
  const step=(n,title)=>h('h2',{className:'step'},h('i',null,n),title)
  const select=(title,value,current,click,cls,children)=>h('button',{type:'button',key:value,'aria-label':title,'aria-pressed':current===value,className:cls,disabled:!!review,onClick:click},...children)
  function apply(value){
   if(msg.trim()&&!ideas.some(([,v])=>msg===v)&&!window.confirm('Substituir o texto que você editou?'))return
   write(value)
  }
  async function confirm(){
   if(changed||busy||!total)return
   if(await send({kind:'campaign',group,total,text:msg.trim(),key:review.key},'Campanha enviada para '+reach)){
    write('')
    open('Histórico')
   }
   set(null)
  }
  const flavors=[...new Set(profiles.flatMap(p=>(p.favorites||[]).map(f=>f.name.toLowerCase())))].sort()
  const waList=whatsappAudience(rows,byClient,taste)
  const tabs=h('div',{className:'tabs'},...['Campanhas','WhatsApp','Perfis','Histórico'].map(k=>select(k,k,tab,()=>open(k),'',[k])))
  const groups=h('div',null,tab==='Campanhas'&&step(1,'Escolha o público'),
   h('div',{className:'groups'},...Object.keys(plans).map(g=>{
    const list=filter(g),n=tab==='WhatsApp'?whatsappAudience(list,byClient,'').length:list.filter(r=>r.enabled).length
    return select(g+' · '+n+' de '+list.length+' com permissão',g,group,()=>choose(g),'',[
     h('div',{className:'bar'},h('strong',null,g),h('b',null,list.length)),
     h('span',null,n+' com permissão'+(group===g?'  ✓':''))])
   })),h('p',null,h('small',null,description+' · Só contam pedidos concluídos.')))
  const profilesPanel=h('article',null,h('h2',null,group+' · '+rows.length),h('small',null,'O tamanho mais frequente indica o perfil quando representa mais da metade dos pedidos. Até duas entregas, a estimativa é inicial. Os sabores são estimados pelas receitas e nomes dos produtos, uma vez por pedido.'),
   h('div',{className:'entries'},!rows.length&&h('p',null,'Nenhum cliente neste grupo.'),...rows.map(r=>h('div',{className:'entry',key:r.code},h('b',null,'#'+r.code+' · '+r.group),h('br'),h('small',null,r.count+' compra(s)'+(r.last?' · Última em '+date(r.last):'')+' · '+(r.enabled?'Autorizado':'Sem permissão')),profile(byClient.get(r))))))
  const history=h('article',null,h('h2',null,'Últimas campanhas'),!data.history.length&&'As campanhas enviadas aparecerão aqui.',...data.history.map(c=>h('div',{className:'entry',key:c.key},h('small',null,date(c.at)+' · '+c.group+' · '+c.total+' destinatário(s)'),h('p',null,c.text))))
  const suggestions=h('div',null,step(2,'Sugestões para '+group.toLowerCase()),h('p',null,h('small',null,goal+'. Escolha um texto para editar.')),
   h('div',{className:'ideas'},...ideas.map(([title,value])=>select(title,value,msg,()=>apply(value),'idea',[
    h('b',null,title),h('span',null,value),h('strong',null,msg===value?'✓ Selecionada':'Usar mensagem →')])))
  )
  const preview=h('div',{className:'pad preview'},h('b',null,'Como aparece no app'),
   h('div',{className:'bubble'},h('div',{className:'brand'},h('img',{src:'./public/logo-hokage.webp',alt:''}),h('div',null,h('b',null,'Açaí da Hokage'),h('br'),h('small',null,'Mensagens e ofertas'))),
    h('p',null,msg.trim()||'Sua mensagem aparecerá aqui.')),
   h('small',null,group+' · '+reach+' de '+rows.length+' no grupo'))
  const editor=h('article',{className:'compose'},
   h('div',{className:'pad'},review?h('h2',null,'Confirmar campanha'):step(3,'Personalize a mensagem'),
    review?h('p',null,'Enviar para '+reach+' do grupo '+group+' dentro do app?'):h('div',null,
     h('textarea',{'aria-label':'Mensagem',placeholder:'Escreva sua mensagem…',maxLength:500,value:msg,onChange:e=>write(e.target.value)}),
     h('div',{className:'bar'},h('button',{type:'button',className:'subtle',onClick:()=>apply('')},'Escrever do zero'),h('small',null,msg.length+'/500'))),
    !total&&h('p',{className:'hint'},'Sem destinatários autorizados. Para receber campanhas, o cliente precisa abrir “Mensagens e ofertas” no app e tocar em “Quero receber ofertas”.'),
    changed&&h('p',{role:'alert'},'O público mudou. Volte e revise.'),
    review&&button('Voltar e editar',()=>set(null),busy),
    review?button('Confirmar envio para '+total,confirm,busy||changed||!total,true):button('Revisar envio · '+total,()=>set({recipients,key:crypto.randomUUID()}),!total||!msg.trim()||busy,true)),
   preview)
  return h('div',{className:'hkmsg'},css,tabs,tab==='Histórico'?history:groups,tab==='WhatsApp'&&h('article',null,h('h2',null,'WhatsApp · '+group+' · '+waList.length+' contato(s)'),
    h('label',null,'Preferência entre as três mais pedidas ',h('select',{value:taste,onChange:e=>pick(e.target.value)},
     h('option',{value:''},'Todos os sabores'),...flavors.map(f=>h('option',{key:f,value:f},f)))),
    h('p',null,'Somente clientes que autorizaram ofertas pelo WhatsApp. Abra cada conversa e confirme o envio no WhatsApp.'),
    h('textarea',{placeholder:'Mensagem para WhatsApp',maxLength:500,value:wa,onChange:e=>type(e.target.value)}),
    !waList.length?h('small',null,'Nenhum contato autorizado neste filtro.'):!wa.trim()?h('small',null,'Escreva a mensagem para abrir as conversas.'):
    h('div',{className:'actions'},...waList.map(r=>h('a',{key:r.code,target:'_blank',rel:'noopener noreferrer',className:'soft',href:'https://wa.me/'+r.whatsapp+'?text='+encodeURIComponent(wa.trim())},'Abrir #'+r.code+' · final '+r.whatsapp.slice(-4))))),
tab==='Perfis'&&profilesPanel,tab==='Campanhas'&&!review&&suggestions,tab==='Campanhas'&&editor)
 }
 function Mail({data,run}){
  const [busy,set]=useState(false)
  const [phone,edit]=useState('')
  if(!data?.inbox)return null
  return h('details',{className:'hkmail'},css,h('summary',null,'Mensagens e ofertas'+(data.inbox.length?' ('+data.inbox.length+')':'')),
   h('p',null,data.enabled?'Você recebe promoções da Hokage aqui no app.':'Quer receber novidades e promoções aqui no app?'),
   button(data.enabled?'Parar de receber':'Quero receber ofertas',async()=>{set(true);try{await run({kind:'subscribe',enabled:!data.enabled})}finally{set(false)}},busy,true),
   h('section',null,h('b',null,'Ofertas pelo WhatsApp'),
    data.whatsapp?h('p',null,'Autorizado para o celular final '+data.whatsapp.slice(-4)):
    h('input',{type:'tel',placeholder:'Celular com DDD',value:phone,onChange:e=>edit(e.target.value)}),
    button(data.whatsapp?'Cancelar ofertas no WhatsApp':'Autorizo ofertas pelo WhatsApp',async()=>{
     set(true)
     try{if(await run({kind:'subscribe',channel:'whatsapp',enabled:!data.whatsapp,phone}))edit('')}finally{set(false)}
    },busy||(!data.whatsapp&&!phone.trim()),true)),
   ...data.inbox.map(c=>h('section',{key:c.at},h('small',null,date(c.at)),h('p',null,c.text))))
 }
 return {Clients,Mail}
}
