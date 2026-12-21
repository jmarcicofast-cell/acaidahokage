import {Issue} from "./lib/logic.ts"
import type {Store} from "./access.ts"

// External clients must use the verified checkout. Staff simulations remain available.
// This does not convert the simulated shipping calculation into a real delivery quote.
export function validateCustomerCreate(store: Store, uid: string, owner: string | null, action: any, destination: unknown) {
  if(action?.kind !== "create" || uid === owner || store.team[uid]) return
  if(action.checkout !== true || !destination) {
    throw new Issue("Finalize o pedido pelo cardápio e confirme seu endereço.")
  }
  if(!Array.isArray(action.q) || !Array.isArray(action.cupNames) || action.cupNames.length !== action.q.length ||
      !action.q.every((qty: number, i: number) => Number.isInteger(qty) && qty >= 0 &&
        Array.isArray(action.cupNames[i]) && action.cupNames[i].length === qty &&
        action.cupNames[i].every((name: unknown) => typeof name === "string" && name.trim().length > 0))) {
    throw new Issue("Informe um nome por copo.")
  }
}
