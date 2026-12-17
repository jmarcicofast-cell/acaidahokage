import {stockCaption} from "./stockLink"
import {useState} from "react"
import {ingredients,money} from "../lib/menu"
import {platform} from "./platform"
import {LayoutGrid,Layers,Leaf,Plus,Search,Pencil,Weight,Users,Package,ArrowLeft,Check,Trash2,Link2,Utensils} from "lucide-react"

const blank=()=>({name:"",desc:"",category:"",price:"",weightGrams:"",serves:"1",packagingIndex:"",baseGrams:"0",complements:[]})
export function MenuEditor({state,send,busy}){
 const [section,select]=useState("products"),[draft,setDraft]=useState(null),[category,setCategory]=useState(""),[complement,setComplement]=useState(""),[stock,setStock]=useState(""),[filter,setFilter]=useState(""),[query,setQuery]=useState("")
 const categories=state.menuCategories??[],complements=state.menuComplements??[],products=state.catalog??[]
 function begin(index){
  const p=products[index]
  setDraft(p?{...p,index,price:(p.price/100).toFixed(2).replace(".",","),complements:p.complements.map(c=>({...c})),version:state.menuVersion??0}:{...blank(),index:products.length,version:state.menuVersion??0})
  select("products")
 }
 const change=(key,value)=>setDraft(d=>({...d,[key]:value}))
 const field=(key,label,props={})=><label>{label}<input {...props} required value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>
 async function addCategory(e){
  e.preventDefault()
  if(await send({kind:"menuCategory",name:category,version:state.menuVersion??0},"Categoria cadastrada")){
   setCategory("")
   if(draft)setDraft(d=>({...d,category:category.trim().replace(/\s+/g," "),version:(state.menuVersion??0)+1}))
  }
 }
 async function addComplement(e){
  e.preventDefault()
  if(await send({kind:"menuComplement",name:complement,stockIndex:stock===""?null:Number(stock),version:state.menuVersion??0},"Complemento cadastrado")){
   setComplement("");setStock("")
   if(draft)setDraft(d=>({...d,version:(state.menuVersion??0)+1}))
  }
 }
 async function save(e){
  e.preventDefault()
  const {index,name,desc,category,price,weightGrams,serves,packagingIndex,baseGrams,complements,version}=draft
  if(await send({kind:"editMenu",index,name,desc,category,price:Math.round(Number(price.replace(",","."))*100),weightGrams:Number(weightGrams),serves:Number(serves),packagingIndex:Number(packagingIndex),baseGrams:Number(baseGrams),complements:complements.map(c=>({id:c.id,grams:Number(c.grams)})),version},"Produto salvo"))setDraft(null)
 }
 const visible=products.map((p,i)=>({p,i})).filter(({p})=>(!filter||filter===p.category)&&[p.name,p.desc,p.category].join(" ").toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR")))
 const sections=[["products","Produtos",LayoutGrid,products.length],["categories","Categorias",Layers,categories.length],["complements","Complementos",Leaf,complements.length]]
 return <section className="hkMenu">
  <div className="hkMenuNav" aria-label="Seções do cardápio">
   {sections.map(([k,label,Icon,count])=><button key={k} aria-pressed={section===k} onClick={()=>select(k)}><Icon/>{label}<span>{count}</span></button>)}
  </div>
  {section==="categories"&&<section className="hkMenuPanel">
   <div className="hkMenuHead"><div><h2>Categorias</h2><p>Organize seus produtos por categoria.</p></div></div>
   <form onSubmit={addCategory} className="hkMenuInline"><label>Nome da categoria<input placeholder="Ex.: Açaís especiais" required maxLength={60} value={category} onChange={e=>setCategory(e.target.value)}/></label><button className="primary" disabled={busy}><Plus/>Cadastrar categoria</button></form>
   <div className="hkMenuCollection">
    {categories.map(c=><article className="hkMenuItem" key={c}><span className="hkMenuIcon"><Layers/></span><div><h3>{c}</h3><p>{products.filter(p=>p.category===c).length} produto(s)</p></div></article>)}
   </div>
  </section>}
  {section==="complements"&&<section className="hkMenuPanel">
   <div className="hkMenuHead"><div><h2>Complementos</h2><p>Cadastre ingredientes reutilizáveis nas fichas dos produtos.</p></div></div>
   <form className="hkMenuInline" onSubmit={addComplement}>
    <label>Nome do complemento<input placeholder="Ex.: Paçoca" required maxLength={60} value={complement} onChange={e=>setComplement(e.target.value)}/></label>
    <label>Insumo do estoque<select value={stock} onChange={e=>setStock(e.target.value)}><option value="">Automático pelo nome</option>{ingredients.map(([name,unit],i)=>i>0&&unit==="g"&&<option key={i} value={i}>{name}</option>)}</select></label>
    <button className="primary" disabled={busy}><Plus/>Cadastrar complemento</button>
   </form>
   <div className="hkMenuCollection">{complements.map(c=><article className="hkMenuItem" key={c.id}><span className="hkMenuIcon leaf"><Leaf/></span><div><h3>{c.name}</h3><p>{c.stockIndex===null?"Vincular ao salvar produto":ingredients[c.stockIndex]?.[0]}</p></div>{c.stockIndex!==null&&<span className="hkMenuLinked" title="Vinculado ao estoque"><Link2/></span>}</article>)}</div>
  </section>}
  {section==="products"&&<>
   {!draft&&<>
    <section className="hkMenuPanel hkMenuToolbar">
     <div className="hkMenuHead"><div><h2>Produtos do cardápio</h2><p>{products.length} produto{products.length===1?"":"s"} cadastrado{products.length===1?"":"s"}</p></div><button className="primary" onClick={()=>begin(products.length)} disabled={busy}><Plus/>Novo produto</button></div>
     <div className="hkMenuFilters">
      <label className="hkMenuSearch"><span>Buscar produto</span><div><Search/><input type="search" placeholder="Nome ou descrição" value={query} onChange={e=>setQuery(e.target.value)}/></div></label>
      <label>Categoria<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas as categorias</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
     </div>
    </section>
    <div className="hkMenuCards">
     {visible.map(({p,i})=><article className="hkMenuCard" key={i}>
      <div className="hkMenuCardTop">
       <div className={"hkMenuThumb "+(i===1?"pink":i===2?"gold":"")}>{i<3&&["classico","morango","casa"].includes(p.art)?<img src={platform.assets+p.art+".svg"} alt=""/>:<Utensils/>}</div>
       <div className="hkMenuCardTitle"><span className="hkMenuCategory">{p.category}</span><h3>{p.name}</h3><strong>{money(p.price)}</strong></div>
      </div>
      <p className="hkMenuDesc">{p.desc}</p><small className="hkStockCaption">{stockCaption(state,p)}</small>
      <div className="hkMenuSpecs">
       <span><Weight/><b>{p.weightGrams} g</b><small>Peso</small></span>
       <span><Users/><b>{p.serves} {p.serves===1?"pessoa":"pessoas"}</b><small>Serve</small></span>
       <span><Package/><b>{ingredients[p.packagingIndex]?.[0]??"—"}</b><small>Embalagem</small></span>
      </div>
      <div className="hkMenuCardFoot"><span><Leaf/>{p.complements?.length??0} complemento{p.complements?.length===1?"":"s"}</span><button className="hkMenuEdit" onClick={()=>begin(i)}><Pencil/>Editar</button></div>
     </article>)}
     {!visible.length&&<div className="hkMenuEmpty"><Search/><h3>Nenhum produto encontrado</h3><p>Experimente outro nome ou categoria.</p><button className="soft" onClick={()=>{setQuery("");setFilter("")}}>Limpar filtros</button></div>}
    </div>
   </>}
   {draft&&<form onSubmit={save} className="hkMenuForm">
    <div className="hkMenuFormHead"><button type="button" className="hkMenuBack" onClick={()=>setDraft(null)} disabled={busy}><ArrowLeft/>Voltar aos produtos</button><h2>{draft.index===products.length?"Cadastrar produto":"Editar produto"}</h2></div>
    <fieldset disabled={busy} className="hkMenuFields">
     <section className="hkMenuPanel hkMenuFormSection">
      <h3><span className="hkMenuIcon"><Utensils/></span>Informações do produto</h3>
      <div className="hkMenuFormGrid">
       {field("name","Produto",{maxLength:70,placeholder:"Nome do produto"})}
       <label>Categoria *<select required value={draft.category} onChange={e=>change("category",e.target.value)}><option value="">Selecione a categoria</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
       <label className="hkFull">Descrição<textarea required maxLength={350} rows={3} placeholder="Descreva o produto" value={draft.desc} onChange={e=>change("desc",e.target.value)}/></label>
       {field("price","Preço (R$)",{inputMode:"decimal",pattern:"[0-9]{1,4}([,.][0-9]{1,2})?",placeholder:"0,00"})}
       {field("weightGrams","Peso total (g)",{type:"number",min:1,max:100000,step:1})}
       {field("serves","Quantas pessoas serve",{type:"number",min:1,max:100,step:1})}
      </div>
     </section>
     <section className="hkMenuPanel hkMenuFormSection">
      <h3><span className="hkMenuIcon"><Package/></span>Ficha técnica e embalagem</h3>
      <div className="hkMenuFormGrid">
       {field("baseGrams","Peso da polpa de açaí (g)",{type:"number",min:0,max:100000,step:1})}
       <label>Embalagem utilizada (estoque)<select required value={draft.packagingIndex} onChange={e=>change("packagingIndex",e.target.value)}><option value="">Selecione a embalagem</option>{ingredients.map(([name,unit],i)=>i<6&&unit==="un"&&<option key={i} value={i}>{name} · {state.stock[i]} un. disponíveis</option>)}</select></label>
      </div>
      <div className="hkMenuSubhead"><h3>Complementos</h3><button type="button" className="hkMenuBack" onClick={()=>select("complements")}><Plus/>Cadastrar novo</button></div>
      {draft.complements.map((c,i)=><div key={i} className="hkMenuComplement">
       <label>Complemento<select required value={c.id} onChange={e=>change("complements",draft.complements.map((p,j)=>i===j?{...p,id:e.target.value}:p))}><option value="">Selecione</option>{complements.filter(x=>x.id===c.id||!draft.complements.some(p=>p.id===x.id)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
       <label>Peso utilizado (g)<input type="number" required min={1} max={100000} step={1} value={c.grams} onChange={e=>change("complements",draft.complements.map((p,j)=>i===j?{...p,grams:e.target.value}:p))}/></label>
       <button type="button" className="hkMenuRemove" aria-label={"Remover complemento "+(i+1)} onClick={()=>change("complements",draft.complements.filter((_,j)=>i!==j))}><Trash2/></button>
      </div>)}
      <button type="button" className="hkMenuAdd" disabled={draft.complements.length>=Math.min(30,complements.length)} onClick={()=>change("complements",[...draft.complements,{id:"",grams:""}])}><Plus/>Adicionar complemento</button>
      <p className="caption">Ao salvar, o sistema procura o produto no estoque. Se for novo, informe o saldo em Estoque antes de vender. A baixa ocorre na entrada do pedido.</p>
     </section>
    </fieldset>
    <div className="hkMenuActions"><button type="button" className="soft" onClick={()=>setDraft(null)} disabled={busy}>Cancelar</button><button className="primary" disabled={busy}><Check/>Salvar produto</button></div>
   </form>}
  </>}
  {draft&&section!=="products"&&<button className="hkMenuBack" onClick={()=>select("products")}><ArrowLeft/>Voltar ao produto em edição</button>}
 </section>
}
