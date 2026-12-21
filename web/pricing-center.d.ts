import type {ComponentType,createElement,useState,useRef} from 'react'
type PricingProps = {state: unknown,busy:boolean,send:(action:any,title:string)=>Promise<boolean>,onStock:()=>void,entryMode?:'editItem'|'receive'}
export function createPricingCenter(React:{createElement:typeof createElement,useState:typeof useState,useRef:typeof useRef},baseRows:readonly (readonly [string,string,number])[]):ComponentType<PricingProps>
