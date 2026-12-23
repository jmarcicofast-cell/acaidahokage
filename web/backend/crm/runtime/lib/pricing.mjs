// Prices are integer cents. Missing mode is the legacy fixed-price behavior.
export function pricingMode(value) {
  return value === 'from' ? 'from' : 'fixed'
}
export function availableOption(group, option, sized) {
  const mode = option.mode ?? (group.type === 'Ingredientes' ? 'pending' : 'none')
  return !option.paused && mode !== 'pending' && !(sized && mode === 'base')
}
// Minimum strictly positive checkout price, respecting required counts, max,
// availability and the rule allowing at most one base replacement per cup.
export function minimumPrice(base, groups = [], sized = false) {
  if (!Number.isSafeInteger(base) || base < 0) return null
  let states = new Map([[base > 0 ? '0:1' : '0:0', base]])
  const put = (map, key, value) => {
    if (!map.has(key) || value < map.get(key)) map.set(key, value)
  }
  for (const group of groups) {
    const min = group.min ?? (group.required ? 1 : 0)
    const max = group.max ?? (group.type === 'Especificações' ? 1 : Math.max(1, group.options.length))
    let local = new Map([['0:0:0', 0]])
    for (const option of group.options) {
      if (!availableOption(group, option, sized) || !Number.isSafeInteger(option.price) || option.price < 0) continue
      const next = new Map(local)
      for (const [key, value] of local) {
        const [count, replacement, paid] = key.split(':').map(Number)
        const usesBase = replacement + Number(option.mode === 'base')
        if (count < max && usesBase <= 1) {
          put(next, [count + 1, usesBase, Number(Boolean(paid || option.price))].join(':'), value + option.price)
        }
      }
      local = next
    }
    const combined = new Map()
    for (const [key, amount] of local) {
      const [count, replacement, paid] = key.split(':').map(Number)
      if (count < min || count > max) continue
      for (const [globalKey, total] of states) {
        const [previousBase, previousPaid] = globalKey.split(':').map(Number)
        if (previousBase + replacement <= 1) put(combined, [previousBase + replacement, Number(Boolean(previousPaid || paid))].join(':'), total + amount)
      }
    }
    states = combined
  }
  const valid = [...states.values()].filter(v => v > 0)
  return valid.length ? Math.min(...valid) : null
}
export function validUnitPrice(base, extras) {
  return Number.isSafeInteger(base) && Number.isSafeInteger(extras) && base >= 0 && extras >= 0 && base + extras > 0
}

