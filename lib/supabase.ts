type ProjectConfig = {
  SUPABASE_URL?: string
  SUPABASE_PUBLISHABLE_KEY?: string
}

// Read only the project's public settings. No customer data or browser headers.
export async function checkSupabase(config: ProjectConfig, request: typeof fetch = fetch) {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = config
  if (!url || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)
      || !key?.startsWith("sb_publishable_")) return false
  try {
    const response = await request(url + "/auth/v1/settings", {
      method: "GET",
      headers: { apikey: key, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return false
    const data = await response.json() as { external?: unknown }
    return !!data.external && typeof data.external === "object"
  } catch {
    return false
  }
}
