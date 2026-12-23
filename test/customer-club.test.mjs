import test from 'node:test'
import assert from 'node:assert/strict'
import {crm,roleOf,manage,handle,saveCustomer,saveBadges,rewards,customerKey,attach,toDestination,issueTracking,trackingOrder,publicStatus,publicLocation,issueClub,publicClub,digest} from '../web/backend/crm/model.mjs'
import {mutate,seed} from '../web/backend/crm/runtime/lib/logic.ts'
import {deliveryQuote} from '../web/backend/crm/runtime/delivery.ts'
const uid='72ccc854-22d3-44a0-94e7-4db6992f5e61',owner='72ccc854-22d3-44a0-94e7-4db6992f5e62',other='72ccc854-22d3-44a0-94e7-4db6992f5e63'
const person={nome:'Cliente Exemplo',whatsapp:'(21) 99999-1234',rua:'Rua Exemplo',numero:'20',bairro:'Bairro',cidade:'Rio de Janeiro',uf:'RJ',cep:'21340000'}
function fixture(){return {state:{orders:[]},customers:{},destinations:{},team:{[other]:{role:'entregador'}}}}
function recorded(store,id=1){const p=saveCustomer(crm(store),person);const key='manual:'+p.id;const o={id,created:123,status:0,key:'crm-fake',total:2500,deliveryFee:500};store.state.orders.push(o);attach(store,o,key,p);return {p,key,o}}
test('apenas proprietário e gerente gerenciam clientes; entregador e cliente não recebem acesso administrativo',()=>{
 const s=fixture();assert.equal(roleOf(s,uid,owner),'cliente');assert.equal(manage(roleOf(s,uid,owner)),false);assert.equal(handle(roleOf(s,other,owner)),false);assert.equal(manage(roleOf(s,owner,owner)),true);assert.equal(handle('atendimento'),true);assert.equal(manage('atendimento'),false)
})
test('cadastro manual valida e impede duplicidade por WhatsApp, sem criar login',()=>{
 const s=fixture(),book=crm(s),p=saveCustomer(book,person);assert.equal(p.whatsapp,'21999991234');assert.equal(book.customers.length,1);assert.throws(()=>saveCustomer(book,{...person,nome:'Outro'}),/Já existe/);assert.throws(()=>saveCustomer(crm(fixture()),person,[{whatsapp:'21999991234'}]),/conta/);assert.throws(()=>saveCustomer(book,{nome:'',whatsapp:'123'}));const updated=saveCustomer(book,{...p,nome:'Atualizado'});assert.equal(updated.id,p.id);assert.equal(book.customers.length,1);assert.equal(Object.keys(s.customers).length,0);assert.throws(()=>toDestination({nome:'X',whatsapp:'21999991234'}),/endereço/)
})
test('pedido vinculado preserva o endereço e não pode ser transferido a outro cliente',()=>{
 const s=fixture(),{p,key,o}=recorded(s);assert.equal(customerKey(s,o),key);assert.equal(s.destinations[o.id].name,p.nome);assert.throws(()=>attach(s,o,'account:'+uid,p),/outro cliente/);assert.equal(customerKey(s,{...o,created:999}),null);const another={id:2,status:0,key:'x',created:123};s.customers[2]=uid;assert.throws(()=>attach(s,another,key,p),/pertence a uma conta/)
})
test('emblemas somente após conclusão; não conta recusas, cancelamentos, sementes, reembolsos ou duplicidades',()=>{
 const s=fixture(),{key,o}=recorded(s);assert.equal(rewards(s,key).orders,0);o.status=4;
 s.state.orders.push({...o}, {...o,id:2, key:'seed-demo-1'}, {...o,id:3,status:5}, {...o,id:4,payment:{status:'refunded'}})
 for(let i=2;i<=4;i++)crm(s).links[i]={key,created:o.created}
 const r=rewards(s,key);assert.equal(r.orders,1);assert.equal(r.spend,2000);assert.equal(r.badges[0].unlocked,true);assert.equal(r.badges[1].unlocked,false);assert.equal(rewards(s,'account:'+uid).orders,0)
})
test('metas são validadas e versionadas',()=>{
 const s=fixture(),book=crm(s);saveBadges(book,[{id:'x',name:'Presente',icon:'🎁',metric:'spend',threshold:2000,benefit:'Brinde',active:true}],0);assert.equal(book.version,1);assert.throws(()=>saveBadges(book,[],0),/mudaram/);assert.throws(()=>saveBadges(book,[{id:'x',name:'X',icon:'🎁',metric:'orders',threshold:0,active:true}],1))
})
test('link de rastreio é aleatório, armazenado somente como hash, expira, é revogado por regeneração e não serve para outro pedido',async()=>{
 const s=fixture(),{o}=recorded(s),now=1000;const first=await issueTracking(s,o,now);assert.equal(first.token.length,64);assert.equal(s.crm.tracking[0].hash,await digest(first.token));assert.ok(!JSON.stringify(s.crm).includes(first.token));assert.equal(await trackingOrder(s,first.token,now),o);assert.equal(await trackingOrder(s,'abc',now),null);assert.equal(await trackingOrder(s,first.token,first.expires),null);const second=await issueTracking(s,o,now+1);assert.notEqual(first.token,second.token);assert.equal(await trackingOrder(s,first.token,now+2),null);s.state.orders[0]={...o,created:456};assert.equal(await trackingOrder(s,second.token,now+2),null)
})
test('clube público é escopado ao próprio cliente e token de rastreio não abre o clube',async()=>{
 const s=fixture(),{key,o,p}=recorded(s);o.status=4;const track=await issueTracking(s,o);const club=await issueClub(s,key,p.whatsapp);assert.equal(await publicClub(s,track.token),null);assert.equal(await trackingOrder(s,club.token),null);const info=await publicClub(s,club.token);assert.equal(info.orders,1);assert.ok(!JSON.stringify(info).includes(p.whatsapp));assert.equal(await publicClub(s,club.token,club.expires),null)
})
test('somente GPS recente de pedido em entrega própria é disponibilizado',()=>{
 const now=Date.now(),gps={picked_at:new Date(now-60000).toISOString(),captured_at:new Date(now-1000).toISOString(),reported_at:new Date(now-1000).toISOString(),latitude:-22.9,longitude:-43.3},o={status:3,delivery:'store'}
 assert.equal(publicLocation(o,gps,now).latitude,-22.9);assert.equal(publicLocation({...o,status:4},gps,now),null);assert.equal(publicLocation({...o,delivery:'ifood'},gps,now),null);assert.equal(publicLocation(o,gps,now+121000),null);assert.equal(publicStatus({status:5,decision:{status:'rejected'}}),'Recusado');assert.equal(publicStatus({status:0,decision:{status:'accepted'}}),'Aceito pela loja')
})
test('pedido manual reutiliza a mutação do cardápio, aplica frete, não gera duplicidade nem altera o carrinho do cliente',()=>{
 const state=seed();state.orders=[];state.deliverySettings={enabled:true,version:1};state.next=2001
 const key='crm-'+uid+'-'+other,action={kind:'create',key,channel:0,person:0,q:[1,0,0],method:2,delivery:'store',menuVersion:0}
 const quote=deliveryQuote(state.deliverySettings),first=mutate(state,action,Date.now(),quote),again=mutate(state,action,Date.now(),quote)
 assert.equal(first.id,again.id);assert.equal(again.dup,true);assert.equal(state.orders.length,1);assert.equal(state.orders[0].deliveryFee,500);assert.equal(state.orders[0].status,0)
})
