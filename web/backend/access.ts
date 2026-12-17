import { products,saveProduct,saveMaterial,mutate, Issue, type State } from "../../lib/logic.ts"
import { drivers, items } from "../../lib/menu.ts"

export type Member = { role: string, driver?: number, email: string }
export type Store = {
  state: State
  team: Record<string, Member>
  customers: Record<number, string>
}
export const roles = ["gerente", "atendimento", "caixa", "estoque", "entregador"]
export function view(store: Store, uid: string, owner: string) {
  const member = store.team[uid]
  const role = owner === uid ? "proprietário" : member?.role ?? "cliente"
  const full = role === "proprietário" || role === "gerente"
  const state = store.state
  const orders = state.orders.filter(order => {
    if (full || role === "atendimento") return true
    if (role === "cliente") return store.customers[order.id] === uid
    return role === "entregador" && order.status === 3 && order.driver === member.driver
  })
  const limited = {
    catalog:state.catalog, menuVersion:state.menuVersion,
    orders: orders.map(order => ({...order,...(order.catalog&&{catalog:order.catalog.map(({use,...details})=>details)}),key:order.channel === 0 ? String(order.id) : order.key})),
    ...(role === "caixa" && { cash: state.cash, closed: state.closed }),
    ...(role === "estoque" && { stock: state.stock, moves: state.moves, buying: state.buying })
  }
  const menu=products(state)
  return { role, state: {...(full?state:limited),materials:state.materials,products:full?menu:menu.map(p=>({...p,variants:p.variants.map(({size,price})=>({size,price}))}))}, team: uid === owner ? store.team : undefined }
}

export function act(store: Store, uid: string, owner: string, action: Parameters<typeof mutate>[1]) {
  const {role} = view(store, uid, owner)
  const {kind} = action
  const full = role === "proprietário" || role === "gerente"
  if(kind==="saveProduct"||kind==="saveMaterial"){
    if(!full&&!(role==="estoque"&&kind==="saveMaterial"))throw new Issue("Acesso restrito para este perfil.")
    if(kind==="saveMaterial")saveMaterial(store.state,action)
    else saveProduct(store.state,action)
    return {dup:false}
  }
  if(kind==="editMenu"){
    if(store.state.products)throw new Issue("Atualize o painel para editar o cardápio.")
    if(!full)throw new Issue("Acesso restrito para este perfil.")
    const s=store.state
    if(action.version!==(s.menuVersion??0))throw new Issue("Outra pessoa alterou o cardápio. Feche e abra novamente.")
    const index=action.index
    if(typeof index!=="number"||!Number.isInteger(index)||index<0||index>=items.length)throw new Issue("Produto inválido.")
    function field(value:unknown,max:number){
      if(typeof value!=="string"||!value.trim()||value.trim().length>max)throw new Issue("Confira os campos do produto.")
      return value.trim()
    }
    const price=action.price
    if(typeof price!=="number"||!Number.isInteger(price)||price<1||price>999999)throw new Issue("Preço inválido.")
    const next=(s.catalog??items).map(({name,size,desc,price})=>({name,size,desc,price}))
    next[index]={name:field(action.name,70),size:field(action.size,24),desc:field(action.desc,350),price}
    s.catalog=next
    s.menuVersion=(s.menuVersion??0)+1
    return {dup:false}
  }
  if (kind === "create" && (role === "cliente" || action.channel === 0 || action.channel === undefined)) {
    if (!/^[a-zA-Z0-9_-]{8,42}$/.test(action.key)) throw new Issue("Referência inválida.")
    const {person,q,method,key} = action
    const receipt = mutate(store.state,{kind,person,q,method,lines:action.lines,menuVersion:action.menuVersion,channel:0,key:uid+"-"+key})
    if(receipt.id) store.customers[receipt.id] = uid
    return receipt
  }
  const allowed = full ||
    (role === "atendimento" && ["advance","cancel","dispatch","create","ifoodUpdate"].includes(kind)) ||
    (role === "caixa" && ["cash","close","reopen"].includes(kind)) ||
    (role === "estoque" && (kind === "stock" || kind === "buy")) ||
    (role === "entregador" && kind === "advance" && action.from === 3 &&
      store.state.orders.some(o => o.id === action.id && o.status === 3 && o.driver === store.team[uid].driver))
  if(!allowed) throw new Issue("Acesso restrito para este perfil.")
  return mutate(store.state,action)
}

export function assign(store: Store, target: string, email: string, role: string, driver?: number) {
  if(role === "cliente") {
    delete store.team[target]
    return
  }
  if(!roles.includes(role)) throw new Issue("Função inválida.")
  if(role === "entregador") {
    if(typeof driver !== "number" || !Number.isInteger(driver) || !drivers[driver]) throw new Issue("Selecione um entregador.")
    if(Object.entries(store.team).some(([id,m])=>id !== target && m.driver === driver)) throw new Issue("Este entregador já possui uma conta.")
  }
  store.team[target] = {email,role,driver:role === "entregador" ? driver : undefined}
}
