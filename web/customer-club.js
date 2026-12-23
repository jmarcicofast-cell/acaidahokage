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
 const trackStyle=h('style',null,`
 body:has(.hk-track){background:#f6f3f8!important;background-image:none!important;min-height:100vh}
 body:has(.hk-track):before,body:has(.hk-track):after{display:none!important}
 .hk-track{--tr-ink:#251b35;--tr-muted:#665e72;--tr-purple:#512386;--tr-line:#e8e2ed;--tr-orange:#ffb34d;color:var(--tr-ink);font-family:Nunito,system-ui,sans-serif;min-height:100vh;text-align:left;background:radial-gradient(ellipse at 50% 0%,#ede4f5 0%,#f6f3f8 420px);}
 .hk-track *{box-sizing:border-box}
 .hk-track h1,.hk-track h2,.hk-track h3{font-family:inherit;letter-spacing:-.025em;text-transform:none;color:inherit;font-weight:850;line-height:1.15;margin:0}
 .hk-track p{margin:0;line-height:1.5}
 .hk-track-bar{border-bottom:1px solid var(--tr-line);background:#fff}
 .hk-track-bar-inner{max-width:960px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 22px}
 .hk-track-brand{display:flex;align-items:center;gap:11px;color:var(--tr-ink);font-weight:850;font-size:16px;min-width:0}
 .hk-track-brand img{width:67px;height:57px;object-fit:contain;display:block}
 .hk-track-id{flex:none;border:1px solid #ded4e8;border-radius:12px;background:#f9f6fc;padding:8px 12px;font-size:14px;font-weight:850;color:#512386;font-variant-numeric:tabular-nums}
 .hk-track-main{width:100%;max-width:960px;margin:auto;padding:26px 22px 38px}
 .hk-track-intro{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 15px}
 .hk-track-intro h1{font-size:clamp(21px,3vw,30px)}
 .hk-track-mode{display:inline-flex;white-space:nowrap;gap:6px;align-items:center;font-weight:800;font-size:13px;color:#512386;background:#fff;border:1px solid #e2d8ec;padding:8px 12px;border-radius:100px}
 .hk-track-status{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:22px;border-radius:24px;background:linear-gradient(120deg,#3a1c65,#68329b);color:white;padding:clamp(23px,4vw,37px);box-shadow:0 12px 30px #51238624}
 .hk-track-status::after{content:"";width:300px;height:300px;border-radius:50%;border:45px solid #ffffff0b;position:absolute;right:-94px;top:-97px;z-index:-1}
 .hk-track-status.is-ready{background:linear-gradient(120deg,#28164c,#512386)}
 .hk-track-status.is-closed{background:linear-gradient(120deg,#472436,#754259)}
 .hk-track-status.is-complete{background:linear-gradient(120deg,#184c40,#246c55)}
 .hk-track-status h2{font-size:clamp(28px,5vw,44px);font-weight:900;max-width:580px;color:white}
 .hk-track-status p{margin-top:10px;font-size:clamp(15px,2vw,17px);color:#f5eefe;max-width:570px}
 .hk-track-eyebrow{display:flex;align-items:center;gap:7px;margin-bottom:12px;color:#ffd092;font-weight:850;font-size:12px;letter-spacing:.07em;text-transform:uppercase}
 .hk-track-status.is-complete .hk-track-eyebrow{color:#b9f5d7}
 .hk-track-status.is-closed .hk-track-eyebrow{color:#ffd1d7}
 .hk-track-status-symbol{width:83px;height:83px;flex:0 0 83px;display:grid;place-items:center;border-radius:27px;background:#ffffff1a;border:1px solid #ffffff30;font:900 46px/1 system-ui,sans-serif;color:#ffce87}
 .hk-track-status.is-ready .hk-track-status-symbol{background:#ffb34d;color:#38214c;border-color:#ffb34d}
 .hk-track-status.is-complete .hk-track-status-symbol{background:#d6ffe7;color:#17563e;border-color:#d6ffe7}
 .hk-track-progress{display:flex;gap:6px;align-items:center;margin-top:21px}
 .hk-track-progress span{height:5px;flex:1;max-width:62px;border-radius:5px;background:#ffffff25}
 .hk-track-progress span.done{background:#ffc978}
 .hk-track-status.is-complete .hk-track-progress span.done{background:#b9f5d7}
 .hk-track-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);grid-template-areas:"timeline details";gap:16px;align-items:start;margin-top:17px}
 .hk-track-card{min-width:0;background:#fff;border:1px solid var(--tr-line);border-radius:19px;padding:23px;box-shadow:0 5px 18px #35204706}
 .hk-track-card h2{font-size:20px;margin-bottom:18px}
 .hk-track-timeline{grid-area:timeline}
 .hk-track-steps{list-style:none;margin:0;padding:0;display:grid;gap:0}
 .hk-track-step{display:grid;grid-template-columns:37px minmax(0,1fr);gap:12px;position:relative;min-height:69px;align-items:start;padding:0 0 15px}
 .hk-track-step:not(:last-child)::before{content:"";position:absolute;left:17px;top:35px;bottom:0;width:2px;background:#e6deed}
 .hk-track-step.complete:not(:last-child)::before{background:#b9ddca}
 .hk-track-step:last-child{padding-bottom:0;min-height:0}
 .hk-track-step-marker{position:relative;z-index:1;width:36px;height:36px;border:2px solid #e2dbe9;border-radius:50%;display:grid;place-items:center;background:#f5f2f8;color:#81758e;font-weight:850;font-size:14px}
 .hk-track-step.complete .hk-track-step-marker{background:#e4f5ea;color:#1c7047;border-color:#c4e7d2;font-size:20px}
 .hk-track-step.current .hk-track-step-marker{background:#512386;color:#fff;border-color:#512386;box-shadow:0 0 0 4px #ede3f6}
 .hk-track-step-content{padding:5px 8px 9px;min-width:0}
 .hk-track-step-content strong{display:block;font-size:15px;font-weight:850;color:#6f667d;line-height:1.35}
 .hk-track-step.complete strong{color:#2b4236}
 .hk-track-step.current .hk-track-step-content{background:#f2eaf9;border-radius:10px;padding:8px 10px;margin-top:-3px}
 .hk-track-step.current strong{color:#512386}
 .hk-track-step-content p{font-size:13px;color:var(--tr-muted);margin-top:4px;line-height:1.4}
 .hk-track-step.future .hk-track-step-content p{color:#81768c}
 .hk-track-now{font-weight:850;color:#512386;font-size:11px;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:3px}
 .hk-track-details{grid-area:details}
 .hk-track-details h2{margin-bottom:12px}
 .hk-track-detail-label{display:flex;align-items:center;gap:8px;color:#512386;font-weight:850;font-size:13px;margin-bottom:8px}
 .hk-track-address{font-size:17px;font-weight:850;line-height:1.42;margin:0 0 4px}
 .hk-track-detail-text{color:var(--tr-muted);font-size:14px;line-height:1.5}
 .hk-track-help{padding:12px 14px;background:#fff5e6;border-radius:12px;color:#563816;font-size:14px;margin-top:15px;line-height:1.45}
 .hk-track-actions{display:grid;gap:9px;margin-top:16px}
 .hk-track .hk-track-button{appearance:none;display:flex;justify-content:center;align-items:center;gap:8px;border:1px solid #dcd1e7;border-radius:12px;background:white;color:#512386;padding:12px 14px;font:850 14px/1.2 Nunito,system-ui,sans-serif;text-decoration:none;text-align:center;min-height:46px;cursor:pointer;box-shadow:none}
 .hk-track .hk-track-button.primary-track{background:#512386;color:white;border:1px solid #512386}
 .hk-track .hk-track-button:hover{background:#f2eaf9}
 .hk-track .hk-track-button.primary-track:hover{background:#3d1c66}
 .hk-track .hk-track-button:disabled{opacity:.55;cursor:wait}
 .hk-track .hk-track-button:focus-visible{outline:3px solid #ffae4b;outline-offset:3px}
 .hk-track-update{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:18px 0 0;color:var(--tr-muted);font-size:13px}
 .hk-track-update>div{display:grid;gap:4px}
 .hk-track-live{font-weight:800;color:#346b4a;display:flex;align-items:center;gap:7px}
 .hk-track-live::before{content:"";width:8px;height:8px;border-radius:50%;background:#37a169;box-shadow:0 0 0 3px #d9f0e3}
 .hk-track-update-actions{display:flex;gap:9px;flex-wrap:wrap}
 .hk-track-empty{background:#fff;border:1px solid var(--tr-line);border-radius:18px;padding:25px;min-height:150px}
 .hk-track-empty h2{font-size:22px;margin-bottom:8px}
 .hk-track-empty p{color:var(--tr-muted)}
 .hk-track-empty .hk-track-actions{display:flex;flex-wrap:wrap}
 @media(max-width:650px){
  .hk-track-bar-inner{padding:8px 15px}.hk-track-brand{font-size:14px;gap:7px}.hk-track-brand img{width:54px;height:49px}
  .hk-track-main{padding:19px 14px 28px}.hk-track-intro{gap:7px}.hk-track-intro h1{font-size:21px}.hk-track-mode{font-size:12px;padding:7px 10px}
  .hk-track-status{padding:23px 20px;gap:10px;border-radius:19px}.hk-track-status h2{font-size:clamp(26px,7.3vw,34px)}
  .hk-track-status-symbol{width:49px;height:49px;flex-basis:49px;font-size:29px;border-radius:15px}
  .hk-track-grid{grid-template-columns:1fr;grid-template-areas:"details" "timeline";gap:12px;margin-top:13px}
  .hk-track-card{padding:19px;border-radius:17px}.hk-track-update{gap:13px}.hk-track-update-actions{width:100%}.hk-track-update-actions>*{flex:1}
 }
 @media(max-width:355px){.hk-track-brand span{display:none}.hk-track-intro{align-items:flex-start}.hk-track-intro h1{font-size:19px}.hk-track-status-symbol{display:none}}
 `)
 const pickupAddress='Rua Jabaíra, 342, casa A – Oswaldo Cruz, Rio de Janeiro – RJ, CEP 21340-400'
 const pickupMap='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(pickupAddress+', Brasil')
 function trackingView(data){
  const pickup=data.delivery==='pickup',ifood=data.delivery==='ifood',stage=Number(data.stage)
  const accepted=stage>0&&stage<5||stage===0&&data.status==='Aceito pela loja'
  const rejected=stage===5&&data.status==='Recusado'
  const closed=stage===5,complete=stage===4,ready=stage===2
  const steps=[
   ['Pedido recebido','Seu pedido chegou à loja.'],
   ['Confirmação da loja',accepted?'Pedido aceito pela loja.':'A loja analisa o seu pedido.'],
   ['Em preparo','Estamos montando seu pedido.'],
   [pickup?'Pronto para retirada':'Pronto para entrega',pickup?'Seu pedido está pronto na loja.':'Seu pedido está pronto para sair.'],
   ...(!pickup?[['Saiu para entrega','Seu pedido está a caminho.']]:[]),
   [pickup?'Retirado':'Entregue',pickup?'Retirada concluída.':'Entrega concluída.']
  ]
  const index=stage===0?1:stage===1?2:stage===2?3:stage===3&&!pickup?4:stage===4?steps.length-1:-1
  let title,description,symbol='…'
  if(closed){title=rejected?'Pedido recusado':'Pedido cancelado';description='Este pedido não seguirá para preparo ou entrega. Se precisar de esclarecimentos, entre em contato com a loja.';symbol='×'}
  else if(complete){title=pickup?'Pedido retirado!':'Pedido entregue!';description='Obrigado por escolher o Açaí da Hokage. Aproveite seu pedido!';symbol='✓'}
  else if(ready){title=pickup?'Pronto para retirada!':'Seu pedido está pronto!';description=pickup?'Pode vir buscar seu açaí! Confira o endereço da loja abaixo.':'Seu açaí está pronto. Aguarde a saída para entrega.';symbol='✓'}
  else if(stage===3){title='Seu pedido está a caminho!';description=ifood?'Acompanhe a entrega também pelo aplicativo do iFood.':'Aguarde no endereço informado no pedido.';symbol='→'}
  else if(stage===1){title='Estamos preparando seu pedido';description=pickup?'Aguarde a confirmação de que está pronto antes de ir à loja.':'Seu açaí está sendo preparado com carinho.';symbol='…'}
  else if(stage===0&&accepted){title='Pedido aceito!';description='A loja confirmou seu pedido. O próximo passo é o preparo.';symbol='✓'}
  else if(stage===0){title='Pedido recebido!';description='Enviamos seu pedido à loja. Aguarde a confirmação do aceite.';symbol='…'}
  else {title='Pedido em atualização';description='Aguarde uma nova atualização da loja.'}
  return {pickup,ifood,stage,accepted,closed,complete,ready,steps,index,title,description,symbol}
 }
 function trackTime(value){
  const date=new Date(value)
  return value!=null&&Number.isFinite(date.getTime())?date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):null
 }
 function TrackingPage(){
  const [data,set]=useState(null),[error,fail]=useState(''),[loading,wait]=useState(true),[refreshing,busy]=useState(false)
  const refreshRef=useRef(()=>{})
  useEffect(()=>{
   let alive=true,inFlight=false
   const token=location.hash.slice(1)
   async function refresh(){
    if(inFlight||!alive)return
    if(!/^[0-9a-f]{64}$/.test(token)){fail('Link inválido ou expirado.');set(null);wait(false);return}
    inFlight=true;busy(true)
    try{const r=await call({kind:'track',token});if(alive){set(r);fail('')}}
    catch(e){if(alive){set(null);fail(e.message)}}
    finally{inFlight=false;if(alive){wait(false);busy(false)}}
   }
   refreshRef.current=refresh;refresh()
   const t=setInterval(refresh,10000)
   const resume=()=>{if(!document.hidden)refresh()}
   window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume)
   return()=>{alive=false;clearInterval(t);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);refreshRef.current=()=>{}}
  },[])
  const v=data?trackingView(data):null
  const menu=location.pathname+'?cardapio'
  const link=(text,href,primary=false,external=false)=>h('a',{className:'hk-track-button'+(primary?' primary-track':''),href,...(external?{target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'}:{})},text)
  const refreshButton=()=>h('button',{type:'button',className:'hk-track-button',onClick:()=>refreshRef.current(),disabled:refreshing},refreshing?'Atualizando…':'↻ Atualizar')
  const mapLocation=data?.location
  const freshGPS=!!(mapLocation&&Number.isFinite(mapLocation.latitude)&&Number.isFinite(mapLocation.longitude)&&Math.abs(mapLocation.latitude)<=90&&Math.abs(mapLocation.longitude)<=180&&trackTime(mapLocation.updated)&&Date.now()-new Date(mapLocation.updated).getTime()<120000)
  return h('div',{className:'hk-track'},trackStyle,
   h('header',{className:'hk-track-bar'},h('div',{className:'hk-track-bar-inner'},h('div',{className:'hk-track-brand'},h('img',{src:'./public/logo-hokage.webp',alt:'',width:67,height:57}),h('span',null,'Açaí da Hokage')),data&&h('span',{className:'hk-track-id'},'Pedido #'+data.id))),
   h('main',{className:'hk-track-main'},
    h('div',{className:'hk-track-intro'},h('h1',null,'Acompanhe seu pedido'),v&&h('span',{className:'hk-track-mode'},v.pickup?'Retirada na loja':v.ifood?'Entrega iFood':'Delivery')),
    loading&&h('section',{className:'hk-track-empty',role:'status'},h('h2',null,'Buscando seu pedido…'),h('p',null,'Aguarde enquanto consultamos o status.')),
    error&&h('section',{className:'hk-track-empty',role:'alert'},h('h2',null,error.toLowerCase().includes('expirado')?'Link indisponível':'Não foi possível carregar'),h('p',null,error.toLowerCase().includes('expirado')?'Peça à loja um novo link de acompanhamento.':error),h('div',{className:'hk-track-actions'},refreshButton(),link('Abrir cardápio',menu))),
    v&&h(React.Fragment,null,
     h('section',{className:'hk-track-status'+(v.closed?' is-closed':v.complete?' is-complete':v.ready?' is-ready':''),'aria-live':'polite','aria-atomic':true},
      h('div',null,h('div',{className:'hk-track-eyebrow'},v.closed?'Pedido encerrado':v.complete?'Finalizado':'Status do pedido'),h('h2',null,v.title),h('p',null,v.description),!v.closed&&v.index>=0&&h('div',{className:'hk-track-progress','aria-hidden':true},...v.steps.map((_,i)=>h('span',{key:i,className:i<=v.index?'done':''})))),
      h('div',{className:'hk-track-status-symbol','aria-hidden':true},v.symbol)),
     !v.closed&&h('div',{className:'hk-track-grid'},
      h('section',{className:'hk-track-card hk-track-timeline','aria-label':'Etapas do pedido'},h('h2',null,'Etapas do pedido'),h('ol',{className:'hk-track-steps'},...v.steps.map(([name,detail],i)=>{
       const done=i<v.index||v.complete&&i===v.index,current=!done&&i===v.index
       return h('li',{key:i,className:'hk-track-step '+(done?'complete':current?'current':'future'),...(current?{'aria-current':'step'}:{})},
        h('span',{className:'hk-track-step-marker','aria-hidden':true},done||current&&i===1&&v.accepted?'✓':current?'●':i+1),
        h('div',{className:'hk-track-step-content'},current&&h('span',{className:'hk-track-now'},'Agora'),h('strong',null,name),(done||current)&&h('p',null,detail)))
      }))),
      h('section',{className:'hk-track-card hk-track-details'},
       h('h2',null,v.complete?'Tudo certo!':v.pickup?'Onde retirar':v.stage===3?'Acompanhe a entrega':'Informações da entrega'),
       v.complete?h(React.Fragment,null,h('p',{className:'hk-track-detail-text'},'Esperamos te ver novamente!'),h('div',{className:'hk-track-actions'},link('Fazer novo pedido',menu,true))):
       v.pickup?h(React.Fragment,null,h('div',{className:'hk-track-detail-label'},'Açaí da Hokage'),h('p',{className:'hk-track-address'},'Rua Jabaíra, 342 – casa A'),h('p',{className:'hk-track-detail-text'},'Oswaldo Cruz · Rio de Janeiro/RJ'),h('p',{className:'hk-track-detail-text'},'CEP 21340-400'),
        h('div',{className:'hk-track-help'},v.ready?'Informe o número do pedido #'+data.id+' ao chegar à loja.':'Aguarde o status “Pronto para retirada” antes de sair.'),h('div',{className:'hk-track-actions'},link('Como chegar à loja ↗',pickupMap,true,true))):
       v.ifood?h('p',{className:'hk-track-detail-text'},'O acompanhamento da entrega é feito pelo aplicativo do iFood.'):
       v.stage===3?h(React.Fragment,null,h('p',{className:'hk-track-detail-text'},freshGPS?'Última localização recebida do entregador: '+trackTime(mapLocation.updated)+'.':'A localização ainda não está disponível. Aguarde uma nova atualização.'),freshGPS&&h('div',{className:'hk-track-actions'},link('Ver entregador no mapa ↗','https://www.google.com/maps/search/?api=1&query='+mapLocation.latitude+','+mapLocation.longitude,true,true))):
       h('p',{className:'hk-track-detail-text'},'Quando o pedido sair para entrega, você poderá acompanhar o status e a localização do entregador, quando disponível.'))),
     h('footer',{className:'hk-track-update'},h('div',null,h('span',{className:'hk-track-live'},'Atualiza automaticamente'),trackTime(data.updated)&&h('span',null,'Última mudança: '+trackTime(data.updated))),h('div',{className:'hk-track-update-actions'},refreshButton(),link('Voltar ao cardápio',menu))))))
 }
 function LegacyPublicPage({type}){
  const [data,set]=useState(null),[error,fail]=useState(''),[loading,wait]=useState(true)
  useEffect(()=>{const token=location.hash.slice(1);let alive=true,inFlight=false
   async function refresh(){if(inFlight)return;inFlight=true;try{const r=await call({kind:type==='clube'?'clubPublic':'track',token});if(alive){set(r);fail('')}}catch(e){if(alive){set(null);fail(e.message)}}finally{inFlight=false;if(alive)wait(false)}}
   refresh();const t=setInterval(refresh,type==='clube'?30000:10000);return()=>{alive=false;clearInterval(t)}},[type])
  const stages=data?.delivery==='pickup'?['Pedido recebido','Em preparo','Pronto para retirada',null,'Retirado']:['Pedido recebido','Em preparo','Pronto para entrega','Saiu para entrega','Entregue']
  return wrap(h('main',{className:'crmpublic'},h('div',{className:'crmhero'},h('img',{src:'./public/logo-hokage.webp',alt:'Açaí da Hokage'}),h('h1',null,type==='clube'?'Clube de Recompensas':'Acompanhe seu pedido')),loading&&h('p',{role:'status'},'Consultando…'),err(error),data&&type==='clube'&&h('section',{className:'crmcard'},h('h2',null,'Suas conquistas'),h(Club,{club:data.club}),h('p',{className:'crmmuted'},'Este link privado expira. Peça um novo à loja quando precisar.')),data&&type==='rastreio'&&h('section',{className:'crmcard'},h('p',{className:'crmmuted'},'Pedido #'+data.id),h('h2',{role:'status'},data.status),data.stage!==5&&h('ol',{className:'crmtimeline'},...stages.map((s,i)=>s&&h('li',{key:i,className:i===data.stage?'current':i<data.stage?'done':''},h('span',{'aria-hidden':'true'},i<data.stage?'✓':i===data.stage?'●':'○'),s))),data.stage===3&&(data.location?h('div',{className:'crmcard'},h('h3',null,'Última localização do entregador'),h('p',null,'Atualizada em '+new Date(data.location.updated).toLocaleTimeString('pt-BR')),h('a',{className:'crmButton',target:'_blank',rel:'noopener noreferrer',href:'https://www.google.com/maps?q='+data.location.latitude+','+data.location.longitude},'Ver localização no mapa')):h('p',{className:'crmmuted'},data.delivery==='ifood'?'Entrega acompanhada pelo iFood.':'Aguardando uma localização recente do entregador.')),h('p',{className:'crmmuted'},'Atualiza automaticamente. Última mudança: '+new Date(data.updated).toLocaleString('pt-BR'))),h('a',{className:'crmButton',href:location.pathname+'?cardapio'},'Abrir cardápio')))
 }
 function PublicPage({type}){
  return type==='rastreio'?h(TrackingPage):h(LegacyPublicPage,{type})
 }
 return {Panel,OrderTools,ManualOrder,SelfClub,PublicPage}
}

