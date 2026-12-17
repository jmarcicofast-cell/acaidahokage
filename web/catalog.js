export function menuTools(React,materials,places,pay,money,platform){
 const {createElement:h,useState,useRef}=React
 const fixedCount=materials.length
 let data={}
 function sync(state){
   data=state
   materials.splice(fixedCount,materials.length,...(state.materials||[]))
 }
 const btn=(title,onClick,main=false,disabled=false)=>h("button",{type:"button",onClick,className:main?"primary":"soft",disabled},title)
 const field=(title,value,change,props={})=>h("label",null,title,h(props.rows?"textarea":"input",{required:true,value,onChange:e=>change(e.target.value),...props}))
 const select=(title,values,value,change)=>h("label",null,title,h("select",{"aria-label":title,value,onChange:e=>change(+e.target.value)},values.map((x,i)=>h("option",{value:i,key:i},x))))
 const row=(...nodes)=>h("div",{className:"mcRow"},...nodes)
 const number={type:"number",min:1,max:999999,step:1}
 const cents=v=>Math.round(Number(String(v).replace(",","."))*100)
 const decimal=v=>(v/100).toFixed(2).replace(".",",")
 const priceProps={inputMode:"decimal",pattern:"[0-9]{1,4}([,.][0-9]{1,2})?",placeholder:"0,00"}
 function Editor({state,stock=false}){
   const ref=useRef(null)
   const [draft,set]=useState(null),[busy,wait]=useState(false),[error,fail]=useState(""),[msg,note]=useState("")
   const list=state.products||[],cats=[...new Set(list.map(p=>p.category))]
   function choose(index){
     const p=structuredClone(list[index]||{category:cats[0]||"",name:"",desc:"",active:true,variants:[{size:"",price:0,parts:[{id:0,qty:1}]}],extras:[]})
     for(const x of [...p.variants,...p.extras])x.price=x.price?decimal(x.price):""
     set({p,index,version:state.menuVersion??0,newCat:!cats.includes(p.category)})
     fail("")
   }
   function open(){
     note("");fail("")
     if(stock)set({name:"",unit:0,min:1,balance:0})
     else choose(0)
     ref.current.showModal()
   }
   function change(fn){const d=structuredClone(draft);fn(d.p||d,d);set(d)}
   function edit(block,key){return v=>change(p=>block(p)[key]=v)}
   async function save(e){
     e.preventDefault()
     if(busy)return
     wait(true);fail("")
     try{
       let action
       if(stock)action={kind:"saveMaterial",name:draft.name,unit:units[draft.unit],min:+draft.min,balance:+draft.balance}
       else{
         const {p,index,version}=structuredClone(draft)
         for(const v of p.variants){
           v.price=cents(v.price)
           for(const part of v.parts)part.qty=+part.qty
         }
         for(const x of p.extras){if((x.paid??!!x.price)&&!cents(x.price))throw Error("Informe o valor do adicional.")
           x.price=cents(x.price||0);x.qty=+x.qty}
         action={kind:"saveProduct",product:p,index,version}
       }
       await platform.call(action)
       if(stock)window.dispatchEvent(new Event("focus"))
       ref.current.close();set(null);note(stock?"Item cadastrado.":"Cardápio salvo.")
     }catch(e){fail(e.message)}finally{wait(false)}
   }
   const units=["g","ml","un","porção"],p=draft?.p,root=x=>x
   const options=materials.map(([name,u],i)=>name+" · "+(state.stock?.[i]??0)+" "+u)
   function portion(x,lookup,remove){
     return row(select("Item do estoque",options,x.id,edit(lookup,"id")),
       field("Baixa ("+materials[x.id][1]+")",x.qty,edit(lookup,"qty"),number),remove)
   }
   function variant(v,i){
     const get=p=>p.variants[i]
     return h("section",{key:i,className:"mcGroup"},
       row(h("b",null,"Variação "+(i+1)),p.variants.length>1&&btn("Excluir tamanho",()=>change(p=>p.variants.splice(i,1)))),
       row(field("Tamanho, peso ou porção",v.size,edit(get,"size"),{placeholder:"Ex. 300 ml",maxLength:40}),
         field("Preço (R$)",v.price,edit(get,"price"),priceProps)),
       h("strong",null,"Composição por unidade"),
       v.parts.map((part,j)=>h("div",{key:j},portion(part,p=>get(p).parts[j],v.parts.length>1&&btn("Remover",()=>change(p=>get(p).parts.splice(j,1)))))),
       btn("+ Insumo",()=>change(p=>get(p).parts.push({id:0,qty:1}))))
   }
   function extras(p,paid){
     return h("section",{className:"mcGroup"},
       h("b",null,paid?"Adicionais pagos":"Complementos gratuitos"),
       p.extras.map((x,i)=>{
         if((x.paid??(cents(x.price)>0))!==paid)return null
         const get=p=>p.extras[i]
         return h("div",{className:"mcExtra",key:i},
           portion(x,get,btn("Remover",()=>change(p=>p.extras.splice(i,1)))),
           row(field("Tamanho, peso ou porção",x.size,edit(get,"size"),{maxLength:40,placeholder:"Ex. 1 colher, 30 g"}),
             paid&&field("Acréscimo (R$)",x.price,edit(get,"price"),priceProps)))
       }),
       btn(paid?"+ Adicional":"+ Complemento",()=>change(p=>p.extras.push({paid,id:0,size:"",qty:1,price:""}))))
   }
   const body=!draft?null:stock?h("div",{className:"mcStack"},
     field("Nome do insumo",draft.name,edit(root,"name"),{maxLength:64}),
     select("Unidade",units,draft.unit,edit(root,"unit")),
     row(field("Saldo inicial",draft.balance,edit(root,"balance"),{...number,min:0,max:9999999}),field("Estoque mínimo",draft.min,edit(root,"min"),number)))
    :h("div",{className:"mcStack"},
     row(select("Produto cadastrado",[...list.map(x=>x.name),"Novo produto"],draft.index,choose),btn("+ Novo produto",()=>choose(list.length))),
     select("Categoria",[...cats,"+ Nova categoria"],draft.newCat?cats.length:cats.indexOf(p.category),i=>change((p,d)=>{d.newCat=i===cats.length;p.category=cats[i]||""})),
     draft.newCat&&field("Nova categoria",p.category,edit(root,"category"),{maxLength:60}),
     draft.index===list.length&&select("Usar item do estoque como base",["Selecionar insumo…",...options],draft.source||0,i=>change((p,d)=>{
       d.source=i
       if(i){p.name=materials[i-1][0];p.variants[0].parts[0].id=i-1}
     })),
     field("Nome do produto",p.name,edit(root,"name"),{maxLength:70}),
     field("Descrição",p.desc,edit(root,"desc"),{rows:2,maxLength:500}),
     h("label",{className:"mcCheck"},h("input",{type:"checkbox",checked:p.active,onChange:e=>change(p=>p.active=e.target.checked)}),"Exibir no cardápio"),
     h("small",null,"Informe a baixa de cada ingrediente por unidade vendida. Cadastre novos itens em Estoque."),
     p.variants.map(variant),
     btn("+ Tamanho ou peso",()=>change(p=>p.variants.push({size:"",price:"",parts:[{id:0,qty:1}]}))),
     extras(p,false),extras(p,true))
   return h("div",{className:"mcBar"},btn(stock?"+ Cadastrar insumo":"Editar cardápio",open),
     msg&&h("span",{role:"status"},msg),
     h("dialog",{ref,className:"mcDialog","aria-label":stock?"Cadastrar insumo":"Editar cardápio",onCancel:e=>busy&&e.preventDefault()},
       h("form",{onSubmit:save},h("fieldset",{disabled:busy},
         h("div",{className:"mcTop"},h("h2",null,stock?"Cadastrar insumo":"Editar cardápio"),btn("Fechar",()=>ref.current.close())),
         body,h("div",{className:"mcFoot"},error&&h("p",{role:"alert"},error),
           h("button",{className:"primary wide",disabled:busy,type:"submit"},busy?"Salvando…":stock?"Salvar insumo":"Salvar produto"))))))
 }
 function Basket({submit,busy,shop}){
   const [lines,cart]=useState([]),[person,who]=useState(0),[method,payWith]=useState(0),[draft,set]=useState(null),[cat,filter]=useState("")
   const dialog=useRef(null),checkout=useRef(null)
   const list=data.products||[],cats=[...new Set(list.filter(p=>p.active).map(p=>p.category))]
   const version=data.menuVersion??0
   const current=draft&&list[draft.product]
   const text=x=>materials[x.id][0]+" · "+x.size
   const amount=l=>{
     const p=list[l.product]
     return p.variants[l.variant].price+l.extras.reduce((n,i)=>n+p.extras[i].price,0)
   }
   const count=lines.reduce((n,l)=>n+l.count,0),subtotal=lines.reduce((n,l)=>n+l.count*amount(l),0)
   const fee=count?places[person].fee:0
   function add(){
     cart([...lines,draft]);dialog.current.close();set(null)
   }
   function group(paid){
     const choices=current.extras.map((x,i)=>(x.price>0)===paid?h("label",{key:i,className:"mcCheck"},
       h("input",{type:"checkbox",checked:draft.extras.includes(i),onChange:e=>set({...draft,extras:e.target.checked?[...draft.extras,i]:draft.extras.filter(a=>a!==i)})}),
       text(x),paid&&h("strong",null,"+ "+money(x.price))):null)
     return choices.some(Boolean)&&h("section",{className:"mcGroup"},h("b",null,paid?"Adicionais":"Complementos · grátis"),choices)
   }
   return h("div",{className:"mcMenu "+(shop?"shopgrid":"mcCompact")},
     h("section",{id:"sabores"},h("div",{className:"mcTabs"},["",...cats].map(c=>h("button",{type:"button",key:c,"aria-pressed":cat===c,onClick:()=>filter(c)},c||"Todos"))),
       !cats.length&&h("p",null,"Nenhum produto disponível."),
       cats.filter(c=>!cat||c===cat).map(c=>h("section",{key:c},h("h2",null,c),
        list.map((p,i)=>!p.active||p.category!==c?null:h("article",{key:i,className:"mcCard"},
          i<3&&h("img",{src:platform.assets+["classico","morango","casa"][i]+".svg",alt:""}),
          h("div",null,h("h3",null,p.name),h("p",null,p.desc),h("small",null,p.variants.map(x=>x.size).join(" · ")),
            h("div",{className:"mcTop"},h("strong",null,(p.variants.length>1?"A partir de ":"")+money(Math.min(...p.variants.map(v=>v.price)))),
            btn("Escolher",()=>{set({product:i,variant:0,extras:[],count:1});dialog.current.showModal()},true,busy||count>=10)))))))),
     h("dialog",{className:"mcDialog",ref:dialog,onCancel:()=>set(null)},current&&h("div",{className:"mcStack"},
       h("div",{className:"mcTop"},h("h2",null,current.name),btn("Fechar",()=>{dialog.current.close();set(null)})),
       h("p",null,current.desc),
       h("section",{className:"mcGroup"},h("b",null,"Escolha uma opção"),
         current.variants.map((v,i)=>h("label",{className:"mcCheck",key:i},h("input",{type:"radio",name:"variant",checked:draft.variant===i,onChange:()=>set({...draft,variant:i})}),v.size,h("strong",null,money(v.price))))),
       group(false),group(true),
       h("div",{className:"mcFoot"},row(btn("−",()=>set({...draft,count:draft.count-1}),false,draft.count<=1),h("b",null,draft.count),btn("+",()=>set({...draft,count:draft.count+1}),false,draft.count+count>=10),
         btn("Adicionar · "+money(amount(draft)*draft.count),add,true,busy))))),
     h("section",{ref:checkout,className:"sheet checkout mcStack"},
       h("h2",null,"Seu pedido ("+count+"/10)"),
       !count&&h("p",null,"Escolha um produto para começar."),
       lines.map((l,i)=>{
         const p=list[l.product]
         return h("div",{key:i,className:"mcLine"},h("b",null,l.count+" × "+p.name+" · "+p.variants[l.variant].size),
           ...l.extras.map(k=>h("small",{key:k},text(p.extras[k]))),
           h("div",{className:"mcTop"},money(amount(l)*l.count),btn("Remover",()=>cart(lines.filter((_,j)=>j!==i)),false,busy)))
       }),
       select("Cliente de teste",places.map(p=>p.name+" · "+p.district),person,who),
       h("small",null,places[person].street),
       select("Pagamento simulado",pay,method,payWith),
       h("div",{className:"summary"},...[["Subtotal",subtotal],["Entrega",fee],["Total",subtotal+fee]].map(([k,v])=>h("div",{key:k},k,h("strong",null,money(v))))),
       btn(busy?"Registrando…":"Simular pedido",()=>submit({lines,person,method,menuVersion:version}),true,busy||!count),
       h("small",null,"Sem cobrança ou entrega real.")),
     shop&&count>0&&h("button",{type:"button",className:"mcJump",onClick:()=>checkout.current.scrollIntoView({block:"start"})},"Ver pedido · "+money(subtotal+fee)))
 }
 function Form(props){return h(Basket,{...props,key:data.menuVersion??0})}
 return {sync,Editor,Form}
}
