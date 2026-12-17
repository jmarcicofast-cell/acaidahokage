import {test} from "node:test"
import assert from "node:assert/strict"
import {period,report} from "../app/salesReport.js"
import {items} from "../lib/menu.ts"

const at=s=>Date.parse(s+"-03:00")
const stamp=at("2026-12-17T17:30:00")
const sale=(id,time,props={})=>({id,status:4,changed:time,created:time-1800000,channel:0,method:0,q:[1,0,0],total:2190,...props})
const range=period("7",stamp,2026,11)
test("somente entregues, caixa e limites de Brasília, sem somar o frete duas vezes",()=>{
 const orders=[sale(1,stamp),sale(2,stamp,{status:3}),sale(3,stamp,{status:5}),sale(4,stamp),sale(5,range.start)]
 const r=report({orders,cash:[{key:"order4",time:range.start-1},{key:"init",time:stamp,value:70000}]},range)
 assert.deepEqual(r.now,{total:4380,count:2,units:2,average:2190})
 assert.equal(r.before.total,0)
 assert.equal(r.freight,1000)
 assert.equal(r.subtotal,3380)
 assert.equal(r.bins[0].count,1)
 assert.equal(r.bins.at(-1).count,1)
 assert.equal(r.hours[23],1)
 assert.equal(r.hours[17],1)
 assert.equal(r.sales[0].time,"17:30")
})
test("comparação pelo mesmo horário e filtros com canais e pagamentos",()=>{
 const orders=[sale(1,stamp),sale(2,stamp,{channel:1,method:2}),sale(3,range.prevEnd-1),sale(4,range.prevEnd)]
 const r=report({orders},range)
 assert.equal(r.before.count,1)
 assert.equal(r.bySource[1].total,2190)
 assert.equal(r.byMethod[2].count,1)
 assert.equal(report({orders},range,1).now.count,1)
 assert.deepEqual(report({orders},range,2).sales,[])
})
test("histórico de preço, receita e gramagem sem vínculo de estoque",()=>{
 const catalog=[...items,{name:"Taça",price:2500,size:"450 g",special:true,complements:[{id:"extra",grams:18}]}]
 const orders=[sale(1,stamp,{q:[0,0,0,2],total:5500,catalog}),sale(2,stamp)]
 const r=report({orders,menuComplements:[{id:"extra",name:"Coco"}]},range)
 assert.equal(r.now.units,3)
 assert.equal(r.now.average,3845)
 assert.equal(r.ranks[0][0].value,5000)
 assert.equal(r.ranks[1].find(x=>x.name==="Coco").value,36)
 assert.equal(r.ranks[1].find(x=>x.name==="Banana").value,65)
 assert.equal(r.ranks[2][0].name,"Taça")
 assert.equal(r.ranks[3][0].qty,2)
 assert.equal(r.freight,1000)
})
test("ano completo, fevereiro bissexto, virada do ano e primeiro horário do dia",()=>{
 const yr=period("year",stamp,2024,1)
 const feb=period("month",stamp,2024,1)
 const orders=[sale(1,at("2024-02-29T23:59:59")),sale(2,at("2025-01-01T00:00:00"))]
 assert.equal(yr.bins.length,12)
 assert.equal(report({orders},yr).bins[1].count,1)
 assert.equal(report({orders},yr).now.count,1)
 assert.equal(report({orders},feb).bins[28].count,1)
 const today=period("1",stamp,2026,11)
 assert.equal(today.bins.length,24)
 assert.equal(report({orders:[sale(3,today.start)]},today).bins[0].count,1)
 assert.equal(period("30",stamp,2026,11).bins.length,30)
 assert.equal(report({orders:[]},today).now.average,0)
})
