import {useState,useEffect,useRef} from "react"
import {createRoot} from "react-dom/client"
import {createClient} from "@supabase/supabase-js"
import Home from "../app/page"
import {Shop} from "../app/shared"
import {platform} from "../app/platform"
import {places,stages,money,drivers,time} from "../lib/menu"

import {Access, readLanding} from "./Access"

const landing=readLanding()
const supabase = createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY)
const tabs = {gerente:[0,1,2,3],proprietário:[0,1,2,3],atendimento:[0,1],caixa:[2],estoque:[3]}
platform.assets="./public/"
platform.menu="?cardapio"

function Account({user,team,run}){
  const [message,set]=useState("")
  const [role,choose]=useState("atendimento")
  async function submit(event){
    event.preventDefault()
    const form=event.currentTarget
    const fields=Object.fromEntries(new FormData(form))
    if(await run({kind:"assign",...fields,driver:Number(fields.driver)})){
      set("Permissão atualizada.")
      form.reset()
      choose("atendimento")
    }
  }
  return <section className="profileBox sheet">
    <h2>Minha conta</h2><p>{user.email}</p>
    <a className="link" href="?recuperar">Alterar senha</a>
    <p>Código da conta</p><code>{user.id}</code>
    {team && <>
      <h2 className="gap">Equipe</h2>
      <p>Peça à pessoa que crie a conta e informe o e-mail e o código exibido em Minha conta.</p>
      <form onSubmit={submit}>
        <label>E-mail da pessoa<input name="email" type="email" required/></label>
        <label>Código da conta<input name="target" required/></label>
        <label>Função<select name="role" value={role} onChange={e=>choose(e.target.value)}>
          {Object.keys(tabs).filter(r=>r!=="proprietário").concat("entregador").map(r=><option key={r}>{r}</option>)}
        </select></label>
        {role==="entregador" && <label>Entregador de teste<select name="driver">{drivers.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>}
        <button className="primary">Salvar acesso</button>
        <p role="status">{message}</p>
      </form>
      {Object.entries(team).map(([target,m])=><article key={target} className="sheet">
        <b>{m.email}</b><p>{m.role} {drivers[m.driver]}</p>
        <button className="link" onClick={()=>run({kind:"assign",target,email:m.email,role:"cliente"})}>Remover da equipe</button>
      </article>)}
    </>}
  </section>
}

function Orders({orders,driver,run}){
  return <section className="historyList">
    <h2>{driver?"Minhas entregas":"Meus pedidos"}</h2>
    {!orders.length && <p>{driver?"Nenhuma entrega atribuída.":"Você ainda não fez pedidos."}</p>}
    {orders.map(o=><article className="sheet" key={o.id}>
      <div className="apart"><b>#{o.id} · {stages[o.status]}</b><span>{money(o.total)}</span></div>
      <p>{time(o.created)} · {places[o.person].street} · {places[o.person].district}</p>
      {driver && <button className="primary gap" onClick={()=>run({kind:"advance",id:o.id,from:3,key:crypto.randomUUID()})}>Concluir entrega</button>}
    </article>)}
  </section>
}

function Store({user}){
  const [data,update]=useState(null)
  const [error,fail]=useState("")
  const [profile,open]=useState(false)
  const current=useRef(null)
  async function call(action){
    const {data:result,error}=await supabase.functions.invoke("hokage-store",{body:{action}})
    if(error){
      const reason=await error.context?.json?.().catch(()=>null)
      throw Error(reason?.error || "Falha ao acessar a loja. Verifique a conexão.")
    }
    if(!current.current || result.revision>=current.current.revision){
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
  const management=tabs[role] && !location.search.includes("cardapio")
  useEffect(()=>{
    run()
    if(management && !profile)return
    const sync=()=>{if(!document.hidden)run()}
    const timer=setInterval(sync,10000)
    window.addEventListener("focus",sync)
    return ()=>{clearInterval(timer);window.removeEventListener("focus",sync)}
  },[management,profile])
  platform.call=call
  platform.role=role
  platform.name=user.email.split("@")[0]
  platform.tabs=tabs[role]??[]
  const driver=role==="entregador"
  return <div className={management&&!profile?"management":""}>
    <div className="profileBar">
      {(profile||driver) && <img className="profileLogo" src="./public/logo-hokage.webp" alt="Açaí da Hokage"/>}
      <b>{role}</b>
      <button className="link" onClick={()=>open(!profile)}>{profile?"Voltar":"Minha conta"}</button>
      <button className="soft" onClick={()=>supabase.auth.signOut({scope:"local"})}>Sair</button>
    </div>
    {error && <div className="error" role="alert">{error}<button onClick={()=>run()}>Atualizar</button></div>}
    {!data ? <p className="center">Consultando loja…</p>
      : profile ? <Account user={user} team={data.team} run={run}/>
      : management ? <Home key={role}/>
      : <>{!driver && <Shop/>}<Orders driver={driver} orders={data.state.orders} run={run}/></>}
  </div>
}

createRoot(document.getElementById("root")).render(
  <Access auth={supabase.auth} landing={landing} Store={Store}/>
)
