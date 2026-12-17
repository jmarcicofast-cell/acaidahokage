import type {ComponentType} from "react"
import type {Order} from "../lib/logic"
export function roundTripTools(...args:unknown[]): {WaitBadge:ComponentType<{order:Order}>,LiveMap:ComponentType<{orders:Order[],current:number[],set:(ids:number[])=>void}>,canGroup:(order:Order)=>boolean,Circuit:ComponentType<{orders:Order[],driver:string,busy:boolean,start:(ids:number[])=>void}>,DriverTrip:ComponentType<{orders:Order[]}>}
