// Shared by the public staff panel and the server. IDs depend only on the order snapshot, not today's menu.
const clean=v=>typeof v==='string'?v.trim():''
const norm=v=>clean(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const row=(id,title,detail='')=>({id,title,detail})
const optionParts=label=>{const at=label.indexOf(' · ');return at<0?['',label]:[label.slice(0,at),label.slice(at+3)]}
export function assemblyPlan(order,baseCatalog=[],place={},payments=['Pix','Cartão','Dinheiro']){
 const groups=[],spoons={yes:0,no:0,unknown:0},napkins={yes:0,no:0,unknown:0},fini=[]
 let cupNumber=0
 for(const [i,qty] of (order.q??[]).entries()){
  if(!Number.isSafeInteger(qty)||qty<1)continue
  const product=order.catalog?.[i]??baseCatalog[i]??{}
  for(let k=0;k<qty;k++){
   const prefix='c'+i+'-'+k
   const cup=order.cups?.[i]?.[k]??{}
   const snapshot=order.prepRecipe?.[i]?.[k]??{}
   const labels=(Array.isArray(cup.labels)?cup.labels:[]).filter(x=>typeof x==='string')
   const named=labels.find(x=>x.startsWith('Nome no copo: '))
   const identity=named?named.slice('Nome no copo: '.length):''
   const name=clean(product.name)||'Produto '+(i+1)
   const size=clean(snapshot.size)||(!identity.includes(' · ')?clean(product.size):'')
   const title=name+(size?' · '+size:'')
   const recipe=Array.isArray(snapshot.items)?snapshot.items.filter(x=>typeof x==='string'):[] 
   const list=[row(prefix+'-product',title,recipe.length?'Conferir sabor e tamanho.':clean(product.desc)||'Confira a receita padrão do produto.') ]
   recipe.forEach((ingredient,j)=>list.push(row(prefix+'-recipe-'+j,ingredient,'Ficha técnica do copo')))
   if(named)list.push(row(prefix+'-name','Identificar copo',identity))
   let disposable='',spoon='',napkin=''
   let optionIndex=0
   labels.forEach((label,j)=>{
    if(label.startsWith('Nome no copo: '))return
    const [group,value]=optionParts(label)
    const opt=snapshot.options?.[optionIndex++]
    list.push(row(prefix+'-choice-'+j,group?group+': '+value:value,opt?.label===label&&opt.portion?opt.portion:'Escolha do cliente'))
    if(/descartave|colher|guardanapo/.test(norm(group))){
     const answer=/^(nao|sem|dispenso|nenhum)\b/.test(norm(value))?'no':/^(sim|com|incluir|quero|[1-9]\d*)\b/.test(norm(value))?'yes':''
     if(/colher/.test(norm(group)))spoon=answer
     if(/guardanapo/.test(norm(group)))napkin=answer
     if(/descartave/.test(norm(group)))disposable=answer
    }
    if(/\bfini\b/.test(norm(group+' '+value))&&!/^(nao|sem|dispenso|nenhum)\b/.test(norm(value)))fini.push('Copo '+(cupNumber+1)+': '+(/\bfini\b/.test(norm(value))?value:group+' · '+value))
   })
   spoons[spoon||disposable||'unknown']++
   napkins[napkin||disposable||'unknown']++
   list.push(row(prefix+'-lid','Fechar e conferir o copo','Tampa bem ajustada, sem vazamento.'))
   groups.push({id:prefix,kind:'cup',title:'Copo '+(++cupNumber),subtitle:identity||title,rows:list})
  }
 }
 const disposableText=disposables=>[
  disposables.yes?disposables.yes+' copo(s) solicitaram descartáveis': '',
  disposables.no?disposables.no+' copo(s) dispensaram descartáveis': '',
  disposables.unknown?disposables.unknown+' copo(s) sem preferência registrada; conferir o pedido': ''
 ].filter(Boolean).join(' · ')
 groups.push({id:'pack',kind:'pack',title:'Embalagem e itens de saída',rows:[
  row('pack-bag','Sacolinha','Confira a quantidade necessária e acondicione todos os copos.'),
  row('pack-paper','Embalagem de papel','Use a embalagem adequada ao pedido.'),
  row('pack-spoon','Colher',disposableText(spoons)||'Confira se foi solicitada.'),
  row('pack-napkin','Guardanapo',disposableText(napkins)||'Confira se foi solicitado.'),
  row('pack-fini','Fini',fini.length?fini.join(' · '):'Não consta Fini nas opções selecionadas. Confira se há brinde autorizado; não inclua automaticamente.'),
 ]})
 const dest=order.destination??place??{}
 const address=[clean(dest.street),clean(dest.district)].filter(Boolean).join(' · ')
 const contact=[clean(dest.name),clean(dest.phone)].filter(Boolean).join(' · ')
 const note=[order.observation,order.notes,order.note,order.instructions,order.observacoes].map(clean).filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i)
 const mode=order.payment?.mode
 const payment=mode==='online'?'Mercado Pago · pagamento online':mode==='card_delivery'?(order.delivery==='pickup'?'Cartão na retirada':'Cartão na entrega'):mode==='cash_delivery'?(order.delivery==='pickup'?'Dinheiro na retirada':'Dinheiro na entrega'):payments[order.method]??clean(order.paymentMethod)
 const paymentStatus=({awaiting:'Pagamento aguardando',creating:'Gerando cobrança',pending:'Aguardando confirmação',paid:'Pagamento confirmado',received:'Pagamento recebido',failed:'Falha no pagamento',canceled:'Pagamento cancelado',refunded:'Pagamento reembolsado',review:'Pagamento em análise'})[order.payment?.status]??''
 const fee=Number.isFinite(order.deliveryFee)?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(order.deliveryFee/100):''
 const value=Number.isFinite(order.total)?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(order.total/100):''
 const change=order.changeFor??order.trocoPara??order.troco
 const dispatch=[
  row('exp-order','Identificar pedido','#'+order.id+(contact?' · '+contact:'')),
  row('exp-address',order.delivery==='pickup'?'Retirada na loja':'Endereço para o entregador',order.delivery==='pickup'?'Identifique o pedido e mantenha reservado para o cliente. Sem entregador.':address||'Endereço não registrado; confira antes de liberar.'),
  row('exp-pay','Pagamento',[payment,paymentStatus,value,fee?'Frete: '+fee:'',change!=null?'Troco para '+String(change):''].filter(Boolean).join(' · ')||'Não informado'),
 ]
 if(note.length)dispatch.push(row('exp-note','Observações do cliente',note.join(' · ')))
 dispatch.push(row('exp-seal','Conferir e lacrar a sacola','Confira o número do pedido, os copos e os itens antes de liberar.'))
 groups.push({id:'dispatch',kind:'dispatch',title:'Identificação e expedição',rows:dispatch})
 return {groups,cupCount:cupNumber,ids:groups.flatMap(g=>g.rows.map(r=>r.id))}
}
export function validatedChecks(plan,checks,complete=false){
 if(!Array.isArray(checks)||checks.some(x=>typeof x!=='string')||new Set(checks).size!==checks.length)return null
 const expected=new Set(plan.ids)
 if(checks.some(x=>!expected.has(x))||(complete&&checks.length!==expected.size))return null
 const received=new Set(checks)
 return plan.ids.filter(id=>received.has(id))
}
// Validate against the current order and the saved checklist revision. No client-defined items are trusted.
export function assemblyDecision(order,action,baseCatalog=[]){
 if(!order||order.status!==1)return {error:'O pedido não está mais em preparo. Atualize a montagem.'}
 const version=order.assembly?.version??0
 if(action.version!==version)return {error:'Outro operador alterou a montagem. Atualize e confira novamente.'}
 const complete=action.kind==='assemblyFinish'
 const plan=assemblyPlan(order,baseCatalog)
 const checks=validatedChecks(plan,action.checks,complete)
 if(!plan.cupCount||!checks)return {error:complete?'Confira todos os copos, complementos e itens de saída antes de marcar pronto.':'Confira os itens da montagem.'}
 return {checks,version:version+1,complete}
}

