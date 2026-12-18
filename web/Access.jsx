import {useState, useEffect, useRef} from "react"

// Capture the redirect intent before Supabase consumes the URL. Keep no credentials.
export function readLanding() {
  const query = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.slice(1))
  const param = name => hash.get(name) || query.get(name)
  return {
    recovery: param("type") === "recovery",
    failed: Boolean(param("error") || param("error_code")),
    recoverPage: query.has("recuperar"),
    catalog: query.has("cardapio")
  }
}

function icon(name) {
  const shapes = {
    mail: <><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/></>,
    lock: <><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></>,
    show: <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    hide: <path d="m3 3 18 18M9 5.5a10 10 0 0 1 3-.5c7 0 10 7 10 7a17 17 0 0 1-3 4M6 7a20 20 0 0 0-4 5s3 7 10 7c1.7 0 3-.4 4.3-1M10 10a3 3 0 0 0 4 4"/>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    back: <path d="M20 12H4m6-6-6 6 6 6"/>,
    test: <path d="M8 3h8m-6 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/>,
    check: <path d="m4 12 5 5L20 6"/>
  }
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>
}

function Frame({children}) {
  return <div className="access">
    <div className="accessCard">
      <div className="accessArt">
        <img src="./public/logo-hokage.webp" width="800" height="663" alt="Açaí da Hokage"/>
      </div>
      <div className="accessContent" role="main">{children}</div>
    </div>
    <p className="accessTest">{icon("test")} {new URLSearchParams(location.search).has("cardapio") ? "Delivery · Acesse sua conta de cliente" : "Acesso à loja"}</p>
  </div>
}

function Password({name="password", label, current=false, disabled}) {
  const [show, toggle] = useState(false)
  return <div className="accessField">
    <label htmlFor={name}>{label}</label>
    <div className="accessInput">{icon("lock")}
      <input id={name} name={name} type={show ? "text" : "password"} required disabled={disabled}
        placeholder={current ? "Digite sua senha" : name==="repeat" ? "Repita a senha" : "No mínimo 8 caracteres"}
        autoComplete={current ? "current-password" : "new-password"} minLength={current ? undefined : 8}/>
      <button type="button" disabled={disabled} onClick={()=>toggle(!show)}
        aria-label={(show ? "Ocultar " : "Mostrar ") + label.toLowerCase()}>{icon(show ? "hide" : "show")}</button>
    </div>
  </div>
}

const screens = {
  login: ["Entrar na loja", "Acesse sua conta com e-mail e senha.", "Entrar", "Entrando…"],
  register: ["Criar conta", "Use um e-mail que você consiga acessar.", "Criar conta", "Criando…"],
  recover: ["Recuperar senha", "Informe seu e-mail para receber o link de recuperação.", "Enviar link de recuperação", "Enviando…"],
  sent: ["Confira seu e-mail", "", "Reenviar link", "Enviando…"],
  confirm: ["Confirme seu e-mail", "", "Reenviar confirmação", "Enviando…"],
  reset: ["Criar nova senha", "Escolha uma senha diferente da anterior.", "Salvar e entrar", "Salvando…"]
}

function messageFor(error) {
  const messages = {
    invalid_credentials: "E-mail ou senha incorretos. Confira os dados ou toque em “Esqueci minha senha”.",
    same_password: "Essa é a sua senha atual. Escolha outra senha.",
    weak_password: "Escolha uma senha mais forte, com pelo menos 8 caracteres, letras e números.",
    email_address_invalid: "Confira se o e-mail está escrito corretamente.",
    email_address_not_authorized: "O envio para esse endereço ainda não está habilitado. Fale com a loja.",
    over_email_send_rate_limit: "O limite de e-mails foi atingido. Aguarde antes de pedir outro link.",
    signup_disabled: "O cadastro está indisponível no momento.",
    reauthentication_needed: "Para sua segurança, entre novamente ou solicite um novo link de recuperação."
  }
  if (messages[error?.code]) return messages[error.code]
  if (error?.status === 429) return "Muitas tentativas. Aguarde um pouco e tente novamente."
  if (!error?.status || error.status >= 500) return "Não foi possível conectar à loja. Tente novamente em instantes."
  return "Não foi possível concluir. Confira os dados e tente novamente."
}

const expired = "Este link expirou ou já foi usado. Peça um novo link para trocar sua senha."
const redirect = "https://jmarcicofast-cell.github.io/acaidahokage/?cardapio"

