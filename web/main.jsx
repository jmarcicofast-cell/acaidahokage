import {createElement as h,useState,useEffect,useRef} from "react"
import {createRoot} from "react-dom/client"
import {createClient} from "@supabase/supabase-js"
import {DriverTrip} from "../app/sections"
import Home from "../app/page"
import {Shop} from "../app/shared"
import {platform} from "../app/platform"
import {items,places,stages,money,drivers,time} from "../lib/menu"

import {Access, readLanding} from "./Access"

const landing=readLanding()
const supabase = createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY)
const tabs = {gerente:[0,1,2,3,4,5],proprietário:[0,1,2,3,4,5],atendimento:[0,1],caixa:[2],estoque:[3]}
platform.assets="./public/"
platform.menu="?cardapio"

const profileNames = {
  gerente:"Administrador", proprietário:"Proprietário", atendimento:"Atendimento",
  caixa:"Caixa", estoque:"Estoque", entregador:"Entregador", cliente:"Cliente"
}

function ProfileIcon({name}){
  const paths = {
    next:"m9 6 6 6-6 6",
    exit:"M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m-1-8h12m-5-5 5 5-5 5",
    close:"M6 6l12 12M18 6 6 18",
    lock:"M7 10V7a5 5 0 0 1 10 0v3m-11 0h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM12 15v2"
  }
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"
    stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round"><path d={paths[name]}/></svg>
}

function Avatar({user}){
  const words=user.email.split("@")[0].split(/[._+-]+/).filter(Boolean)
  const initials=words.length>1 ? words[0][0]+words[1][0] : words[0]?.slice(0,2)
  return <span className="memberAvatar" aria-hidden="true">{initials?.toUpperCase()}</span>
}

function AccountButton({user,role,onOpen}){
  return <div className="memberDock">
    <button type="button" className="memberToggle" onClick={onOpen}
      aria-label="Minha conta" aria-haspopup="dialog" title="Minha conta">
      <Avatar user={user}/>
      <span className="memberTitle">Minha conta<small>{profileNames[role]}</small></span>
      <ProfileIcon name="next"/>
    </button>
  </div>
}

