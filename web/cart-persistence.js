// The public Pages build imports this file directly. Never store credentials or
// address/payment details here. The old key is retained to recover existing carts.
export const CART_KEY = 'hokage.pending.v1'
const HOUR = 3600000
const DAY = 24 * HOUR

export function cartSignature(product) {
  return JSON.stringify([product.name, product.size,
    (product.sizeOptions || []).map(v => [v.index, v.name]),
    (product.groups || []).map(g => [g.name, g.options.map(o => o.name)])])
}

export function createCartStorage({getLocal, getSession, now = Date.now} = {}) {
  let memory = null
  function read(getter) {
    try {
      const v = JSON.parse(getter?.()?.getItem(CART_KEY) ?? 'null')
      return v && Array.isArray(v.cart) && Number.isFinite(v.until) ? v : null
    } catch { return null }
  }
  function write(getter, record) {
    try {
      const storage = getter?.()
      if (!storage) return false
      storage.setItem(CART_KEY, JSON.stringify(record))
      return true
    } catch { return false }
  }
  function latest() {
    // Legacy records have no savedAt. Prefer the local copy on ties. A timestamped
    // empty record prevents the stale session backup from reviving a completed cart.
    return [read(getLocal), read(getSession), memory].filter(Boolean)
      .sort((a,b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))[0] ?? null
  }
  function load() {
    const record = latest()
    if (!record || record.until <= now() || (!record.cart.length && !record.cups?.length)) return null
    return {...record, cups: record.cupUntil > now() && Array.isArray(record.cups) ? record.cups : [],
      active: record.cupUntil > now() ? record.active : null}
  }
  function save(cart, cups = [], active = null, catalog = []) {
    const time = now()
    const stamp = x => {
      const product = catalog[x.index]
      return x.needsReview || !product ? {...x} : {...x, signature: cartSignature(product)}
    }
    const record = {cart: cart.map(stamp), cups: cups.map(stamp), active,
      version: catalog[0]?.menuVersion ?? 0, savedAt: Math.max(time, (latest()?.savedAt ?? 0) + 1),
      until: time + (cart.length ? DAY : cups.length ? HOUR : DAY), cupUntil: time + HOUR}
    memory = record
    const local = write(getLocal, record)
    const session = write(getSession, record)
    return local || session
  }
  return {load, save}
}

// Index positions can change when the menu is edited. Recover by unique names
// and then validate against current prices and availability; never silently swap
// a customer's selected toppings for a different option at the same index.
function uniqueIndex(items, predicate) {
  const matches = items.flatMap((item, i) => predicate(item) ? [i] : [])
  return matches.length === 1 ? matches[0] : -1
}
export function restoreCartLine(line, catalog, savedVersion, calculate) {
  const reject = () => ({line:{...line,needsReview:true}, valid:false, priceChanged:false})
  if (!line || !Number.isInteger(line.index) || typeof line.id !== 'string' ||
      typeof line.cupName !== 'string' || !line.cupName.trim() ||
      !Array.isArray(line.choices) || !line.choices.every(Array.isArray)) return reject()
  let next = {...line, choices: line.choices.map(ids => [...ids])}
  // Strict positional fallback for old records that predate signatures.
  if (!line.signature) {
    if (!catalog[line.index] || savedVersion !== (catalog[0]?.menuVersion ?? 0)) return reject()
  } else {
    let prev
    try { prev = JSON.parse(line.signature) } catch { return reject() }
    if (!Array.isArray(prev) || !Array.isArray(prev[2]) || !Array.isArray(prev[3])) return reject()
    const [name, size, sizes, groups] = prev
    const index = uniqueIndex(catalog, p => p.name === name && p.size === size)
    // Accept the original index only if its exact signature agrees, including
    // in legacy menus with duplicate product names.
    const current = catalog[line.index]
    if (current && cartSignature(current) === line.signature) next.index = line.index
    else if (index >= 0) next.index = index
    else return reject()
    const p = catalog[next.index]
    if (cartSignature(p) !== line.signature) {
      const liveSizes = p.sizeOptions || []
      if (sizes.length || liveSizes.length) {
        const oldSize = sizes.find(v => Array.isArray(v) && v[0] === line.variant)
        const pos = oldSize ? uniqueIndex(liveSizes, v => v.name === oldSize[1]) : -1
        if (pos < 0) return reject()
        next.variant = liveSizes[pos].index
      }
      const liveGroups = p.groups || []
      const choices = liveGroups.map(() => [])
      for (let i=0; i<line.choices.length; i++) {
        const ids = line.choices[i]
        if (!ids.length) continue
        const old = groups[i]
        if (!Array.isArray(old) || !Array.isArray(old[1])) return reject()
        const groupPos = uniqueIndex(liveGroups, g => g.name === old[0])
        if (groupPos < 0) return reject()
        const g = liveGroups[groupPos]
        for (const k of ids) {
          const optionPos = uniqueIndex(g.options, o => o.name === old[1][k])
          if (optionPos < 0) return reject()
          choices[groupPos].push(optionPos)
        }
      }
      next.choices = choices
    }
  }
  const p = catalog[next.index]
  if (!p || next.choices.length !== (p.groups || []).length ||
      next.choices.some(ids => new Set(ids).size !== ids.length || ids.some(k => !Number.isInteger(k) || k < 0))) return reject()
  let price
  try { price = calculate(next) } catch { return reject() }
  if (!price.valid || !Number.isSafeInteger(price.total) || price.total <= 0) return reject()
  const changed = next.total !== price.total
  delete next.needsReview
  return {line:{...next,total:price.total,signature:cartSignature(p)},valid:true,priceChanged:changed}
}
