import assert from "node:assert/strict"
import {roundTripTools} from "../app/roundTrip.js"
const places=Array.from({length:8},(_,i)=>({x:i+1,y:1,name:"Teste",street:"Rua "+i}))
let plan,ids
const React={createElement:(type,props,...children)=>({type,props,children}),useState:v=>[v===null?plan:v,()=>{}],useEffect:()=>{}}
const {solve,planTrip,links,Circuit}=roundTripTools(React,places)
const matrix=[[0,1,3],[1,0,1],[100,2,0]]
assert.deepEqual(solve(matrix),[2,1])
assert.deepEqual(solve([[0,10],[30,0]]),[1])
assert.throws(()=>solve([[0,3],[null,0]]))
assert.equal(solve(Array.from({length:9},()=>Array(9).fill(1))).length,8)
const orders=[{id:1,person:0},{id:2,person:1},{id:3,person:0}]
const signal=new AbortController().signal
globalThis.fetch=async url=>{
 if(url.includes("/table/"))return {ok:true,json:async()=>({code:"Ok",durations:matrix})}
 const pts=url.split("/driving/")[1].split("?")[0].split(";")
 assert.equal(pts[0],pts.at(-1))
 return {ok:true,json:async()=>({code:"Ok",routes:[{distance:5000,duration:600,legs:pts.slice(1).map(()=>({steps:[],distance:1000,duration:200}))}]})}
}
plan=await planTrip(orders,signal)
assert.equal(plan.road,true)
assert.equal(plan.legs.length,3)
assert.deepEqual(plan.groups.flat().map(o=>o.id),[2,1,3])
const panel=Circuit({orders,driver:"Teste",start:v=>{ids=v}})
panel.children.at(-1).props.onClick()
assert.deepEqual(ids,[2,1,3])
const pts=[plan.points[0],...places.map(p=>[p.x,p.y]),plan.points[0]]
const urls=links(pts).map(a=>new URL(a.props.href).searchParams)
assert.equal(urls.length,3)
assert.equal(urls[0].get("origin"),urls.at(-1).get("destination"))
assert.equal(urls[0].get("destination"),urls[1].get("origin"))
globalThis.fetch=async()=>{throw Error()}
const fallback=await planTrip(orders,signal)
assert.equal(fallback.road,false)
assert.deepEqual(fallback.points[0],fallback.points.at(-1))
console.log("Circuitos OK")
