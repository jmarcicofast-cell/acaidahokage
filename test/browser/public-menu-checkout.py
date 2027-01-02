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

from datetime import datetime,timezone
import base64,time
headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS, GET'}
uid="00000000-0000-4000-8000-000000000123"
user={"id":uid,"aud":"authenticated","role":"authenticated","email":"teste@example.test","app_metadata":{"provider":"email","providers":["email"]},"user_metadata":{},"created_at":"2026-01-01T00:00:00Z"}
def b64(x):return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
token=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":uid,"aud":"authenticated","role":"authenticated","exp":int(time.time())+3600,"iat":int(time.time())})+'.mock'
session={"access_token":token,"token_type":"bearer","refresh_token":"mock-refresh","expires_in":3600,"expires_at":int(time.time())+3600,"user":user}
profile={"nome":"Cliente Teste","nascimento":"1990-01-01","whatsapp":"21999999999","cep":"21340400","rua":"Rua de teste","numero":"100","complemento":"","bairro":"Oswaldo Cruz","cidade":"Rio de Janeiro","uf":"RJ"}
actions=[]
def route(r):
 u=r.request.url
 if u.startswith('http://127.0.0.1:8765'):return r.continue_()
 if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=headers)
 if 'hokage-menu' in u:body=data
 elif '/auth/v1/token' in u:body=session
 elif '/auth/v1/user' in u:body=user
 elif '/rpc/hokage_profile' in u:body=profile
 elif 'hokage-store' in u:
  action=(r.request.post_data_json or {}).get('action') or {}
  actions.append(action)
  state={**data,"orders":[],"menuPhotos":data['menuPhotos'],"choiceGroups":data['choiceGroups'],"sizeOptions":data['sizeOptions']}
  body={"role":"cliente","revision":1,"state":state,"team":{}}
  if action.get('kind')=='deliveryQuote':body["quote"]={"fee":0 if action.get('fulfillment')=='pickup' else 500,"mode":action.get('fulfillment'),"version":1}
  if action.get('kind')=='create':body['id']=999
 else:body={}
 return r.fulfill(status=200,json=body,headers=headers)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
 page=ctx.new_page();page.route('**/*',route);page.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
 page.goto('http://127.0.0.1:8765/?cardapio')
 page.get_by_role('button',name='Trufados',exact=True).click()
 page.get_by_role('button',name='Montar copo').click()
 d=page.locator('dialog[open]');d.get_by_placeholder('Ex.: Juliana').fill('Ana')
 d.get_by_role('button',name=re.compile('300 ml')).click()
 d.get_by_role('button',name=re.compile('Paçoca')).click()
 d.get_by_role('button',name='Adicionar ao pedido',exact=True).click()
 page.get_by_role('button',name='Finalizar pedido').click()
 page.locator('.access').wait_for()
 print('LOGIN',page.locator('.access').inner_text(),flush=True)
 page.locator('input[name=email]').fill('teste@example.test')
 page.locator('input[name=password]').fill('senha-teste-123')
 page.locator('form .accessSubmit').click()
 page.locator('.hkReview').wait_for(timeout=12000)
 print('REVIEW',page.locator('.hkReview').inner_text(),flush=True)
 assert page.locator('.hkBagItem').count()==1
 assert 'Ana' in page.locator('.hkBagItem').inner_text()
 page.get_by_role('button',name='Retirada · Grátis').click()
 page.get_by_role('button',name=re.compile('Confirmar pedido')).wait_for(timeout=8000)
 print('PICKUP',page.locator('.hkReview').inner_text(),flush=True)
 assert 'R$ 17,99' in page.locator('.summary').inner_text().replace('\xa0',' ')
 page.get_by_role('button',name='Dinheiro',exact=True).click()
 page.get_by_role('button',name=re.compile('Confirmar pedido')).click()
 page.get_by_text('Pedido #999 registrado').wait_for(timeout=8000)
 action=next(a for a in actions if a.get('kind')=='create')
 assert action['fulfillment']=='pickup' and action['cupNames'][1]==['Ana'] and action['sizes'][1]==[0] and action['choices'][1]==[[[0]]],action
 assert action['quote']['fee']==0
 print('PASS login, checkout, pickup, persisted basket and order payload',flush=True)
 b.close()
