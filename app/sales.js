export function salesComponents(h,useState,items,ingredients,money,day){
  const originalItems=items.map(x=>({...x}))
  const names="Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro".split(" ")
  function SalesIcon(){
    return h("svg",{className:"lucide",width:21,height:21,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round", "aria-hidden":true},h("path",{d:"M3 3v18h18 M8 16v-4 M13 16V5 M18 16V9"}))
  }
  function Sales({state}){
    const current=day(Date.now()).slice(0,4)
    const [year,setYear]=useState(current),[month,setMonth]=useState(-1)
    const years=new Set([current])
    const months=names.map(()=>({count:0,value:0}))
    const ranks=[new Map(),new Map(),new Map(),new Map()]
    function add(index,key,q){const map=ranks[index];map.set(key,(map.get(key)||0)+q)}
    const payments=new Map((state.cash||[]).map(c=>[c.key,c.time]))
    let count=0,total=0,annual=0
    for(const o of state.orders){
      if(o.status!==4)continue
      const date=day(payments.get("order"+o.id)??o.changed)
      years.add(date.slice(0,4))
      if(date.slice(0,4)!==year)continue
      const m=Number(date.slice(5,7))-1
      months[m].count++
      months[m].value+=o.total
      annual+=o.total
      if(month!==-1&&month!==m)continue
      count++
      total+=o.total
      o.q.forEach((q,i)=>{
        const item={...items[i],...(o.catalog??originalItems)[i]}
        if(!q||!item)return
        add(0,item.name,q)
        add(3,item.size,q)
        if((item.product??i)===2||item.special)add(2,item.name,q)
        if(item.choices)item.choices.forEach(c=>add(1,c.name+" · "+c.size,q))
        else item.use.forEach((amount,j)=>{
          if(amount>0&&j>0&&ingredients[j]?.[1]==="g")add(1,ingredients[j][0],q)
        })
      })
    }
    const max=Math.max(1,...months.map(x=>x.value))
    return h("div",{className:"hkSales"},
      h("section",{className:"sheet"},
        h("div",{className:"hkHead"},h("div",null,h("h2",null,"Mapa de vendas"),h("span",null,"Total de "+year),h("strong",null,money(annual))),
          h("select",{"aria-label":"Ano de vendas",value:year,onChange:e=>{setYear(e.target.value);setMonth(-1)}},
          ...Array.from(years).sort().reverse().map(y=>h("option",{key:y},y)))),
        h("div",{className:"hkMonths"},...months.map(({count,value},i)=>h("button",{key:i,"aria-pressed":month===i,onClick:()=>setMonth(i===month?-1:i),style:{backgroundColor:"rgba(123,63,206,"+(.045+.32*value/max)+")"}},
          names[i],h("b",null,money(value)),h("span",null,count+(count===1?" pedido":" pedidos"))))),
        h("div",{className:"hkHead"},h("span",null,"Selecione um mês para ver os rankings. Tons mais fortes indicam valores maiores."),
        h("button",{className:"soft",onClick:()=>setMonth(-1),"aria-pressed":month===-1},"Ano inteiro"))),
      h("h2",null,(names[month]||"Ano de")+" "+year),
      h("div",{className:"hkTotals"},...[["Total com frete",money(total)],["Pedidos entregues",count],["Ticket médio",money(count?Math.round(total/count):0)]].map(([k,v])=>h("div",{className:"sheet",key:k},k,h("strong",null,v)))),
      h("div",{className:"hkRanks"},...["Itens mais vendidos","Complementos incluídos","Especiais mais vendidos","Tamanhos mais pedidos"].map((title,i)=>{
        const rows=Array.from(ranks[i]).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"pt-BR"))
        return h("section",{className:"sheet",key:title},h("h2",null,title),
          !rows.length&&h("p",null,"Sem vendas no período."),
          ...rows.map(([name,n])=>h("div",{key:name,className:"hkRow"},name,h("b",null,n+" un."),h("i",{style:{width:100*n/rows[0][1]+"%"}}))),
          i===1&&h("p",null,"Opcionais escolhidos e ingredientes dos pedidos antigos."),
          i===2&&h("p",null,"O terceiro produto do cardápio é o especial."))})),
      h("p",null,"Somente entregas concluídas, pela data do lançamento no caixa. Valores simulados, com frete."))
  }
  return {Sales,SalesIcon}
}
