import type { ReactNode } from "react"

export const platform = {
  account: null as ReactNode,
  assets: "/",
  menu: "/pedir",
  name: "Juliana",
  role: "Administradora",
  tabs: [0,1,2,3],
  call: undefined as undefined | ((body?:object)=>Promise<any>)
}
