import {canDispatch} from "../lib/logic.ts"
import {drivers} from "../lib/menu.ts"
export function roundTripTools(React,places,loadLeaflet){
 const {createElement:h,useEffect,useState,useRef}=React
 const shop=[-22.880,-43.352]
 const coords=person=>{const {x,y}=places[person];return [+(-22.880+y/111).toFixed(5),+(-43.352+x/102.6).toFixed(5)]}
 const path=points=>points.map(([a,b])=>b+","+a).join(";")
 const km=n=>(n/1000).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" km"
 const minutes=n=>Math.ceil(n/60)+" min"
 function solve(matrix,other){
   const n=matrix.length
   if(n>9)throw Error("Limite de paradas")
   let best=Infinity,tie=Infinity,order=null
   const seq=[],used=new Set([0])
   function visit(i,cost,second){
     if(cost>best)return
     if(used.size===n){
       if(!Number.isFinite(matrix[i][0]))return
       cost+=matrix[i][0];second+=other?.[i]?.[0]||0
       if(cost<best||cost===best&&second<tie){best=cost;tie=second;order=seq.slice()}
       return
     }
     for(let j=1;j<n;j++){
       if(used.has(j)||!Number.isFinite(matrix[i][j]))continue
       used.add(j);seq.push(j)
       visit(j,cost+matrix[i][j],second+(other?.[i]?.[j]||0))
       seq.pop();used.delete(j)
     }
   }
   visit(0,0,0)
   if(!order)throw Error("Sem circuito")
   return order
 }
 function groups(orders){
   const by=new Map()
   for(const o of orders){
     if(!by.has(o.person))by.set(o.person,[])
     by.get(o.person).push(o)
   }
   return [...by.values()]
 }
 function links(points){
   const result=[]
   for(let i=0;i<points.length-1;i+=4){
     const section=points.slice(i,i+5)
     const params=new URLSearchParams({api:"1",origin:String(section[0]),destination:String(section.at(-1)),travelmode:"two-wheeler"})
     if(section.length>2)params.set("waypoints",section.slice(1,-1).join("|"))
     result.push(h("a",{className:"soft",key:i,style:{display:"inline-flex",margin:"4px 6px 8px 0"},target:"_blank",rel:"noopener noreferrer",href:"https://www.google.com/maps/dir/?"+params},points.length>5?"Maps · trecho "+(1+i/4):"Abrir circuito no Google Maps"))
   }
   return result
 }
 function DriverTrip({orders}){
   const trips=new Map()
   for(const o of orders.filter(o=>o.status===3)){
     const id=o.trip??0
     if(!trips.has(id))trips.set(id,[])
     trips.get(id).push(o)
   }
   return h("div",{className:"hkTrip"},...[...trips].map(([id,list])=>{
     const pts=groups(list).map(g=>coords(g[0].person))
     return h("section",{key:id,className:"sheet pad"},h("b",null,"Rota "+id+" · "+pts.length+" parada(s) e volta à loja"),
       h("p",null,"Simulação · próxima entrega em "+places[list[0].person].street),
       list[0].position===1&&h("div",null,...links([shop,...pts,shop])),
       h("a",{className:"soft",href:"https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination="+pts[0],target:"_blank",rel:"noreferrer"},"Ir à próxima entrega"))
   }),h("a",{className:"soft",href:"https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination="+shop,target:"_blank",rel:"noreferrer"},"Voltar à loja simulada"))
 }
 const stages=["Novo","Em preparo","Pronto","Em entrega"]
 const colors=["#08734e","#936500","#c14703","#b31332","#615a70"]
 const labels=["No prazo","Atenção","Urgente","Atrasado","Sem horário"]
 const limits=[15,20,25,30,35,40,45,50,55,60,75,90,120]
 const limitKey="hokage.deliveryMinutes"
 function readLimit(){
   try{const n=Number(localStorage.getItem(limitKey));if(limits.includes(n))return n}catch{}
   return 45
 }
 function priority(o,now,limit){
   if(!Number.isFinite(o.created))return {level:4,age:"",details:"Sem horário"}
   const elapsed=Math.max(0,now-o.created)
   const left=limit*60000-elapsed
   const level=left<0?3:left<=300000?2:left<=600000?1:0
   const age=Math.floor(elapsed/60000)+" min"
   const details=left<0?Math.ceil(-left/60000)+" min de atraso":left===0?"Prazo agora":"Restam "+Math.ceil(left/60000)+" min"
   return {level,age,details}
 }
 function oldest(a,b){return (a.created??Infinity)-(b.created??Infinity)||a.id-b.id}
 function WaitBadge({order}){
   const limit=readLimit()
   const info=priority(order,Date.now(),limit)
   return h("span",{className:"hkWait",style:{"--priority":colors[info.level]},title:"Prazo de referência de "+limit+" min desde o pedido"},
     h("b",null,labels[info.level]+(info.age?" · "+info.age:"")),info.age&&h("span",null,info.details))
 }

 const visibleOrders=orders=>orders.filter(o=>o.delivery!=="pickup"&&o.status>=0&&o.status<=2&&o.driver==null&&o.trip==null)
 const canGroup=canDispatch
 const stage=o=>stages[o.status]+(o.delivery==="ifood"?" · iFood":o.driver!=null?" · "+(drivers[o.driver]??"Entregador vinculado"):"")
 function useExpand(){
   const [large,expand]=useState(false)
   useEffect(()=>{
     if(!large)return
     const old=document.body.style.overflow
     document.body.style.overflow="hidden"
     const escape=e=>{if(e.key==="Escape")expand(false)}
     window.addEventListener("keydown",escape)
     return ()=>{document.body.style.overflow=old;window.removeEventListener("keydown",escape)}
   },[large])
   return [large,h("button",{type:"button",className:"soft hkExpand","aria-expanded":large,onClick:()=>expand(!large)},large?"Restaurar mapa":"Maximizar mapa"),()=>expand(false)]
 }
 function LiveMap({orders,current,set}){
   const [large,button,close]=useExpand()
   const box=useRef(null),ref=useRef(null)
   const [ready,enable]=useState(false),[error,fail]=useState(false),[retry,reload]=useState(0)
   const [focus,pick]=useState(null)
   const [limit,changeLimit]=useState(readLimit())
   const now=Date.now()
   const active=visibleOrders(orders).sort(oldest)
   const info=new Map(active.map(o=>[o.id,priority(o,now,limit)]))
   const timing=active.map(o=>{const x=info.get(o.id);return x.level+":"+x.age+":"+x.details}).join("|")
   const tone=o=>colors[info.get(o.id).level]
   const key=active.map(o=>[o.id,o.person,o.status,o.delivery,o.driver,o.trip].join(":")).join(";")
   current=current.filter(id=>active.some(o=>o.id===id&&canGroup(o)))
   const selected=current.join(",")
   const toggle=o=>{
     if(!canGroup(o))return
     if(current.includes(o.id))set(current.filter(id=>id!==o.id))
     else if(current.length<8)set([...current,o.id])
   }
   useEffect(()=>{
     let mounted=true,map,observer
     fail(false);enable(false)
     loadLeaflet().then(L=>{
       if(!mounted)return
       map=L.map(box.current,{scrollWheelZoom:false}).setView(shop,14)
       let loaded=0
       L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19,referrerPolicy:"origin"}).on("tileload",()=>loaded++).on("load",()=>{if(mounted&&!loaded)fail(true)}).addTo(map)
       L.marker(shop,{title:"Loja · saída e retorno",icon:L.divIcon({className:"delivery-pin",iconSize:[56,32],html:'<div class="hkPin base">Loja</div>'})}).addTo(map)
       ref.current={L,map,layer:L.layerGroup().addTo(map)}
       observer=new ResizeObserver(()=>{map.invalidateSize();ref.current?.fit?.()})
       observer.observe(box.current)
       enable(true)
     }).catch(()=>{if(mounted)fail(true)})
     return ()=>{mounted=false;ref.current=null;observer?.disconnect();map?.remove()}
   },[retry])
   useEffect(()=>{
     const ctx=ref.current
     if(!ready||!ctx)return
     const {map,L,layer}=ctx
     layer.clearLayers()
     const bounds=[shop]
     for(const group of groups(active)){
       const person=group[0].person,pt=coords(person)
       bounds.push(pt)
       const title=places[person].street+" · "+group.map(o=>"#"+o.id+" "+stage(o)+(info.get(o.id).age?" · "+info.get(o.id).age+" · "+info.get(o.id).details:"")).join(", ")
       const chips=group.slice(0,3).map(o=>'<span data-order="'+Number(o.id)+'" class="'+(current.includes(o.id)?'picked':'')+'" style="background:'+tone(o)+'">'+(current.includes(o.id)?'✓ ':'')+'#'+Number(o.id)+(info.get(o.id).age?' · '+info.get(o.id).age.replace(" min","min"):'')+'</span>').join("")
       const html='<div class="hkChips">'+chips+(group.length>3?'<span>+'+(group.length-3)+'</span>':'')+'</div>'
       const icon=L.divIcon({className:"delivery-pin",html,iconSize:[122,Math.min(group.length,4)*27]})
       const marker=L.marker(pt,{icon,title,riseOnHover:true,zIndexOffset:group.some(o=>current.includes(o.id))?500:0}).addTo(layer)
       marker.on("click",event=>{
         pick(person)
         const hit=group.find(o=>o.id===Number(event.originalEvent?.target?.dataset?.order))
         if(hit||group.length===1)toggle(hit||group[0])
         else map.setView(pt,Math.max(16,map.getZoom()))
       })
     }
     ctx.fit=()=>map.fitBounds(bounds,{padding:[70,62],maxZoom:15,animate:false})
     if(ctx.key!==key){ctx.fit();ctx.key=key}
   },[ready,key,selected,timing])
   const rows=active
   return h("div",{className:"hkLive"+(large?" hkFull":"")},
     h("div",{className:"hkBar"},h("b",{"aria-live":"polite"},"Pedidos no mapa ("+active.length+")"),button),
     h("div",{className:"hkLimit"},h("label",null,"Prazo",h("select",{value:limit,onChange:e=>{const value=Number(e.target.value);changeLimit(value);try{localStorage.setItem(limitKey,String(value))}catch{}}},...limits.map(n=>h("option",{key:n,value:n},n+" min")))),h("span",null,"Neste navegador · mais antigos primeiro")),
     h("div",{className:"hkLegend"},...[3,2,1,0,4].map(i=>{
       const count=active.filter(o=>info.get(o.id).level===i).length
       if(i===4&&!count)return null
       return h("span",{key:i},h("i",{style:{background:colors[i]}}),["No prazo","Faltam 6–10 min","Faltam até 5 min","Atrasados","Sem horário"][i]+" ("+count+")")
     })),
     h("div",{className:"hkWorkspace"},
       h("div",{className:"hkCanvas"},h("div",{ref:box,className:"hkLiveMap","aria-label":"Mapa dos pedidos ativos"}),
         !error&&h("button",{className:"soft hkFit",onClick:()=>ref.current?.fit?.()},"Ver todos"),
         error&&h("button",{className:"soft hkFit",onClick:()=>reload(retry+1)},"Recarregar mapa")),
       h("div",{className:"hkPanel"},
         h("div",{className:"hkBar"},h("b",null,current.length+" de 8 selecionados"),current.length>0&&h("button",{className:"soft",onClick:()=>set([])},"Limpar")),
         h("p",{"aria-live":"polite"},current.length===8?"Limite atingido. Desmarque para trocar.":"Selecione apenas pedidos prontos, sem entregador ou rota."),
         h("div",{className:"hkRows",key:focus},
           !active.length&&h("p",null,"Nenhum pedido aguardando despacho. Novos pedidos aparecerão aqui automaticamente."),
           ...rows.map(o=>h("label",{key:o.id,className:"hkOrder"+(current.includes(o.id)?" chosen":"")+(focus===o.person?" focused":"")},
             h("input",{type:"checkbox",checked:current.includes(o.id),disabled:!canGroup(o)||current.length>=8&&!current.includes(o.id),onChange:()=>toggle(o)}),
             h("span",null,h("b",{style:{color:tone(o)}},"#"+o.id+" · "+stage(o)),h("span",{className:"hkAge",style:{color:tone(o)}},info.get(o.id).age?info.get(o.id).age+" de espera · "+info.get(o.id).details:"Sem horário"),h("span",null,places[o.person].street+" · "+places[o.person].district))))),
         large&&h("button",{className:"primary wide",onClick:close},"Ver circuito e entregador"))),
     h("small",null,"Simulação · pontos fictícios. Pedidos não prontos e do iFood são apenas para consulta. Pedidos despachados ficam em Em entrega."))
 }
 function RoadMap({plan}){
   const [large,button]=useExpand()
   const box=useRef(null),[error,fail]=useState(false),[retry,again]=useState(0)
   useEffect(()=>{
     let active=true,map,watch
     fail(false)
     loadLeaflet().then(L=>{
       if(!active)return
       map=L.map(box.current,{scrollWheelZoom:false})
       let loaded=0
       L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19,referrerPolicy:"origin"}).on("tileload",()=>loaded++).on("load",()=>{if(active&&!loaded)fail(true)}).addTo(map)
       const bounds=[...plan.points]
       const lines=plan.legs.map(leg=>leg.steps.flatMap(step=>step.geometry.coordinates.map(([x,y])=>[y,x])))
       lines.forEach((line,i)=>{
         bounds.push(...line)
         L.polyline(line,{color:"white",weight:9}).addTo(map)
         if(i<lines.length-1)L.polyline(line,{color:"#7025b4",weight:5}).bindTooltip("Entrega "+(i+1)).addTo(map)
       })
       if(lines.length){
         const back=lines.at(-1)
         L.polyline(back,{color:"#087866",weight:6,dashArray:"10 8"}).bindTooltip("Retorno à loja").addTo(map)
       }
       plan.points.slice(0,-1).forEach((pt,i)=>{
         const label=i?String(i):"Loja"
         const title=i?i+" · "+places[plan.groups[i-1][0].person].street:"Loja · saída e retorno"
         const icon=L.divIcon({className:"delivery-pin",iconSize:[i?32:56,32],html:'<div class="hkPin '+(i?'':'base')+'">'+label+'</div>'})
         const info=document.createElement("b");info.textContent=title
         L.marker(pt,{icon,title}).bindPopup(info).addTo(map)
       })
       const fit=()=>{map.invalidateSize();map.fitBounds(bounds,{padding:[38,38],maxZoom:16,animate:false})}
       fit();watch=new ResizeObserver(fit);watch.observe(box.current)
     }).catch(()=>{if(active)fail(true)})
     return ()=>{active=false;watch?.disconnect();map?.remove()}
   },[plan,retry])
   return h("div",{className:large?"hkFull":""},h("div",{className:"hkBar"},h("b",null,"Trajeto"),button),h("div",{ref:box,className:"hkRoad",hidden:error,"aria-label":"Circuito de entrega com retorno à loja"}),error&&h("button",{className:"soft",onClick:()=>again(retry+1)},"Recarregar mapa"))
 }
 async function getRoad(url,signal){
   const res=await fetch("https://router.project-osrm.org/"+url,{signal:AbortSignal.any?AbortSignal.any([signal,AbortSignal.timeout(6800)]):signal})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(data.code!=="Ok")throw Error()
   return data
 }
 async function planTrip(orders,signal){
   const sets=groups(orders)
   const points=[shop,...sets.map(g=>coords(g[0].person))]
   let order,road=false,legs=[],route
   try{
     const table=await getRoad("table/v1/driving/"+path(points)+"?annotations=duration,distance",signal)
     if(table.durations.length!==points.length)throw Error()
     order=solve(table.durations,table.distances)
     road=true
   }catch{
     if(signal.aborted)throw Error()
     const dist=points.map(([a,b])=>points.map(([c,d])=>Math.hypot((a-c)*111,(b-d)*102.6)))
     order=solve(dist)
   }
   const pts=[shop,...order.map(i=>points[i]),shop]
   try{
     const data=await getRoad("route/v1/driving/"+path(pts)+"?steps=true&overview=false&geometries=geojson&continue_straight=false",signal)
     const r=data.routes[0]
     if(r.legs.length!==pts.length-1||!r.legs.every(l=>l.steps?.every(step=>step.geometry?.coordinates)))throw Error()
     route=r;legs=r.legs
   }catch{}
   return {groups:order.map(i=>sets[i-1]),points:pts,legs,route,road}
 }
 function Circuit({orders,driver,busy,start}){
   const [plan,set]=useState(null),[retry,again]=useState(0)
   useEffect(()=>{
     if(!orders.length)return
     let active=true
     const ctrl=new AbortController()
     const delay=setTimeout(async()=>{
       const timer=setTimeout(()=>ctrl.abort(),15000)
       try{const result=await planTrip(orders,ctrl.signal);if(active)set(result)}
       catch{if(active)set(false)}
       finally{clearTimeout(timer)}
     },450)
     return ()=>{active=false;clearTimeout(delay);ctrl.abort()}
   },[retry])
   const retryButton=h("button",{className:"soft",onClick:()=>{set(null);again(retry+1)}},"Recalcular pelas ruas")
   if(!orders.length)return h("p",null,"Selecione pedidos para montar o circuito.")
   if(!plan)return plan===false?retryButton:h("p",{role:"status"},"Comparando percursos de ida e volta…")
   const {route,legs,groups:stops,road}=plan
   let elapsed=0
   return h("div",{className:"hkTrip"},
     h("div",{className:"hkSummary"},h("div",null,"Circuito completo",h("strong",null,route?km(route.distance):"Sem distância")),
       h("div",null,"Tempo em trânsito",h("strong",null,route?minutes(route.duration):"Sem previsão"))),
     h("p",null,road?"Ordem de menor tempo estimado pelas ruas, incluindo a volta.":"Ordem aproximada em linha reta, incluindo a volta. Não foi possível comparar as ruas."),
     (!road||!route)&&retryButton,
     h(RoadMap,{plan}),
     route&&h("div",{className:"hkKey"},h("b",null,"Entregas"),h("b",null,"Volta à loja")),
     h("p",null,"Simulação em Oswaldo Cruz · pontos fictícios. OSRM usa vias de carro, sem trânsito nem tempo de atendimento."),
     ...links(plan.points),
     h("h3",null,"Saída da loja · "+stops.length+(stops.length===1?" parada":" paradas")),
     ...stops.map((group,i)=>{
       const p=places[group[0].person],leg=legs[i]
       if(leg)elapsed+=leg.duration
       return h("div",{className:"stop",key:group[0].id},h("span",null,i+1),h("div",null,h("b",null,p.street),
         h("p",null,group.map(o=>"#"+o.id).join(" · ")+" · "+p.district+" · "+p.name),
         leg&&h("small",null,km(leg.distance)+" neste trecho · chegada em "+minutes(elapsed))))
     }),
     h("div",{className:"hkReturn"},h("b",null,"Retorno à loja"),route&&h("span",null,km(legs.at(-1).distance)+" · "+minutes(legs.at(-1).duration))),
     h("button",{className:"primary wide",disabled:busy,onClick:()=>start(stops.flat().map(o=>o.id))},orders.some(o=>o.status!==2)?"Aguardando pedidos prontos":"Iniciar rota com "+driver))
 }
 return {WaitBadge,priority,oldest,Circuit,DriverTrip,LiveMap,canGroup,visibleOrders,solve,planTrip,links}
}


