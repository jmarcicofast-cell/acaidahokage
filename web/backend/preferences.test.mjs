import {test} from 'node:test'
import assert from 'node:assert/strict'
import {marketing,publish,recommendations} from './campaigns.ts'
test('Sugestões por conta e autorização independente',()=>{
 const s={customers:{1:'ana',2:'bia'},team:{},state:{orders:[{id:1,status:4,q:[0,1,0],changed:1},{id:2,status:5,q:[1],changed:2}]}}
 assert.equal(recommendations(s,'bia').length,0)
 assert.equal(recommendations(s,'ana')[0].i,1)
 const a={kind:'subscribe',channel:'whatsapp',enabled:true,phone:'21999999999'}
 publish(s,'ana','owner',a)
 assert.equal(marketing(s,'owner','owner','gerente').clients[0].whatsapp,'5521999999999')
 assert.equal(marketing(s,'ana','owner','cliente').enabled,false)
 publish(s,'ana','owner',{...a,enabled:false})
 assert.equal(marketing(s,'ana','owner','cliente').whatsapp,undefined)
})