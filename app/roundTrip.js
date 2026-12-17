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
 function RoadMap({plan}){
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
   return h("div",null,h("div",{ref:box,className:"hkRoad",hidden:error,"aria-label":"Circuito de entrega com retorno à loja"}),error&&h("button",{className:"soft",onClick:()=>again(retry+1)},"Recarregar mapa"))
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
     h("button",{className:"primary wide",disabled:busy,onClick:()=>start(stops.flat().map(o=>o.id))},"Iniciar rota com "+driver))
 }
 return {Circuit,DriverTrip,solve,planTrip,links}
}
