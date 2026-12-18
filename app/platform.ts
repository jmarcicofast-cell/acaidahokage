import type { ReactNode } from "react"
import type { Order } from "../lib/logic"

export const platform = {
  deliveryConfig: null as import("../lib/realDelivery").DeliveryConfig|null,
  tracking: undefined as undefined | ((order:Order,compact?:boolean|"row")=>ReactNode),
  menuEditor: null as ReactNode,
  account: null as ReactNode,
  assets: "/",
  menu: "/pedir",
  name: "Juliana",
  role: "Administradora",
  tabs: [0,1,2,3,6],
  call: undefined as undefined | ((body?:object)=>Promise<any>)
}

