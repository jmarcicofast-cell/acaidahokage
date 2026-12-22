/* Açaí da Hokage · decorações do tema "Vila Escondida do Açaí".
   Só adiciona elementos decorativos (aria-hidden) e efeitos visuais.
   Não altera dados, textos funcionais nem o comportamento do app. */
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
  function hero() {
    const h = document.querySelector(".shop .hero")
    if (!h) return
    if (!h.querySelector(".hk-bubble")) h.appendChild(el("span", "hk-bubble", "<em>Jutsu de açaí!</em>Feito pela Hokage, do jeito que você monta."))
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

  /* ---- mantém decorações após re-renderizações ---- */
  function refresh() { hero(); access() }
  let queued = false
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; refresh() }) } })
    .observe(document.body, { childList: true, subtree: true })

  sky()
  refresh()
})()
