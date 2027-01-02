# Run against a local static server: python -m http.server 8765 --bind 127.0.0.1
# Requires Python Playwright + Chromium. All external requests are mocked.
import os
from playwright.sync_api import sync_playwright
import json,re
catalog=[
 {"name":"Açaí Tradicional 300 ml","category":"Tradicionais","size":"300 ml","desc":"Açaí supercremoso com leite em pó e calda de morango.","price":1699,"priceMode":"fixed","art":"classico"},
 {"name":"Trufado Mil Curas de Morango da Sakura","category":"Trufados","size":"Vários tamanhos","desc":"Creme de morango e geleia de morango em pedaços.","price":0,"priceMode":"from","art":"morango"},
 {"name":"Combo Dupla Hokage com Ninho e Nutella","category":"Combos","size":"Combo","desc":"Dois copos trufados, escolha os complementos.","price":3999,"priceMode":"fixed","art":"casa"},
 {"name":"Açaí tradicional pausado","category":"Tradicionais","size":"300 ml","desc":"Indisponível no momento","price":1999,"priceMode":"fixed","paused":True,"art":"classico"}
]
data={"catalog":catalog,"menuVersion":17,"menuPhotos":{"0":"/public/ninja/copo-dome.webp","1":"/public/ninja/copo-trufado.webp","2":"/public/ninja/copo-dome.webp"},"choiceGroups":{"1":[{"name":"Complementos","type":"Ingredientes","required":False,"min":0,"max":2,"options":[{"name":"Paçoca","price":100,"mode":"add"},{"name":"Confete","price":200,"mode":"add"}]}]},"sizeOptions":{"1":[{"index":0,"name":"300 ml","price":1699},{"index":1,"name":"500 ml","price":2349}]}}
def route(r):
 u=r.request.url
 if u.startswith('http://127.0.0.1:8765'): return r.continue_()
 if 'hokage-menu' in u:
  return r.fulfill(status=200,json=data,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS, GET'})
 return r.fulfill(status=200,body='{}',headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS, GET'})
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 for width,height in [(320,568),(375,667),(390,844),(430,932),(768,1024),(1280,900)]:
  ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500,device_scale_factor=1)
  page=ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.route('**/*',route)
  page.goto('http://127.0.0.1:8765/?cardapio')
  page.locator('.hkPublicMenu .flavor').first.wait_for(timeout=15000)
  assert page.locator('.flavor').count()==4
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,'overflow',page.evaluate('document.documentElement.scrollWidth'))
  page.screenshot(path=f'width-{width}.png')
  rect=page.locator('.flavor .addFlavor').first.bounding_box()
  assert rect['width']>=80 and rect['height']>=44 and rect['width']>rect['height'],(width,rect)
  assert page.locator('.hero').bounding_box()['height']<200
  assert page.locator('.flavor img').first.evaluate('(x)=>x.decode().then(()=>x.naturalWidth>0)')
  assert page.locator('.flavor .addFlavor').last.is_visible()
  page.get_by_role('button',name='Trufados',exact=True).click()
  assert page.locator('.flavor').count()==1
  page.get_by_role('searchbox').fill('NADA')
  assert page.get_by_text('Nenhum sabor encontrado.').is_visible()
  page.get_by_role('button',name='Limpar busca').click()
  assert page.locator('.flavor').count()==4
  if width==390:
   page.locator('.flavor img').evaluate_all('(imgs)=>Promise.all(imgs.map(i=>{i.loading="eager";return i.decode().catch(()=>{})}))')
   page.screenshot(path='mobile-preview.png')
   page.get_by_role('button',name='Trufados',exact=True).click()
   page.get_by_role('button',name='Montar copo').click()
   d=page.locator('dialog[open]')
   assert d.is_visible()
   d.get_by_placeholder('Ex.: Juliana').fill('Ana')
   d.get_by_role('button',name=re.compile('300 ml')).click()
   d.get_by_role('button',name=re.compile('Paçoca')).click()
   assert '17,99' in d.locator('.hkMultiTotal').inner_text()
   page.screenshot(path='customize-preview.png')
   d.get_by_role('button',name='Adicionar e montar outro').click()
   d.get_by_placeholder('Ex.: Juliana').fill('Bia')
   d.get_by_role('button',name=re.compile('Confete')).click()
   d.get_by_role('button',name='Adicionar ao pedido',exact=True).click()
   
   if page.locator('.cartJump').count(): page.locator('.cartJump').click()
   else: page.locator('.checkout').scroll_into_view_if_needed()
   assert page.locator('.hkBagItem').count()==2
   assert 'Ana' in page.locator('.hkBagItem').nth(0).inner_text()
   assert 'Bia' in page.locator('.hkBagItem').nth(1).inner_text()
   assert '36,98' in page.locator('.hkBagSum').inner_text()
   page.locator('.cartJump').wait_for(state='hidden',timeout=5000)
   page.screenshot(path='bag-preview.png')
   page.get_by_role('button',name='Finalizar pedido').click()
   page.locator('.access').wait_for()
   assert page.evaluate("JSON.parse(localStorage.getItem('hokage.pending.v1')).cart.length")==2
   page.goto('http://127.0.0.1:8765/?cardapio')
   page.locator('.hkBagItem').first.wait_for()
   assert page.locator('.hkBagItem').count()==2
  assert not errs,errs
  print('PASS',width,height,flush=True)
  ctx.close()
 browser.close()
