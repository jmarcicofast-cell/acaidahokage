// Every cup is a separate line. Product and size are not identity keys.
export const CUP_LIMIT=10
export function newCup(product,index,id,preferredVariant){
 const sizes=product.sizeOptions||[]
 const selected=sizes.find(v=>v.index===preferredVariant&&!v.paused&&!v.needsInput)
 return {index,id,cupName:'',variant:sizes.length?(selected?.index??null):undefined,choices:(product.groups||[]).map(()=>[])}
}
export function pendingCup(drafts,cart,index,line){
 return drafts.find(x=>line?x.id===line.id:x.index===index&&!cart.some(c=>c.id===x.id))
}
export function saveCup(cart,line,limit=CUP_LIMIT){
 const existing=cart.some(c=>c.id===line.id)
 if(!existing&&cart.length>=limit)return cart
 // Clone choices so editing a later cup can never change a previously saved cup.
 const next={...line,choices:line.choices.map(ids=>ids.slice())}
 return existing?cart.map(c=>c.id===next.id?next:c):[...cart,next]
}
export function cupBasket(catalog,cart){
 const q=catalog.map(()=>0),sizes=catalog.map(()=>[]),choices=catalog.map(()=>[]),cupNames=catalog.map(()=>[])
 for(const line of cart){
  q[line.index]++
  if(line.variant!=null)sizes[line.index].push(line.variant)
  choices[line.index].push(line.choices.map(ids=>ids.slice()))
  cupNames[line.index].push(line.cupName)
 }
 return {q,sizes,choices,cupNames}
}