function AccessForm({auth, initial, notice="", user, finish, cancel}) {
  const [mode, setMode] = useState(initial)
  const [email, setEmail] = useState("")
  const [error, setError] = useState(notice)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  const [repeated, setRepeated] = useState(false)
  async function leaveReset(stale) {
    setBusy(true)
    try { await cancel(stale) }
    catch { setError("Não foi possível sair. Verifique sua conexão e tente de novo.") }
    finally { setBusy(false) }
  }
  const title = useRef(null)
  const first = useRef(true)
  const sending = useRef(false)
  const login = mode === "login", reset = mode === "reset", signup = mode === "register"
  const confirmation = mode === "confirm", awaiting = confirmation || mode === "sent"
  const [heading, intro, action, pending] = screens[mode]
  useEffect(()=>{
    if (first.current) first.current=false
    else title.current?.focus()
  }, [mode])
  useEffect(()=>{
    if (!wait) return
    const timer = setTimeout(()=>setWait(n=>n-1),1000)
    return ()=>clearTimeout(timer)
  }, [wait])

  function go(next, text="") {
    setError(text)
    setMode(next)
    setRepeated(false)
    const url = new URL(location.href)
    if (next === "recover" || next === "sent") url.searchParams.set("recuperar","")
    else url.searchParams.delete("recuperar")
    history.replaceState(null,"",url.pathname + url.search)
  }
  async function submit(event) {
    event.preventDefault()
    if (sending.current || (awaiting && wait)) return
    const form = new FormData(event.currentTarget)
    const address = (form.get("email") ?? email).trim().toLowerCase()
    const password = form.get("password")
    if (!reset && /@gmaill\.com$/i.test(address)) {
      setError("Confira o endereço. O Gmail termina em @gmail.com, com um L.")
      return
    }
    if ((reset || signup) && password !== form.get("repeat")) {
      setError("As senhas não coincidem. Digite a mesma senha nos dois campos.")
      return
    }
    sending.current=true
    setBusy(true)
    setError("")
    setEmail(address)
    try {
      if (reset) {
        const {data, error} = await auth.updateUser({password})
        if (error) throw error
        finish(data.user)
        return
      }
      if (login) {
        const {error} = await auth.signInWithPassword({email:address, password})
        if (error) throw error
        return
      }
      const options = {emailRedirectTo:redirect}
      if (signup) {
        const {data,error} = await auth.signUp({email:address,password,options})
        if (error) throw error
        if (data.session) return
        if (data.user?.identities?.length === 0) {
          go("login","Se você já tem conta, entre com sua senha ou toque em “Esqueci minha senha”.")
          return
        }
        go("confirm")
      } else {
        const {error} = confirmation
          ? await auth.resend({type:"signup",email:address,options})
          : await auth.resetPasswordForEmail(address,{redirectTo:redirect})
        if (error) throw error
        if (!awaiting) go("sent")
        else setRepeated(true)
      }
      setWait(60)
    } catch (reason) {
      if (reason.code === "email_not_confirmed") { setWait(0); go("confirm") }
      else if (reason.code === "user_already_exists" || reason.code === "email_exists")
        go("login","Se você já tem uma conta, entre ou recupere sua senha.")
      else if (reset && (reason.status === 401 || ["session_not_found","session_expired","otp_expired"].includes(reason.code)))
        await leaveReset(true)
      else setError(messageFor(reason))
    } finally {
      sending.current=false
      setBusy(false)
    }
  }
  const link = (text,next) => <button type="button" className="accessLink" disabled={busy} onClick={()=>go(next)}>{text}</button>
  return <Frame>
    <h1 tabIndex="-1" ref={title}>{heading}</h1>
    {intro && <p className="accessIntro">{intro}</p>}
    {reset && <p className="accessAddress">{user.email}</p>}
    {awaiting && <div className="accessMail" role="status">
      <p>{confirmation ? "Abra a mensagem de confirmação enviada para" : "Se houver uma conta, o link para criar uma nova senha será enviado para"}</p>
      <p className="accessAddress">{email}</p>
      <p>Abra o link mais recente. Confira também o spam.</p>
      {repeated && <p className="accessAgain">Novo envio solicitado.</p>}
    </div>}
    <form key={mode} onSubmit={submit} aria-busy={busy} onChange={()=>{if (error) setError("")}}>
      {!reset && !awaiting && <div className="accessField">
        <label htmlFor="email">E-mail</label>
        <div className="accessInput">{icon("mail")}
          <input id="email" name="email" placeholder="seu@email.com" type="email" autoCapitalize="none"
            autoComplete="username" spellCheck={false} required disabled={busy}
            value={email} onChange={e=>setEmail(e.target.value)}/>
        </div>
      </div>}
      {reset && <input type="hidden" name="username" value={user.email} autoComplete="username"/>}
      {(login || signup || reset) && <Password label={reset?"Nova senha":"Senha"} current={login} disabled={busy}/>}
      {(signup || reset) && <Password name="repeat" label="Confirmar senha" disabled={busy}/>}
      {login && <div className="accessForgot">{link("Esqueci minha senha","recover")}</div>}
      {error && <p className="accessError" role="alert">{error}</p>}
      <button className="accessSubmit" disabled={busy || (awaiting && wait>0)} type="submit">
        {busy ? pending : awaiting && wait ? "Reenviar em " + wait + "s" : action}
        {!busy && !awaiting && icon(reset ? "check" : "arrow")}
      </button>
    </form>
    {awaiting && <div className="accessHelp">{confirmation ? link("Esqueci minha senha","recover") : link("Corrigir e-mail","recover")}</div>}
    <div className="accessFoot">
      {login ? <>Ainda não tem conta? {link("Criar conta","register")}</>
        : <button className="accessLink" type="button" disabled={busy} onClick={()=>reset ? leaveReset(false) : go("login")}>
          {icon("back")}{reset ? "Cancelar e sair" : "Voltar para entrar"}
        </button>}
    </div>
  </Frame>
}

