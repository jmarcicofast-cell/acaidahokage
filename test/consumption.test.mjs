import test from 'node:test'
import assert from 'node:assert/strict'
import {consumptionProfiles,campaignTools} from '../app/campaigns.js'
const code='12345678'
const order=(q,status=4,id=code)=>({q,status,channel:0,key:'hokage-demo:0:'+id+'-1234-1234-1234-123456789abc-orderkey'})
const profile=(orders,count=orders.length)=>consumptionProfiles([{code,count}],orders)[0]
test('Soma unidades apenas de entregas da conta',()=>{
 const p=profile([order([1,1]),order([2]),order([4]),order([1],5),order([1],3),order([1],4,'abcdefgh')],3)
 assert.deepEqual(p.counts,[0,2,1])
 assert.equal(p.label,'Dupla / casal')
})
test('Atualiza com novas entregas e evita classificar histórico parcial ou ambíguo',()=>{
 const orders=[order([1])]
 assert.equal(profile(orders).label,'Individual')
 orders.push(order([3]))
 assert.equal(profile(orders).label,'Variado')
 orders.push(order([2,2]))
 assert.match(profile(orders).label,/Grupo/)
 assert.equal(profile(orders,4).counts,undefined)
 assert.equal(consumptionProfiles([{code,count:3},{code,count:3}],orders)[0].counts,undefined)
 assert.match(profile([]).label,/Aguardando/)
})
test('Exibe o perfil junto ao grupo do cadastro',()=>{
 const {Clients}=campaignTools((...args)=>args,v=>[v==='Campanhas'?'Perfis':v,()=>{}])
 const tree=Clients({state:{marketing:{clients:[{code,count:1,group:'Novos'}],history:[]},orders:[order([2])]}})
 assert.match(JSON.stringify(tree),/Dupla . casal · inicial/)
})

test('Conta cada sabor uma vez por entrega e preserva receitas antigas',()=>{
 const catalog=[{name:'Nutella',complements:[{id:'n',grams:20}]},{name:'Chocolate branco'}]
 const orders=[{...order([2,1]),catalog},{...order([1]),catalog},order([0,1]),{...order([0,1],5),catalog}]
 const [r]=consumptionProfiles([{code,count:3}],orders,[{id:'n',name:'Nutella'}])
 assert.deepEqual(r.favorites.map(x=>x.hits),[2,1,1])
 assert.equal(r.favorites[0].name,'Nutella')
 assert.equal(profile([order([0,1])]).favorites.some(x=>x.name==='Morango'),true)
})

import {whatsappAudience} from '../app/campaigns.js'
test('Filtra preferência, consentimento e telefone duplicado',()=>{
 const rows=[{whatsapp:'5521999999999'},{whatsapp:'5521999999999'},{enabled:true},{whatsapp:'5521988888888'}]
 const map=new Map(rows.slice(0,3).map(r=>[r,{favorites:[{name:'Morango'}]}]))
 assert.deepEqual(whatsappAudience(rows,map,'morango'),[rows[0]])
 assert.equal(whatsappAudience(rows,map,'').length,2)
})
test('Abre a área de WhatsApp sem expor conversas sem mensagem',()=>{
 const {Clients}=campaignTools((...args)=>args,v=>[v==='Campanhas'?'WhatsApp':v,()=>{}])
 const tree=JSON.stringify(Clients({state:{marketing:{clients:[],history:[]},orders:[]}}))
 assert.match(tree,/Todos os sabores/)
 assert.doesNotMatch(tree,/wa.me\//)
})