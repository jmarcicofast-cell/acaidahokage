declare namespace Cloudflare { interface Env { DB: D1Database } }
interface ImportMeta { readonly env: { readonly DEV: boolean } }
declare namespace Cloudflare {
  interface Env {
    SUPABASE_URL?: string
    SUPABASE_PUBLISHABLE_KEY?: string
  }
}
