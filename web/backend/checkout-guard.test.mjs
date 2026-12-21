import {test} from "node:test"
import assert from "node:assert/strict"
import {validateCustomerCreate} from "./live/checkout-guard.ts"
const store={team:{staff:{role:"atendimento"}},customers:{},state:{}}
const action={kind:"create",checkout:true,q:[1,0],cupNames:[["Teste"],[]]}
const destination={name:"Teste"}
test("Cliente não pode ignorar checkout, endereço verificado nem identificação do copo",()=>{
 assert.throws(()=>validateCustomerCreate(store,"client","owner",{...action,checkout:false},destination))
 assert.throws(()=>validateCustomerCreate(store,"client","owner",action,undefined))
 assert.throws(()=>validateCustomerCreate(store,"client","owner",{...action,cupNames:[[],[]]},destination))
 assert.throws(()=>validateCustomerCreate(store,"client","owner",{...action,cupNames:[[" "],[]]},destination))
 assert.doesNotThrow(()=>validateCustomerCreate(store,"client",null,action,destination))
})
test("Operação interna e ações não relacionadas continuam disponíveis",()=>{
 assert.doesNotThrow(()=>validateCustomerCreate(store,"owner","owner",{kind:"create"},undefined))
 assert.doesNotThrow(()=>validateCustomerCreate(store,"staff","owner",{kind:"create"},undefined))
 assert.doesNotThrow(()=>validateCustomerCreate(store,"client","owner",{kind:"subscribe"},undefined))
})
