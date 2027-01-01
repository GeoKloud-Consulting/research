# Run from repository root with Playwright and Chromium. No live data services required.
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import json, os, tempfile
folder=tempfile.TemporaryDirectory()
errors=[]
def route(r):
 u=urlsplit(r.request.url)
 if u.hostname=='test.local':
  f=Path(u.path.lstrip('/')+('index.html' if u.path.endswith('/') else ''))
  return r.fulfill(path=str(f)) if f.is_file() else r.fulfill(status=204)
 assert 'PRIVATE' not in r.request.url
 return r.abort()
with sync_playwright() as p:
 print('launch')
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'],timeout=12000)
 print('launched')
 t=b.new_page(viewport={'width':390,'height':950})
 t.set_default_timeout(12000)
 t.on('pageerror',lambda e:(print('error',e),errors.append(str(e))))
 t.route('**/*',route)
 def go(path):
  print(path)
  t.goto('https://test.local/'+path+'/',timeout=14000)
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),t.evaluate('[innerWidth,document.documentElement.scrollWidth]')
 def download(sel,name):
  with t.expect_download() as d:t.locator(sel).first.click()
  d.value.save_as(str(Path(folder.name)/name))
 for width in [390,1400]:
  t.set_viewport_size({'width':width,'height':900})
  go('tools')
  for path in ['sample-size','review','cleaning','advanced','references']:
   assert t.locator('.tool-grid a[href="/'+path+'/"]').count()==1
  go('sample-size')
  t.click('text=Calculate');assert '385' in t.inner_text('#output')
  t.select_option('#mode','means');t.click('text=Calculate');assert '63 per group' in t.inner_text('#output')
  go('cleaning')
  t.click('text=Try sample data');t.check('#dedup')
  assert '6 rows retained' in t.inner_text('#output')
  download('text=Download cleaned Excel','clean.xlsx')
  go('advanced')
  t.set_input_files('#upload',str(Path(folder.name)/'clean.xlsx'));t.wait_for_selector('#outcome')
  t.click('text=Try sample data')
  for m in ['linear','binary','spearman','mw']:
   t.select_option('#model',m)
   t.select_option('#outcome','3' if m=='binary' else '0')
   for i in range(4):
    v=t.locator('#var'+str(i))
    if v.is_enabled():v.set_checked(i in ([3] if m=='mw' else [1] if m=='spearman' else [1,2]))
   t.click('text=Run analysis')
   assert 'Complete rows' in t.inner_text('#output'),t.inner_text('#status')
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
  go('references')
  t.fill('#title','Test paper '+str(width));t.fill('#authors','Amadi, Jane');t.fill('#year','2020');t.fill('#journal','Synthetic journal')
  t.click('text=Save reference')
  for name in ['APA','Harvard','Vancouver','IEEE']:
   t.select_option('#style',name);assert 'Amadi' in t.inner_text('#output')
  download('text=BibTeX','test.bib')
  assert 'Amadi' in (Path(folder.name)/'test.bib').read_text()
  go('review')
  t.locator('#output summary').first.click()
  t.select_option('#rec0stage','excluded');t.fill('#rec0reason','Wrong region');t.click('text=Save decision')
  t.reload();t.wait_for_selector('#output summary');assert 'excluded' in t.inner_text('#output')
  download('text=Download Excel','review.xlsx')
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
 assert not errors,errors
 b.close()
 print('Methods passed')
