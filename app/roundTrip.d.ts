import type {ComponentType} from "react"
import type {Order} from "../lib/logic"
export function roundTripTools(...args:unknown[]): {Circuit:ComponentType<{orders:Order[],driver:string,busy:boolean,start:(ids:number[])=>void}>,DriverTrip:ComponentType<{orders:Order[]}>}
