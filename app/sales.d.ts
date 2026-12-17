import type {ComponentType} from "react"
import type {State} from "../lib/logic"
export function salesComponents(...args:unknown[]): {Sales:ComponentType<{state:State}>,SalesIcon:ComponentType}
