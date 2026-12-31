# Run from repository root with Python Playwright and Chromium installed.
import os
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit,unquote
import json
body='Farmers recorded rainfall totals along remote mountain slopes near forest boundaries and erosion sites.'
errors=[]; requests=[]
def route(r):
 u=urlsplit(r.request.url)
 if u.hostname=='test.local':
  f=Path(u.path.strip('/')+('/index.html' if u.path.endswith('/') else ''))
  return r.fulfill(path=str(f)) if f.is_file() else r.fulfill(status=204)
 requests.append(unquote(u.geturl()))
 result={'message':{'items':[]},'resultList':{'result':[]},'data':[]}
 if u.hostname=='api.semanticscholar.org':
  doi=u.path.split('DOI:')[-1]
  if doi.startswith('10.9999/demo'):
   result={'externalIds':{'DOI':doi},'title':'Test '+doi,'abstract':'This example paper investigates several important topics in experimental design and evaluation.'}
 if 'works/10.1234' in u.path:result={'message':{'DOI':'10.1234/first','title':['Rainfall research'],'abstract':body}}
 if '"special selected search phrase"' in requests[-1]:
  result={'resultList':{'result':[{'doi':'10.2345/test','title':'Article from a phrase','isOpenAccess':'Y','pmcid':'PMC123'}]}}
 if 'fullTextXML' in u.path:return r.fulfill(body='<article><body><p>'+body+'</p></body></article>',headers={'Access-Control-Allow-Origin':'*'})
 return r.fulfill(json=result,headers={'Access-Control-Allow-Origin':'*'})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
 t=b.new_page(viewport={'width':375,'height':800})
 t.set_default_timeout(4000)
 t.on('pageerror',lambda e:(print(e),errors.append(str(e))))
 t.route('**/*',route)
 t.goto('https://test.local/integrity/')
 t.fill('#body',body)
 t.uncheck('#sim-online')
 t.set_input_files('#sim-files',{'name':'test.txt','mimeType':'text/plain','buffer':body.encode()})
 t.click('#sim-run')
 t.wait_for_selector('#sim-save')
 assert '100% textual' in t.inner_text('#sim-summary')
 print('offline',t.evaluate('[innerWidth,document.body.scrollWidth]'))
 assert not [u for u in requests if 'works' in u or 'ebi.ac.uk' in u]
 t.set_input_files('#sim-files',[])
 t.check('#sim-online')
 t.fill('#refs','1. 10.1234/first\n2. 10.4567/second')
 t.check('#sim-share')
 t.fill('#sim-quotes','special selected search phrase')
 t.click('#sim-run')
 t.wait_for_selector('#sim-save')

 assert '1 of 2 requested DOIs' in t.inner_text('#sim-summary')
 assert 'Article from a phrase' in t.inner_text('#sim-results')
 assert not t.locator('#sim-results details').last.evaluate('(d)=>d.open')
 with t.expect_download() as ev:t.click('#sim-save')
 assert '10.4567/second' in ev.value.path().read_text()
 t.evaluate('window.print=()=>{}')
 with t.expect_popup() as pop:t.click('#sim-print')
 assert 'GeoKloud' in pop.value.inner_text('h1')
 t.fill('#body',body+' Changed.')
 assert not t.is_checked('#sim-share') and not t.is_visible('#sim-print')
 t.fill('#refs','10.9999/demo1\n10.9999/demo2\n10.9999/demo3\n10.9999/missing')
 t.click('#sim-run')
 t.wait_for_selector('#sim-save')

 assert '3 of 4 requested DOIs' in t.inner_text('#sim-summary')
 assert 'Abstracts · 3' in t.inner_text('#sim-summary')
 assert not errors
 print('passed')