import {channels, pay, items, ingredients, day} from "../lib/menu.ts"

// The storefront updates items in place. Keep the recipes used before order snapshots existed.
const legacy = items.map(item => ({...item, use:[...item.use]}))
const DAY=86400000, offset=3*3600000
export const months="Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro".split(" ")
const two=n=>String(n).padStart(2,"0")
const short=t=>new Date(t-offset).toISOString().slice(5,10).split("-").reverse().join("/")
export const clock=t=>new Date(t-offset).toISOString().slice(11,16)
export function period(mode,now,year,month){
  const today=Date.parse(day(now)+"T00:00:00-03:00")
  const calendar=(y,m)=>Date.UTC(y,m,1,3)
  let start, end, previous, label, unit="day"
  if(mode==="year"){
    start=calendar(year,0); end=calendar(year+1,0); previous=calendar(year-1,0)
    label=String(year); unit="month"
  }else if(mode==="month"){
    start=calendar(year,month); end=calendar(year,month+1); previous=calendar(year,month-1)
    label=months[month]+" de "+year
  }else{
    const days=Number(mode)
    start=today-(days-1)*DAY; end=today+DAY; previous=start-days*DAY
    label=(days===1?"Hoje, ":short(start)+" – ")+short(today)+" · "+day(now).slice(0,4)
    if(days===1)unit="hour"
  }
  const length=unit==="month"?12:unit==="hour"?24:(end-start)/DAY
  const bins=Array.from({length},(_,i)=>{
    const time=unit==="month"?calendar(year,i):start+i*(unit==="hour"?3600000:DAY)
    const name=unit==="hour"?two(i)+"h":unit==="month"?months[i].slice(0,3):short(time)
    return {time,name,total:0,count:0}
  })
  // Compare an open period with the same elapsed portion of the preceding one.
  const until=Math.min(now+1,end)
  let prevEnd=until===end?start:Math.min(start,previous+until-start)
  if(unit==="month"&&until<end){
    const date=new Date(now-offset)
    const m=date.getUTCMonth()
    prevEnd=Math.min(calendar(year-1,m+1),calendar(year-1,m)+until-calendar(year,m))
  }
  return {label,start,end:until,previous,prevEnd,unit,bins}
}
function add(group,name,qty,value=0,art=""){
  const row=group.get(name)??{name,qty:0,value:0,art}
  row.qty+=qty; row.value+=value
  group.set(name,row)
}
const sorted=group=>[...group.values()].sort((a,b)=>b.qty-a.qty||b.value-a.value||a.name.localeCompare(b.name,"pt-BR"))
const totals=()=>({count:0,total:0,units:0,average:0})
export function report(state,range,channel=-1){
  const now=totals(),before=totals()
  const bySource=channels.map(name=>({name,total:0,count:0}))
  const byMethod=pay.map(name=>({name,total:0,count:0}))
  const bins=range.bins.map(b=>({...b})), hours=Array(24).fill(0)
  const ranks=Array.from({length:4},()=>new Map())
  const labels=new Map((state.menuComplements??[]).map(c=>[c.id,c.name]))
  const cash=new Map((state.cash??[]).map(entry=>[entry.key,entry.time]))
  const sales=[], years=new Set()
  let subtotal=0
  for(const order of state.orders){
    if(order.status!==4)continue
    const at=cash.get("order"+order.id)??order.changed
    years.add(Number(day(at).slice(0,4)))
    if(channel!==-1&&order.channel!==channel)continue
    const target=at>=range.start&&at<range.end?now:at>=range.previous&&at<range.prevEnd?before:null
    if(!target)continue
    const qty=order.q.reduce((sum,n)=>sum+n,0)
    target.count++; target.total+=order.total; target.units+=qty
    if(target===before)continue
    const index=range.unit==="month"?new Date(at-offset).getUTCMonth():Math.floor((at-range.start)/(range.unit==="hour"?3600000:DAY))
    for(const row of [bins[index],bySource[order.channel],byMethod[order.method]]){
      if(row){row.total+=order.total;row.count++}
    }
    hours[new Date(order.created-offset).getUTCHours()]++
    let value=0
    order.q.forEach((n,i)=>{
      if(!n)return
      const item=order.catalog?.[i]??legacy[i]
      if(!item)return
      const amount=n*item.price
      value+=amount
      add(ranks[0],item.name,n,amount,legacy[i]?.art)
      add(ranks[3],item.size,n,amount)
      if(item.special??(legacy[i]?.art==="casa"))add(ranks[2],item.name,n,amount,legacy[i]?.art)
      if(item.complements){
        for(const c of item.complements){
          const name=labels.get(c.id)??ingredients[Number(c.id.replace("stock-",""))]?.[0]??"Complemento removido"
          add(ranks[1],name,n,c.grams*n)
        }
      }else{
        (item.use??legacy[i]?.use??[]).forEach((g,j)=>{
          if(j>0&&g>0&&ingredients[j]?.[1]==="g")add(ranks[1],ingredients[j][0],n,g*n)
        })
      }
    })
    subtotal+=value
    sales.push({at,id:order.id,date:short(at),time:clock(at),qty,channel:channels[order.channel],payment:pay[order.method],value,freight:order.total-value,total:order.total})
  }
  for(const t of [now,before])t.average=t.count?Math.round(t.total/t.count):0
  return {now,before,years:[...years],bins,bySource,byMethod,hours,ranks:ranks.map(sorted),subtotal,freight:now.total-subtotal,sales:sales.sort((a,b)=>b.at-a.at||b.id-a.id)}
}
