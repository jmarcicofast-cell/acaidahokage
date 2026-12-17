import type { ReactNode } from "react"

export const platform = {
  menuEditor: null as ReactNode,
  account: null as ReactNode,
  assets: "/",
  menu: "/pedir",
  name: "Juliana",
  role: "Administradora",
  tabs: [0,1,2,3,6],
  call: undefined as undefined | ((body?:object)=>Promise<any>)
}
