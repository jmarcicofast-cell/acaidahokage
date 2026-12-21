"""Regression of the actual published Pages artifact; all network is mocked.
Run from repo root: python test/cart-login.browser.py (Playwright + Chromium).
"""
import base64, json, sys, time, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
uid='02222222-2222-4222-8222-222222222222'
user={'id':uid,'aud':'authenticated','role':'authenticated','email':'teste@example.invalid','email_confirmed_at':'2026-01-01T00:00:00Z','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}
enc=lambda x:base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
token=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':uid,'exp':int(time.time())+3600,'role':'authenticated','aud':'authenticated'})+'.fake'
session={'access_token':token,'refresh_token':'mock-refresh','expires_in':3600,'expires_at':int(time.time())+3600,'token_type':'bearer','user':user}
profile={'nome':'Cliente Teste','nascimento':'1990-01-01','whatsapp':'21999999999','cep':'21340400','rua':'Rua de Teste','numero':'1','complemento':'','bairro':'Bairro','cidade':'Rio de Janeiro','uf':'RJ'}
product={'name':'Açaí Teste','size':'300 g','desc':'Produto fictício','price':1500,'priceMode':'fixed','category':'Açaís','art':'casa'}
def menu(changed=False, unavailable=False):
  opts=[{'name':'Ninho','price':100,'mode':'none'},{'name':'Brownie','price':300,'mode':'none','paused':unavailable}]
  if changed: opts=[{'name':'Granola','price':200,'mode':'none'},*reversed(opts)];opts[1]['price']=400
  return {'catalog':[product], 'menuVersion':2 if changed else 1,'choiceGroups':[[{'name':'Complementos','type':'Ingredientes','min':0,'max':2,'options':opts}]],'sizeOptions':[[{'index':0,'name':'300 ml','price':1500},{'index':1,'name':'500 ml','price':2000}]]}
def run(browser, changed, unavailable, drop_local=False):
  ctx=browser.new_context()
  page=ctx.new_page()
  errors=[]; orders=[]
  page.on('pageerror',lambda err:errors.append(str(err)))
  def mock(route):
    req=route.request; path=req.url
    if path.startswith(url):return route.continue_()
    headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
    if '/functions/v1/hokage-menu' in path:
      data=menu()
    elif '/functions/v1/hokage-store' in path:
      if req.post_data_json and req.post_data_json.get('action',{}).get('kind')=='create':
        orders.append(req.post_data_json['action'])
        return route.fulfill(status=409,json={'error':'Falha simulada'},headers=headers)
      data={'role':'cliente','revision':1,'state':{**menu(changed,unavailable),'orders':[]}}
    elif '/auth/v1/token' in path:
      if drop_local:
        page.evaluate("localStorage.removeItem('hokage.pending.v1')")
      data=session
    elif '/auth/v1/settings' in path:data={'external':{'google':False}}
    elif '/auth/v1/user' in path:data=user
    elif '/rest/v1/rpc/hokage_profile' in path:data=profile
    else:return route.fulfill(status=404,headers=headers,body='{}')
    return route.fulfill(status=200,headers=headers,json=data)
  page.route('**/*',mock)
  page.goto(url+'?cardapio')
  page.get_by_role('button',name='Montar copo').click(timeout=10000)
  page.get_by_placeholder('Ex.: Juliana').fill('Teste')
  page.get_by_role('button',name='500 ml').click()
  page.get_by_role('button',name='Brownie').click()
  page.get_by_role('button',name='Adicionar ao pedido').click()
  page.get_by_text('Copo de Teste',exact=True).wait_for()
  page.get_by_role('button',name='Finalizar pedido').click()
  page.get_by_role('heading',name='Entrar na loja').wait_for(timeout=10000)
  page.get_by_label('E-mail').fill('teste@example.invalid')
  page.locator('input[name=password]').fill('12345678')
  page.get_by_role('button',name='Entrar',exact=True).click()
  page.get_by_role('heading',name='Revise seu pedido').wait_for(timeout=10000)
  page.get_by_text('Copo de Teste',exact=True).wait_for()
  if unavailable:
    assert page.get_by_text('Este copo continua salvo',exact=False).is_visible()
    assert page.get_by_role('button',name='Confirmar pedido de teste',exact=False).is_disabled()
  else:
    assert page.locator('.hkBagItem').get_by_text('Brownie',exact=True).is_visible()
    assert page.locator('.hkBagItem').get_by_text('500 ml',exact=True).is_visible()
    assert page.locator('.hkBagItem strong').inner_text().replace('\xa0',' ') == ('R$ 24,00' if changed else 'R$ 23,00')
    if changed:assert page.get_by_text('O preço de Teste foi atualizado',exact=False).is_visible()
    # Failed order must not clear cart.
    page.get_by_role('button',name='Confirmar pedido de teste',exact=False).click()
    page.get_by_text('Falha simulada',exact=True).wait_for()
    assert page.get_by_text('Copo de Teste',exact=True).is_visible()
    assert orders[0]['sizes'][0]==[1]
    assert orders[0]['cupNames'][0]==['Teste']
    assert orders[0]['choices'][0]==[[[1]]]
  page.reload()
  page.get_by_text('Copo de Teste',exact=True).wait_for(timeout=10000)
  assert not errors,errors
  ctx.close()
  print(f'OK: changed={changed}, unavailable={unavailable}, localStorage removed={drop_local}')

with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for changed,unavailable,drop_local in [(False,False,False),(True,False,True),(True,True,False)]:
    run(browser,changed,unavailable,drop_local)
  browser.close()
server.shutdown()
