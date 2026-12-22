// Team administration. Existing authenticated accounts are granted roles by the owner only.
export function createTeamPanel(React){
 const {createElement:h,useState}=React
 const roles={
  gerente:{label:"Administrador",access:"Pedidos, entregas, caixa, estoque, vendas, cardápio, fornecedores, clientes e configurações"},
  atendimento:{label:"Atendimento / preparo",access:"Pedidos e entregas; análise e preparo dos pedidos"},
  caixa:{label:"Caixa",access:"Caixa e lançamentos financeiros"},
  estoque:{label:"Estoque",access:"Estoque e compras"},
  entregador:{label:"Entregador",access:"Somente as próprias entregas"}
 }
 const blank=()=>({email:"",target:"",role:"atendimento",driver:""})
 return function TeamPanel({team,role,ownerEmail,drivers,send,busy}){
  const [query,setQuery]=useState(""),[filter,setFilter]=useState(""),[edit,setEdit]=useState(null),[form,setForm]=useState(blank),[revoke,setRevoke]=useState(null)
  const [message,setMessage]=useState("")
  if(role!=="proprietário"||!team)return h("section",{className:"sheet pad",role:"status"},"Somente a conta proprietária pode gerenciar usuários.")
  const rows=Object.entries(team).sort((a,b)=>a[1].email.localeCompare(b[1].email))
  const norm=x=>String(x??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
  const shown=rows.filter(([,m])=>(!filter||m.role===filter)&&norm(m.email+" "+(roles[m.role]?.label??m.role)).includes(norm(query.trim())))
  const ownerVisible=(!filter||filter==="proprietário")&&norm(ownerEmail+" Proprietário").includes(norm(query.trim()))
  const update=(key,value)=>setForm(old=>({...old,[key]:value,...(key==="role"?{driver:""}:{})}))
  function begin(id,member){
   setEdit(id??"new");setRevoke(null);setMessage("")
   setForm(member?{email:member.email,target:id,role:member.role,driver:member.driver==null?"":String(member.driver)}:blank())
  }
  function end(){setEdit(null);setForm(blank());setMessage("")}
  async function save(event){
   event.preventDefault();if(busy)return
   const {email,target,role:next,driver}=form
   if(!roles[next]||!email.trim()||!target.trim()||(next==="entregador"&&driver===""))return
   if(await send({kind:"assign",email:email.trim(),target:target.trim(),role:next,...(next==="entregador"?{driver:Number(driver)}:{})},"Acesso do usuário salvo")){end();setMessage("Acesso atualizado.")}
  }
  async function remove(id,member){
   if(busy)return
   if(await send({kind:"assign",target:id,email:member.email,role:"cliente"},"Acesso removido")){setRevoke(null);if(edit===id)end();setMessage("Acesso administrativo removido.")}
  }
  const availableDriver=(i)=>!rows.some(([id,m])=>id!==edit&&m.role==="entregador"&&m.driver===i)
  const field=(label,element)=>h("label",null,label,element)
  const button=(label,action,extra={})=>h("button",{type:"button",disabled:busy,onClick:action,...extra},label)
  return h("div",{className:"hkTeamPanel"},
   h("style",null,`
    .hkTeamPanel{display:grid;gap:16px;color:#281737;min-width:0}
    .hkTeamPanel .hkTeamHead,.hkTeamPanel .hkTeamToolbar,.hkTeamPanel .hkTeamRow{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
    .hkTeamPanel .hkTeamHead h2,.hkTeamPanel h3{margin:0;font-size:18px}
    .hkTeamPanel p{margin:5px 0;font-size:14px;line-height:1.5;color:#67596f;overflow-wrap:anywhere}
    .hkTeamPanel .hkTeamToolbar{justify-content:flex-start;margin:12px 0 6px}
    .hkTeamPanel .hkTeamToolbar input{flex:2;min-width:180px}
    .hkTeamPanel .hkTeamToolbar select{flex:1;min-width:155px}
    .hkTeamPanel .hkTeamRow{padding:15px 0;border-top:1px solid #e8deed}
    .hkTeamPanel .hkTeamIdentity{display:flex;gap:10px;min-width:0;align-items:center;flex:1}
    .hkTeamPanel .hkTeamIdentity b{overflow-wrap:anywhere}
    .hkTeamPanel .hkTeamAvatar{width:42px;height:42px;flex:none;border-radius:13px;display:grid;place-items:center;background:#f1e8fa;color:#62308c;font-weight:800}
    .hkTeamPanel .hkTeamBadge{display:inline-block;background:#edf8ef;color:#25603a;border-radius:999px;padding:5px 9px;font-size:12px;font-weight:700}
    .hkTeamPanel .hkTeamActions{display:flex;gap:8px;flex-wrap:wrap}
    .hkTeamPanel .hkTeamForm{display:grid;gap:14px;padding:16px;border:1px solid #e0d4e9;border-radius:12px;background:#faf7fc;margin:14px 0}
    .hkTeamPanel .hkTeamFields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .hkTeamPanel label{display:grid;gap:6px;font-size:14px;font-weight:650}
    .hkTeamPanel input,.hkTeamPanel select{width:100%;min-width:0;font:inherit;font-size:16px}
    .hkTeamPanel .hkTeamPermissions{margin:0;padding:12px;border-radius:10px;background:#efe7f7;color:#51276c}
    .hkTeamPanel .hkTeamConfirm{flex-basis:100%;background:#fff2f2;border:1px solid #e9c8cd;padding:12px;border-radius:10px}
    @media(max-width:600px){.hkTeamPanel .hkTeamFields{grid-template-columns:1fr}.hkTeamPanel .hkTeamActions{width:100%}.hkTeamPanel .hkTeamToolbar>*{flex-basis:100%}.hkTeamPanel .hkTeamActions button{flex:1}}
   `),
   h("section",{className:"sheet pad"},
    h("div",{className:"hkTeamHead"},h("div",null,h("h2",null,"Equipe e acessos"),h("p",null,(rows.length+1)+" usuário(s) com acesso à gestão")),button("Adicionar usuário",()=>begin(null),{className:"primary"})),
    message&&h("p",{role:"status"},message),
    edit==="new"&&h("form",{className:"hkTeamForm",onSubmit:save},
     h("h3",null,"Novo usuário"),
     h("p",null,"A pessoa deve criar uma conta no cardápio e confirmar o e-mail. Solicite o código em Minha conta."),
     h("div",{className:"hkTeamFields"},
      field("E-mail cadastrado",h("input",{type:"email",required:true,value:form.email,disabled:busy,onChange:e=>update("email",e.target.value),placeholder:"nome@exemplo.com"})),
      field("Código da conta",h("input",{required:true,value:form.target,disabled:busy,onChange:e=>update("target",e.target.value),placeholder:"Código em Minha conta",autoComplete:"off",maxLength:36})),
      ...roleFields()),
     h("p",{className:"hkTeamPermissions"},roles[form.role]?.access),
     h("div",{className:"hkTeamActions"},h("button",{className:"primary",disabled:busy,type:"submit"},"Liberar acesso"),button("Cancelar",end,{className:"soft"}))),
    h("div",{className:"hkTeamToolbar"},h("input",{type:"search",placeholder:"Buscar por e-mail ou função",value:query,onChange:e=>setQuery(e.target.value),"aria-label":"Buscar usuários"}),h("select",{value:filter,onChange:e=>setFilter(e.target.value),"aria-label":"Filtrar por função"},h("option",{value:""},"Todas as funções"),h("option",{value:"proprietário"},"Proprietário"),...Object.entries(roles).map(([key,r])=>h("option",{key,value:key},r.label)))),
    ownerVisible&&h("article",{className:"hkTeamRow"},identity(ownerEmail||"Sua conta","Proprietário"),h("span",{className:"hkTeamBadge"},"Acesso total")),
    ...shown.map(([id,m])=>h("article",{key:id,className:"hkTeamRow"},
     identity(m.email,(roles[m.role]?.label??m.role)+(m.role==="entregador"&&drivers[m.driver]?" · "+drivers[m.driver]:"")),
     h("span",{className:"hkTeamBadge"},"Ativo"),
     h("div",{className:"hkTeamActions"},button("Editar",()=>begin(id,m),{className:"soft"}),button("Remover acesso",()=>{setRevoke(id);setEdit(null);setMessage("")},{className:"link red"})),
     edit===id&&h("form",{className:"hkTeamForm",style:{flexBasis:"100%"},onSubmit:save},
      h("h3",null,"Editar acesso"),h("div",{className:"hkTeamFields"},...roleFields()),h("p",{className:"hkTeamPermissions"},roles[form.role]?.access),
      h("div",{className:"hkTeamActions"},h("button",{className:"primary",type:"submit",disabled:busy},"Salvar alterações"),button("Cancelar",end,{className:"soft"}))),
     revoke===id&&h("div",{className:"hkTeamConfirm"},h("b",null,"Retirar o acesso de "+m.email+"?"),h("p",null,"A conta continua válida como cliente; perderá o acesso à gestão."),h("div",{className:"hkTeamActions"},button("Confirmar remoção",()=>remove(id,m),{className:"danger"}),button("Cancelar",()=>setRevoke(null),{className:"soft"}))))),
    !ownerVisible&&!shown.length&&h("p",null,"Nenhum usuário encontrado.")))
  function identity(email,label){
   return h("div",{className:"hkTeamIdentity"},h("span",{className:"hkTeamAvatar","aria-hidden":"true"},email.slice(0,2).toUpperCase()),h("div",null,h("b",null,email),h("p",null,label)))
  }
  function roleFields(){
   return [field("Função de acesso",h("select",{value:form.role,disabled:busy,onChange:e=>update("role",e.target.value)},...Object.entries(roles).map(([id,r])=>h("option",{key:id,value:id},r.label)))),
    ...(form.role==="entregador"?[field("Entregador vinculado",h("select",{required:true,value:form.driver,disabled:busy,onChange:e=>update("driver",e.target.value)},h("option",{value:""},"Selecione"),...drivers.map((name,i)=>h("option",{key:i,value:String(i),disabled:!availableDriver(i)},name+(!availableDriver(i)?" · já vinculado":"")))))]:[])]
  }
 }
}
