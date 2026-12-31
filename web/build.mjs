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
<title>Açaí da Hokage • Delivery</title><link rel="icon" href="./public/favicon-hokage.png"><meta name="theme-color" content="#ff7a00"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bangers&family=Nunito:wght@500;600;700;800;900&display=swap">
<style>${css}\n${theme}</style><link rel="stylesheet" href="./web/ninja.css?v=20261222-ninja"></head>
<body><div id="root">Abrindo a loja…</div>
<script>if(["acaidahokage.com.br","www.acaidahokage.com.br"].includes(location.hostname)&&location.pathname==="/"&&!location.search&&!location.hash)history.replaceState(null,"","/?cardapio")</script>
<script type="module">${result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>
<script src="./web/ninja.js?v=20261222-ninja" defer></script></body></html>`)
