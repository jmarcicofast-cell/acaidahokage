// Share one Realtime subscription and one location watch across all open cards.
export function trackingTools(React,loadLeaflet){
  const {createElement:h,createContext,useState,useContext,useRef,useEffect}=React
  const Context=createContext(null)
  const table="hokage_tracking"
  const eligible=o=>o.status===3 && o.delivery!=="ifood" && o.driver!=null
  const keyFor=id=>"hokage:pickup:"+id
  function optedIn(id){
    try{return sessionStorage.getItem(keyFor(id))==="on"}catch{return false}
  }
  function withTimeout(query){
    return typeof AbortSignal!=="undefined" && AbortSignal.timeout?
      query.abortSignal(AbortSignal.timeout(10000)):query
  }
  function Provider({client,role,orders,children}){
    const driver=role==="entregador"
    const visible=driver || ["proprietário","gerente","atendimento"].includes(role)
    const active=visible?orders.filter(eligible).map(o=>o.id).sort((a,b)=>a-b).join(","):""
    const [rows,setRows]=useState({})
    const [ready,setReady]=useState(false)
    const [failed,setFailed]=useState(false)
    const [now,setNow]=useState(Date.now)
    const [enabled,enable]=useState({})
    const [retry,restart]=useState(0)
    const [gps,status]=useState("")
    const refresh=useRef(()=>{})
    const apply=useRef(()=>{})
    useEffect(()=>{
      setReady(false)
      setFailed(false)
      if(!active){setRows({});return}
      const ids=active.split(",").map(Number)
      setRows(prev=>Object.fromEntries(ids.filter(id=>prev[id]).map(id=>[id,prev[id]])))
      let stopped=false,live=false,sequence=0,nextSync=0,reading=false
      function update(row,deleted=false){
        if(stopped || !row || (!deleted && !ids.includes(row.order_id)))return
        sequence++
        setRows(prev=>{
          const copy={...prev}
          if(deleted){
            for(const id of ids)if(copy[id]?.id===row.id)delete copy[id]
          }else{
            const last=copy[row.order_id]
            if(last?.id===row.id && last.reported_at &&
              (!row.reported_at || Date.parse(last.reported_at)>Date.parse(row.reported_at)))return prev
            copy[row.order_id]=row
          }
          return copy
        })
      }
      apply.current=update
      async function sync(){
        if(stopped || document.hidden || reading)return
        const request=sequence
        reading=true
        nextSync=Date.now()+(live?15000:4000)
        try{
          const {data,error}=await withTimeout(client.from(table).select("*").in("order_id",ids))
          if(stopped)return
          if(error)throw error
          if(request!==sequence){nextSync=0;return}
          setRows(Object.fromEntries(data.map(row=>[row.order_id,row])))
          setReady(true)
          setFailed(false)
        }catch{
          if(!stopped){setFailed(true);nextSync=Date.now()+4000}
        }finally{reading=false}
      }
      refresh.current=sync
      sync()
      const channel=client.channel("delivery-gps-"+active)
        .on("postgres_changes",{schema:"public",table,event:"*"},event=>{
          if(stopped)return
          const removed=event.eventType==="DELETE"
          update(removed?event.old:event.new,removed)
          if(removed || event.eventType==="INSERT")nextSync=Math.min(nextSync,Date.now()+4000)
        }).subscribe(state=>{
          if(stopped)return
          live=state==="SUBSCRIBED"
          nextSync=0
        })
      const tick=setInterval(()=>{
        if(document.hidden)return
        setNow(Date.now())
        if(Date.now()>=nextSync)sync()
      },1000)
      document.addEventListener("visibilitychange",sync)
      window.addEventListener("online",sync)
      return ()=>{
        stopped=true
        clearInterval(tick)
        document.removeEventListener("visibilitychange",sync)
        window.removeEventListener("online",sync)
        client.removeChannel(channel)
        refresh.current=apply.current=()=>{}
      }
    },[active,client,role])

    function share(id,on){
      try{
        if(on)sessionStorage.setItem(keyFor(id),"on")
        else sessionStorage.removeItem(keyFor(id))
      }catch{}
      enable(prev=>({...prev,[id]:on}))
    }
    async function pickup(row){
      try{
        const query=client.from(table).update({picked_at:"now"}).eq("id",row.id).is("picked_at",null).select()
        const {data,error}=await withTimeout(query).single()
        if(error || !data)throw error
        apply.current(data)
        share(row.id,true)
        return true
      }catch{refresh.current();return false}
    }
    const sending=driver?Object.values(rows)
      .filter(row=>row.picked_at && orders.some(o=>o.id===row.order_id && eligible(o)) && (enabled[row.id]??optedIn(row.id)))
      .map(row=>row.id).sort().join(","):""
    useEffect(()=>{
      status("")
      if(!sending)return
      const geo=navigator.geolocation
      if(!geo){status("GPS indisponível. Abra a loja no navegador do celular.");return}
      const ids=sending.split(",")
      let stopped=false,busy=false,denied=false,lastSend=0,lastFix=0,lastCheck=Date.now(),watch
      const options={enableHighAccuracy:true,maximumAge:0,timeout:12000}
      function problem(err){
        if(stopped)return
        denied=err.code===1
        status(denied?"Permita a localização nas configurações do navegador e tente de novo.":"Sem sinal de GPS. Procurando sua localização…")
      }
      async function send({coords,timestamp}){
        if(stopped || busy || denied || document.hidden || Date.now()-timestamp>20000 || timestamp<=lastFix)return
        if(Date.now()-lastSend<3000)return
        const {latitude,longitude,accuracy}=coords
        if(![latitude,longitude,accuracy].every(Number.isFinite))return
        lastSend=Date.now()
        lastFix=timestamp
        busy=true
        const fix={latitude,longitude,accuracy:Math.round(accuracy),captured_at:new Date(timestamp).toISOString()}
        try{
          const {data,error}=await withTimeout(client.from(table).update(fix).in("id",ids).not("picked_at","is",null).select())
          if(stopped)return
          if(error)throw error
          data.forEach(row=>apply.current(row))
          if(data.length!==ids.length)refresh.current()
          status("")
        }catch{
          if(!stopped)status("Falha ao enviar o GPS. Confira a conexão e a hora do celular.")
        }finally{busy=false}
      }
      function check(){
        if(denied || document.hidden || busy || Date.now()-lastCheck<12000 || Date.now()-lastSend<12000)return
        lastCheck=Date.now()
        geo.getCurrentPosition(send,problem,options)
      }
      try{watch=geo.watchPosition(send,problem,options)}catch{problem({code:1})}
      const timer=setInterval(check,3000)
      function resume(){lastCheck=0;check()}
      document.addEventListener("visibilitychange",resume)
      window.addEventListener("online",resume)
      return ()=>{
        stopped=true
        clearInterval(timer)
        if(watch!=null)geo.clearWatch(watch)
        document.removeEventListener("visibilitychange",resume)
        window.removeEventListener("online",resume)
      }
    },[client,sending,retry])
    return h(Context.Provider,{value:{rows,now,ready,failed,gps,share,sending,pickup,role,
      retry:()=>restart(n=>n+1),reload:()=>refresh.current()}},children)
  }

  function PositionMap({row,stale,compact}){
    const box=useRef(null),layer=useRef(null),latest=useRef(row)
    const [failed,fail]=useState(false),[attempt,retry]=useState(0)
    latest.current=row
    function move(){
      if(!layer.current)return
      const {map,marker,ring}=layer.current
      const r=latest.current
      const point=[r.latitude,r.longitude]
      marker.setLatLng(point)
      ring.setLatLng(point).setRadius(r.accuracy)
      map.panTo(point,{animate:false})
    }
    useEffect(()=>{
      let closed=false,map,observer
      fail(false)
      loadLeaflet().then(L=>{
        if(closed)return
        const r=latest.current
        const point=[r.latitude,r.longitude]
        map=L.map(box.current,{scrollWheelZoom:false,dragging:false,touchZoom:!compact,
          zoomControl:!compact,doubleClickZoom:false,attributionControl:true,keyboard:!compact})
        map.attributionControl.setPrefix(false)
        map.setView(point,16)
        let loaded=0
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
          attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
          maxZoom:19,referrerPolicy:"origin"
        }).on("tileload",()=>loaded++).on("load",()=>{if(!closed&&!loaded)fail(true)}).addTo(map)
        const ring=L.circle(point,{radius:r.accuracy,weight:1,fillOpacity:.09,color:"#7237b5"}).addTo(map)
        const marker=L.marker(point,{title:"Entregador",keyboard:false,icon:L.divIcon({
          className:"gpsPin",iconSize:[22,22],iconAnchor:[11,11]
        })}).addTo(map)
        layer.current={map,marker,ring}
        if(typeof ResizeObserver!=="undefined"){
          observer=new ResizeObserver(()=>{if(!closed)map.invalidateSize({animate:false})})
          observer.observe(box.current)
        }
        move()
      }).catch(()=>{if(!closed)fail(true)})
      return ()=>{closed=true;layer.current=null;observer?.disconnect();map?.remove()}
    },[attempt,compact])
    useEffect(move,[row.latitude,row.longitude,row.accuracy])
    return h("div",{className:"gpsMapWrap"},
      h("div",{className:"gpsMap",ref:box,hidden:failed,"aria-label":stale?"Última posição do entregador":"Localização do entregador"}),
      failed&&h("button",{className:"link",onClick:()=>retry(n=>n+1)},"Recarregar mapa"))
  }

  function clock(value){
    return new Date(value).toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",second:"2-digit"})
  }
  function Card({order,compact=false,finish}){
    const ctx=useContext(Context)
    const [busy,lock]=useState(false),[error,fail]=useState("")
    if(!ctx || !eligible(order))return null
    const {ready,rows,failed,now,gps,sending,share,role}=ctx
    const row=rows[order.id]
    const driver=role==="entregador"
    const picked=Boolean(row?.picked_at)
    const hasFix=Boolean(row?.reported_at && Number.isFinite(row?.latitude) && Number.isFinite(row?.longitude))
    const age=hasFix?Math.max(0,Math.floor((now-Date.parse(row.captured_at))/1000)):0
    const sharing=driver && picked && sending.split(",").includes(row.id)
    const live=hasFix && !failed && age<30 && (!driver || (sharing && !gps))
    const title=live?"GPS ao vivo":hasFix?"Última posição":failed?"Rastreio sem conexão":
      !ready?"Consultando rastreio…":!row?"Entregador sem vínculo":!picked?"Aguardando retirada":"Aguardando GPS"
    const stamp=hasFix?clock(row.captured_at):picked?clock(row.picked_at):null
    const link=hasFix && "https://www.google.com/maps/search/?api=1&query="+row.latitude+","+row.longitude
    async function execute(action){
      if(busy)return
      lock(true);fail("")
      try{if(!await action())fail("Não foi possível confirmar. Atualize e tente de novo.")}
      catch{fail("Verifique a conexão e tente de novo.")}
      finally{lock(false)}
    }
    return h("section",{
        className:"gpsCard"+(compact?" gpsCompact":"")+(live?" gpsLive":hasFix?" gpsStale":""),
        "aria-label":"Rastreio do pedido "+order.id
      },
      h("div",{className:"gpsTitle"},h("strong",null,h("i",{"aria-hidden":true}),title),
        stamp&&h("time",null,stamp)),
      !row && !failed && ready && !compact && h("p",null,role==="proprietário"?
        "Vincule a conta do entregador em Minha conta → Gerenciar equipe.":"Aguardando vínculo da conta do entregador."),
      row && !picked && !driver && !compact && h("p",null,"O mapa aparece quando o entregador confirmar a retirada e liberar o GPS."),
      picked && !hasFix && !driver && !compact && h("p",null,"Retirada confirmada. O celular ainda não enviou uma posição."),
      hasFix && !driver && h(PositionMap,{row,stale:!live,compact,key:row.id}),
      hasFix && h("div",{className:"gpsFooter"},
        h("span",null,live?(compact?"± "+row.accuracy+" m":"Precisão de "+row.accuracy+" m"):
          age>=60?"Há "+Math.floor(age/60)+" min":age>=30?"Há "+age+" s":"Sem atualização"),
        h("a",{href:link,target:"_blank",rel:"noreferrer","aria-label":"Abrir a última posição do pedido "+order.id+" no mapa"},"Abrir mapa ↗")),
      failed && h("button",{className:"link",onClick:ctx.reload},"Atualizar rastreio"),
      driver && row && !picked && h("div",null,
        h("p",null,"Ao confirmar, você compartilha o GPS real deste celular com a loja até a entrega, o cancelamento ou a transferência. Mantenha o app aberto."),
        h("button",{className:"primary wide",disabled:busy,onClick:()=>execute(()=>ctx.pickup(row))},busy?"Confirmando…":"Confirmar retirada e iniciar GPS")),
      driver && picked && h("div",null,
        h("p",{role:"status"},sharing?(gps || "Mantenha o app aberto e a tela ligada para compartilhar sua localização com a loja."):"O GPS deste celular está pausado."),
        sharing && gps && h("button",{className:"link",onClick:ctx.retry},"Tentar novamente"),
        h("button",{className:"link",onClick:()=>share(row.id,!sharing)},sharing?"Pausar GPS":"Retomar GPS"),
        h("button",{className:"primary wide",disabled:busy,onClick:()=>execute(finish)},"Concluir entrega")),
      error && h("p",{className:"red",role:"alert"},error))
  }
  return {Provider,Card}
}
