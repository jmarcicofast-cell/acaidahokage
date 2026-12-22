export const items: {suggestion?:{score:number,reason:string},name:string,size:string,price:number,desc:string,use:number[],art:string,category?:string,weightGrams?:number,serves?:number}[] = [
 {name:"Açaí clássico",size:"300 ml",price:1690,desc:"Açaí, banana e granola crocante.",use:[250,65,25,0,0,1],art:"classico"},
 {name:"Açaí com morango",size:"500 ml",price:2490,desc:"Açaí, morango fresco e leite em pó.",use:[410,0,0,75,20,1],art:"morango"},
 {name:"Açaí da casa",size:"700 ml",price:3190,desc:"Açaí, banana, morango, granola e leite em pó.",use:[530,70,35,60,25,1],art:"casa"}
]
export const places = [
 {name:"Cliente de teste 1",street:"Endereço fictício 1",district:"Bairro de teste 1",x:1.1,y:1.6,fee:500},
 {name:"Cliente de teste 2",street:"Endereço fictício 2",district:"Bairro de teste 2",x:-1.5,y:0.6,fee:400},
 {name:"Cliente de teste 3",street:"Endereço fictício 3",district:"Bairro de teste 3",x:0.9,y:-1.4,fee:500},
 {name:"Cliente de teste 4",street:"Endereço fictício 4",district:"Bairro de teste 4",x:-1.9,y:0.2,fee:400},
 {name:"Cliente de teste 5",street:"Endereço fictício 5",district:"Bairro de teste 5",x:0.8,y:1.2,fee:500},
 {name:"Cliente de teste 6",street:"Endereço fictício 6",district:"Bairro de teste 6",x:2.4,y:0.8,fee:600},
 {name:"Cliente de teste 7",street:"Endereço fictício 7",district:"Bairro de teste 7",x:1.1,y:-1.6,fee:500},
 {name:"Cliente de teste 8",street:"Endereço fictício 8",district:"Bairro de teste 8",x:2.3,y:1.4,fee:600},
 {name:"Cliente de teste 9",street:"Endereço fictício 9",district:"Bairro de teste 9",x:1.1,y:1.1,fee:500},
 {name:"Cliente de teste 10",street:"Endereço fictício 10",district:"Bairro de teste 10",x:-1,y:0.3,fee:400}
]
export const pay=["Pix","Cartão","Dinheiro"]
export const money=(v:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(v/100)
export const sum=(n:number[])=>n.reduce((a,b)=>a+b,0)
export const subtotal=(q:number[])=>sum(q.map((x,i)=>x*items[i].price))
export type Basket={person:number,q:number[],method:number}
export const empty=():Basket=>({person:0,q:items.map(()=>0),method:0})
export function time(t:number){return new Date(t).toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"})}
export const day=(t:number)=>new Date(t-10800000).toISOString().slice(0,10)
export const channels=["Link próprio","iFood","Agente IA"]
export const stages=["Recebidos","Em preparo","Prontos","Em entrega","Entregues","Cancelados"]
export const drivers=["Duda","Marcos","João"]
export const ingredients=[
 ["Polpa de açaí","g",3000],["Banana","g",750],["Granola","g",400],["Morango","g",650],["Leite em pó","g",350],["Embalagem","un",20]
] as const
export const reasons=["Reposição","Perda","Ajuste de entrada","Ajuste de saída"]
export const categories=["Fundo de caixa","Suprimento","Retirada","Compra de insumos","Taxa de entrega","Outra despesa"]

