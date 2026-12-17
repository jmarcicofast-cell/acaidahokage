export const items: {suggestion?:{score:number,reason:string},name:string,size:string,price:number,desc:string,use:number[],art:string,category?:string,weightGrams?:number,serves?:number}[] = [
 {name:"Açaí clássico",size:"300 ml",price:1690,desc:"Açaí, banana e granola crocante.",use:[250,65,25,0,0,1],art:"classico"},
 {name:"Açaí com morango",size:"500 ml",price:2490,desc:"Açaí, morango fresco e leite em pó.",use:[410,0,0,75,20,1],art:"morango"},
 {name:"Açaí da casa",size:"700 ml",price:3190,desc:"Açaí, banana, morango, granola e leite em pó.",use:[530,70,35,60,25,1],art:"casa"}
]
export const places = [
 {name:"Lívia Rocha",street:"Rua das Pitangas, 52",district:"Jardim Sol",x:1.1,y:1.6,fee:500},
 {name:"Pedro Lima",street:"Alameda do Ipê, 37",district:"Vila Serena",x:-1.5,y:0.6,fee:400},
 {name:"Bia Costa",street:"Praça do Caju, 14",district:"Parque Azul",x:0.9,y:-1.4,fee:500},
 {name:"Rafael Melo",street:"Rua dos Buritis, 81",district:"Vila Serena",x:-1.9,y:0.2,fee:400},
 {name:"Clara Dias",street:"Rua do Pomar, 23",district:"Jardim Sol",x:0.8,y:1.2,fee:500},
 {name:"Lucas Souza",street:"Travessa do Sol, 29",district:"Bela Vista",x:2.4,y:0.8,fee:600},
 {name:"Ana Martins",street:"Rua das Nuvens, 68",district:"Parque Azul",x:1.1,y:-1.6,fee:500},
 {name:"Davi Alves",street:"Rua do Orvalho, 90",district:"Bela Vista",x:2.3,y:1.4,fee:600},
 {name:"Sofia Santos",street:"Rua da Brisa, 74",district:"Jardim Sol",x:1.1,y:1.1,fee:500},
 {name:"Caio Pinto",street:"Rua do Lago, 44",district:"Vila Serena",x:-1,y:0.3,fee:400}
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
export const stages=["Novos","Em preparo","Prontos","Em entrega","Entregues","Cancelados"]
export const drivers=["Duda","Marcos","João"]
export const ingredients=[
 ["Polpa de açaí","g",3000],["Banana","g",750],["Granola","g",400],["Morango","g",650],["Leite em pó","g",350],["Embalagem","un",20]
] as const
export const reasons=["Reposição","Perda","Ajuste de entrada","Ajuste de saída"]
export const categories=["Fundo de caixa","Suprimento","Retirada","Compra de insumos","Taxa de entrega","Outra despesa"]

