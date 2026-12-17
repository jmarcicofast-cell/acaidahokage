import {build} from "esbuild"
import {readFile,writeFile} from "node:fs/promises"
import {fileURLToPath} from "node:url"
import {resolve} from "node:path"
process.chdir(fileURLToPath(new URL(".",import.meta.url)))
const {SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key} = process.env
if(!/^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) || !key?.startsWith("sb_publishable_")) throw Error("Configure o endereço e a chave pública do Supabase.")
const result = await build({
  absWorkingDir:process.cwd(), entryPoints:["main.jsx"], bundle:true, minify:true, write:false, jsx:"automatic",
  nodePaths:[resolve("node_modules")], alias:{"@":resolve("..")},
  define:{SUPABASE_URL:JSON.stringify(url),SUPABASE_PUBLISHABLE_KEY:JSON.stringify(key)},
  legalComments:"inline"
})
const css = await readFile("../app/globals.css","utf8")
const theme = await readFile("theme.css","utf8")
await writeFile("../index.html",`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Açaí da Hokage • Delivery</title><link rel="icon" href="./public/favicon-hokage.png">
<style>${css}\n${theme}</style></head>
<body><div id="root">Abrindo a loja…</div>
<script type="module">${result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>
</body></html>`)
