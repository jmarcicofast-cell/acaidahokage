import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed,mutate} from '../web/backend/live/lib/logic.ts'
import {menuProducts,editCatalog} from '../web/backend/live/lib/menuCatalog.ts'
import {act,view} from '../web/backend/live/access.ts'
import {setSizes} from '../web/backend/live/lib/sizes.ts'
function setup(){
 const s=seed()
 const p=menuProducts(s)[0]
 editCatalog(s,{...p,kind:'editMenu',index:0,version:0,groups:[{name:'Tamanho',type:'Especificações',required:true,min:1,max:1,options:[{name:'300 ml',price:0,mode:'none'},{name:'500 ml',price:500,mode:'none'}]},{name:'Extras',type:'Ingredientes',required:false,min:0,max:1,options:[{name:'Brownie',price:200,mode:'none'}]}]})
 setSizes(s,{index:0,version:s.menuVersion,rules:[{name:'300 ml',grams:100,pack:5},{name:'500 ml',grams:200,pack:5}]})
 const store={state:s,team:{manager:{role:'gerente'},staff:{role:'atendimento'}},customers:{}}
 return {s,store,availability:(a,uid='owner')=>act(store,uid,'owner',{kind:'menuAvailability',version:s.menuVersion,...a}),order:(extra={})=>({kind:'create',key:'availability-order',person:0,channel:0,method:0,q:[1,0,0],sizes:[[0],[],[]],choices:[[[[0]]],[],[]],menuVersion:s.menuVersion,...extra})}
}
test('Only manager/owner pause; stale edits fail; product/category/store state blocks checkout and resumes without deleting configuration',()=>{
 const {s,store,availability,order}=setup()
 const before=structuredClone(s.catalog)
 assert.throws(()=>availability({target:'product',index:0,paused:true},'staff'),/restrito/)
 assert.throws(()=>availability({target:'product',index:0,paused:true},'customer'),/restrito/)
 const old=s.menuVersion
 availability({target:'product',index:0,paused:true},'manager')
 assert.equal(view(store,'customer','owner').state.catalog[0].paused,true)
 assert.equal(view(store,'customer','owner').state.catalog[1].paused,false)
 assert.throws(()=>mutate(s,order(),Date.now()),/Produto pausado/)
 assert.throws(()=>availability({target:'product',index:0,paused:false,version:old}),/mudou/)
 availability({target:'product',index:0,paused:false})
 availability({target:'category',name:'Açaís',paused:true})
 assert.throws(()=>mutate(s,order(),Date.now()),/Produto pausado/)
 availability({target:'category',name:'Açaís',paused:false})
 availability({target:'store',paused:true})
 assert.throws(()=>mutate(s,order(),Date.now()),/fechada/)
 assert.equal(view(store,'customer','owner').state.storePaused,true)
 availability({target:'store',paused:false})
 assert.deepEqual(s.catalog,before)
 assert.equal(mutate(s,order(),Date.now()).dup,false)
})
test('Sizes and individual or global toppings are paused at checkout and reactivated without changing recipes',()=>{
 const {s,store,availability,order}=setup()
 availability({target:'option',index:0,group:0,option:0,paused:true})
 assert.equal(view(store,'customer','owner').state.sizeOptions[0][0].paused,true)
 assert.throws(()=>mutate(s,order(),Date.now()),/tamanho/)
 availability({target:'option',index:0,group:0,option:0,paused:false})
 availability({target:'ingredient',name:'Brownie',paused:true})
 assert.equal(view(store,'customer','owner').state.choiceGroups[0][0].options[0].paused,true)
 assert.throws(()=>mutate(s,order({choices:[[[[0]]],[],[]]}),Date.now()),/Opção pausada/)
 availability({target:'ingredient',name:'Brownie',paused:false})
 availability({target:'option',index:0,group:1,option:0,paused:true})
 assert.throws(()=>mutate(s,order({choices:[[[[0]]],[],[]]}),Date.now()),/Opção pausada/)
 availability({target:'option',index:0,group:1,option:0,paused:false})
 assert.equal(mutate(s,order({choices:[[[[0]]],[],[]]}),Date.now()).dup,false)
})
