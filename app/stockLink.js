export function stockCaption(state,product){
 const i=product.stockIndex
 if(i==null)return "Baixa pela ficha técnica"
 const r=state.extraStock?.[i-6]
 if(r?.pending)return "Pré-cadastro · Informe o saldo em Estoque"
 return "Vinculado · "+(state.stock[i]??0).toLocaleString("pt-BR")+" "+(r?.unit??"g")+" em estoque"
}
export function syncStock(list,state){
 list.splice(6,list.length-6,...(state.extraStock??[]).map(r=>[r.weight?r.name+" · "+r.weight+" g":r.name,r.unit,1]))
}
