import { env } from "cloudflare:workers"
import { seed,mutate,Issue,type State } from "./logic"
type Action=Parameters<typeof mutate>[1]
type Row={state:string,revision:number}
export function identity(req:Request){
 // This development fixture is compiled out of the hosted Worker.
 return import.meta.env?.DEV === true ? 'local-demo-only' : req.headers.get('oai-authenticated-user-id')
}
export function reply(data:unknown,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
}
export async function update(owner:string,action?:Action){
 const db=env.DB
 // Optimistic compare-and-swap keeps the order, inventory and ledger atomic even on retry.
 for(let retry=0;retry<6;retry++){
  const row=await db.prepare("SELECT revision, state FROM delivery_demo WHERE owner = ?").bind(owner).first<Row>()
  const state:State=row?JSON.parse(row.state):seed()
  if(row&&!action)return {state,revision:row.revision}
  const receipt=action?mutate(state,action):undefined
  if(receipt?.dup&&row)return {state,revision:row.revision,...receipt}
  const body=JSON.stringify(state)
  if(body.length>1000000)throw new Issue('Limite do ambiente de teste atingido.')
  const result=row?await db.prepare("UPDATE delivery_demo SET state = ?, revision = revision + 1 WHERE owner = ? AND revision = ?").bind(body,owner,row.revision).run()
    :await db.prepare("INSERT OR IGNORE INTO delivery_demo (owner,revision,state) VALUES (?,1,?)").bind(owner,body).run()
  if(result.meta.changes===1)return {state,revision:(row?.revision??0)+1,...receipt}
 }
 throw new Issue('Houve atualizações simultâneas. Tente de novo.')
}
export async function handle(req:Request,menuOnly=false){
 const owner=identity(req)
 if(!owner)return reply({error:'Entre com a conta da proprietária para acessar esta prévia.'},401)
 try{
  if(req.method==='GET'&&!menuOnly)return reply(await update(owner))
  if(req.method!=='POST'||req.headers.get('x-hokage')!=='demo'||!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return reply({error:'Solicitação não permitida.'},403)
  const raw=await req.text()
  if(raw.length>2500)throw new Issue("Dados inválidos.")
  const body=JSON.parse(raw)
  if(menuOnly){
   if(body?.kind!=='create')throw new Issue('Apenas pedidos de teste.')
   const {person,q,method,key}=body
   const result=await update(owner,{kind:'create',person,q,method,key,channel:0})
   return reply({id:result.id,dup:result.dup})
  }
  return reply(await update(owner,body))
 }catch(error){
  return error instanceof Issue ? reply({error:error.message},409):error instanceof SyntaxError ? reply({error:"Dados inválidos."},400):reply({error:"Não foi possível salvar ou carregar os dados. Tente novamente."},503)
 }
}