export function Access({auth, landing, Store}) {
  const [session, setSession] = useState(undefined)
  const [changing, change] = useState(landing.recovery || landing.recoverPage)
  const [invalid, setInvalid] = useState(landing.failed)
  const [slow, setSlow] = useState(false)
  const [success, setSuccess] = useState(false)
  const account = useRef(null)
  const home = location.pathname + (landing.catalog ? "?cardapio" : "")
  useEffect(()=>{
    const timer = setTimeout(()=>setSlow(true),12000)
    const {data} = auth.onAuthStateChange((event,next)=>{
      clearTimeout(timer)
      if (event==="SIGNED_OUT") {
        account.current=null
        change(false)
        setSuccess(false)
        history.replaceState(null,"",home)
      } else if (event==="PASSWORD_RECOVERY" || (event==="INITIAL_SESSION" && next && !landing.failed && (landing.recovery || landing.recoverPage))) {
        account.current=next?.user.id
        setInvalid(false)
        change(true)
        history.replaceState(null,"",location.pathname+"?recuperar")
      } else if (event==="INITIAL_SESSION" && (landing.failed || (landing.recovery && !next))) {
        setInvalid(true)
        history.replaceState(null,"",location.pathname+"?recuperar")
      } else if (event==="SIGNED_IN" && next && !account.current) {
        change(false)
        setInvalid(false)
        history.replaceState(null,"",home)
      }
      if (next && account.current && account.current !== next.user.id) {
        account.current=null
        change(false)
      }
      setSession(next)
    })
    return ()=>{ clearTimeout(timer); data.subscription.unsubscribe() }
  },[auth, landing, home])
  function finish(user) {
    if (!user || user.id !== session?.user.id) return
    account.current=null
    history.replaceState(null,"",home)
    setSuccess(true)
    change(false)
  }
  async function cancel(stale) {
    const {error} = await auth.signOut({scope:"local"})
    if (error) throw error
    setInvalid(stale)
    if (stale) history.replaceState(null,"",location.pathname+"?recuperar")
  }
  if (session===undefined) return <Frame><p role="status">{slow ? "A conexão com a loja está demorando." : "Verificando acesso…"}</p>
    {slow && <button className="accessSubmit" onClick={()=>location.reload()}>Tentar novamente</button>}</Frame>
  if (!session) return <AccessForm key={invalid?"expired":"access"} auth={auth}
    initial={invalid || changing ? "recover" : "login"} notice={invalid ? expired : ""}/>
  if (invalid) return <Frame>
    <h1>Link inválido</h1>
    <p className="accessIntro">O link expirou ou já foi usado. Há uma conta conectada neste navegador.</p>
    <p className="accessAddress">{session.user.email}</p>
    <div className="accessFoot">
      <button className="accessSubmit" onClick={()=>{account.current=session.user.id; setInvalid(false); change(true)}}>Alterar senha desta conta</button>
      <button className="accessLink" onClick={()=>{setInvalid(false);change(false);history.replaceState(null,"",home)}}>Voltar à loja</button>
    </div>
  </Frame>
  if (changing && account.current===session.user.id)
    return <AccessForm key={"reset-"+session.user.id} auth={auth} user={session.user} initial="reset" finish={finish} cancel={cancel}/>
  return <>
    {success && <div className="accessDone" role="status">{icon("check")} Senha alterada com sucesso.
      <button type="button" onClick={()=>setSuccess(false)}>Fechar</button></div>}
    <Store key={session.user.id} user={session.user}/>
  </>
}
