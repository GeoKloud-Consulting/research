# Run from repository root with Python Playwright and Chromium installed.
import os
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit,unquote
import json
body='Farmers recorded rainfall totals along remote mountain slopes near forest boundaries and erosion sites.'
errors=[]; requests=[]; attempts=[]
def route(r):
 u=urlsplit(r.request.url)
 if u.hostname=='test.local':
  f=Path(u.path.strip('/')+('/index.html' if u.path.endswith('/') else ''))
  return r.fulfill(path=str(f)) if f.is_file() else r.fulfill(status=204)
 requests.append(unquote(u.geturl()))
 result={'message':{'items':[]},'resultList':{'result':[]},'data':[]}
 if '10.8888' in requests[-1] and u.hostname=='www.ebi.ac.uk':
  import re
  ids=re.findall(r'10.8888/test(\d+)',requests[-1])
  result={'resultList':{'result':[{'doi':'10.8888/test'+i,'title':'Evidence '+i,'isOpenAccess':'Y','pmcid':'PMC88'+i} for i in ids]}}
 if 'PMC880/fullTextXML' in u.path:
  attempts.append('retry')
  if len(attempts)==1:return r.fulfill(status=503,headers={'Access-Control-Allow-Origin':'*'})
 if 'PMC881/fullTextXML' in u.path:
  return r.fulfill(status=404,headers={'Access-Control-Allow-Origin':'*'})
 if 'eutils.ncbi' in u.hostname:
  return r.fulfill(body='<pmc-articleset><article><body><p>'+body+'</p></body></article></pmc-articleset>',headers={'Access-Control-Allow-Origin':'*'})
 if 'holdthisquery' in requests[-1]:
  return r.fulfill(status=503,headers={'Access-Control-Allow-Origin':'*'})
 if 'query.bibliographic=astronomy' in requests[-1]:
  result={'message':{'items':[{'DOI':'10.7777/clue','title':['Orchard drainage'],'abstract':body},{'DOI':'10.7777/no','title':['Fruit markets'],'abstract':'the other paper described export prices and how diverse products reach local consumers'}]}}
 if 'api.openaire.eu' in u.hostname and '10.5555/paper' in requests[-1]:
  work={'pid':{'@classid':'doi','$':'10.5555/paper'},'description':{'$':'Repository description of work addressing land use and other aspects of flood risks for informal settlements in large urban catchments.'}}
  result={'response':{'results':{'result':[{'metadata':{'oaf:entity':{'oaf:result':work}}}]}}}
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
 assert t.locator('#sim-output').bounding_box()['y']>t.locator('#sim-form').bounding_box()['y']
 t.set_viewport_size({'width':1350,'height':920})
 t.fill('#refs','\n'.join('10.8888/test'+str(i) for i in range(13)))
 t.fill('#sim-topic','forest change')
 requests.clear()
 t.click('#sim-run')
 t.wait_for_selector('#sim-save',timeout=12000)
 assert '13 of 13 requested DOIs compared · 13 article bodies' in t.inner_text('#sim-summary'),t.inner_text('#sim-summary')
 assert len(attempts)==2
 assert requests.index(next(u for u in requests if 'query.bibliographic' in u))>max(i for i,u in enumerate(requests) if 'fullTextXML' in u)
 assert 'NCBI PMC' in t.text_content('#sim-results')
 left=t.locator('#sim-form').bounding_box()
 right=t.locator('#sim-output').bounding_box()
 assert right['x']>=left['x']+left['width'] and abs(left['y']-right['y'])<5,(left,right)
 t.fill('#refs','10.8888/test2')
 t.fill('#sim-topic','holdthisquery')
 t.click('#sim-run')
 t.wait_for_function("document.querySelector('#sim-count').textContent.startsWith('1 online')")
 t.click('#sim-end')
 t.wait_for_selector('#sim-save')
 assert 'Stopped' in t.inner_text('#sim-summary')
 assert '1 of 1 requested DOIs compared' in t.inner_text('#sim-summary')
 print('13 bodies, provider fallback, retry, layout and partial report passed')
 t.wait_for_timeout(250)
 assert 'Stopped' in t.inner_text('#sim-summary')
 assert not errors
 print('passed')
