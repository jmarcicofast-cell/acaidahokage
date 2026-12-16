import { env } from "cloudflare:workers"
import { identity, reply } from "@/lib/server"
import { checkSupabase } from "@/lib/supabase"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  if (!identity(request)) return reply({error: "Acesso privado."}, 401)
  const connected = await checkSupabase(env)
  return new Response(connected
    ? "Açaí da Hokage · Conexão com o Supabase confirmada."
    : "Açaí da Hokage · Não foi possível confirmar a conexão com o Supabase.", {
    status: connected ? 200 : 503,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
  })
}
