export function createCouponPanel(React){
 const {createElement:h,useState}=React
 const money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100)
 const statusText={active:'Ativo',inactive:'Desativado',scheduled:'Agendado',expired:'Expirado',exhausted:'Esgotado'}
 const blank=()=>({code:'',type:'percent',value:'',minimum:'',starts:'',expires:'',limit:'',perCustomer:'1',enabled:false})
 function cents(value){
  if(!value.trim())return 0
  if(!/^\d+(?:[,.]\d{1,2})?$/.test(value.trim()))return NaN
  return Math.round(Number(value.replace(',','.'))*100)
 }
 const amount=c=>(c/100).toFixed(2).replace('.',',')
 const day=d=>d?d.split('-').reverse().join('/'):'Sem limite'
 const css=h('style',null,`
 .hkCoupons{color:#2a193e;max-width:1250px}
 .hkCoupons h2,.hkCoupons h3{font-family:inherit;text-transform:none;letter-spacing:0;font-weight:850;margin:0;color:#2a193e}
 .hkCoupons p{line-height:1.5;margin:5px 0;color:#6e627e}
 .hkCoupons .cpTop{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:0 0 18px;flex-wrap:wrap}
 .hkCoupons .cpTop h2{font-size:24px}.hkCoupons .cpStats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 20px}
 .hkCoupons .cpStat{background:#fff;border:1px solid #e3dbea;border-radius:15px;padding:17px}
 .hkCoupons .cpStat span{font-size:13px;font-weight:700;color:#6e627e}.hkCoupons .cpStat strong{display:block;font-size:30px;letter-spacing:-1px;color:#512487;margin-top:4px}
 .hkCoupons .cpGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:14px}
 .hkCoupons .cpCard,.hkCoupons .cpForm{background:#fff;border:1px solid #e4dbea;border-radius:18px;padding:21px;box-shadow:0 6px 18px #2c144706}
 .hkCoupons .cpCard h3{font-size:21px;overflow-wrap:anywhere}
 .hkCoupons .cpCardTop{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:9px}
 .hkCoupons .cpBadge{font-size:12px;font-weight:800;padding:5px 9px;border-radius:20px;background:#f1ecf5;color:#674f7b;white-space:nowrap}
 .hkCoupons .cpBadge.active{background:#e0f6e8;color:#13623c}
 .hkCoupons .cpBadge.expired,.hkCoupons .cpBadge.exhausted{background:#fff0df;color:#8a4d10}
 .hkCoupons .cpDiscount{font-size:29px;font-weight:900;color:#512487;letter-spacing:-.7px}
 .hkCoupons .cpDetail{display:grid;gap:7px;margin:15px 0}
 .hkCoupons .cpDetail div{display:flex;align-items:start;justify-content:space-between;gap:15px;color:#705f81;font-size:14px}
 .hkCoupons .cpDetail b{color:#27183c;text-align:right;overflow-wrap:anywhere}
 .hkCoupons .cpActions{display:flex;flex-wrap:wrap;gap:9px;margin-top:16px}
 .hkCoupons .cpActions>*{flex:1;white-space:nowrap}
 .hkCoupons .cpForm{margin-bottom:20px}
 .hkCoupons .cpForm h2{font-size:22px}
 .hkCoupons .cpFields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:16px 0}
 .hkCoupons label{display:grid;align-content:start;gap:6px;font-weight:750;font-size:14px}
 .hkCoupons input,.hkCoupons select{width:100%;min-width:0;min-height:45px;border:1px solid #d9cde6;border-radius:10px;padding:10px;font:inherit;color:#28183d;background:#fff}
 .hkCoupons small{font-size:12px;font-weight:500;color:#756582}
 .hkCoupons .cpEnable{display:flex;align-items:center;gap:10px;background:#f4eefb;padding:13px;border-radius:11px}
 .hkCoupons .cpEnable input{width:20px;height:20px;min-height:0;accent-color:#512487}
 .hkCoupons .cpEmpty{text-align:center;background:white;border:1px dashed #d6c6e6;border-radius:16px;padding:29px 15px}
 .hkCoupons .cpEmpty h3{font-size:21px;margin:0 0 7px}
 .hkCoupons .cpError{color:#912439;background:#fff0f2;padding:10px 13px;border-radius:9px}
 @media(max-width:560px){.hkCoupons .cpFields{grid-template-columns:1fr}.hkCoupons .cpStats{gap:7px}.hkCoupons .cpStat{padding:12px 9px}.hkCoupons .cpStat span{font-size:11px}.hkCoupons .cpStat strong{font-size:23px}.hkCoupons .cpTop .primary{width:100%}}
 .hkCouponEntry{margin:12px 0;padding:14px 13px;border:1px solid #d8cbe6;background:#fff;border-radius:13px}
 .hkCouponEntry label{font-size:15px;font-weight:850;display:block;color:#3e235c;margin-bottom:8px}
 .hkCouponEntry .cpCodeRow{display:flex;gap:8px;align-items:stretch}
 .hkCouponEntry input{flex:1;min-width:0;width:100%;min-height:44px;border:1px solid #ccb8df;border-radius:9px;background:#fff;padding:10px 11px;text-transform:uppercase;font:inherit;font-weight:700}
 .hkCouponEntry button{min-height:44px;border-radius:9px;padding:8px 14px;flex:none}
 .hkCouponEntry .cpApplied{display:flex;justify-content:space-between;gap:10px;align-items:center;color:#14613c;font-weight:850;background:#e7f7ec;border-radius:10px;padding:10px}
 .hkCouponEntry .cpApplied button{min-height:32px;color:#205e40}
 .hkCouponEntry p{font-size:13px;margin:8px 0 0}
 .hkCouponEntry .cpWarning{color:#992b43}
 .cpDiscountLine{color:#14613c!important;font-weight:800}
 `)
 function Panel({state,send,busy}){
  const book=state.couponBook
  const [draft,change]=useState(null),[error,fail]=useState('')
  const [editing,edit]=useState(false)
  const set=(key,value)=>{fail('');change(v=>({...v,[key]:value}))}
  function open(c){
   fail('');edit(!!c)
   change(c?{code:c.code,type:c.type,value:c.type==='fixed'?amount(c.value):String(c.value),minimum:c.minimum?amount(c.minimum):'',starts:c.starts||'',expires:c.expires||'',limit:c.limit?String(c.limit):'',perCustomer:c.perCustomer?String(c.perCustomer):'',enabled:c.enabled}:blank())
  }
  async function save(event){
   event.preventDefault();fail('')
   const value=draft.type==='percent'?Number(draft.value):cents(draft.value),minimum=cents(draft.minimum),limit=Number(draft.limit||0),perCustomer=Number(draft.perCustomer||0)
   if(!/^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(draft.code)||!Number.isSafeInteger(value)||value<1||(draft.type==='percent'&&value>99)||![minimum,limit,perCustomer].every(v=>Number.isSafeInteger(v)&&v>=0)||draft.starts&&draft.expires&&draft.starts>draft.expires){fail('Confira o código, valor, validade e limites.');return}
   const ok=await send({kind:'couponSave',version:book.version,edit:editing,...draft,value,minimum,limit,perCustomer,starts:draft.starts||null,expires:draft.expires||null},editing?'Cupom atualizado':'Cupom criado')
   if(ok)change(null)
  }
  const input=(key,props={})=>h('input',{...props,value:draft[key],disabled:busy||props.disabled,onChange:e=>set(key,key==='code'?e.target.value.toUpperCase():e.target.value)})
  const field=(label,key,props={},help)=>h('label',null,label,input(key,props),help&&h('small',null,help))
  if(!book)return h('section',{className:'hkCoupons'},css,h('div',{className:'cpEmpty'},h('h3',null,'Cupons indisponíveis'),h('p',null,'Atualize o painel para consultar a configuração da loja.')))
  const items=book.items||[]
  return h('section',{className:'hkCoupons'},css,
   h('div',{className:'cpTop'},h('div',null,h('h2',null,'Cupons de desconto'),h('p',null,'Crie campanhas para seus clientes usarem no checkout do cardápio.')),h('button',{className:'primary',type:'button',disabled:busy,onClick:()=>open(null)},'+ Criar cupom')),
   h('div',{className:'cpStats'},...[[items.filter(c=>c.status==='active').length,'Ativos'],[items.length,'Cupons cadastrados'],[items.reduce((s,c)=>s+c.used,0),'Usos em pedidos']].map(([n,label])=>h('div',{className:'cpStat',key:label},h('span',null,label),h('strong',null,n)))),
   draft&&h('form',{className:'cpForm',onSubmit:save},h('h2',null,editing?'Editar '+draft.code:'Novo cupom'),h('p',null,'O desconto é aplicado aos produtos, sem descontar a entrega.'),
    h('div',{className:'cpFields'},field('Código do cupom','code',{required:true,maxLength:24,placeholder:'Ex.: HOKAGE10',disabled:editing,autoComplete:'off'}),h('label',null,'Tipo de desconto',h('select',{value:draft.type,onChange:e=>{change(v=>({...v,type:e.target.value,value:''}));fail('')},disabled:busy},h('option',{value:'percent'},'Porcentagem (%)'),h('option',{value:'fixed'},'Valor fixo (R$)'))),
     field(draft.type==='percent'?'Desconto (%)':'Desconto (R$)','value',{required:true,inputMode:'decimal',placeholder:draft.type==='percent'?'10':'5,00'}),
     field('Pedido mínimo (R$)','minimum',{inputMode:'decimal',placeholder:'Sem mínimo'}),
     field('Início da validade','starts',{type:'date'},'Vazio: disponível a partir da ativação.'),
     field('Fim da validade','expires',{type:'date'},'Vazio: sem vencimento.'),
     field('Limite total de usos','limit',{type:'number',min:0,max:1000000,placeholder:'Sem limite'},'Zero ou vazio: ilimitado.'),
     field('Limite por cliente','perCustomer',{type:'number',min:0,max:1000000,placeholder:'1'},'Zero ou vazio: ilimitado.')),
    h('label',{className:'cpEnable'},h('input',{type:'checkbox',checked:draft.enabled,disabled:busy,onChange:e=>set('enabled',e.target.checked)}),h('span',null,'Ativar cupom ao salvar')),
    error&&h('p',{role:'alert',className:'cpError'},error),h('div',{className:'cpActions'},h('button',{className:'primary',type:'submit',disabled:busy},busy?'Salvando…':'Salvar cupom'),h('button',{type:'button',className:'soft',disabled:busy,onClick:()=>change(null)},'Cancelar'))),
   !items.length&&!draft&&h('div',{className:'cpEmpty'},h('h3',null,'Nenhum cupom cadastrado'),h('p',null,'Crie seu primeiro desconto e compartilhe o código com seus clientes.')),
   h('div',{className:'cpGrid'},...items.map(c=>h('article',{key:c.code,className:'cpCard'},
    h('div',{className:'cpCardTop'},h('h3',null,c.code),h('span',{className:'cpBadge '+c.status},statusText[c.status]||'Desativado')),
    h('div',{className:'cpDiscount'},c.type==='percent'?c.value+'% OFF':money(c.value)+' OFF'),
    h('div',{className:'cpDetail'},...[['Pedido mínimo',c.minimum?money(c.minimum):'Sem mínimo'],['Validade',c.starts||c.expires?day(c.starts)+' – '+day(c.expires):'Sem validade definida'],['Usos',c.used+' / '+(c.limit||'∞')],['Por cliente',c.perCustomer||'Ilimitado']].map(([label,value])=>h('div',{key:label},h('span',null,label),h('b',null,value)))),
    h('div',{className:'cpActions'},h('button',{className:c.enabled?'soft':'primary',type:'button',disabled:busy,onClick:()=>send({kind:'couponToggle',version:book.version,code:c.code,enabled:!c.enabled},c.enabled?'Cupom desativado':'Cupom ativado')},c.enabled?'Desativar':'Ativar'),h('button',{type:'button',className:'soft',disabled:busy,onClick:()=>{open(c);window.scrollTo({top:0,behavior:'smooth'})}},'Editar'))))))
 }
 return {Panel,style:css}
}
