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
 return {cep:formatCEP(data.postcode),rua:'',bairro:'',cidade:text(data.city)||text(data.locality),uf:states.includes(uf)?uf:''}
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
   return job.seq
  }
  useEffect(()=>()=>cancel(),[])
  function begin(message){
   const seq=cancel(),controller=new AbortController()
   current.current.controller=controller
   current.current.timer=setTimeout(()=>controller.abort(),10000)
   report({kind:'pending',message})
   cepInput.current?.setCustomValidity('Aguarde a consulta ou altere o CEP.')
   return {seq,signal:controller.signal}
  }
  const active=job=>current.current.seq===job.seq
  function finish(job,kind,message){
   if(!active(job))return
   clearTimeout(current.current.timer)
   report({kind,message})
   cepInput.current?.setCustomValidity(kind==='invalid'?message:'')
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
   if(cep===fields.cep)return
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
   if(status.kind==='pending'){
    cancel();cepInput.current?.setCustomValidity('')
    report({kind:'manual',message:'Preencha e confira o endereço manualmente.'})
   }
   set(old=>({...old,[name]:value}))
  }
  function locate(){
   if(!navigator.geolocation){report({kind:'manual',message:'GPS indisponível. Digite o CEP ou preencha manualmente.'});return}
   const job=begin('Aguardando sua localização…')
   clearTimeout(current.current.timer)
   navigator.geolocation.getCurrentPosition(async ({coords})=>{
    if(!active(job))return
    current.current.timer=setTimeout(()=>current.current.controller?.abort(),10000)
    try{
     const place=await lookupLocation(coords,fetch,job.signal)
     if(!active(job))return
     set(place)
     if(cepDigits(place.cep).length===8){
      await searchCEP(place.cep,job)
     }else finish(job,'manual','Localização aproximada encontrada. Informe o CEP e confira o endereço.')
    }catch(error){
     finish(job,'manual',error.message==='outside-br'?'Localização fora do Brasil. Informe o endereço brasileiro de entrega.':'Não foi possível encontrar o endereço pelo GPS. Digite o CEP ou preencha manualmente.')
    }
   },error=>finish(job,'manual',error.code===1?'Permissão de localização negada. Digite o CEP ou preencha manualmente.':'GPS indisponível. Digite o CEP ou preencha manualmente.'),{enableHighAccuracy:true,timeout:15000,maximumAge:0})
  }
  function field(name,label,attrs={},wide=false){
   return h('label',{className:wide?'span':''},label,name==='uf'
    ?h('select',{name,required:true,value:fields.uf,onChange:e=>edit(name,e.target.value)},h('option',{value:''},'Selecione'),...states.map(s=>h('option',{key:s,value:s},s)))
    :h('input',{name,required:true,value:fields[name],onChange:e=>name==='cep'?changeCEP(e.target.value):edit(name,e.target.value),...attrs}))
  }
  return h(React.Fragment,null,
   h('div',{className:'span'},h('button',{type:'button',className:'primary',disabled:busy||status.kind==='pending',onClick:locate},'📍 Usar minha localização atual'),
    h('p',{className:'caption'},'Opcional: envia coordenadas aproximadas à BigDataCloud para sugerir o endereço. Confira o CEP e o número antes de continuar.')),
   field('cep','CEP',{ref:cepInput,autoComplete:'postal-code',inputMode:'numeric',maxLength:9,pattern:'[0-9]{5}-?[0-9]{3}',placeholder:'00000-000'}),
   h('label',null,'Número',h('input',{name:'numero',defaultValue:profile?.numero||'',required:true,maxLength:20,placeholder:'Número ou S/N',autoComplete:'address-line2'})),
   status.message&&h('div',{className:'span',role:status.kind==='invalid'?'alert':'status','aria-live':'polite'},status.message,status.kind==='manual'&&cepDigits(fields.cep).length===8&&h('button',{type:'button',className:'link',onClick:()=>searchCEP(fields.cep,begin('Buscando endereço pelo CEP…'))},'Consultar novamente')),
   field('rua','Rua ou avenida',{maxLength:160,autoComplete:'address-line1'},true),
   h('label',null,'Complemento (opcional)',h('input',{name:'complemento',defaultValue:profile?.complemento||'',maxLength:120})),
   field('bairro','Bairro',{maxLength:100}),
   field('cidade','Cidade',{maxLength:100,autoComplete:'address-level2'}),
   field('uf','Estado',{autoComplete:'address-level1'}))
 }
}
