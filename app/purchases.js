export function purchaseTools(React,items,money,Inventory){
 const {createElement:h,useState}=React
 const when=t=>new Date(t).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"})
 const qty=(n,i)=>n.toLocaleString("pt-BR")+" "+items[i][1]
 const norm=s=>s.trim().toLocaleLowerCase("pt-BR")
 const amount=(offer,n)=>{const count=Math.ceil(n/offer.pack);return {...offer,count,total:offer.price*count+offer.extra}}
 function model(state){
   const b=state.buying||{version:0,offers:[],cards:[],receipts:[]}
   const rows=items.map(([name,unit,min],i)=>{
     const stock=state.stock[i],card=b.cards.find(c=>c.index===i)
     const need=card?.qty??(stock<=min?2*min-stock:min)
     const offers=b.offers.filter(o=>o.index===i).map(o=>amount(o,need)).sort((a,b)=>a.total-b.total||a.price/a.pack-b.price/b.pack)
     const last=b.receipts.find(r=>r.index===i)
     const move=state.moves.find(m=>m.delta[i]>0&&m.label.startsWith("Reposição"))
     return {i,name,unit,min,stock,need,card,offers,last:move&&move.key!=="buy-"+last?.key?{unknown:true,time:move.time}:last}
   })
   const list=rows.filter(r=>r.card||r.stock<=r.min)
   return {b,rows,list}
 }
 function compare(scope){
   const suppliers=new Map()
   for(const r of scope)for(const o of r.offers){
     const id=norm(o.supplier)
     if(!suppliers.has(id))suppliers.set(id,{supplier:o.supplier,lines:[],total:0,base:0})
     const s=suppliers.get(id)
     if(s.lines.some(v=>v.r.i===r.i))continue
     s.lines.push({r,o});s.total+=o.total;s.base+=r.offers[0].total
   }
   return [...suppliers.values()].sort((a,b)=>b.lines.length-a.lines.length||a.total-b.total)
 }
 function Purchases(props){
   const {state,busy,send}=props
   const {b,rows,list}=model(state)
   const [tab,go]=useState(0),[index,choose]=useState(0),[form,open]=useState(null),[all,scopeAll]=useState(false)
   const act=(op,i,data={},message="Compras atualizadas")=>send({kind:"buy",version:b.version,index:i,op,...data},message)
   const button=(label,click,main=false,disabled=false)=>h("button",{type:"button",className:main?"primary":"soft",disabled:busy||disabled,onClick:click},label)
   const panel=(title,...body)=>h("section",{className:"sheet pad hkBuyPanel"},h("h2",null,title),...body)
   const hint=t=>h("p",{className:"hkHint"},t)
   const jump=i=>{choose(i);go(3)}
   const edit=(i,mode,offer={})=>open({i,mode,lock:mode==="receive"&&!!rows[i].card?.offer,version:b.version,key:crypto.randomUUID(),supplier:offer.supplier||"",brand:offer.brand||"",pack:offer.pack||"",count:offer.count||1,price:offer.price?(offer.price/100).toFixed(2):"",extra:((offer.extra||0)/100).toFixed(2),paid:"",qty:rows[i].need})
   const details=o=>o.supplier+" · "+o.brand+" · "+o.count+" × "+qty(o.pack,o.index)
   const costs=o=>money(o.price)+" por embalagem + "+money(o.extra)+" extras"
   const summary=r=>r.last?r.last.unknown?"Última reposição sem valor informado":"Última reposição · "+money(r.last.total)+" · "+details(r.last)+" · "+costs(r.last):"Sem reposição registrada"
   const order=(r,o)=>button("Marcar como encomendado",()=>{
     if(confirm("Registrar a encomenda de "+details(o)+" por "+money(o.total)+"? O fornecedor não será contatado."))act("order",r.i,{id:o.id,qty:r.need},"Encomenda registrada")
   },true)
   const undo=r=>button(r.card.offer?"Voltar para cotação":"Retirar da cotação",()=>{if(confirm("Voltar uma etapa para "+r.name+"?"))act("undo",r.i)})
   const receive=r=>button("Conferir e receber",()=>edit(r.i,"receive",amount(r.card.offer,r.need)),true)
   function card(r){
     const offer=r.card?.offer&&amount(r.card.offer,r.need)
     return h("article",{className:"hkBuyCard",key:r.i},h("b",null,r.name),h("strong",null,qty(r.need,r.i)),
       offer?h("div",null,details(offer),h("b",null,money(offer.total))):hint("Saldo "+qty(r.stock,r.i)+" · mínimo "+qty(r.min,r.i)),
       !offer&&hint(summary(r)),
       !offer&&r.offers.length>0&&h("div",null,"Menor total · "+money(r.offers[0].total)+" · "+r.offers[0].supplier),
       h("div",{className:"hkBuyActions"},offer?receive(r):r.card?button("Ver cotações",()=>jump(r.i),true):button("Iniciar cotação",()=>edit(r.i,"plan"),true),
         !offer&&button(r.card?"Editar quantidade":"Comparar",()=>r.card?edit(r.i,"plan"):jump(r.i)),r.card&&undo(r)))
   }
   function receipt(o){
     return h("article",{className:"hkBuyCard",key:o.key},h("b",null,items[o.index][0]),h("strong",null,money(o.total)),hint(when(o.time)),h("div",null,details(o)),hint(costs(o)),h("b",null,"Entrada de "+qty(o.pack*o.count,o.index)))
   }
   function purchaseList(){
     const priced=list.filter(r=>r.card?.offer||r.offers.length)
     const estimate=priced.reduce((v,r)=>v+(r.card?.offer?amount(r.card.offer,r.need):r.offers[0]).total,0)
     return panel("Lista de compras",hint("Ao atingir o mínimo, o item entra aqui. A sugestão completa o dobro do mínimo. Ajuste a quantidade ao iniciar a cotação."),
       list.length?h("div",{className:"hkBuyBanner"},h("b",null,"Estimativa · "+money(estimate)),h("span",null,priced.length+" de "+list.length+" itens com preço"),button("Copiar lista",async()=>{
         const lines=list.map(r=>r.name+" · "+qty(r.need,r.i)+(r.card?.offer?" · já encomendado":"")).join("\n")
         try{await navigator.clipboard.writeText(lines);alert("Lista copiada.")}catch{prompt("Copie a lista",lines)}
       })):hint("Tudo acima do mínimo. Não há compras em aberto."),
       h("div",{className:"hkBuyGrid"},...list.map(card)))
   }
   function board(){
     const groups=[list.filter(r=>!r.card),list.filter(r=>r.card&&!r.card.offer),list.filter(r=>r.card?.offer),b.receipts]
     return panel("Kanban de compras",hint("Use os botões dos cartões para avançar ou voltar. O estoque aumenta somente após confirmar o recebimento."),
       h("div",{className:"hkKanban"},...["A comprar","Em cotação","Encomendado","Recebido"].map((name,i)=>h("section",{key:name},h("h3",null,name+" ("+groups[i].length+")"),
         !groups[i].length&&hint("Sem itens"),...groups[i].map(i===3?receipt:card)))))
   }
   function itemView(){
     const r=rows[index]
     return panel("Comparar por item",
       h("div",{className:"hkBuyActions"},h("select",{"aria-label":"Insumo",value:index,onChange:e=>choose(+e.target.value)},...items.map(([name],i)=>h("option",{key:i,value:i},name))),button("Nova cotação",()=>edit(index,"quote"),true)),
       hint(summary(r)),r.last&&hint(when(r.last.time)),
       h("div",{className:"hkBuyBanner"},h("b",null,"Quantidade · "+qty(r.need,index)),r.card?.offer?receive(r):button(r.card?"Editar quantidade":"Iniciar cotação",()=>edit(index,"plan"))),
       hint("Ordenado pelo total de embalagens inteiras necessárias, incluindo extras. O preço por kg ou unidade considera apenas o produto."),
       !r.offers.length&&hint("Cadastre a primeira oferta deste item para começar."),
       ...r.offers.map((o,j)=>h("article",{key:o.id,className:"hkOffer"},h("div",null,h("b",null,details(o)),hint(costs(o)+" · "+money(Math.round(o.price*(r.unit==="g"?1000:1)/o.pack))+(r.unit==="g"?"/kg":"/un"))),
       h("div",null,h("strong",null,money(o.total)),hint(j===0||o.total===r.offers[0].total?"Menor total":"+"+money(o.total-r.offers[0].total))),
       h("div",{className:"hkBuyActions"},!r.card?.offer&&order(r,o),button("Atualizar",()=>edit(index,"quote",o)),button("Remover",()=>{if(confirm("Remover esta cotação?"))act("remove",index,{id:o.id})})))))
   }
   function vendors(){
     const scope=all?rows:list.filter(r=>!r.card?.offer)
     const suppliers=compare(scope)
     return panel("Comparar fornecedores",
       h("div",{className:"hkBuyActions"},button("Lista pendente",()=>scopeAll(false),!all),button("Todos os itens",()=>scopeAll(true),all)),
       hint(all?"Catálogo completo de ofertas. Para itens sem demanda, use a quantidade indicada como referência.":"Itens ainda não encomendados. Primeiro aparecem os fornecedores com maior cobertura."),
       hint("O total inclui a melhor oferta de cada item e seus extras. A diferença compara exatamente os mesmos itens comprados separadamente."),
       !suppliers.length&&hint("Nenhuma oferta para esta seleção. Cadastre preços em Por item ou veja Todos os itens."),
       ...suppliers.map(s=>h("section",{key:s.supplier,className:"hkSupplier"},
         h("div",{className:"hkBuyBanner"},h("h3",null,s.supplier),h("b",null,s.lines.length+" de "+scope.length+" itens"),h("strong",null,money(s.total))),
         hint(s.total===s.base?"Iguala os menores preços desses itens.":"+"+money(s.total-s.base)+" em relação aos menores preços desses itens."),
         ...s.lines.map(({r,o})=>h("div",{key:r.i,className:"hkOffer"},h("div",null,h("b",null,r.name+" · "+o.brand),hint(o.count+" × "+qty(o.pack,r.i)+" · "+costs(o))),h("strong",null,money(o.total)),button("Comparar",()=>jump(r.i)))),
         s.lines.length<scope.length&&hint("Sem cotação para "+scope.filter(r=>!s.lines.some(x=>x.r.i===r.i)).map(r=>r.name).join(", ")))))
   }
   function history(){
     const recent=state.moves.filter(m=>m.label.startsWith("Reposição")&&!m.key.startsWith("buy-"))
     const records=[...b.receipts,...recent].sort((a,b)=>b.time-a.time)
     return panel("Histórico de reposições",button("Registrar reposição",()=>edit(index,"receive"),true),
       !records.length&&hint("Nenhuma reposição registrada."),
       records.length>0&&h("div",{className:"hkBuyBanner"},h("b",null,"Última reposição · "+(records[0].total?items[records[0].index][0]+" · "+money(records[0].total):"Valor não informado")),when(records[0].time)),
       h("div",{className:"hkBuyGrid"},...records.map(o=>o.delta?h("article",{key:o.key,className:"hkBuyCard"},h("b",null,o.label),hint(when(o.time)),hint("Valor não informado")):receipt(o))))
   }
   function editor(){
     const f=form,r=rows[f.i],planning=f.mode==="plan",receiving=f.mode==="receive"
     const update=(k,v)=>open({...f,[k]:v})
     const cents=v=>Math.round(Number(v)*100)
     const total=cents(f.price)*(receiving?Number(f.count):Math.ceil(r.need/(Number(f.pack)||1)))+cents(f.extra)
     const field=(label,k,type="text")=>h("label",null,label,h("input",{required:true,type:type==="text"?"text":"number",maxLength:80,
       ...(type==="text"?{}:{step:type==="money"?"0.01":1,min:k==="extra"||k==="paid"?0:type==="money"?"0.01":1,max:type==="money"?999999.99:999999}),
       value:f[k],onChange:e=>update(k,e.target.value)}))
     const submit=async e=>{
       e.preventDefault()
       if(receiving&&!confirm("Receber "+qty(f.pack*f.count,r.i)+" de "+r.name+" por "+money(total)+" e somar ao estoque?"))return
       const ok=await act(f.mode,r.i,{version:f.version,key:f.key,qty:+f.qty,brand:f.brand,supplier:f.supplier,pack:+f.pack,count:+f.count,price:cents(f.price),extra:cents(f.extra),...(receiving?{paid:f.paid===""?total:cents(f.paid)}:{})},planning?"Quantidade salva":receiving?"Reposição registrada":"Cotação salva")
       if(ok){open(null);go(planning?3:receiving?5:3);choose(f.i)}
     }
     return panel(planning?"Planejar compra":receiving?"Conferir reposição":"Cotação de fornecedor",
       h("form",{onSubmit:submit},h("label",null,"Item",h("select",{value:r.i,disabled:planning||!!f.lock,onChange:e=>edit(+e.target.value,f.mode)},...items.map(([name],i)=>h("option",{value:i,key:i},name)))),
       planning?field("Quantidade a comprar ("+r.unit+")","qty","number"):h("div",{className:"hkBuyFields"},
         field("Fornecedor","supplier"),field("Marca","brand"),field("Tamanho da embalagem ("+r.unit+")","pack","number"),
         field("Preço por embalagem (R$)","price","money"),receiving&&field("Embalagens recebidas","count","number"),field("Custos extras do item (R$)","extra","money")),
       !planning&&hint("Rateie o frete entre os itens para não contar o mesmo custo duas vezes. Uma oferta com mesmo fornecedor, marca e tamanho atualiza o preço anterior."),
       !planning&&f.pack>0&&h("div",{className:"hkBuyBanner"},h("b",null,(receiving?"Total da compra":"Total estimado")+" · "+money(total)),receiving?"Entrada de "+qty(f.pack*f.count,r.i):"Para "+qty(r.need,r.i)),
       receiving&&h("label",null,"Valor pago (R$) · deixe em branco se quitado",h("input",{type:"number",step:"0.01",min:0,max:Math.max(0,total/100),placeholder:"Total da compra",value:f.paid,onChange:e=>update("paid",e.target.value)})),
       receiving&&hint((r.card?"Ao confirmar, este cartão passará para Recebido. ":"")+"A entrada atualiza o estoque. O valor não pago entra na dívida do fornecedor quando cadastrado. O lançamento no caixa é separado."),
       f.version!==b.version&&hint("Compras atualizadas em outra sessão. Cancele e abra novamente."),
       h("div",{className:"hkBuyActions"},h("button",{className:"primary",type:"submit",disabled:busy||f.version!==b.version},planning?"Salvar e comparar":receiving?"Confirmar recebimento":"Salvar cotação"),button("Cancelar",()=>open(null)))))
   }
   return h("div",{className:"hkBuy"},!form&&h("div",{className:"hkBuyTabs"},...["Estoque","Lista de compras ("+list.length+")","Kanban","Por item","Por fornecedor","Reposições"].map((name,i)=>h("button",{key:i,"aria-pressed":tab===i,onClick:()=>go(i)},name))),
     form?editor():tab===0?h(Inventory,{...props,onReceive:i=>{choose(i);edit(i,"receive",rows[i].card?.offer?amount(rows[i].card.offer,rows[i].need):{})},lastInfo:i=>summary(rows[i])}):[null,purchaseList,board,itemView,vendors,history][tab]())
 }
 return {Purchases,model,compare,amount}
}
