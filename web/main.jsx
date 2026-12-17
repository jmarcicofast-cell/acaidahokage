import {useState,useEffect,useRef} from "react"
import {createRoot} from "react-dom/client"
import {createClient} from "@supabase/supabase-js"
import Home from "../app/page"
import {Shop} from "../app/shared"
import {platform} from "../app/platform"
import {places,stages,money,drivers,time} from "../lib/menu"

const recoveryHash=new URLSearchParams(location.hash.slice(1))
const initialRecovery=recoveryHash.get("type")==="recovery"&&recoveryHash.has("access_token")
const authRedirect=location.origin+location.pathname
const supabase = createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY)
const tabs = {gerente:[0,1,2,3],proprietário:[0,1,2,3],atendimento:[0,1],caixa:[2],estoque:[3]}
platform.assets="./public/"
platform.menu="?cardapio"

function Login({notice=""}){
  const [mode,setMode]=useState("login")
  const [email,setEmail]=useState("")
  const [busy,setBusy]=useState(false)
  const [message,notify]=useState(notice)
  function changeMode(next){setMode(next);notify("")}
  function authError(error){
    if(error.status===429)return "Limite de e-mails atingido. Aguarde antes de tentar novamente."
    if(error.code==="email_address_not_authorized")return "O serviço de e-mail ainda não está habilitado para este endereço. Fale com o suporte."
    if(error.code==="email_not_confirmed")return "Confirme seu e-mail ou solicite o reenvio."
    if(error.code==="invalid_credentials")return "E-mail ou senha incorretos. Confira os dados ou use Esqueci minha senha."
    return "Não foi possível concluir. Verifique os dados e tente novamente."
  }
  async function submit(event){
    event.preventDefault()
    if(busy)return
    const address=email.trim().toLowerCase()
    if(/@gmaill\.com$/i.test(address)){notify("Confira o endereço: Gmail termina em @gmail.com.");return}
    setBusy(true);notify("")
    try{
      if(mode==="recover"||mode==="resend"){
        const result=mode==="recover"
          ? await supabase.auth.resetPasswordForEmail(address,{redirectTo:authRedirect})
          : await supabase.auth.resend({type:"signup",email:address,options:{emailRedirectTo:authRedirect}})
        if(result.error)notify(authError(result.error))
        else notify(mode==="recover"?"Se a conta existir, enviaremos um link para redefinir a senha. Confira a caixa de entrada e o spam.":"Se o cadastro estiver pendente, enviaremos a confirmação. Se já estiver confirmado, entre ou recupere sua senha.")
        return
      }
      const form=new FormData(event.currentTarget)
      const credentials={email:address,password:form.get("password")}
      const result=mode==="register"
        ? await supabase.auth.signUp({...credentials,options:{emailRedirectTo:authRedirect}})
        : await supabase.auth.signInWithPassword(credentials)
      if(result.error)notify(authError(result.error))
      else if(mode==="register"&&!result.data.session){
        setMode("login")
        notify("Se o cadastro for novo, confira a confirmação no e-mail. Se já tiver conta, entre ou recupere sua senha.")
      }
    }catch{notify("Não foi possível conectar. Tente novamente.")}
    finally{setBusy(false)}
  }
  const emailOnly=mode==="recover"||mode==="resend"
  return <section className="loginBox sheet">
    <img className="brandLogo" src="./public/logo-hokage.webp" alt=""/>
    <h1 className="brandTitle">Açaí da Hokage</h1>
    <p>{mode==="recover"?"Recuperar senha":mode==="resend"?"Reenviar confirmação":mode==="register"?"Criar conta":"Loja de teste · Pedidos simulados"}</p>
    <form onSubmit={submit}>
      <label>E-mail<input name="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label>
      {!emailOnly&&<label>Senha<input name="password" type="password" autoComplete={mode==="register"?"new-password":"current-password"} minLength={mode==="register"?8:undefined} required/></label>}
      {message&&<p role="status">{message}</p>}
      <button className="primary" disabled={busy}>{busy?"Aguarde…":mode==="recover"?"Enviar link de recuperação":mode==="resend"?"Reenviar confirmação":mode==="register"?"Criar conta":"Entrar"}</button>
    </form>
    <div className="authLinks">
      {mode==="login"?<><button className="link" disabled={busy} onClick={()=>changeMode("register")}>Criar conta</button><button className="link" disabled={busy} onClick={()=>changeMode("recover")}>Esqueci minha senha</button><button className="link" disabled={busy} onClick={()=>changeMode("resend")}>Reenviar confirmação</button></>:<button className="link" disabled={busy} onClick={()=>changeMode("login")}>Voltar para entrar</button>}
    </div>
  </section>
}

function ResetPassword({done}){
  const [busy,setBusy]=useState(false)
  const [message,notify]=useState("")
  async function submit(event){
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    const password=form.get("password")
    if(password!==form.get("repeat")){notify("As senhas não coincidem.");return}
    setBusy(true);notify("")
    try{
      const result=await supabase.auth.updateUser({password})
      if(result.error){notify("Não foi possível alterar a senha. Solicite um novo link se ele tiver expirado.");return}
      await supabase.auth.signOut({scope:"local"})
      done()
    }catch{notify("Não foi possível conectar. Tente novamente.")}
    finally{setBusy(false)}
  }
  return <section className="loginBox sheet">
    <img className="brandLogo" src="./public/logo-hokage.webp" alt="Açaí da Hokage"/>
    <h1>Crie uma nova senha</h1>
    <form onSubmit={submit}>
      <label>Nova senha<input name="password" type="password" autoComplete="new-password" minLength={8} required/></label>
      <label>Confirme a senha<input name="repeat" type="password" autoComplete="new-password" minLength={8} required/></label>
      {message&&<p role="status">{message}</p>}
      <button className="primary" disabled={busy}>{busy?"Salvando…":"Salvar nova senha"}</button>
    </form>
  </section>
}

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

function App(){
  const [session,set]=useState(undefined)
  const [recovery,setRecovery]=useState(initialRecovery)
  const [notice,setNotice]=useState("")
  useEffect(()=>{
    const {data}=supabase.auth.onAuthStateChange((event,session)=>{
      if(event==="PASSWORD_RECOVERY")setRecovery(true)
      set(session)
    })
    return ()=>data.subscription.unsubscribe()
  },[])
  function done(){
    setRecovery(false);setNotice("Senha alterada. Entre com sua nova senha.")
    history.replaceState(null,"",location.pathname)
  }
  if(session===undefined)return <p>Carregando…</p>
  if(recovery&&session)return <ResetPassword done={done}/>
  if(recovery&&!session)return <Login notice="Link de recuperação inválido ou expirado. Solicite um novo link."/>
  return session ? <Store key={session.user.id} user={session.user}/> : <Login notice={notice}/>
}
createRoot(document.getElementById("root")).render(<App/>)
