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
 t.on('dialog',lambda d:d.accept())
 from zipfile import ZipFile
 import xml.etree.ElementTree as ET
 go('workspace')
 t.evaluate("""async()=>{await Lab.projects('edit','a',()=>({id:'a',name:'Abuja',notes:'PRIVATE',files:[new File(['Test brief'],'brief.txt')],papers:[{title:'Test study',year:'2026',authors:[],notes:['Evidence'],doi:'10.1234/example'}],updated:Date.now()}));Lab.activate('a')}""")
 go('statistics')
 t.click('#demo');t.click('#run')
 t.click('button:has-text("Save to project")');t.click('dialog .primary');t.wait_for_selector('dialog',state='detached')
 t.set_viewport_size({'width':1400,'height':950})
 go('map')
 t.click('#map-sample')
 t.click('button:has-text("Save map figure")')
 t.wait_for_function("document.querySelector('.project-strip [role=status]').textContent.includes('PNG saved')")
 go('publication')
 def use(contains):
  opts=t.locator('#source option').all_text_contents()
  t.select_option('#source',index=next(i for i,opt in enumerate(opts) if contains in opt))
  t.click('#insert')
 t.fill('#title','Study & findings');t.fill('#author','A. Author')
 use('brief.txt')
 assert t.input_value('#body')=='Test brief'
 t.select_option('#template',index=1)
 t.select_option('#section',index=4)
 use('Statistical findings')
 t.wait_for_function("document.querySelector('#body').value.includes('Based on')")
 use('Figure')
 t.fill('#figures input','Map of sites · synthetic data')
 t.select_option('#section',index=6)
 use('Reference list')
 assert '10.1234' in t.input_value('#body')
 t.click('#actions button:has-text("Save to project")')
 t.click('dialog .primary');t.wait_for_selector('dialog',state='detached')
 download('#backup','draft.json')
 download('#word','paper.docx')
 with ZipFile(Path(folder.name)/'paper.docx') as z:
  assert z.testzip()==None
  xml=z.read('word/document.xml')
  ET.fromstring(xml)
  assert b'Test brief' in xml and b'PRIVATE' not in xml and b'Based on' in xml and b'Figure 1.' in xml and b'Study &amp; findings' in xml
  assert z.read('word/media/figure1.png').startswith(b'\x89PNG')
  assert b'Times New Roman' in xml and b'w:line="480"' in xml and b'w:val="24"' in xml
 t.emulate_media(media='print')
 assert not t.is_visible('#actions') and t.is_visible('#preview img')
 t.emulate_media(media='screen')
 t.set_viewport_size({'width':390,'height':880})
 go('publication')
 t.wait_for_selector('#materials')
 use('Open draft')
 t.wait_for_selector('#preview img')
 assert t.input_value('#title')=='Study & findings'
 t.select_option('#template',index=2)
 assert 'Test brief' in t.inner_text('#preview')
 assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
 assert not errors,errors
 print('Publication test passed')
 b.close()
