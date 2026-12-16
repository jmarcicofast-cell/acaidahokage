import {handle} from "@/lib/server"
export const dynamic="force-dynamic"
export function GET(r:Request){return handle(r)}
export function POST(r:Request){return handle(r)}
