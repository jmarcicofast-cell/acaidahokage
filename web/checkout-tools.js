// Loaded by the public Pages artifact. Mercado Pago controls card fields.
let sdkPromise
function loadSDK(){
 if(window.MercadoPago)return Promise.resolve(window.MercadoPago)
 if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{
  const script=document.createElement("script")
  script.src="https://sdk.mercadopago.com/js/v2";script.async=true
  script.onload=()=>window.MercadoPago?resolve(window.MercadoPago):reject(Error("SDK indisponível"))
  script.onerror=()=>{script.remove();reject(Error("SDK indisponível"))}
  document.head.appendChild(script)
 }).catch(error=>{sdkPromise=null;throw error})
 return sdkPromise
}
const fmt=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n/100)
const cents=value=>Math.round(Number(String(value).replace(",","."))*100)
export function createCheckoutTools(React){
 const {createElement:h,useState,useEffect,useRef}=React
 const styles=h("style",null,`
.hkCouponPanel{display:grid;gap:18px}.hkCouponForm{display:grid;gap:12px;padding:18px}.hkCouponFields{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.hkCouponForm label{display:grid;gap:6px;font-weight:600}.hkCouponForm input,.hkCouponForm select,.hkCouponInput input{width:100%;border:1px solid #e2dbe9;border-radius:10px;padding:11px;background:white;color:#2a163c;font-size:16px;min-width:0}.hkCouponList{display:grid;gap:10px}.hkCouponRow{display:flex;justify-content:space-between;align-items:center;gap:14px;border:1px solid #e6dceb;padding:14px;border-radius:12px;flex-wrap:wrap}.hkCouponRow b{color:#60218a}.hkCouponRow small{display:block;line-height:1.6}.hkCouponInput{border-top:1px solid #eee5f3;padding:16px 0;display:grid;gap:8px}.hkCouponInput .row{gap:8px;flex-wrap:nowrap}.hkCouponInput .row button{flex-shrink:0}.hkCouponApplied{padding:10px;border-radius:10px;background:#e9f7ef;color:#145c32}.hkPaymentTest{margin:12px 0;padding:14px;border:1px solid #ded1e5;border-radius:12px;background:#fff}.hkPaymentTest img{width:min(220px,100%);display:block;margin:12px auto}.hkPaymentTest input{width:100%;font-size:12px}.hkCouponNotice{color:#695b78;font-size:13px;line-height:1.5}.hkDiscount{color:#08734e;font-weight:700}
 `)
 function CouponPanel({state,send,busy}){
  const [type,kind]=useState("percent"),[message,notify]=useState("")
  const coupons=state.coupons||[]
  async function create(e){
   e.preventDefault();notify("")
   const form=e.currentTarget,v=Object.fromEntries(new FormData(form))
   let value=type==="percent"?Number(v.value):type==="fixed"?cents(v.value):0
   let expiresAt=v.expires?Date.parse(v.expires+"T23:59:59-03:00"):null
   const ok=await send({kind:"couponAdmin",op:"create",code:v.code,type,value,minimum:cents(v.minimum||0),expiresAt,maxUses:v.maxUses?Number(v.maxUses):null},"Cupom criado")
   if(ok){form.reset();kind("percent");notify("Cupom criado. Compartilhe o código com seus clientes.")}
  }
  const field=(label,props)=>h("label",null,label,h("input",props))
  return h("div",{className:"hkCouponPanel"},styles,
   h("section",{className:"sheet hkCouponForm"},h("h2",null,"Novo cupom"),
    h("p",{className:"hkCouponNotice"},"Crie promoções para pedidos do link próprio. O desconto é conferido no checkout antes de confirmar."),
    h("form",{onSubmit:create},h("div",{className:"hkCouponFields"},
      field("Código",{name:"code",placeholder:"HOKAGE10",required:true,maxLength:24,minLength:3,pattern:"[A-Za-z0-9_\\-]{3,24}",style:{textTransform:"uppercase"}}),
      h("label",null,"Tipo de desconto",h("select",{value:type,onChange:e=>kind(e.target.value)},
        h("option",{value:"percent"},"Porcentagem"),h("option",{value:"fixed"},"Valor em reais"),h("option",{value:"shipping"},"Frete grátis"))),
      type!=="shipping"&&field(type==="percent"?"Desconto (%)":"Desconto (R$)",{name:"value",type:"number",min:type==="percent"?1:"0.01",max:type==="percent"?100:"9999.99",step:type==="percent"?1:"0.01",required:true,placeholder:type==="percent"?"10":"5,00"}),
      field("Compra mínima (R$)",{name:"minimum",type:"number",min:"0",step:"0.01",placeholder:"0,00"}),
      field("Validade (opcional)",{name:"expires",type:"date",min:new Date().toISOString().slice(0,10)}),
      field("Limite de usos (opcional)",{name:"maxUses",type:"number",min:1,max:100000,placeholder:"Sem limite"})),
      h("button",{className:"primary",disabled:busy,style:{marginTop:16}},busy?"Salvando…":"Criar cupom")),
      message&&h("p",{role:"status",className:"hkCouponApplied"},message)),
   h("section",{className:"sheet hkCouponForm"},h("h2",null,"Meus cupons"),
    !coupons.length&&h("p",{className:"hkCouponNotice"},"Você ainda não cadastrou cupons."),
    h("div",{className:"hkCouponList"},...coupons.map(c=>{
     const discount=c.type==="shipping"?"Frete grátis":c.type==="percent"?c.value+"% de desconto":fmt(c.value)+" de desconto"
     const expired=c.expiresAt!==null&&c.expiresAt<=Date.now(),exhausted=c.maxUses!==null&&c.used>=c.maxUses
     return h("article",{className:"hkCouponRow",key:c.code},h("div",null,h("b",null,c.code," · ",discount),
       h("small",null,(c.minimum?"Pedido mínimo "+fmt(c.minimum)+" · ":"")+c.used+(c.maxUses?"/"+c.maxUses:"")+" usos"),
       h("small",null,c.expiresAt?new Date(c.expiresAt).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):"Sem validade"," · ",!c.active?"Desativado":expired?"Expirado":exhausted?"Esgotado":"Ativo")),
       h("div",{className:"row"},h("button",{type:"button",className:"soft",disabled:busy,onClick:()=>send({kind:"couponAdmin",op:"toggle",code:c.code,active:!c.active},"Cupom atualizado")},c.active?"Desativar":"Ativar"),
        h("button",{type:"button",className:"link",onClick:()=>{navigator.clipboard?.writeText(c.code).then(()=>notify("Código copiado.")).catch(()=>notify("Código: "+c.code))}},"Copiar")))
    }))))
 }
 function CouponEntry({value,onChange,onApply,onRemove,quote,busy,error}){
  return h("div",{className:"hkCouponInput"},styles,h("b",null,"Cupom de desconto"),
    h("div",{className:"row"},h("input",{placeholder:"Digite seu cupom",value,maxLength:24,autoCapitalize:"characters",onChange:e=>onChange(e.target.value.toUpperCase()),"aria-label":"Código do cupom",disabled:busy}),
     h("button",{className:"primary",type:"button",disabled:busy||!value.trim(),onClick:onApply},busy?"Validando…":"Aplicar")),
     error&&h("p",{role:"alert",className:"error"},error),
     quote?.coupon&&h("div",{className:"hkCouponApplied",role:"status"},h("b",null,quote.coupon+" aplicado"),
      h("p",null,quote.deliveryDiscount?"Frete grátis · "+fmt(quote.deliveryDiscount):"Economia de "+fmt(quote.productDiscount)),
      h("button",{type:"button",className:"link",disabled:busy,onClick:onRemove},"Remover cupom")))
 }
 function PaymentTest({context,call,onClose}){
  const {publicKey,quote,payload,key}=context
  // Keep the same key after a momentary network failure; don't create a new
  // charge merely because a response was lost.
  const [payment,setPayment]=useState(null),[error,warn]=useState(""),[busy,wait]=useState(false)
  const id=useRef("hk-mp-"+crypto.randomUUID()),inFlight=useRef(false)
  useEffect(()=>{
   if(payment)return
   let active=true,controller
   loadSDK().then(async MP=>{
    if(!active)return
    const mp=new MP(publicKey,{locale:"pt-BR"})
    const settings={initialization:{amount:quote.total/100},customization:{paymentMethods:payload.method===0?{bankTransfer:"all"}:{creditCard:"all",debitCard:"all",maxInstallments:1}},callbacks:{
     onReady:()=>{},onError:()=>active&&warn("Não foi possível carregar o formulário do Mercado Pago."),
     onSubmit:async({formData})=>{
      if(inFlight.current)throw Error("Aguarde")
      inFlight.current=true;wait(true);warn("")
      try{
       const result=await call({...payload,kind:"checkoutPayTest",key,expectedTotal:quote.total,formData})
       if(active)setPayment(result.payment)
      }catch(e){if(active)warn(e.message||"Não foi possível confirmar o pagamento de teste.");throw e}
      finally{inFlight.current=false;if(active)wait(false)}
     }
    }}
    const created=await mp.bricks().create("payment",id.current,settings)
    if(!active)created.unmount();else controller=created
   }).catch(()=>active&&warn("Não foi possível abrir o Mercado Pago. Verifique a conexão."))
   return ()=>{active=false;controller?.unmount()}
  },[context,payment])
  async function refresh(){
   wait(true);warn("")
   try{const result=await call({kind:"checkoutPaymentStatus",paymentId:payment.id,key});setPayment(result.payment)}
   catch(e){warn(e.message||"Não foi possível consultar o pagamento.")}
   finally{wait(false)}
  }
  return h("section",{className:"hkPaymentTest"},styles,
   h("h3",null,"Mercado Pago · ambiente de teste"),
   h("p",{className:"hkCouponNotice"},"Use apenas os dados de teste do Mercado Pago. Nenhuma venda ou baixa de estoque será registrada neste fluxo."),
   h("p",null,"Total: ",h("b",null,fmt(quote.total))),
   payment?h("div",null,h("p",{role:"status"},payment.status==="approved"?"Pagamento de teste aprovado!":payment.status==="rejected"?"Pagamento de teste recusado.":payment.status==="cancelled"?"Pagamento de teste cancelado.":"Aguardando confirmação do pagamento de teste"),
    payment.qrImage&&h("img",{alt:"QR Code Pix de teste",src:"data:image/png;base64,"+payment.qrImage}),
    payment.qrCode&&h(React.Fragment,null,h("input",{readOnly:true,value:payment.qrCode,"aria-label":"Código Pix de teste"}),h("button",{type:"button",className:"soft",onClick:()=>navigator.clipboard?.writeText(payment.qrCode)},"Copiar Pix")),
    h("button",{className:"soft",type:"button",disabled:busy,onClick:refresh},"Consultar status")):h("div",{id:id.current}),
   error&&h("p",{role:"alert",className:"error"},error),
   h("button",{className:"link",type:"button",disabled:busy,onClick:onClose},"Voltar ao pedido"))
 }
 return {CouponPanel,CouponEntry,PaymentTest}
}
