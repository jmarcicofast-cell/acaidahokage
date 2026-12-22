// Touch-friendly checklist, shared between maintained source and the published HTML.
export function createPreparationPanel(h,groupsFor,progressFor){
 return function PreparationPanel({order,products,place,payment,total,busy,send}){
  const groups=groupsFor(order,products),progress=progressFor(order,products),done=new Set(order.preparationDone??[])
  const address=[place?.street,place?.district].filter(Boolean).join(" · ")
  const details={ "handoff-address":[place?.name,address,place?.phone&&"WhatsApp: "+place.phone].filter(Boolean).join(" — "),
   "handoff-payment":[payment,total].filter(Boolean).join(" · ") }
  return h("section",{className:"hkPrep","aria-label":"Checklist de preparo"},
   h("style",null,`
    .hkPrep{margin:20px 0;display:grid;gap:14px;text-align:left;min-width:0}
    .hkPrep .hkPrepTop{background:#f3ecfa;border:1px solid #e4d4f3;border-radius:14px;padding:14px;color:#442061}
    .hkPrep .hkPrepTop h3{font-size:18px;margin:0 0 6px}
    .hkPrep progress{display:block;width:100%;height:12px;accent-color:#6a2795;margin:10px 0 2px}
    .hkPrep .hkPrepGroup{border:1px solid #e6dcef;border-radius:14px;padding:12px;display:grid;gap:8px;min-width:0;background:white}
    .hkPrep .hkPrepGroup h4{font-size:16px;color:#442061;margin:0;line-height:1.3}
    .hkPrep .hkPrepGroup>p{font-size:13px;color:#63566f;margin:0 0 4px;line-height:1.35;overflow-wrap:anywhere}
    .hkPrep label.hkPrepItem{display:flex;align-items:center;gap:11px;padding:12px 10px;min-height:48px;border:1px solid #e4ddec;border-radius:10px;font-size:14px;line-height:1.4;color:#251739;cursor:pointer;margin:0;overflow-wrap:anywhere}
    .hkPrep label.hkPrepItem[data-done=true]{background:#e9f8ef;border-color:#b6dfc0;color:#215138}
    .hkPrep input[type=checkbox]{flex:none;width:24px;height:24px;min-width:24px;padding:0;margin:0;appearance:auto;accent-color:#238249}
    .hkPrep .hkPrepItem span{min-width:0;display:block}
    .hkPrep .hkPrepItem small{display:block;margin:4px 0 0;font-weight:600;color:inherit;font-size:12px}
    .hkPrep .hkPrepTop[data-complete=true]{background:#e9f8ef;border-color:#b6dfc0;color:#215138}
    .hkPrep label.hkPrepItem:focus-within{outline:2px solid #6a2795;outline-offset:2px}
   `),
   h("div",{className:"hkPrepTop","data-complete":progress.complete},
    h("h3",null,"Checklist de preparo"),
    h("div",{"aria-live":"polite"},progress.done+" de "+progress.total+" conferidos · "+(progress.complete?"Tudo conferido!":"Marque cada item após realizar.")),
    h("progress",{value:progress.done,max:Math.max(1,progress.total),"aria-label":"Progresso do preparo"})),
   ...groups.map(group=>h("section",{key:group.id,className:"hkPrepGroup"},
    h("h4",null,group.title),
    group.description&&h("p",null,group.description),
    ...group.items.map(item=>h("label",{key:item.id,className:"hkPrepItem","data-done":done.has(item.id)},
     h("input",{type:"checkbox",checked:done.has(item.id),disabled:busy||order.status!==1,onChange:e=>send({kind:"preparationCheck",id:order.id,item:item.id,done:e.target.checked},"Checklist atualizado")}),
     h("span",null,item.label,details[item.id]&&h("small",null,details[item.id])))))))
 }
}
