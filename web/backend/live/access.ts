import {applyCoupon,type CouponBook} from "./coupons.ts"
import {correctOrderDate} from "./lib/order-date.mjs"
import {productPaused,optionPaused,setAvailability} from "./lib/availability.ts"
import {sizeView,setSizes,sized} from "./lib/sizes.ts"
import { mutate, Issue, type State } from "./lib/logic.ts"
import { drivers, items } from "./lib/menu.ts"
import {assemblyDecision} from "./lib/assembly-plan.mjs"
import type {DeliveryQuote} from "./delivery.ts"

import {editCatalog,menuProducts,menuCategories,menuComplements} from "./lib/menuCatalog.ts"

export type Member = { role: string, driver?: number, email: string }
export type Destination={name:string,street:string,district:string,phone:string}

export type Store = {
  state: State
  coupons?:CouponBook
  team: Record<string, Member>
  customers: Record<number, string>
  destinations?:Record<number,Destination>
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
  const choiceGroups=Object.fromEntries(Object.entries(state.menuGroups??{}).map(([i,groups])=>[i,groups.filter(g=>g.options!==sized(state,Number(i))).map(g=>({...g,options:g.options.map(o=>({name:o.name,price:o.price,paused:optionPaused(state,g,o),image:o.image,mode:o.mode}))}))]))
  const limited = {
    storePaused:!!state.availability?.closed,
    production:state.production===true,
    choiceGroups,
    menuPhotos:state.menuPhotos,sizeOptions:sizeView(state,role==='estoque'),
    catalog:menuProducts(state).map(({name,size,desc,price,priceMode,category,weightGrams,serves,art},i)=>({name,size,desc,price,priceMode,category,weightGrams,serves,art,paused:productPaused(state,i)})), menuVersion:state.menuVersion,
    orders: orders.map(({assembly,prepRecipe,dateHistory,...order}) => ({...order,...(role==="atendimento"?{assembly,prepRecipe}:{}),catalog:order.catalog?.map(({name,size,desc,price})=>({name,size,desc,price})),key:order.channel === 0 ? String(order.id) : order.key})),
    ...(role === "caixa" && { cash: state.cash, closed: state.closed }),
    ...(role === "estoque" && { stockMeta:state.stockMeta, extraStock:state.extraStock,stock: state.stock, moves: state.moves, buying: state.buying })
  }
  return { role, state: full ? {...state,availability:state.availability??{},storePaused:!!state.availability?.closed,choiceGroups,sizeOptions:sizeView(state,true),catalog:menuProducts(state).map((p,i)=>({...p,paused:productPaused(state,i)})),menuCategories:menuCategories(state),menuComplements:menuComplements(state)} : limited, team: uid === owner ? store.team : undefined }
}

export function act(store: Store, uid: string, owner: string, action: Parameters<typeof mutate>[1], quote?:DeliveryQuote) {
  const {role} = view(store, uid, owner)
  const {kind} = action
  const full = role === "proprietário" || role === "gerente"
  if(kind==="orderDate"){
    if(!full)throw new Issue("Somente a gerência pode corrigir a data do pedido.")
    const order=store.state.orders.find(o=>o.id===action.id)
    if(!order)throw new Issue("Pedido não encontrado.")
    const result=correctOrderDate(order,action,uid)
    if(result.error)throw new Issue(result.error)
    return {dup:result.dup===true,id:order.id}
  }
  // Use the existing atomic store-revision write for saved progress and release.
  if(kind==="assemblySave"||kind==="assemblyFinish"){
    if(!full&&role!=="atendimento")throw new Issue("Acesso restrito à montagem.")
    const order=store.state.orders.find(o=>o.id===action.id)
    if(kind==="assemblyFinish"&&order?.status===2&&order.assembly?.completedAt)return {dup:true,id:order.id}
    const decision=assemblyDecision(order,action,items)
    if(decision.error||!order)throw new Issue(decision.error??"Pedido não encontrado.")
    if(kind==="assemblyFinish"){
      // Use the existing transition to preserve acceptance, payment and stock rules.
      const result=mutate(store.state,{kind:"advance",id:order.id,from:1,key:action.key})
      order.assembly={checks:decision.checks!,version:decision.version!,completedAt:Date.now()}
      return result
    }
    order.assembly={checks:decision.checks!,version:decision.version!}
    return {dup:false}
  }
  if(kind==="advance"&&action.from===1&&(full||role==="atendimento")){
    throw new Issue("Abra a aba Montagem e conclua a conferência antes de marcar pronto.")
  }
  if(kind==="menuAvailability"){if(!full)throw new Issue("Acesso restrito para este perfil.");return setAvailability(store.state,action)}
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
    let receipt
    try {
      receipt = mutate(store.state,{kind,person,q,method,paymentMode:action.paymentMode,sizes:action.sizes,choices:action.choices,cupNames:action.cupNames,menuVersion:action.menuVersion,channel:0,key:uid+"-"+key},undefined,quote,action.coupon===undefined?undefined:order=>{
        if(action.checkout!==true||!quote)throw new Issue("Use o cupom no checkout do cardápio.")
        applyCoupon(store,order,uid,action.coupon)
      })
    } catch (error) {
      if (error instanceof Issue && error.message.startsWith("Estoque insuficiente")) {
        throw new Issue("Um item do seu pedido está indisponível no momento. Volte ao cardápio para escolher outra opção.")
      }
      throw error
    }
    if(receipt.id) store.customers[receipt.id] = uid
    return receipt
  }
  const allowed = full ||
    (role === "atendimento" && ["pickupComplete","acceptOrder","rejectOrder","advance","cancel","dispatch","transfer","create","ifoodUpdate"].includes(kind)) ||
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




