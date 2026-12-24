import test from "node:test";
import assert from "node:assert/strict";
import {seed} from "../web/backend/live/lib/logic.ts";
import {act} from "../web/backend/live/access.ts";
import {newCup,saveCup,cupBasket} from "../web/multi-cup.js";
const option=(name,price,extra={})=>({name,price,paused:false,mode:"none",grams:0,stockIndex:null,code:"",image:"",...extra});
test("server preserves three cups of the same size with individual options, price, stock and preparation",()=>{
 const s=seed();s.orders=[];s.moves=[];s.stock=[20000,3500,1500,1250,900,85];
 s.catalog=[{name:"Trufado",size:"Vários tamanhos",desc:"Açaí",price:0,priceMode:"from",use:[0,0,0,0,0,1],category:"Trufados",packagingIndex:5,complements:[],art:"casa"}];
 s.menuGroups={0:[{name:"Tamanho",type:"Especificações",required:true,min:1,max:1,options:[option("300 ml",1699),option("500 ml",2499)]},{name:"Complementos",type:"Ingredientes",required:false,min:0,max:2,options:[option("Paçoca",100,{mode:"add",grams:15,stockIndex:1}),option("Confete",200,{mode:"add",grams:20,stockIndex:2})]}]};
 s.sizeSetup={0:{rules:[{name:"300 ml",grams:250,pack:5},{name:"500 ml",grams:400,pack:5}]}};
 const client=[{...s.catalog[0],sizeOptions:[{index:0},{index:1}],groups:[s.menuGroups[0][1]]}];
 let cart=[];
 for(const [id,name,choices] of [["A","Ana",[[0]]],["B","Bia",[[1]]],["C","Caio",[[0,1]]]])cart=saveCup(cart,{...newCup(client[0],0,id,0),cupName:name,choices});
 const payload=cupBasket(client,cart);
 const store={state:s,customers:{},team:{}};
 const {id}=act(store,"buyer","owner",{kind:"create",key:"multi-cup-test",checkout:true,person:0,method:2,menuVersion:0,...payload},{fee:0,version:0,mode:"pickup"});
 const o=s.orders.find(o=>o.id===id);
 assert.equal(o.q[0],3);assert.equal(o.delivery,"pickup");assert.equal(o.total,1699*3+100+200+300);
 assert.deepEqual(o.cups[0].map(x=>x.labels),[
  ["Nome no copo: Ana · 300 ml","Complementos · Paçoca"],
  ["Nome no copo: Bia · 300 ml","Complementos · Confete"],
  ["Nome no copo: Caio · 300 ml","Complementos · Paçoca","Complementos · Confete"]
 ]);
 assert.deepEqual(o.prepRecipe[0].map(p=>p.size),["300 ml","300 ml","300 ml"]);
 assert.deepEqual(o.prepRecipe[0].map(p=>p.options.map(x=>x.label)),[["Complementos · Paçoca"],["Complementos · Confete"],["Complementos · Paçoca","Complementos · Confete"]]);
 assert.equal(s.stock[0],20000-250*3);assert.equal(s.stock[1],3500-15*2);assert.equal(s.stock[2],1500-20*2);assert.equal(s.stock[5],82)
});
