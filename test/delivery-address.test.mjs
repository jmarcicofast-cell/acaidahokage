import test from 'node:test'
import assert from 'node:assert/strict'
import {formatCEP,lookupCEP,lookupLocation} from '../web/delivery-address.js'
const response = data => async (url,opts)=>({ok:true,json:async()=>data})
test('máscara e limpeza',()=>{assert.equal(formatCEP('21340400'),'21340-400');assert.equal(formatCEP('21a340-400'),'21340-400');assert.equal(formatCEP('123456789'),'12345-678')})
test('CEP válido preenche endereço',async()=>{assert.deepEqual(await lookupCEP('21340-400',response({cep:'21340-400',logradouro:'Rua Teste',bairro:'Bairro Teste',localidade:'Rio de Janeiro',uf:'RJ'})),{cep:'21340-400',rua:'Rua Teste',bairro:'Bairro Teste',cidade:'Rio de Janeiro',uf:'RJ'})})
test('CEP genérico deixa rua e bairro editáveis',async()=>{const x=await lookupCEP('12345678',response({cep:'12345-678',localidade:'Cidade',uf:'RJ'}));assert.equal(x.rua,'');assert.equal(x.bairro,'')})
test('CEP inexistente',async()=>assert.rejects(lookupCEP('99999-999',response({erro:true})),/not-found/))
test('CEP incompleto não chama API',async()=>assert.rejects(lookupCEP('123',()=>assert.fail()),/incomplete/))
test('erro e resposta divergente',async()=>{await assert.rejects(lookupCEP('12345678',async()=>({ok:false})),/unavailable/);await assert.rejects(lookupCEP('12345678',response({cep:'99999999',localidade:'Cidade',uf:'RJ'})),/unavailable/)})
test('GPS sugere CEP/localidade sem inventar rua ou número',async()=>{const x=await lookupLocation({latitude:-22.9,longitude:-43.2},response({countryCode:'BR',postcode:'21340400',principalSubdivisionCode:'BR-RJ',city:'Rio de Janeiro'}));assert.deepEqual(x,{cep:'21340-400',rua:'',bairro:'',cidade:'Rio de Janeiro',uf:'RJ'})})
test('GPS sem código postal permite busca manual',async()=>{const x=await lookupLocation({latitude:-22.9,longitude:-43.2},response({countryCode:'BR',city:'Rio de Janeiro',principalSubdivisionCode:'BR-RJ'}));assert.equal(x.cep,'')})
test('GPS fora do Brasil e inválido',async()=>{await assert.rejects(lookupLocation({latitude:-22,longitude:-43},response({countryCode:'US'})),/outside-br/);await assert.rejects(lookupLocation({latitude:Infinity,longitude:10},()=>assert.fail()),/unavailable/)})
