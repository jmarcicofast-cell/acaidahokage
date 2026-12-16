import test from "node:test"
import assert from "node:assert/strict"
import {checkSupabase} from "../lib/supabase.ts"

const fixture = { SUPABASE_URL:"https://abcdefghijklmnopqrst.supabase.co", SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture" }

test("Conexão ao Supabase envia apenas a consulta pública de configuração", async () => {
  let sent
  const ok=await checkSupabase(fixture, async (url, init) => {
    sent={url,init}
    return Response.json({external:{}})
  })
  assert.equal(ok,true)
  assert.equal(sent.url,fixture.SUPABASE_URL+"/auth/v1/settings")
  assert.equal(sent.init.method,"GET")
  assert.equal(sent.init.body,undefined)
  assert.equal(sent.init.headers.apikey,fixture.SUPABASE_PUBLISHABLE_KEY)
  assert.equal(sent.init.redirect,"error")
})

test("A verificação não aceita configuração incompleta, erro HTTP ou conteúdo inesperado", async () => {
  assert.equal(await checkSupabase({},async()=>Response.json({external:{}})),false)
  assert.equal(await checkSupabase(fixture,async()=>new Response(null,{status:401})),false)
  assert.equal(await checkSupabase(fixture,async()=>Response.json({})),false)
  assert.equal(await checkSupabase(fixture,async()=>{throw Error("offline")}),false)
})
