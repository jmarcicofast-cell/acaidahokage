/* Açaí da Hokage · decorações do tema "Vila Escondida do Açaí".
   Só adiciona elementos decorativos (aria-hidden) e efeitos visuais.
   Também aplica a "Vitrine do topo" (balão, título, frase e foto) publicada
   pelo proprietário em public/ninja/hero.json e mostra o editor no painel.
   Não altera dados de pedidos nem o comportamento do app. */
(() => {
  "use strict"
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
  const A = "./public/ninja/"
  const IMGS = [A + "folha.svg", A + "baga.svg", A + "espiral.svg", A + "folha.svg", A + "baga.svg", A + "shuriken.svg"]
  const el = (tag, cls, html) => { const n = document.createElement(tag); n.className = cls; n.setAttribute("aria-hidden", "true"); if (html != null) n.innerHTML = html; return n }

  /* ---- o app injeta <style> em tempo de execução: mantém o tema por último ---- */
  const theme = document.querySelector('link[rel="stylesheet"][href*="ninja.css"]')
  function pin() { if (theme && document.head.lastElementChild !== theme) document.head.appendChild(theme) }
  new MutationObserver(pin).observe(document.head, { childList: true })
  pin()

  /* =========================================================
     Vitrine do topo (editável pelo painel)
     ========================================================= */
  const DEF = {
    title: "Jutsu de açaí!",
    text: "Feito pela Hokage, do jeito que você monta.",
    heading: "Monte seu açaí",
    subtitle: "Escolha o sabor, o tamanho e os extras.",
    photo: ""
  }
  let hero = { ...DEF }
  const REPO = { owner: "jmarcicofast-cell", repo: "acaidahokage", branch: "main", path: "public/ninja/hero.json" }
  const TOKEN_KEY = "hk-vitrine-token"
  const clean = d => ({
    title: String(d?.title ?? "").slice(0, 40).trim(),
    text: String(d?.text ?? "").slice(0, 160).trim(),
    heading: String(d?.heading ?? "").slice(0, 40).trim(),
    subtitle: String(d?.subtitle ?? "").slice(0, 140).trim(),
    photo: typeof d?.photo === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(d.photo) && d.photo.length < 900000 ? d.photo : ""
  })

  function setText(node, value, fallback) {
    if (!node) return
    const orig = node.nodeType === 1 ? (node.dataset.hkOrig ??= node.textContent) : (node.__hkOrig ??= node.textContent)
    const next = value || orig || fallback || ""
    if (node.textContent !== next) node.textContent = next
  }

  function applyHero() {
    const h = document.querySelector(".shop .hero")
    if (!h) return
    const b = h.querySelector(".hk-bubble")
    if (b) {
      let em = b.querySelector("em")
      if (!em) { em = document.createElement("em"); b.prepend(em) }
      setText(em, hero.title)
      let t = [...b.childNodes].find(n => n.nodeType === 3)
      if (!t) { t = document.createTextNode(""); b.appendChild(t) }
      setText(t, hero.text, DEF.text)
    }
    const div = h.querySelector(":scope > div")
    if (div) { setText(div.querySelector("h1"), hero.heading, DEF.heading); setText(div.querySelector("p"), hero.subtitle, DEF.subtitle) }
    const st = h.style
    if (hero.photo) { st.setProperty("--hk-photo", `url("${hero.photo}")`); st.setProperty("--hk-photo-pos", "center") }
    else { st.removeProperty("--hk-photo"); st.removeProperty("--hk-photo-pos") }
  }

  let latest = 0
  function acceptHero(data) {
    const when = Date.parse(data?.updated) || 0
    if (typeof data?.title !== "string" || when < latest || !data || typeof data !== "object") return
    latest = when
    hero = { ...DEF, ...clean(data) }
    applyHero()
  }
  let loading
  function loadHero() {
    if (loading) return loading
    // Pages pode estar uma publicação atrás. Consulte também a versão pública do arquivo.
    const read = async (url, headers={}) => {
      const r = await fetch(url, { cache: "no-store", headers, signal: AbortSignal.timeout?.(8000) })
      if (r.ok) acceptHero(await r.json())
    }
    loading = Promise.allSettled([
      read(A + "hero.json?v=" + Date.now()),
      read(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}/contents/${REPO.path}?ref=${REPO.branch}`, {Accept:"application/vnd.github.raw+json"})
    ]).finally(() => { loading = null })
    return loading
  }
  setInterval(() => { if (!document.hidden && document.querySelector(".shop .hero")) loadHero() }, 120000)
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadHero() })
  /* ---- desenhos flutuando ao fundo ---- */
  function sky() {
    if (document.querySelector(".hk-floating")) return
    const layer = el("div", "hk-floating")
    const n = innerWidth < 700 ? 7 : 14
    for (let i = 0; i < n; i++) {
      const p = el("i")
      const s = 18 + Math.random() * 34
      p.style.cssText = `left:${Math.random() * 100}%;--s:${s}px;--img:url("${IMGS[i % IMGS.length]}");--t:${(22 + Math.random() * 22).toFixed(1)}s;--d:${(-Math.random() * 40).toFixed(1)}s;--x:${(Math.random() * 160 - 80).toFixed(0)}px;--r:${(Math.random() > .5 ? 1 : -1) * (160 + Math.random() * 240).toFixed(0)}deg`
      layer.appendChild(p)
    }
    document.body.appendChild(layer)
  }

  /* ---- hero do cardápio: balão, selo e nuvens ---- */
  function heroDeco() {
    const h = document.querySelector(".shop .hero")
    if (!h) return
    if (!h.querySelector(".hk-bubble")) h.appendChild(el("span", "hk-bubble", `<em>${DEF.title}</em>${DEF.text}`))
    if (!h.querySelector(".hk-bubble-seal")) h.appendChild(el("span", "hk-bubble-seal", "火"))
    if (!h.querySelector(".hk-cloud")) { h.appendChild(el("span", "hk-cloud c1")); h.appendChild(el("span", "hk-cloud c2")) }
  }

  /* ---- tela de acesso: foto real do copo ---- */
  function access() {
    const art = document.querySelector(".access .accessArt")
    if (art && !art.querySelector(".hkAccessPhoto")) {
      const img = document.createElement("img")
      img.className = "hkAccessPhoto"; img.alt = ""; img.setAttribute("aria-hidden", "true"); img.decoding = "async"
      img.src = A + "copo-dome.webp"
      art.appendChild(img)
    }
  }

  /* ---- explosão de chakra (bagas) ao adicionar ao pedido ---- */
  const ADD = [".shop .addFlavor", ".hkCustomizeDialog footer .primary", ".hkCustomizeDialog .hkRequiredAdd"]
  function burst(x, y) {
    if (reduce) return
    const colors = ["#5b2a86", "#7d45b4", "#ff7a00", "#3fa34d", "#ffc83d"]
    for (let i = 0; i < 9; i++) {
      const d = document.createElement("span")
      const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 50
      d.style.cssText = `position:fixed;z-index:9999;left:${x}px;top:${y}px;width:${6 + Math.random() * 8}px;height:${6 + Math.random() * 8}px;border-radius:50%;background:${colors[i % colors.length]};border:2px solid #1d1230;pointer-events:none`
      document.body.appendChild(d)
      d.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        { transform: `translate(${Math.cos(a) * r - 50}%,${Math.sin(a) * r + 60}%) scale(.4)`, opacity: 0 }],
        { duration: 650 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => d.remove()
    }
  }
  document.addEventListener("click", e => {
    const b = e.target.closest?.(ADD.join(","))
    if (!b || b.disabled) return
    const r = b.getBoundingClientRect()
    burst(r.left + r.width / 2, r.top + r.height / 2)
  }, true)

  /* =========================================================
     Painel: aba "Vitrine" para editar o topo do site
     ========================================================= */
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.3 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z"/><path d="M19 19l2 2M5 19l-2 2"/></svg>'

  function isOwner() {
    const role = document.querySelector("aside .memberToggle small")?.textContent ?? ""
    return /propriet|gerente|administrad/i.test(role)
  }

  function vitrineButton() {
    if (!isOwner()) return
    const nav = document.querySelector("aside nav")
    if (!nav || nav.querySelector(".hkVitrineBtn")) return
    const b = document.createElement("button")
    b.type = "button"; b.className = "hkVitrineBtn"; b.innerHTML = ICON + "Vitrine"
    b.addEventListener("click", openEditor)
    nav.appendChild(b)
  }

  let dlg = null, photo = ""
  function ui(d) {
    const wrap = document.createElement("div")
    wrap.innerHTML = d
    return wrap.firstElementChild
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))

  function buildEditor() {
    dlg = ui(`<dialog class="hkVitrine" aria-labelledby="hkVT"><header><h2 id="hkVT">Vitrine do topo</h2>
      <button type="button" class="hkVx" aria-label="Fechar editor">×</button></header>
      <div class="hkVbody">
        <div class="hkVpreview" aria-hidden="true">
          <span class="hk-bubble"><em></em><span class="hkVpt"></span></span>
          <div class="hkVpText"><div class="hkVpTitle"></div><div class="hkVpSub"></div></div>
          <img class="hkVpPhoto" alt="">
        </div>
        <section class="hkVcard"><b>Balão de fala</b>
          <label>Título do balão<input class="hkVT" maxlength="40" placeholder="${esc(DEF.title)}"></label>
          <label>Texto do balão<textarea class="hkVX" maxlength="160" rows="2" placeholder="${esc(DEF.text)}"></textarea></label>
        </section>
        <section class="hkVcard"><b>Título e frase do topo</b>
          <label>Título grande<input class="hkVH" maxlength="40" placeholder="${esc(DEF.heading)}"></label>
          <label>Frase<input class="hkVS" maxlength="140" placeholder="${esc(DEF.subtitle)}"></label>
        </section>
        <section class="hkVcard"><b>Foto do topo</b>
          <div class="hkVphoto"><img class="hkVP" alt="Prévia da foto"><div>
            <input type="file" accept="image/jpeg,image/png,image/webp" id="hkVF" hidden>
            <label class="hkVpick" for="hkVF">Escolher foto</label>
            <button type="button" class="hkVdefault">Foto padrão</button>
            <small>JPG, PNG ou WEBP. Ajustamos para ficar leve no celular.</small>
          </div></div>
        </section>
        <details class="hkVgh"><summary>Código de publicação (GitHub) <span class="hkVok"></span></summary>
          <p>A Vitrine é publicada no repositório do site (GitHub Pages). Na primeira vez, informe um código de acesso do seu GitHub.
             Ele fica salvo <b>somente neste navegador</b> e pode ser apagado a qualquer momento.</p>
          <ol>
            <li>Abra <a href="https://github.com/settings/tokens/new?scopes=repo&amp;description=Acaidahokage%20Vitrine" target="_blank" rel="noopener">github.com/settings/tokens/new</a> (faça login como <b>jmarcicofast-cell</b>).</li>
            <li>Em <b>Note</b>, escreva <code>Acaidahokage Vitrine</code>. Em <b>Expiration</b>, escolha <code>90 days</code>. Marque a caixa <b>repo</b>.</li>
            <li>Clique em <b>Generate token</b>, copie o código e cole no campo abaixo.</li>
          </ol>
          <label>Seu código do GitHub<input type="password" class="hkVK" autocomplete="off" placeholder="ghp_..."></label>
          <button type="button" class="soft hkVcheck">Testar código</button>
          <button type="button" class="soft hkVforget">Apagar código deste navegador</button>
        </details>
      </div>
      <footer><span class="hkVstatus" aria-live="polite"></span>
        <button type="button" class="soft hkVcancel">Cancelar</button>
        <button type="button" class="primary hkVsave">Salvar e publicar</button></footer></dialog>`)
    const q = s => dlg.querySelector(s)
    const status = (m, err) => { const s = q(".hkVstatus"); s.textContent = m; s.classList.toggle("hkErr", !!err) }
    const tok = () => localStorage.getItem(TOKEN_KEY) || ""
    const tokenInput = q(".hkVK")
    if (tok()) tokenInput.value = tok()
    const mark = () => { q(".hkVok").textContent = tok() ? "· conectado" : "" }
    mark()

    function preview() {
      const p = { title: q(".hkVT").value.trim() || DEF.title, text: q(".hkVX").value.trim() || DEF.text,
        heading: q(".hkVH").value.trim() || DEF.heading, subtitle: q(".hkVS").value.trim() || DEF.subtitle, photo: photo }
      const b = q(".hk-bubble")
      b.querySelector("em").textContent = p.title
      b.querySelector(".hkVpt").textContent = p.text
      q(".hkVpTitle").textContent = p.heading
      q(".hkVpSub").textContent = p.subtitle
      const img = q(".hkVpPhoto")
      img.src = p.photo || A + "copo-trufado.webp"
      const vp = q(".hkVP")
      vp.src = p.photo || A + "copo-trufado.webp"
      return p
    }
    function fill(d) {
      photo = d.photo || ""
      q(".hkVT").value = d.title && d.title !== DEF.title ? d.title : ""
      q(".hkVX").value = d.text && d.text !== DEF.text ? d.text : ""
      q(".hkVH").value = d.heading && d.heading !== DEF.heading ? d.heading : ""
      q(".hkVS").value = d.subtitle && d.subtitle !== DEF.subtitle ? d.subtitle : ""
      preview()
    }
    dlg._fill = fill
    dlg.querySelectorAll("input,textarea").forEach(i => i.addEventListener("input", preview))

    async function compress(file) {
      const url = URL.createObjectURL(file)
      const im = new Image()
      await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error("Não foi possível abrir esta imagem.")); im.src = url })
      const W = 720, H = 960, s = Math.min(W / im.naturalWidth, H / im.naturalHeight, 1)
      const w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s)
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h
      const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h)
      URL.revokeObjectURL(url)
      return cv.toDataURL("image/jpeg", .84)
    }
    q("#hkVF").addEventListener("change", async e => {
      const f = e.target.files?.[0]; if (!f) return
      status("Preparando a foto…")
      try { photo = await compress(f); preview(); status("Foto pronta. Clique em Salvar e publicar.") }
      catch (err) { status(err.message, true) }
      e.target.value = ""
    })
    q(".hkVdefault").addEventListener("click", () => { photo = ""; preview(); status("Usando a foto padrão.") })

    async function gh(path, opts, token) {
      const r = await fetch("https://api.github.com" + path, {
        cache: "no-store", ...opts,
        headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
          ...(opts?.body ? { "Content-Type": "application/json" } : {}) }
      })
      const j = await r.json().catch(() => ({}))
      return { ok: r.ok, status: r.status, j }
    }
    const apiPath = `/repos/${REPO.owner}/${REPO.repo}/contents/${REPO.path}`

    async function checkToken(token) {
      const me = await gh("/user", {}, token)
      if (!me.ok) throw new Error(me.status === 401 ? "Código inválido ou expirado. Gere um novo no GitHub." : (me.j.message || "Falha ao falar com o GitHub."))
      const rep = await gh(`/repos/${REPO.owner}/${REPO.repo}`, {}, token)
      if (!rep.ok) throw new Error("O código não tem acesso ao repositório " + REPO.owner + "/" + REPO.repo + ". Marque a caixa \"repo\" ao gerar.")
      if (!rep.j.permissions?.push) throw new Error("O código não permite salvar. Gere outro marcando a caixa \"repo\".")
      return me.j.login
    }
    q(".hkVcheck").addEventListener("click", async () => {
      const token = tokenInput.value.trim()
      if (!token) return status("Cole o código do GitHub primeiro.", true)
      status("Testando código…")
      try {
        const login = await checkToken(token)
        localStorage.setItem(TOKEN_KEY, token); mark()
        status("Código válido. Conectado como " + login + ".")
      } catch (err) { status(err.message, true) }
    })
    q(".hkVforget").addEventListener("click", () => { localStorage.removeItem(TOKEN_KEY); tokenInput.value = ""; mark(); status("Código apagado deste navegador.") })

    async function publish(token, data) {
      const cur = await gh(`${apiPath}?ref=${REPO.branch}`, {}, token)
      let sha = cur.ok ? cur.j.sha : null
      if (!cur.ok && cur.status !== 404) throw new Error(cur.j.message || "Não foi possível ler a Vitrine atual.")
      const updated = new Date().toISOString()
      const body = { message: "Atualiza a vitrine do topo do site", branch: REPO.branch,
        content: btoa(unescape(encodeURIComponent(JSON.stringify({ ...data, updated })))) }
      if (sha) body.sha = sha
      const put = await gh(apiPath, { method: "PUT", body: JSON.stringify(body) }, token)
      if (!put.ok) throw new Error(put.status === 409 ? "Houve uma alteração recente. Feche, reabra o editor e salve de novo." : (put.j.message || "O GitHub recusou a publicação."))
      return updated
    }

    q(".hkVsave").addEventListener("click", async () => {
      const p = preview()
      const token = tokenInput.value.trim() || tok()
      if (!token) {
        dlg.querySelector(".hkVgh").open = true
        tokenInput.focus()
        return status("Informe o código de publicação do GitHub (abrimos as instruções).", true)
      }
      const btn = q(".hkVsave"); btn.disabled = true
      status("Validando código…")
      try {
        await checkToken(token)
        if (token !== tok()) { localStorage.setItem(TOKEN_KEY, token); mark() }
        status("Publicando no site…")
        const updated = await publish(token, p)
        acceptHero({ ...p, updated })
        status("Salvo no GitHub. A publicação no site pode levar alguns minutos.")
        setTimeout(() => { dlg.close(); vitrineButton() }, 2200)
      } catch (err) { status(err.message, true) }
      finally { btn.disabled = false }
    })
    const close = () => dlg.close()
    q(".hkVx").addEventListener("click", close)
    q(".hkVcancel").addEventListener("click", close)
    dlg.addEventListener("close", () => document.querySelector(".hkVitrineBtn")?.classList.remove("hkOn"))
    document.body.appendChild(dlg)
    return dlg
  }

  async function openEditor() {
    if (!dlg) buildEditor()
    document.querySelector(".hkVitrineBtn")?.classList.add("hkOn")
    dlg._fill({ ...hero })
    dlg.showModal()
    dlg.querySelector(".hkVT").focus()
    let edited = false
    const dirty = () => { edited = true }
    dlg.addEventListener("input", dirty)
    dlg.addEventListener("click", dirty)
    await loadHero()
    dlg.removeEventListener("input", dirty)
    dlg.removeEventListener("click", dirty)
    if (dlg.open && !edited) dlg._fill({ ...hero })
  }

  /* ---- mantém decorações após re-renderizações ---- */
  function refresh() { heroDeco(); applyHero(); access(); vitrineButton() }
  let queued = false
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; refresh() }) } })
    .observe(document.body, { childList: true, subtree: true })

  sky()
  refresh()
  loadHero()
})()
