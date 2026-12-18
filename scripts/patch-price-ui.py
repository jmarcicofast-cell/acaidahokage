"""Apply the pricing feature to the current published HTML without rebuilding older sources."""
from pathlib import Path
p=Path('index.html')
s=p.read_text()
def repl(a,b,n=1):
 global s
 assert s.count(a)==n, (a[:100],s.count(a),n)
 s=s.replace(a,b)
helper=Path('web/backend/live/lib/pricing.mjs').read_text().replace('export function ','function ')
repl('function hkCupBuilder(o,set,busy,kt){',helper+'''
function hkPriceLabel(p){
 if(pricingMode(p.priceMode)==='fixed')return ae(p.price)
 const min=minimumPrice(p.price,p.groups||[],p.variant!=null)
 return min===null?'Preço sob personalização — indisponível':'A partir de '+ae(min)
}
function hkProductPrice(state,index,p){
 if(pricingMode(p.priceMode)==='fixed')return ae(p.price)
 const options=state.sizeOptions?.[index]||[], groups=state.choiceGroups?.[index]||[]
 const prices=options.length?options.filter(v=>!v.paused&&!v.needsInput).map(v=>minimumPrice(v.price,groups,true)):[minimumPrice(p.price,groups)]
 const valid=prices.filter(v=>v!==null)
 return valid.length?'A partir de '+ae(Math.min(...valid)):'Preço sob personalização — indisponível'
}
function hkCupBuilder(o,set,busy,kt){''')
repl('const groups=p.groups||[]\n  if(!o.q[i]', '''const groups=p.groups||[]
  for(const cup of choices[i]){
   let cost=0,replacements=0
   cup.forEach((ids,j)=>ids.forEach(k=>{
    const option=groups[j]?.options[k]
    if(!option||!availableOption(groups[j],option,p.variant!=null)){valid=false;return}
    cost+=option.price
    if(option.mode==='base')replacements++
   }))
   if(replacements>1||!validUnitPrice(p.price,cost))valid=false
  }
  if(!o.q[i]''')
repl("min=g.min??0", "min=g.min??(g.required?1:0)")
repl("pending=(x.mode??(g.type==='Ingredientes'?'pending':'none'))==='pending'", "pending=!availableOption(g,x,p.variant!=null)")
# Display actual line totals; checkout validates every individual cup.
repl("return {ui,valid,extra,choices}", "return {ui,valid,extra,choices}")
repl('children:ae(m.price)}','children:hkPriceLabel(m)}')
repl('children:ae(d.price)}','children:hkPriceLabel(d)}')
repl('ae(m.price*o.q[y])','ae(m.price*o.q[y]+cups.choices[y].reduce((total,cup)=>total+cup.reduce((sum,ids,j)=>sum+ids.reduce((v,k)=>v+(m.groups?.[j]?.options[k]?.price??0),0),0),0))')
# Add an understandable checkout validity message in both views.
repl('disabled:t||!n||!cups.valid,onClick:', 'disabled:t||!n||!cups.valid,title:!cups.valid?"Complete as escolhas obrigatórias e selecione um valor positivo por unidade.":undefined,onClick:',2)
repl('blocked:v.needsInput})): [{...p,source:i}]','blocked:v.needsInput||(pricingMode(p.priceMode)===\'from\'&&minimumPrice(v.price,p.groups||[],true)===null)})): [{...p,source:i,blocked:pricingMode(p.priceMode)===\'from\'&&minimumPrice(p.price,p.groups||[])===null}]')
repl('m.blocked?"Aguardando gramagem":"Adicionar"','m.blocked?"Indisponível":"Adicionar"')
repl('d.blocked?"Aguardando gramagem":d.size','d.blocked?"Indisponível":d.size')
repl('category:"",price:"",weightGrams:""','category:"",price:"",priceMode:"fixed",weightGrams:""')
repl('groups,index:duplicate?v.length:T,name:', 'groups,priceMode:F.priceMode??"fixed",index:duplicate?v.length:T,name:')
repl('if(T.currentTarget.querySelector("fieldset:disabled"))return;await t({kind:"editMenu",photo:', 'if(T.currentTarget.querySelector("fieldset:disabled"))return;if((o.priceMode??"fixed")==="fixed"&&!(Number(ce.replace(",","."))>0)){w("step",2);alert("Informe um preço fixo maior que zero ou selecione A partir de.");return}await t({kind:"editMenu",priceMode:o.priceMode??"fixed",photo:')
repl('children:ae(T.price)}','children:hkProductPrice(e,F,T)}')
repl("h('strong',{className:'hpValue'},ae(p.price))","h('strong',{className:'hpValue'},hkProductPrice(state,index,p))")
repl("h('h3',null,'Preço de venda'),price,h('small',null,'Os valores das opções são adicionais ao preço base.')",'''h('h3',null,'Preço de venda'),
  h('label',null,'Modalidade de preço',h('select',{value:o.priceMode??'fixed',onChange:e=>{w('priceMode',e.target.value);if(e.target.value==='from'&&!String(o.price).trim())w('price','0,00')}},h('option',{value:'fixed'},'Preço fixo'),h('option',{value:'from'},'A partir de'))),
  price,h('small',null,o.priceMode==='from'?'O preço base pode ser R$ 0,00. O cardápio exibe o menor valor positivo das escolhas disponíveis.':'Os adicionais são somados ao preço fixo.')''')
repl('price:I("price","Pre\\xE7o (R$)"','price:I("price",o.priceMode==="from"?"Preço base (R$)":"Preço fixo (R$)"')
start = s.index('function HkOrderForm(')
end = s.index('function fS()', start)
s = s[:start] + Path('web/orderCustomizer.js').read_text() + '\n' + s[end:]
s = s.replace('</style></head>', '\n' + Path('web/orderCustomizer.css').read_text() + '\n</style></head>', 1)
p.write_text(s)
