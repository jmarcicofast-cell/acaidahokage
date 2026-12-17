import {useState} from "react"
import {ingredients,money} from "../lib/menu"

const blank=()=>({name:"",desc:"",category:"",price:"",weightGrams:"",serves:"1",packagingIndex:"",baseGrams:"0",complements:[]})
export function MenuEditor({state,send,busy}){
 const [section,select]=useState("products"),[draft,setDraft]=useState(null),[category,setCategory]=useState(""),[complement,setComplement]=useState(""),[stock,setStock]=useState(""),[filter,setFilter]=useState("")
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
 return <section className="hkMenu">
  <div className="switch" aria-label="Seções do cardápio">
   { [["products","Produtos"],["categories","Categorias"],["complements","Complementos"]].map(([k,label])=><button key={k} aria-pressed={section===k} onClick={()=>select(k)}>{label}</button>)}
  </div>
  {section==="categories"&&<section className="sheet">
   <h2>Categorias</h2>
   <form onSubmit={addCategory} className="hkMenuInline"><label>Nome da categoria<input required maxLength={60} value={category} onChange={e=>setCategory(e.target.value)}/></label><button className="primary" disabled={busy}>Cadastrar categoria</button></form>
   {categories.map(c=><div className="apart hkMenuLine" key={c}><b>{c}</b><small>{products.filter(p=>p.category===c).length} produto(s)</small></div>)}
  </section>}
  {section==="complements"&&<section className="sheet">
   <h2>Complementos cadastrados</h2>
   <form className="hkMenuInline" onSubmit={addComplement}>
    <label>Nome do complemento<input required maxLength={60} value={complement} onChange={e=>setComplement(e.target.value)}/></label>
    <label>Insumo do estoque (opcional)<select value={stock} onChange={e=>setStock(e.target.value)}><option value="">Sem vínculo de estoque</option>{ingredients.map(([name,unit],i)=>i>0&&unit==="g"&&<option key={i} value={i}>{name}</option>)}</select></label>
    <button className="primary" disabled={busy}>Cadastrar complemento</button>
   </form>
   {complements.map(c=><div className="apart hkMenuLine" key={c.id}><b>{c.name}</b><small>{c.stockIndex===null?"Sem baixa de estoque":ingredients[c.stockIndex][0]}</small></div>)}
  </section>}
  {section==="products"&&<section className="sheet">
   <div className="apart"><h2>Produtos do cardápio</h2><button className="primary" onClick={()=>begin(products.length)} disabled={busy}>+ Novo produto</button></div>
   {!draft&&<>
    <label>Filtrar categoria<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas as categorias</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    {products.map((p,i)=>(!filter||filter===p.category)&&<div className="hkMenuLine apart" key={i}><div><b>{p.name}</b><p>{p.category} · {p.weightGrams} g · Serve {p.serves} pessoa(s)</p><small>{money(p.price)} · {ingredients[p.packagingIndex]?.[0]}</small></div><button className="soft" onClick={()=>begin(i)}>Editar</button></div>)}
   </>}
   {draft&&<form onSubmit={save} className="hkMenuForm">
    <h3>{draft.index===products.length?"Cadastrar produto":"Editar produto"}</h3>
    <fieldset disabled={busy} className="hkMenuFields">
     {field("name","Produto",{maxLength:70})}
     <label>Categoria *<select required value={draft.category} onChange={e=>change("category",e.target.value)}><option value="">Selecione a categoria</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
     <label className="hkFull">Descrição<textarea required maxLength={350} rows={3} value={draft.desc} onChange={e=>change("desc",e.target.value)}/></label>
     {field("weightGrams","Peso total (g)",{type:"number",min:1,max:100000,step:1})}
     {field("serves","Quantas pessoas serve",{type:"number",min:1,max:100,step:1})}
     {field("price","Preço (R$)",{inputMode:"decimal",pattern:"[0-9]{1,4}([,.][0-9]{1,2})?"})}
     {field("baseGrams","Peso da polpa de açaí (g)",{type:"number",min:0,max:100000,step:1})}
     <label className="hkFull">Embalagem utilizada (estoque)<select required value={draft.packagingIndex} onChange={e=>change("packagingIndex",e.target.value)}><option value="">Selecione a embalagem</option>{ingredients.map(([name,unit],i)=>unit==="un"&&<option key={i} value={i}>{name} · {state.stock[i]} un. disponíveis</option>)}</select></label>
     <div className="hkFull"><div className="apart"><h3>Complementos</h3><button type="button" className="soft" onClick={()=>select("complements")}>Cadastrar novo</button></div>
      {draft.complements.map((c,i)=><div key={i} className="hkMenuComplement">
       <label>Complemento<select required value={c.id} onChange={e=>change("complements",draft.complements.map((p,j)=>i===j?{...p,id:e.target.value}:p))}><option value="">Selecione</option>{complements.filter(x=>x.id===c.id||!draft.complements.some(p=>p.id===x.id)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
       <label>Peso utilizado (g)<input type="number" required min={1} max={100000} step={1} value={c.grams} onChange={e=>change("complements",draft.complements.map((p,j)=>i===j?{...p,grams:e.target.value}:p))}/></label>
       <button type="button" className="soft" onClick={()=>change("complements",draft.complements.filter((_,j)=>i!==j))}>Remover</button>
      </div>)}
      <button type="button" className="soft" disabled={draft.complements.length>=Math.min(30,complements.length)} onClick={()=>change("complements",[...draft.complements,{id:"",grams:""}])}>+ Adicionar complemento</button>
      <p className="caption">A polpa, a embalagem e os complementos vinculados ao estoque são baixados ao iniciar o preparo.</p>
     </div>
    </fieldset>
    <div className="apart"><button type="button" className="soft" onClick={()=>setDraft(null)} disabled={busy}>Cancelar</button><button className="primary" disabled={busy}>Salvar produto</button></div>
   </form>}
  </section>}
  {draft&&section!=="products"&&<button className="soft" onClick={()=>select("products")}>Voltar ao produto em edição</button>}
 </section>
}
