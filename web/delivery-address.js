// Source for the address fields embedded in the published GitHub Pages bundle.
export const cepDigits = value => String(value ?? '').replace(/\D/g,'').slice(0,8)
export const formatCEP = value => cepDigits(value).replace(/^(\d{5})(\d)/,'$1-$2')
const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
const text = value => typeof value === 'string' ? value.trim() : ''
export async function lookupCEP(cep, fetcher=fetch, signal) {
 const digits=cepDigits(cep)
 if(digits.length!==8) throw new Error('incomplete')
 const r=await fetcher('https://viacep.com.br/ws/'+digits+'/json/',{signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok)throw new Error('unavailable')
 const data=await r.json()
 if(data.erro===true||data.erro==='true')throw new Error('not-found')
 if(cepDigits(data.cep)!==digits||!text(data.localidade)||!states.includes(data.uf))throw new Error('unavailable')
 return {cep:formatCEP(digits),rua:text(data.logradouro),bairro:text(data.bairro),cidade:text(data.localidade),uf:data.uf}
}
export async function lookupLocation(coords, fetcher=fetch, signal) {
 if(!Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude)||Math.abs(coords.latitude)>90||Math.abs(coords.longitude)>180)throw new Error('unavailable')
 const query=new URLSearchParams({latitude:coords.latitude.toFixed(4),longitude:coords.longitude.toFixed(4),localityLanguage:'pt'})
 const r=await fetcher('https://api.bigdatacloud.net/data/reverse-geocode-client?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok)throw new Error('unavailable')
 const data=await r.json()
 if(data.countryCode!=='BR')throw new Error('outside-br')
 const uf=text(data.principalSubdivisionCode).replace(/^BR-/,'')
 return {cep:cepDigits(data.postcode).length===8&&String(data.postcode).replace(/\D/g,'').length===8?formatCEP(data.postcode):'',rua:'',bairro:'',cidade:text(data.city)||text(data.locality),uf:states.includes(uf)?uf:''}
}

// GPS is optional and must start synchronously from the customer's tap.
// Browsers may exclude the permission prompt from their own timeout, so the
// component also enforces a deadline and ignores callbacks after cancellation.
export function locationErrorMessage(error){
 if(error?.message==='insecure')return 'Abra o cardápio pelo link HTTPS no Chrome ou Safari para usar a localização. Você também pode digitar o CEP.'
 if(error?.message==='blocked'||error?.code===1||error?.name==='SecurityError')return 'Localização bloqueada. Abra o link no Chrome ou Safari (fora do WhatsApp ou Instagram), ative a localização do celular e permita o acesso nas configurações do site. Ou digite o CEP.'
 if(error?.code===3||error?.message==='timeout')return 'A localização demorou demais. Confira se o GPS está ligado, tente novamente ou digite o CEP.'
 return 'Não foi possível obter a localização. Ative o GPS e a localização do navegador, tente novamente ou digite o CEP.'
}
export function requestPosition(geo,signal){
 const check=()=>{if(signal?.aborted)throw new DOMException('Cancelado','AbortError')}
 const attempt=options=>new Promise((resolve,reject)=>{
  try{
   check()
   if(!geo||typeof geo.getCurrentPosition!=='function')throw new Error('unavailable')
   const onAbort=()=>reject(new DOMException('Cancelado','AbortError'))
   signal?.addEventListener('abort',onAbort,{once:true})
   const settle=fn=>value=>{signal?.removeEventListener('abort',onAbort);fn(value)}
   try{geo.getCurrentPosition(settle(resolve),settle(reject),options)}
   catch(error){settle(reject)(error)}
  }catch(error){reject(error)}
 })
 return (async()=>{
  let approximate
  try{
   const position=await attempt({enableHighAccuracy:false,timeout:10000,maximumAge:30000})
   check()
   if(!Number.isFinite(position.coords.accuracy)||position.coords.accuracy<=250)return position.coords
   approximate=position.coords
  }catch(error){
   check()
   if(error?.code!==2&&error?.code!==3)throw error
  }
  // Some devices fail the quick network estimate but can obtain a GPS fix.
  try{
   const position=await attempt({enableHighAccuracy:true,timeout:15000,maximumAge:0})
   check()
   return approximate&&approximate.accuracy<position.coords.accuracy?approximate:position.coords
  }catch(error){
   check()
   if(approximate&&(error?.code===2||error?.code===3))return approximate
   throw error
  }
 })()
}
export function createAddressFields(React){
 const {createElement:h,useState,useEffect,useRef}=React
 return function AddressFields({profile,busy}){
  const [fields,set]=useState(()=>({cep:formatCEP(profile?.cep),rua:profile?.rua||'',bairro:profile?.bairro||'',cidade:profile?.cidade||'',uf:profile?.uf||''}))
  const [status,report]=useState({kind:'',message:''})
  const current=useRef({seq:0,controller:null,timer:null})
  const cepInput=useRef(null)
  function cancel(){
   const job=current.current
   job.seq++;job.controller?.abort();clearTimeout(job.timer)
   job.controller=null;job.timer=null
   return job.seq
  }
  useEffect(()=>()=>cancel(),[])
  const active=job=>current.current.seq===job.seq&&!job.signal.aborted
  function finish(job,kind,message){
   if(!active(job))return
   cancel()
   report({kind,message})
   cepInput.current?.setCustomValidity(kind==='invalid'?message:'')
  }
  function arm(job,ms,message){
   clearTimeout(current.current.timer)
   current.current.timer=setTimeout(()=>finish(job,'manual',message),ms)
  }
  function begin(message,ms=10000,timeoutMessage='A consulta demorou demais. Tente novamente ou preencha o endereço manualmente.'){
   const seq=cancel(),controller=new AbortController()
   current.current.controller=controller
   const job={seq,signal:controller.signal}
   arm(job,ms,timeoutMessage)
   report({kind:'pending',message})
   cepInput.current?.setCustomValidity('Aguarde a consulta ou escolha preencher manualmente.')
   return job
  }
  function manual(){
   cancel()
   cepInput.current?.setCustomValidity('')
   report({kind:'manual',message:'Informe o CEP e confira o endereço de entrega.'})
  }
  async function searchCEP(value,job){
   try{
    const found=await lookupCEP(value,fetch,job.signal)
    if(!active(job))return
    set(found)
    finish(job,'success',found.rua&&found.bairro?'Endereço encontrado. Confira os dados e informe o número.':'CEP encontrado. Complete os campos que faltam.')
   }catch(error){
    finish(job,error.message==='not-found'?'invalid':'manual',error.message==='not-found'?'CEP não encontrado. Confira os 8 números.':'Não foi possível consultar o CEP. Preencha o endereço manualmente.')
   }
  }
  function changeCEP(value){
   const cep=formatCEP(value)
   if(cep===fields.cep){if(status.kind==='pending')manual();return}
   cancel()
   cepInput.current?.setCustomValidity('')
   set({cep,rua:'',bairro:'',cidade:'',uf:''})
   report({kind:'',message:''})
   if(cepDigits(cep).length===8){
    const job=begin('Buscando endereço pelo CEP…')
    searchCEP(cep,job)
   }
  }
  function edit(name,value){
   if(status.kind==='pending')manual()
   set(old=>({...old,[name]:value}))
  }
  function suggestPartial(place,job,message){
   if(!active(job))return
   // Do not erase a previously saved/typed address on an approximate result.
   const hasAddress=Boolean(fields.cep||fields.rua||fields.bairro||fields.cidade||fields.uf)
   if(!hasAddress)set(place)
   finish(job,'manual',message+(hasAddress?' Seu endereço anterior foi mantido; confira ou altere o CEP.':' Informe o CEP e complete o endereço.'))
  }
  async function locate(){
   // Do not rely on navigator.permissions: it is not available/reliable everywhere.
   if(globalThis.isSecureContext===false){
    cancel();cepInput.current?.setCustomValidity('')
    report({kind:'manual',message:locationErrorMessage(new Error('insecure'))});return
   }
   const policy=globalThis.document?.permissionsPolicy??globalThis.document?.featurePolicy
   if(policy?.allowsFeature?.('geolocation')===false){
    cancel();cepInput.current?.setCustomValidity('')
    report({kind:'manual',message:locationErrorMessage(new Error('blocked'))});return
   }
   const job=begin('Aguardando sua localização… Permita o acesso se o navegador solicitar.',30000,locationErrorMessage(new Error('timeout')))
   let coords
   try{coords=await requestPosition(globalThis.navigator?.geolocation,job.signal)}
   catch(error){finish(job,'manual',locationErrorMessage(error));return}
   if(!active(job))return
   report({kind:'pending',message:'Localização recebida. Buscando o endereço…'})
   arm(job,10000,'Localização recebida, mas a consulta de endereço demorou demais. Digite o CEP ou tente novamente.')
   try{
    const place=await lookupLocation(coords,fetch,job.signal)
    if(!active(job))return
    // A coarse fix can point to a different street. Never auto-fill its CEP.
    if(!Number.isFinite(coords.accuracy)||coords.accuracy>250){
     suggestPartial({...place,cep:''},job,'Localização aproximada encontrada, sem precisão para identificar a rua.')
    }else if(cepDigits(place.cep).length===8){
     arm(job,10000,'Localização encontrada, mas a consulta do CEP demorou demais. Digite o CEP ou tente novamente.')
     try{
      const found=await lookupCEP(place.cep,fetch,job.signal)
      if(!active(job))return
      set(found)
      finish(job,'success','Endereço sugerido pela localização. Confira o CEP, rua, bairro e informe o número.')
     }catch(error){
      suggestPartial({...place,cep:error?.message==='not-found'?'':place.cep},job,'Localização encontrada, mas não foi possível confirmar o endereço pelo CEP.')
     }
    }else suggestPartial(place,job,'Localização aproximada encontrada.')
   }catch(error){
    finish(job,'manual',error.message==='outside-br'?'Localização fora do Brasil. Informe o endereço brasileiro de entrega.':'Localização recebida, mas não foi possível consultar o endereço. Digite o CEP ou tente novamente.')
   }
  }
  function field(name,label,attrs={},wide=false){
   return h('label',{className:wide?'span':''},label,name==='uf'
    ?h('select',{name,required:true,value:fields.uf,onChange:e=>edit(name,e.target.value)},h('option',{value:''},'Selecione'),...states.map(s=>h('option',{key:s,value:s},s)))
    :h('input',{name,required:true,value:fields[name],onChange:e=>name==='cep'?changeCEP(e.target.value):edit(name,e.target.value),...attrs}))
  }
  const pending=status.kind==='pending'
  return h(React.Fragment,null,
   h('div',{className:'span'},h('button',{type:'button',className:'primary',disabled:busy||pending,onClick:locate,'aria-busy':pending},pending?'Buscando endereço…':'📍 Usar minha localização atual'),
    pending&&h('button',{type:'button',className:'link',onClick:manual},'Cancelar e preencher manualmente'),
    h('p',{className:'caption'},'Opcional: permita a localização no navegador. Enviamos coordenadas aproximadas à BigDataCloud para sugerir o endereço. Se não funcionar, digite o CEP. Confira o endereço e o número.')),
   field('cep','CEP',{ref:cepInput,autoComplete:'postal-code',inputMode:'numeric',maxLength:9,pattern:'[0-9]{5}-?[0-9]{3}',placeholder:'00000-000'}),
   h('label',null,'Número',h('input',{name:'numero',defaultValue:profile?.numero||'',required:true,maxLength:20,placeholder:'Número ou S/N',autoComplete:'address-line2'})),
   status.message&&h('div',{className:'span',role:status.kind==='invalid'?'alert':'status','aria-live':'polite'},status.message,status.kind==='manual'&&cepDigits(fields.cep).length===8&&h('button',{type:'button',className:'link',disabled:busy,onClick:()=>searchCEP(fields.cep,begin('Buscando endereço pelo CEP…'))},'Consultar CEP novamente')),
   field('rua','Rua ou avenida',{maxLength:160,autoComplete:'address-line1'},true),
   h('label',null,'Complemento (opcional)',h('input',{name:'complemento',defaultValue:profile?.complemento||'',maxLength:120})),
   field('bairro','Bairro',{maxLength:100}),
   field('cidade','Cidade',{maxLength:100,autoComplete:'address-level2'}),
   field('uf','Estado',{autoComplete:'address-level1'}))
 }
}
