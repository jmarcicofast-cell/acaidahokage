export function createHokageCRM(React,client){
 const {createElement:h,useState,useEffect,useRef}=React
 const money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((c||0)/100)
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const roles=['proprietário','gerente']
 const fields=[['nome','Nome completo',true],['whatsapp','WhatsApp com DDD',true],['email','E-mail (opcional)'],['cep','CEP'],['rua','Rua'],['numero','Número'],['complemento','Complemento'],['bairro','Bairro'],['cidade','Cidade'],['uf','UF']]
 const icons=['🍇','🥷','⭐','⚡','🔥','🏆','🎁','💜','🍨','👑']
 const blank={nome:'',whatsapp:'',email:'',cep:'',rua:'',numero:'',complemento:'',bairro:'',cidade:'Rio de Janeiro',uf:'RJ'}
 async function call(body){
  const {data,error}=await client.functions.invoke('hokage-crm',{body})
  if(error){const result=await error.context?.json?.().catch(()=>null);throw Error(result?.error||'Não foi possível consultar. Confira a conexão e tente novamente.')}
  if(!data||data.error)throw Error(data?.error||'Resposta indisponível.')
  return data
 }
 function useList(){
  const [data,set]=useState(null),[error,fail]=useState(''),[loading,busy]=useState(false),seq=useRef(0)
  async function reload(){const id=++seq.current;busy(true);fail('');try{const d=await call({kind:'list'});if(id===seq.current)set(d)}catch(e){if(id===seq.current)fail(e.message)}finally{if(id===seq.current)busy(false)}}
  useEffect(()=>{reload();return()=>{seq.current++}},[])
  return {data,error,loading,reload}
 }
 const style=h('style',null,`
 .hkcrm{font-family:inherit;color:#29183c;text-align:left;min-width:0;overflow-wrap:anywhere}
 .hkcrm .crmcard{background:#fff;border:1px solid #e5d9ed;border-radius:15px;padding:clamp(13px,2.4vw,23px);margin:12px 0;box-shadow:0 6px 22px #4924610a}
 .hkcrm h2{font-size:clamp(19px,2.5vw,25px);margin:0 0 8px}.hkcrm h3{font-size:17px;margin:0 0 8px}
 .hkcrm p{line-height:1.55;margin:6px 0 10px}.hkcrm .crmmuted{font-size:13px;color:#735d84}
 .hkcrm .crmrow,.hkcrm .crmnav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
 .hkcrm .crmnav{margin:10px 0 16px}.hkcrm .crmnav button[aria-pressed=true]{background:#512489;color:#fff;border-color:#512489}
 .hkcrm label{display:grid;gap:6px;font-size:14px;font-weight:650;color:#38264b}
 .hkcrm input,.hkcrm select,.hkcrm textarea{font:inherit;color:#29183c;background:white;border:1px solid #d7c5e5;border-radius:10px;padding:11px;min-height:42px;width:100%;min-width:0}
 .hkcrm button,.hkcrm a.crmButton{font:inherit;font-weight:700;cursor:pointer;border:1px solid #cbb7db;background:#f7f2fb;color:#59288d;padding:10px 13px;border-radius:10px;text-decoration:none;line-height:1.25}
 .hkcrm button:disabled{opacity:.5;cursor:not-allowed}.hkcrm .crmPrimary{background:#59288d;color:white;border-color:#59288d}.hkcrm .crmWhats{background:#0d7044;color:white;border-color:#0d7044}
 .hkcrm .crmgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px;margin:14px 0}
 .hkcrm .crmfields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin:14px 0}.hkcrm .crmfields label:first-child{grid-column:1/-1}
 .hkcrm .crmbadge{border:1px solid #e3d6ee;border-radius:12px;padding:12px;background:#faf6fc;display:flex;gap:10px;align-items:flex-start}
 .hkcrm .crmbadge.off{background:#f7f7f7;color:#665a70}.hkcrm .crmbadge.off .crmemoji{filter:grayscale(1)}
 .hkcrm .crmemoji{font-size:30px;line-height:1.2;min-width:38px;text-align:center}
 .hkcrm .crmbadge strong{display:block;font-size:15px}.hkcrm progress{width:100%;height:10px;accent-color:#7b37b2;margin:7px 0}
 .hkcrm .crmtoken{padding:10px;background:#f8f3fc;border-radius:10px;margin:10px 0}
 .hkcrm .crmerror{color:#9b183a;background:#fff0f4;border-radius:9px;padding:10px}
 .hkcrm .crmstatus{color:#15633c;font-weight:700}.hkcrm .crmcustomer{width:100%;text-align:left;background:white;padding:13px;margin:5px 0;display:flex;gap:10px;align-items:center;justify-content:space-between}
 .hkcrm .crmcustomer[aria-pressed=true]{border:2px solid #6c37a6;background:#f7f0ff}
 .hkcrm .crmpublic{max-width:680px;margin:22px auto;padding:16px}.hkcrm .crmhero{background:#532489;color:white;padding:22px;border-radius:18px;text-align:center}
 .hkcrm .crmhero img{width:100px;height:100px;object-fit:contain}.hkcrm .crmtimeline{list-style:none;margin:18px 0;padding:0;display:grid;gap:6px}
 .hkcrm .crmtimeline li{display:flex;align-items:center;gap:12px;padding:12px;border-radius:10px;background:#f5f0fa;color:#6c5b7c}.hkcrm .crmtimeline li.done{background:#eee3fc;color:#54268c;font-weight:700}
 .hkcrm .crmtimeline li.current{background:#59288d;color:white;font-weight:800}.hkcrm .crmnumeric{font-size:27px;font-weight:800;color:#59288d}
 @media(max-width:540px){.hkcrm .crmfields{grid-template-columns:1fr}.hkcrm .crmrow button,.hkcrm .crmrow a.crmButton{flex:1;min-width:120px}.hkcrm .crmpublic{margin:5px auto}.hkcrm .crmgrid{grid-template-columns:1fr}}
 `)
 const wrap=(...children)=>h('div',{className:'hkcrm'},style,...children)
 const err=e=>e&&h('p',{role:'alert',className:'crmerror'},e)
 const button=(label,onClick,props={})=>h('button',{type:'button',onClick,...props},label)
 function Club({club,compact=false}){
  if(!club)return null
  return h('div',null,h('div',{className:'crmrow'},h('div',{className:'crmcard',style:{flex:'1'}},h('small',null,'Pedidos concluídos'),h('div',{className:'crmnumeric'},club.orders)),h('div',{className:'crmcard',style:{flex:'1'}},h('small',null,'Total em produtos'),h('div',{className:'crmnumeric'},money(club.spend)))),
   !club.badges?.length&&h('p',{className:'crmmuted'},'Nenhum emblema ativo no momento.'),
   h('div',{className:'crmgrid'},...(club.badges||[]).map(b=>{const label=x=>b.metric==='spend'?money(x):x+' pedido'+(x===1?'':'s');return h('article',{className:'crmbadge'+(b.unlocked?'':' off'),key:b.id},h('div',{className:'crmemoji','aria-hidden':'true'},b.icon),h('div',{style:{flex:1}},h('strong',null,b.name),h('small',null,b.unlocked?'Desbloqueado':'Bloqueado'),h('progress',{max:b.threshold,value:Math.min(b.current,b.threshold),'aria-label':'Progresso '+b.name}),h('small',null,label(Math.min(b.current,b.threshold))+' / '+label(b.threshold)),b.benefit&&h('p',null,b.benefit)))})))
 }
 function CustomerForm({customer,onSaved,onCancel}){
  const [draft,set]=useState(()=>({...blank,...customer})),[busy,wait]=useState(false),[error,fail]=useState('')
  async function save(e){e.preventDefault();wait(true);fail('');try{const r=await call({kind:'customerSave',customer:draft});onSaved(r.customer)}catch(e){fail(e.message)}finally{wait(false)}}
  return h('form',{className:'crmcard',onSubmit:save},h('h2',null,customer?'Editar cliente':'Cadastrar cliente manualmente'),h('p',{className:'crmmuted'},'Nome e WhatsApp são obrigatórios. Preencha o endereço completo para registrar pedidos de entrega.'),h('div',{className:'crmfields'},...fields.map(([key,label,required])=>h('label',{key},label,h('input',{value:draft[key]??'',required:!!required,type:key==='email'?'email':key==='whatsapp'?'tel':'text',inputMode:key==='cep'||key==='whatsapp'?'numeric':undefined,maxLength:key==='uf'?2:undefined,autoComplete:'off',onChange:e=>set(v=>({...v,[key]:e.target.value}))})))),err(error),h('div',{className:'crmrow'},h('button',{type:'submit',className:'crmPrimary',disabled:busy},busy?'Salvando…':'Salvar cliente'),button('Cancelar',onCancel,{disabled:busy})))
 }
 function LinkActions({result,type,id}){
  const [copied,setCopied]=useState(false)
  const link=new URL(location.pathname,location.origin);link.search=type==='clube'?'?clube':'?rastreio';link.hash=result.token
  const url=link.toString(),text=type==='clube'?'Olá! Acompanhe suas conquistas no Clube de Recompensas do Açaí da Hokage: ':'Olá! Acompanhe seu pedido #'+id+' do Açaí da Hokage por aqui: '
  const phone=String(result.phone||'').replace(/\D/g,'');const wa=phone.length===10||phone.length===11?'55'+phone:phone
  async function copy(){try{await navigator.clipboard.writeText(url);setCopied(true)}catch{setCopied(false)}}
  return h('div',{className:'crmtoken'},h('label',null,'Link privado',h('input',{readOnly:true,value:url,onFocus:e=>e.target.select()})),h('p',{className:'crmmuted'},'Válido até '+new Date(result.expires).toLocaleString('pt-BR')+'. Envie somente ao cliente.'),h('div',{className:'crmrow'},button(copied?'Copiado!':'Copiar link',copy),wa&&h('a',{className:'crmButton crmWhats',target:'_blank',rel:'noopener noreferrer',href:'https://wa.me/'+wa+'?text='+encodeURIComponent(text+url)},'Enviar pelo WhatsApp')))
 }
 function ShareClub({customer}){
  const [result,set]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false)
  async function issue(){fail('');wait(true);try{set(await call({kind:'clubIssue',customer:customer.key}))}catch(e){fail(e.message)}finally{wait(false)}}
  return h('div',null,button(busy?'Gerando…':result?'Gerar novo link do clube':'Compartilhar clube com cliente',issue,{className:'crmPrimary',disabled:busy}),err(error),result&&h(LinkActions,{result,type:'clube'}))
 }
 function Rules({data,reload}){
  const [draft,set]=useState(()=>structuredClone(data.badges)),[version,setVersion]=useState(data.version),[busy,wait]=useState(false),[error,fail]=useState(''),[saved,notify]=useState(false)
  const change=(id,key,value)=>{notify(false);set(old=>old.map(x=>x.id===id?{...x,[key]:value}:x))}
  async function save(){wait(true);fail('');try{await call({kind:'saveBadges',badges:draft,version});setVersion(v=>v+1);notify(true);await reload()}catch(e){fail(e.message)}finally{wait(false)}}
  return h('div',{className:'crmcard'},h('h2',null,'Configurar emblemas'),h('p',{className:'crmmuted'},'A meta é calculada apenas sobre pedidos concluídos. Benefícios são textos para a loja cumprir; não geram cupons ou descontos automáticos.'),...draft.map(b=>h('div',{className:'crmcard',key:b.id},h('div',{className:'crmfields'},h('label',null,'Nome',h('input',{value:b.name,maxLength:80,onChange:e=>change(b.id,'name',e.target.value)})),h('label',null,'Emblema',h('select',{value:b.icon,onChange:e=>change(b.id,'icon',e.target.value)},...icons.map(x=>h('option',{key:x,value:x},x)))),h('label',null,'Desbloqueio por',h('select',{value:b.metric,onChange:e=>{change(b.id,'metric',e.target.value);change(b.id,'threshold',e.target.value==='spend'?10000:1)}},h('option',{value:'orders'},'Pedidos concluídos'),h('option',{value:'spend'},'Valor em produtos'))),h('label',null,b.metric==='spend'?'Meta (R$)':'Quantidade de pedidos',h('input',{type:'number',min:b.metric==='spend'?0.01:1,step:b.metric==='spend'?0.01:1,value:b.metric==='spend'?b.threshold/100:b.threshold,onChange:e=>change(b.id,'threshold',Math.round(Number(e.target.value)*(b.metric==='spend'?100:1)))})),h('label',null,'Benefício ou recompensa (opcional)',h('input',{value:b.benefit,maxLength:180,onChange:e=>change(b.id,'benefit',e.target.value)})),h('label',null,'Situação',h('select',{value:b.active?'on':'off',onChange:e=>change(b.id,'active',e.target.value==='on')},h('option',{value:'on'},'Ativo'),h('option',{value:'off'},'Desativado')))),button('Remover emblema',()=>{if(confirm('Remover este emblema para todos os clientes?'))set(old=>old.filter(x=>x.id!==b.id))}))),err(error),saved&&h('p',{className:'crmstatus',role:'status'},'Regras salvas.'),h('div',{className:'crmrow'},button('Adicionar emblema',()=>set(old=>[...old,{id:crypto.randomUUID(),name:'Novo emblema',icon:'🏆',metric:'orders',threshold:1,benefit:'',active:true}]),{disabled:draft.length>=30||busy}),button(busy?'Salvando…':'Salvar regras',save,{className:'crmPrimary',disabled:busy})))
 }
 function Panel({Legacy,legacyProps,onNewOrder}){
  const {data,error,loading,reload}=useList(),[mode,setMode]=useState('clientes'),[q,search]=useState(''),[selected,select]=useState(''),[form,setForm]=useState(null)
  const rows=(data?.customers||[]).filter(c=>norm([c.nome,c.whatsapp,c.email,c.bairro].join(' ')).includes(norm(q.trim()))),active=data?.customers?.find(c=>c.key===selected)
  return wrap(h('div',{className:'crmnav'},...['clientes','emblemas','campanhas'].map((m,i)=>button(['Clientes','Clube e emblemas','Campanhas e contas'][i],()=>setMode(m),{key:m,'aria-pressed':mode===m}))),mode==='campanhas'?h(Legacy,legacyProps):h(React.Fragment,null,err(error),error&&button('Tentar novamente',reload),loading&&!data&&h('p',{role:'status'},'Carregando clientes…'),mode==='emblemas'&&data&&h(Rules,{data,reload,key:'rules'}),mode==='clientes'&&data&&h(React.Fragment,null,h('div',{className:'crmcard'},h('div',{className:'crmrow',style:{justifyContent:'space-between'}},h('div',null,h('h2',null,'Clientes Hokage'),h('p',{className:'crmmuted'},data.customers.length+' clientes • cadastros manuais e contas do cardápio')),button('+ Cadastrar cliente',()=>setForm({}),{className:'crmPrimary'})),h('input',{type:'search',placeholder:'Buscar nome, WhatsApp, e-mail ou bairro',value:q,onChange:e=>search(e.target.value)}),!rows.length&&h('p',null,'Nenhum cliente encontrado.'),...rows.map(c=>button(h(React.Fragment,null,h('span',null,h('strong',null,c.nome),h('small',{style:{display:'block',fontWeight:'normal'}},c.whatsapp+' · '+(c.source==='manual'?'Cadastro manual':'Conta do cardápio'))),h('small',null,c.club.orders+' pedidos')),()=>{select(c.key);setForm(null)},{key:c.key,className:'crmcustomer','aria-pressed':selected===c.key}))),
  form&&h(CustomerForm,{customer:form.id?form:null,key:form.id||'new',onCancel:()=>setForm(null),onSaved:c=>{setForm(null);select('manual:'+c.id);reload()}}),
  active&&!form&&h('section',{className:'crmcard'},h('h2',null,active.nome),h('p',null,active.whatsapp,active.email?' · '+active.email:''),h('p',null,[active.rua,active.numero,active.complemento,active.bairro,active.cidade,active.uf,active.cep].filter(Boolean).join(' · ')||'Endereço ainda não preenchido'),h('div',{className:'crmrow'},active.source==='manual'&&button('Editar cadastro',()=>setForm(active)),button('Novo pedido para este cliente',()=>onNewOrder?.(active.key),{className:'crmPrimary'})),h('h3',{style:{marginTop:18}},'Clube de recompensas'),h(Club,{club:active.club}),h(ShareClub,{customer:active,key:active.key})))))
 }
 function OrderTools({order,role,onRefresh}){
  const [result,set]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false),[list,setList]=useState(null),[selected,select]=useState('')
  if(!['proprietário','gerente','atendimento'].includes(role))return null
  async function run(body,cb){fail('');wait(true);try{const r=await call(body);cb?.(r)}catch(e){fail(e.message)}finally{wait(false)}}
  return wrap(h('section',{className:'crmcard'},h('h3',null,'Acompanhamento do cliente'),h('p',{className:'crmmuted'},'Gerar um novo link invalida o anterior. O link expira em 48 horas.'),h('div',{className:'crmrow'},button(result?'Gerar novo link':'Gerar link de rastreio',()=>run({kind:'trackingIssue',order:order.id},set),{className:'crmPrimary',disabled:busy}),roles.includes(role)&&!list&&button('Vincular a cliente',()=>run({kind:'list'},setList),{disabled:busy})),err(error),
   list&&h('div',{className:'crmtoken'},h('label',null,'Cliente',h('select',{value:selected,onChange:e=>select(e.target.value)},h('option',{value:''},'Selecione um cliente'),...list.customers.map(c=>h('option',{key:c.key,value:c.key},c.nome+' · '+c.whatsapp)))),h('div',{className:'crmrow'},button('Vincular pedido',()=>{if(confirm('Confirma que este pedido pertence ao cliente selecionado?'))run({kind:'attach',order:order.id,customer:selected},()=>{setList(null);onRefresh?.()})},{disabled:busy||!selected}),button('Cancelar',()=>setList(null)))),
   result&&h(React.Fragment,null,h(LinkActions,{result,type:'rastreio',id:order.id}),button('Revogar link',()=>{if(confirm('Invalidar o link compartilhado?'))run({kind:'trackingRevoke',order:order.id},()=>set(null))},{disabled:busy}))))
 }
 function ManualOrder({Form,initial,onDone}){
  const {data,error,loading,reload}=useList(),[selected,setSelected]=useState(initial||''),[form,setForm]=useState(null),[quote,setQuote]=useState(null),[busy,wait]=useState(false),[problem,fail]=useState(''),key=useRef(crypto.randomUUID()),locked=useRef(false)
  const customer=data?.customers?.find(c=>c.key===selected)
  async function start(){if(!customer)return;fail('');wait(true);try{if(!['rua','numero','bairro','cidade','uf','cep'].every(k=>customer[k]))throw Error('Complete o endereço do cliente na área Clientes.');const r=await call({kind:'quote'});setQuote(r.quote);setForm({destination:{name:customer.nome,street:[customer.rua,customer.numero,customer.complemento].filter(Boolean).join(', '),district:customer.bairro+' · '+customer.cidade+' / '+customer.uf+' · CEP '+customer.cep,phone:customer.whatsapp},quote:r.quote,production:r.production});}catch(e){fail(e.message)}finally{wait(false)}}
  async function submit(basket){if(locked.current)return;locked.current=true;wait(true);fail('');try{const r=await call({kind:'create',customer:selected,key:key.current,quote,basket});onDone(r.id)}catch(e){fail(e.message)}finally{locked.current=false;wait(false)}}
  return wrap(h('section',{className:'crmcard'},h('h2',null,'Pedido manual'),h('p',null,'Escolha o cliente e monte o pedido com o cardápio atual. O pedido entra no quadro para aceite e preparo.'),err(error||problem),loading&&!data&&h('p',null,'Carregando clientes…'),error&&button('Atualizar',reload),!form&&data&&h('div',null,h('label',null,'Cliente cadastrado',h('select',{value:selected,onChange:e=>setSelected(e.target.value)},h('option',{value:''},'Selecione'),...data.customers.map(c=>h('option',{key:c.key,value:c.key},c.nome+' · '+c.whatsapp)))),!data.customers.length&&h('p',null,'Cadastre um cliente na área Clientes primeiro.'),customer&&h('p',null,[customer.rua,customer.numero,customer.bairro,customer.cidade].filter(Boolean).join(' · ')),button(busy?'Consultando…':'Montar pedido',start,{disabled:busy||!selected,className:'crmPrimary'})),form&&h('div',null,h('p',{className:'crmmuted'},'Pedido de '+customer.nome+' • endereço cadastrado'),button('Trocar cliente',()=>{if(confirm('Trocar o cliente descartará os copos montados. Continuar?')){setForm(null);key.current=crypto.randomUUID()}},{disabled:busy}),h(Form,{manual:form,busy,submit}))))
 }
 function SelfClub(){
  const [data,set]=useState(null),[error,fail]=useState(''),[open,show]=useState(false)
  useEffect(()=>{if(!open)return;let active=true;const refresh=()=>call({kind:'self'}).then(r=>{if(active){set(r.club);fail('')}}).catch(e=>{if(active)fail(e.message)});refresh();const t=setInterval(refresh,30000);return()=>{active=false;clearInterval(t)}},[open])
  return wrap(h('details',{className:'crmcard',style:{maxWidth:900,margin:'12px auto'},open,onToggle:e=>show(e.currentTarget.open)},h('summary',{style:{fontWeight:800,cursor:'pointer'}},'🏆 Meu clube de recompensas'),open&&h(React.Fragment,null,err(error),data?h(Club,{club:data}):!error&&h('p',null,'Carregando conquistas…'))))
 }
 function PublicPage({type}){
  const [data,set]=useState(null),[error,fail]=useState(''),[loading,wait]=useState(true)
  useEffect(()=>{const token=location.hash.slice(1);let alive=true,inFlight=false
   async function refresh(){if(inFlight)return;inFlight=true;try{const r=await call({kind:type==='clube'?'clubPublic':'track',token});if(alive){set(r);fail('')}}catch(e){if(alive){set(null);fail(e.message)}}finally{inFlight=false;if(alive)wait(false)}}
   refresh();const t=setInterval(refresh,type==='clube'?30000:10000);return()=>{alive=false;clearInterval(t)}},[type])
  const stages=data?.delivery==='pickup'?['Pedido recebido','Em preparo','Pronto para retirada',null,'Retirado']:['Pedido recebido','Em preparo','Pronto para entrega','Saiu para entrega','Entregue']
  return wrap(h('main',{className:'crmpublic'},h('div',{className:'crmhero'},h('img',{src:'./public/logo-hokage.webp',alt:'Açaí da Hokage'}),h('h1',null,type==='clube'?'Clube de Recompensas':'Acompanhe seu pedido')),loading&&h('p',{role:'status'},'Consultando…'),err(error),data&&type==='clube'&&h('section',{className:'crmcard'},h('h2',null,'Suas conquistas'),h(Club,{club:data.club}),h('p',{className:'crmmuted'},'Este link privado expira. Peça um novo à loja quando precisar.')),data&&type==='rastreio'&&h('section',{className:'crmcard'},h('p',{className:'crmmuted'},'Pedido #'+data.id),h('h2',{role:'status'},data.status),data.stage!==5&&h('ol',{className:'crmtimeline'},...stages.map((s,i)=>s&&h('li',{key:i,className:i===data.stage?'current':i<data.stage?'done':''},h('span',{'aria-hidden':'true'},i<data.stage?'✓':i===data.stage?'●':'○'),s))),data.stage===3&&(data.location?h('div',{className:'crmcard'},h('h3',null,'Última localização do entregador'),h('p',null,'Atualizada em '+new Date(data.location.updated).toLocaleTimeString('pt-BR')),h('a',{className:'crmButton',target:'_blank',rel:'noopener noreferrer',href:'https://www.google.com/maps?q='+data.location.latitude+','+data.location.longitude},'Ver localização no mapa')):h('p',{className:'crmmuted'},data.delivery==='ifood'?'Entrega acompanhada pelo iFood.':'Aguardando uma localização recente do entregador.')),h('p',{className:'crmmuted'},'Atualiza automaticamente. Última mudança: '+new Date(data.updated).toLocaleString('pt-BR'))),h('a',{className:'crmButton',href:location.pathname+'?cardapio'},'Abrir cardápio')))
 }
 return {Panel,OrderTools,ManualOrder,SelfClub,PublicPage}
}

