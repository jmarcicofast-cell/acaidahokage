import {createCustomer,orderChat,saveSettings,defaultConfig,type StoreConfig} from "./customer.ts"
import {sizeView,setSizes,sized} from "./lib/sizes.ts"
import { mutate, Issue, type State } from "./lib/logic.ts"
import { drivers } from "./lib/menu.ts"

import {editCatalog,menuProducts,menuCategories,menuComplements} from "./lib/menuCatalog.ts"

export type Member = { role: string, driver?: number, email: string }
export type Store = {
  state: State
  team: Record<string, Member>
  customers: Record<number, string>
  customerConfig?:StoreConfig
}
export const roles = ["gerente", "atendimento", "caixa", "estoque", "entregador"]
export function view(store: Store, uid: string, owner: string, customerPortal=false) {
  const member = store.team[uid]
  const role = customerPortal ? "cliente" : owner === uid ? "proprietário" : member?.role ?? "cliente"
  const full = role === "proprietário" || role === "gerente"
  const state = store.state
  const orders = state.orders.filter(order => {
    if (full || role === "atendimento") return true
    if (role === "cliente") return store.customers[order.id] === uid
    return role === "entregador" && order.status === 3 && order.driver === member.driver
  })
  const choiceGroups=Object.fromEntries(Object.entries(state.menuGroups??{}).map(([i,groups])=>[i,groups.filter(g=>g.options!==sized(state,Number(i))).map(g=>({...g,options:g.options.map(({name,price,paused,image,mode})=>({name,price,paused,image,mode}))}))]))
  const limited = {
    customerConfig:store.customerConfig??defaultConfig,
    choiceGroups,
    menuPhotos:state.menuPhotos,sizeOptions:sizeView(state,role==='estoque'),
    catalog:menuProducts(state).map(({name,size,desc,price,priceMode,category,weightGrams,serves,art})=>({name,size,desc,price,priceMode,category,weightGrams,serves,art})), menuVersion:state.menuVersion,
    orders: orders.map(order => ({...order,catalog:order.catalog?.map(({name,size,desc,price})=>({name,size,desc,price})),key:order.channel === 0 ? String(order.id) : order.key})),
    ...(role === "caixa" && { cash: state.cash, closed: state.closed }),
    ...(role === "estoque" && { stockMeta:state.stockMeta, extraStock:state.extraStock,stock: state.stock, moves: state.moves, buying: state.buying })
  }
  return { role, state: full ? {...state,customerConfig:store.customerConfig??defaultConfig,choiceGroups,sizeOptions:sizeView(state,true),catalog:menuProducts(state),menuCategories:menuCategories(state),menuComplements:menuComplements(state)} : limited, team: !customerPortal&&uid === owner ? store.team : undefined }
}

export function act(store: Store, uid: string, owner: string, action: Parameters<typeof mutate>[1], customerPortal=false) {
  const {role} = view(store, uid, owner,customerPortal)
  const {kind} = action
  const full = role === "proprietário" || role === "gerente"
  if(kind==="customerCheckout")return createCustomer(store,uid,action)
  if(kind==="orderChat")return orderChat(store,uid,full||role==="atendimento",action)
  if(kind==="customerSettings"){if(!full)throw new Issue("Acesso restrito.");return saveSettings(store,action.config)}
  if((customerPortal||role==="cliente")&&kind!=="customerCheckout")throw new Issue("Use o checkout do cardápio para realizar pedidos.")
  if(kind==="sizeStock"){if(!full)throw new Issue("Acesso restrito.");return setSizes(store.state,action)}
  if(kind==="supplier"){
    if(!full)throw new Issue("Acesso restrito para este perfil.")
    return mutate(store.state,action)
  }
  if(["editMenu","menuCategory","menuComplement"].includes(kind)){
    if(!full)throw new Issue("Acesso restrito para este perfil.")
    return editCatalog(store.state,action)
  }
  if (kind === "create" && (role === "cliente" || action.channel === 0 || action.channel === undefined)) {
    if (!/^[a-zA-Z0-9_-]{8,42}$/.test(action.key)) throw new Issue("Referência inválida.")
    const {person,q,method,key} = action
    const receipt = mutate(store.state,{kind,person,q,method,sizes:action.sizes,choices:action.choices,menuVersion:action.menuVersion,channel:0,key:uid+"-"+key})
    if(receipt.id) store.customers[receipt.id] = uid
    return receipt
  }
  const allowed = full ||
    (role === "atendimento" && ["advance","cancel","dispatch","transfer","create","ifoodUpdate"].includes(kind)) ||
    (role === "caixa" && ["cash","close","reopen"].includes(kind)) ||
    (role === "estoque" && (kind === "stock" || kind === "buy")) ||
    (role === "entregador" && kind === "advance" && action.from === 3 &&
      store.state.orders.some(o => o.id === action.id && o.status === 3 && o.driver === store.team[uid].driver))
  if(!allowed) throw new Issue("Acesso restrito para este perfil.")
  const {customerDelivery,...safeAction}=action
  return mutate(store.state,safeAction)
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



