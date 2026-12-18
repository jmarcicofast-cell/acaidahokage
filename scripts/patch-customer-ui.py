from pathlib import Path
p=Path('index.html');s=p.read_text()
def replace(a,b,n=1):
 global s
 assert s.count(a)==n,(a[:100],s.count(a),n)
 s=s.replace(a,b)
start=s.index('function HkOrderForm(');end=s.index('function fS()',start)
s=s[:start]+Path('web/orderCustomizer.js').read_text()+'\n'+Path('web/customerPortal.js').read_text()+'\n'+s[end:]
replace('US=location.origin+location.pathname;', 'US="https://jmarcicofast-cell.github.io/acaidahokage/?cardapio";')
replace('body:{action:y}}','body:{action:y,portal:N1.catalog?"customer":undefined}}')
replace('Hc[c]&&(0,G.jsx)("a",{href:"./",className:"link",children:"Voltar ao painel"})','!N1.catalog&&Hc[c]&&(0,G.jsx)("a",{href:"./",className:"link",children:"Voltar ao painel"})')
replace('t?h?(0,G.jsx)(Ip,{},c):(0,G.jsxs)(G.Fragment,{children:[c==="cliente"&&(0,G.jsx)(HKMail,{data:t.state.marketing,run:u}),!f&&(0,G.jsx)(fS,{}),(0,G.jsx)(P1,{driver:f,orders:t.state.orders,run:u})]})','t?h?(0,G.jsxs)(G.Fragment,{children:[(0,G.jsx)(HkCustomerStaff,{state:t.state,call:i,role:c}),(0,G.jsx)(Ip,{},c)]}):c==="cliente"||N1.catalog?(0,G.jsx)(HkCustomerPortal,{state:t.state,call:i,signOut:d}):(0,G.jsx)(P1,{driver:f,orders:t.state.orders,run:u})')
# Public checkout replaces account drawer (no internal account permissions or role label in portal).
replace('t&&!h&&(0,G.jsxs)("div",{className:"profileBar"','t&&!h&&c!=="cliente"&&!N1.catalog&&(0,G.jsxs)("div",{className:"profileBar"')
# Render real addresses in existing admin and driver views, not simulated fixtures.
for v in ['b','e','f','r']:
 s=s.replace('ft['+v+'.person]', 'hkOrderPerson('+v+')')
replace('t&&(0,G.jsx)(vS,{orders:e})','t&&e.some(x=>!x.customerDelivery)&&(0,G.jsx)(vS,{orders:e.filter(x=>!x.customerDelivery)})')
replace('t&&(0,G.jsx)(FS,{order:r,finish:', 't&&r.customerDelivery&&(0,G.jsx)("a",{className:"soft",target:"_blank",rel:"noopener noreferrer",href:"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(hkDestination(r)),children:"Navegar para endereço de entrega"}),t&&(0,G.jsx)(FS,{order:r,finish:')
# Keep real orders off demo maps/circuit. They can be dispatched individually in existing order details.
replace('D=q=>q.filter(B=>B.status>=0', 'D=q=>q.filter(B=>!B.customerDelivery&&B.status>=0')
# hide fake route planner for real orders: actual dispatch is manual.
s=s.replace('H=bn,V=q=>','H=q=>!q.customerDelivery&&bn(q),V=q=>')
s=s.replace('let Y=d(J).map(se=>i(se[0].person))','let Y=d(J).map(se=>i(se[0].person))')
replace('</style></head>',Path('web/customerPortal.css').read_text()+'\n</style></head>')
p.write_text(s)
