import test from 'node:test'
import assert from 'node:assert/strict'
import {act,view} from './access.ts'
import {seed} from '../../lib/logic.ts'

test('Estoque, variações e opcionais usam quantidades e preços da loja',()=>{
 const store={team:{manager:{role:'gerente'},stock:{role:'estoque'}},state:seed(),customers:{}}
 const run=(u,a)=>act(store,u,'owner',a)
 const material={kind:'saveMaterial',name:'Brownie',unit:'g',min:50,balance:100}
 assert.throws(()=>run('client',material))
 run('stock',material)
 assert.throws(()=>run('owner',material))
 const product={category:'Trufados',name:'Branco',desc:'Com chocolate',variants:[
   {size:'300 ml',price:2000,parts:[{id:0,qty:250}]},
   {size:'500 ml',price:2600,parts:[{id:0,qty:410}]}
 ],extras:[{id:1,qty:50,size:'1 porção',price:0},{id:6,qty:30,size:'30 g',price:350}]}
 const save={kind:'saveProduct',index:3,version:0,product}
 assert.throws(()=>run('stock',save))
 assert.throws(()=>run('client',save))
 assert.throws(()=>run('owner',{...save,product:{...product,extras:[{...product.extras[0],id:99}]}}))
 run('manager',save)
 assert.throws(()=>run('owner',save))
 const line={product:3,variant:1,extras:[0,1],count:2}
 const create={kind:'create',lines:[line],method:0,person:0,menuVersion:1,key:'pedido-teste-123'}
 assert.throws(()=>run('client',{...create,lines:[{...line,extras:[1,1]}]}))
 assert.throws(()=>run('client',{...create,menuVersion:0}))
 const {id}=run('client',create)
 assert.equal(run('client',create).dup,true)
 assert.equal(store.state.orders[0].total,6400)
 assert.equal(view(store,'client','owner').state.stock,undefined)
 run('owner',{...save,version:1,product:{...product,extras:[]}})
 const before=[...store.state.stock]
 run('owner',{kind:'advance',id,from:0,key:'preparo-teste-123'})
 assert.deepEqual(before.map((n,i)=>n-store.state.stock[i]),[820,100,0,0,0,0,60])
 assert.equal(store.state.orders[0].catalog[0].choices[1].name,'Brownie')
 assert.throws(()=>run('owner',{kind:'advance',id,from:0,key:'preparo-teste-456'}))
 assert.equal(store.state.stock[6],40)
})