function Account({user,team,run,access,error,onClose,signOut}){
  const dialog=useRef(null)
  const [message,set]=useState("")
  const [role,choose]=useState("atendimento")
  const [leaving,setLeaving]=useState(false)
  useEffect(()=>{
    const box=dialog.current
    box.showModal()
    return ()=>box.close()
  },[])
  async function submit(event){
    event.preventDefault()
    const form=event.currentTarget
    const fields=Object.fromEntries(new FormData(form))
    set("")
    if(await run({kind:"assign",...fields,driver:Number(fields.driver)})){
      set("Permissão atualizada.")
      form.reset()
      choose("atendimento")
    }
  }
  async function exit(){
    setLeaving(true)
    if(!await signOut())setLeaving(false)
  }
  return <dialog className="memberDialog" ref={dialog} aria-labelledby="member-heading"
    onCancel={onClose} onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
    <section className="profileBox">
      <div className="memberHead">
        <h2 id="member-heading">Minha conta</h2>
        <button type="button" aria-label="Fechar minha conta" onClick={onClose}><ProfileIcon name="close"/></button>
      </div>
      <div className="memberInfo">
        <Avatar user={user}/>
        <div><b>{user.email}</b><p>{profileNames[access]}</p></div>
      </div>
      <a className="memberOption" href="?recuperar"><ProfileIcon name="lock"/>Alterar senha<ProfileIcon name="next"/></a>
      <details className="memberCode"><summary>Código da conta</summary><code>{user.id}</code></details>
      {error && <p role="alert" className="error">{error}</p>}
      {team && <details className="memberTeam"><summary>Gerenciar equipe</summary>
        <p>Use o e-mail e o código disponíveis em Minha conta da pessoa cadastrada.</p>
        <form onSubmit={submit}>
          <label>E-mail da pessoa<input name="email" type="email" required/></label>
          <label>Código da conta<input name="target" required/></label>
          <label>Função<select name="role" value={role} onChange={e=>choose(e.target.value)}>
            {Object.keys(tabs).filter(r=>r!=="proprietário").concat("entregador").map(r=><option key={r} value={r}>{profileNames[r]}</option>)}
          </select></label>
          {role==="entregador" && <label>Entregador de teste<select name="driver">{drivers.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>}
          <button className="primary">Salvar acesso</button>
          {message && <p role="status">{message}</p>}
        </form>
        {Object.entries(team).map(([target,m])=><article key={target} className="sheet">
          <b>{m.email}</b><p>{profileNames[m.role]} {drivers[m.driver]}</p>
          <button className="link" onClick={()=>run({kind:"assign",target,email:m.email,role:"cliente"})}>Remover da equipe</button>
        </article>)}
      </details>}
      <button className="memberOption memberExit" disabled={leaving} onClick={exit}>
        <ProfileIcon name="exit"/>{leaving?"Saindo…":"Sair da conta"}
      </button>
    </section>
  </dialog>
}

function Orders({orders,driver,run}){
  if(driver)orders=[...orders].sort((a,b)=>(a.trip??0)-(b.trip??0)||(a.position??0)-(b.position??0))

  return <section className="historyList">
    <h2>{driver?"Minhas entregas":"Meus pedidos"}</h2>
    {driver && <DriverTrip orders={orders}/>}
    {!orders.length && <p>{driver?"Nenhuma entrega atribuída.":"Você ainda não fez pedidos."}</p>}
    {orders.map(o=><article className="sheet" key={o.id}>
      <div className="apart"><b>#{o.id} · {stages[o.status]}</b><span>{money(o.total)}</span></div>
      <p>{time(o.created)} · {places[o.person].street} · {places[o.person].district}</p>
      {driver && <button className="primary gap" onClick={()=>run({kind:"advance",id:o.id,from:3,key:crypto.randomUUID()})}>Concluir entrega</button>}
    </article>)}
  </section>
}

const baseMenu=items.map(x=>({...x}))
function MenuEditor({state,call}){
  const dialog=useRef(null)
  const [draft,set]=useState(null),[error,fail]=useState(""),[busy,wait]=useState(false)
  function choose(index){
    const item=(state.catalog??baseMenu)[index]
    set({...item,index,version:state.menuVersion??0,price:(item.price/100).toFixed(2).replace(".",",")})
    fail("")
  }
  async function save(event){
    event.preventDefault()
    if(busy)return
    if(!/^\d{1,4}([,.]\d{1,2})?$/.test(draft.price)||!Number(draft.price.replace(",",".")))return fail("Informe um preço de R$ 0,01 a R$ 9.999,99.")
    wait(true)
    try{
      const {name,size,desc,index,version}=draft
      await call({kind:"editMenu",name,size,desc,index,version,price:Math.round(Number(draft.price.replace(",","."))*100)})
      dialog.current.close()
      fail("")
      set(null)
    }catch(e){fail(e.message)}finally{wait(false)}
  }
  const control={width:"100%",boxSizing:"border-box",padding:11,border:"1px solid #ddd3e5",background:"white",borderRadius:10,fontSize:16,color:"#29173b"}
  const field=(key,label,max)=>h("label",{key,style:{display:"grid",gap:4,fontWeight:600}},label,
    h(key==="desc"?"textarea":"input",{style:control,rows:3,required:true,maxLength:max,inputMode:key==="price"?"decimal":undefined,
      value:draft[key],onChange:e=>set({...draft,[key]:e.target.value})}))
  return h("div",{style:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:14}},
    h("button",{className:"soft",onClick:()=>{choose(0);dialog.current.showModal()}},"Editar cardápio"),
    draft===null&&dialog.current!=null&&h("small",{role:"status"},"Cardápio salvo."),
    h("dialog",{ref:dialog,"aria-label":"Editar cardápio",onCancel:e=>{if(busy)e.preventDefault()},style:{margin:"auto",width:"min(460px,94vw)",maxHeight:"91dvh",overflow:"auto",border:0,borderRadius:18,padding:22,color:"#29173b",boxShadow:"0 16px 70px #210b4133"}},
      draft&&h("form",{onSubmit:save},h("fieldset",{disabled:busy,style:{display:"grid",gap:13,border:0,padding:0,minWidth:0}},
        h("h2",null,"Editar cardápio"),
        h("label",null,"Produto",h("select",{style:control,value:draft.index,onChange:e=>choose(Number(e.target.value))},
          ...items.map((p,i)=>h("option",{key:i,value:i},p.name+" · "+p.size)))),
        field("name","Nome",70),field("desc","Descrição",350),
        h("div",{style:{display:"grid",gap:10,gridTemplateColumns:"1fr 1fr"}},field("size","Tamanho",24),field("price","Preço (R$)",7)),
        h("small",null,"Altera o cardápio da loja. A receita de estoque e o catálogo do iFood continuam iguais."),
        error&&h("p",{role:"alert",style:{color:"#a21c40"}},error),
        h("div",{className:"apart"},h("button",{type:"button",className:"soft",onClick:()=>dialog.current.close()},"Cancelar"),
          h("button",{className:"primary",type:"submit"},busy?"Salvando…":"Salvar alterações"))))))
}
function Store({user}){
  const [data,update]=useState(null)
  const [error,fail]=useState("")
  const [profile,open]=useState(false)
  const current=useRef(null)
  async function call(action){
    if(action?.kind==="create")action={...action,menuVersion:current.current?.state.menuVersion??0}
    const {data:result,error}=await supabase.functions.invoke("hokage-store",{body:{action}})
    if(error){
      const reason=await error.context?.json?.().catch(()=>null)
      throw Error(reason?.error || "Falha ao acessar a loja. Verifique a conexão.")
    }
    if(!current.current || result.revision>=current.current.revision){
      items.forEach((p,i)=>Object.assign(p,result.state.catalog?.[i]??baseMenu[i]))
      current.current=result
      update(result)
    }
    fail("")
    return result
  }
  async function run(action){
    try{await call(action);return true}
    catch(e){fail(e.message);return false}
  }
  const role=data?.role
  const management=Boolean(tabs[role]) && !new URLSearchParams(location.search).has("cardapio")
  useEffect(()=>{
    if(management)return
    run()
    const sync=()=>{if(!document.hidden)run()}
    const timer=setInterval(sync,10000)
    window.addEventListener("focus",sync)
    return ()=>{clearInterval(timer);window.removeEventListener("focus",sync)}
  },[management])
  platform.call=call
  platform.role=role
  platform.name=user.email.split("@")[0]
  platform.tabs=tabs[role]??[]
  const driver=role==="entregador"
  async function signOut(){
    try {
      const {error}=await supabase.auth.signOut({scope:"local"})
      if (!error) return true
    }catch{}
    fail("Não foi possível sair. Confira a conexão e tente novamente.")
    return false
  }
  const accountButton=<AccountButton user={user} role={role} onOpen={()=>open(true)}/>
  platform.menuEditor=management && ["gerente","proprietário"].includes(role) ? h(MenuEditor,{state:data.state,call}) : null
  platform.account=management ? accountButton : null
  return <div className={management?"management":""}>
    {data && !management && <div className="profileBar">
      {driver && <img className="profileLogo" src="./public/logo-hokage.webp" alt="Açaí da Hokage"/>}
      {tabs[role] && <a href="./" className="link">Voltar ao painel</a>}
      {accountButton}
    </div>}
    {error && !profile && !management && <div className="error" role="alert">
      {error}<button onClick={()=>run()}>Atualizar</button>
      {!data && <button onClick={signOut}>Sair</button>}
    </div>}
    {!data ? !error && <p className="center">Consultando loja…</p>
      : management ? <Home key={role}/>
      : <>{!driver && <Shop/>}<Orders driver={driver} orders={data.state.orders} run={run}/></>}
    {profile && data && <Account user={user} access={role} team={data.team} run={run} error={error}
      onClose={()=>open(false)} signOut={signOut}/>}
  </div>
}

createRoot(document.getElementById("root")).render(
  <Access auth={supabase.auth} landing={landing} Store={Store}/>
)
