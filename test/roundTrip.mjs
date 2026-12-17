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

const pins=[]
const fake={...React,useState:v=>[v,()=>{}],useRef:()=>({current:null})}
const {visibleOrders,canGroup,LiveMap}=roundTripTools(fake,places)
const incoming=[0,1,2,3,4,5].map((status,id)=>({id,person:id,status}))
incoming.push({id:6,status:2,person:1,delivery:"ifood"})
incoming.push({id:7,status:2,person:2,driver:0},{id:8,status:2,person:2,trip:8})
assert.deepEqual(visibleOrders(incoming).map(o=>o.id),[0,1,2,6])
assert.deepEqual(incoming.filter(canGroup).map(o=>o.id),[2])
const panelMap=LiveMap({orders:incoming,current:[2,0],set:v=>pins.push(v)})
function collect(node,type){
 if(!node?.children)return []
 return [...(node.type===type?[node]:[]),...node.children.flatMap(c=>collect(c,type))]
}
const checks=collect(panelMap,"input")
assert.equal(checks.length,4)
assert.equal(checks[0].props.checked,false)
assert.equal(checks[0].props.disabled,true)
assert.equal(checks[1].props.disabled,true)
assert.equal(checks[2].props.checked,true)
checks[1].props.onChange()
assert.deepEqual(pins,[])
checks[2].props.onChange()
assert.deepEqual(pins,[[]])
assert.equal(checks[3].props.disabled,true)
assert.ok(collect(panelMap,"button").some(b=>b.children.includes("Maximizar mapa")))
const empty=LiveMap({orders:[],current:[],set:()=>{}})
assert.ok(collect(empty,"div").some(d=>d.props?.className==="hkLiveMap"))
console.log("Mapa de pedidos OK")

const hooks=[],deps=[],effects=[]
let cursor=0,selection=[],activeOrders=[]
const events=new Map()
const canvas={setView(){return this},fitBounds(){},invalidateSize(){}}
const leaflet={
 map:()=>canvas,divIcon:x=>x,layerGroup:()=>({addTo(){return this},clearLayers(){events.clear()}}),
 tileLayer:()=>({on(){return this},addTo(){}}),
 marker:(pt,options)=>({addTo(){return this},on(k,fn){events.set(options.title,fn)}})
}
globalThis.ResizeObserver=class{observe(){}}
const mock={...fake,
 useState(v){const i=cursor++;if(!(i in hooks))hooks[i]=v;return [hooks[i],x=>hooks[i]=x]},
 useRef(v){const i=cursor++;return hooks[i]??={current:v}},
 useEffect(fn,d){const i=cursor++;if(JSON.stringify(d)!==deps[i]){deps[i]=JSON.stringify(d);effects.push(fn)}}
}
const ui=roundTripTools(mock,places,async()=>leaflet)
function draw(){
 cursor=0
 const view=ui.LiveMap({orders:activeOrders,current:selection,set:v=>selection=v})
 collect(view,"div").filter(d=>d.props?.ref).forEach(d=>d.props.ref.current={})
 effects.splice(0).forEach(fn=>fn())
 return view
}
draw()
await Promise.resolve()
draw()
assert.equal(events.size,0)
activeOrders=incoming
const view=draw()
assert.equal(events.size,3)
events.get("Rua 1 · #1 Em preparo, #6 Pronto · iFood")({originalEvent:{target:{dataset:{order:"1"}}}})
assert.deepEqual(selection,[])
draw()
activeOrders=[{...incoming[1],status:2}]
draw()
assert.ok(events.has("Rua 1 · #1 Pronto"))
events.get("Rua 1 · #1 Pronto")({originalEvent:{target:{dataset:{order:"1"}}}})
assert.deepEqual(selection,[1])
activeOrders=[{...incoming[1],status:3,driver:1,trip:3}]
const assigned=draw()
assert.equal(collect(assigned,"input").length,0)
assert.equal(events.size,0)
assert.ok(!events.has("Rua 1 · #1 Pronto"))
assert.ok(collect(assigned,"b").some(b=>b.children.includes("0 de 8 selecionados")))
assert.ok(collect(assigned,"b").some(b=>b.children.includes("Pedidos no mapa (0)")))
globalThis.document={body:{style:{}}}
globalThis.window={addEventListener(){},removeEventListener(){}}
collect(view,"button")[0].props.onClick()
assert.match(draw().props.className,/hkFull/)
console.log("Atualização, clique e maximização OK")

const now=Date.now()
const timed=(age,id=1)=>({id,person:0,created:now-age*60000,status:2,changed:now})
for(const [age,level] of [[0,0],[34,0],[35,1],[39,1],[40,2],[45,2],[46,3],[90,3]]){
 assert.equal(ui.priority(timed(age),now,45).level,level)
}
assert.equal(ui.priority(timed(47),now,45).details,"2 min de atraso")
assert.equal(ui.priority(timed(47),now,60).level,0)
assert.equal(ui.priority({...timed(47),status:3},now,45).level,3)
assert.equal(ui.priority({},now,45).level,4)
activeOrders=[timed(1,9),timed(50,45),timed(37,8),timed(42,2)]
const sortedView=draw()
const lines=collect(sortedView,"label").filter(row=>row.props?.className?.includes("hkOrder"))
assert.deepEqual(lines.map(row=>row.props.key),[45,2,8,9])
assert.equal(new Set(lines.map(row=>collect(row,"b")[0].props.style.color)).size,4)
assert.equal([...events.keys()][0].startsWith("Rua 0 · #45"),true)
console.log("Prazos, prioridades, mudança de etapa e ordenação OK")

