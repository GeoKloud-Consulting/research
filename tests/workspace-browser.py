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
 def action(s):t.locator('.project-strip button',has_text=s).click()
 def wait(s):t.wait_for_function("s=>document.querySelector('.project-strip [role=status]')?.textContent.includes(s)",arg=s)
 go('workspace')
 t.fill('#name','FCT project');t.fill('#question','Assess flood risk in Abuja using geospatial data')
 t.fill('#notes','PRIVATE')
 t.click('.study-details summary')
 for i,v in dict(focus='Flood risk',area='Abuja',period='2020–2025',deliverable='Technical report',bbox='7.1,8.8,7.5,9.3').items():t.fill('#'+i,v)
 t.set_input_files('#files',dict(name='rain.csv',mimeType='text/csv',buffer=b'Site,Rain\nAbuja,15\nIbadan,20\nKano,30\nLagos,40'))
 t.click('#edit .primary');t.wait_for_selector('#route progress')
 t.click('#route a[href="/planner/"]')
 action('Use project details')
 assert t.input_value('#study-area')=='Abuja' and 'PRIVATE' not in t.input_value('#question')
 t.evaluate("document.querySelector('#planner-form').requestSubmit()")
 print(t.inner_text('#plan-status'))
 action('Save brief');wait('Brief and study')
 go('discovery');action('Use project details')
 assert t.input_value('#topic')=='Flood risk Abuja'
 t.evaluate("""localStorage.setItem('geokloud.discovery.v1',JSON.stringify([1,2].map(i=>({title:'Flood risk '+i,doi:'10.1111/test'+i,key:'test'+i,url:'https://doi.org/10.1111/test'+i,notes:['','', '','Survey'],year:2020}))))""")
 action('Copy matrix');wait('Matrix copied')
 go('gaps');action('Use project papers');assert '2 from project' in t.inner_text('#count')
 go('doi');action('Use publication');assert 'test1' in t.input_value('#doi')
 go('integrity');action('Use project references');assert 'test2' in t.input_value('#refs')
 go('statistics');action('Load table');t.wait_for_selector('#setup')
 t.select_option('#x','1');t.click('#run')
 t.click('button:has-text("Save to project")')
 assert t.locator('dialog select option:checked').inner_text()=='FCT project'
 t.click('dialog .primary');t.wait_for_selector('dialog',state='detached')
 go('workspace');t.wait_for_selector('#route progress')
 assert 'Research brief' in t.inner_text('#attachments') and 'Statistical results' in t.inner_text('#attachments')
 t.locator('.task-row input').first.check();t.click('#route button')
 t.wait_for_function("document.querySelector('#status').textContent.includes('saved')")
 download('#backup','pw.json')
 assert json.load(open(str(Path(folder.name)/'pw.json')))['done']==['planner']
 t.set_input_files('#restore',str(Path(folder.name)/'pw.json'))
 t.wait_for_function("document.querySelectorAll('#list button').length===2")
 t.locator('#list button',has_text='restored').click()
 assert t.input_value('#question').startswith('Assess')
 assert t.locator('.task-row input').first.is_checked()
 for path in ['questionnaire','journals','copilot','tools']:
  go(path);t.wait_for_selector('.project-strip')
  if path!='tools':action('Use project details')
 action("Leave project");t.wait_for_selector(".project-strip",state="hidden");go("planner")
 for i,v in {"research-focus":"Rainfall","question":"Assess annual rainfall trends in Abuja","study-area":"Abuja","study-period":"2000–2025","deliverable":"Report"}.items():t.fill("#"+i,v)
 t.evaluate("document.querySelector('#planner-form').requestSubmit()")
 t.click("button:has-text('Save to project')");t.fill("dialog input","Rainfall Abuja");t.click("dialog .primary");t.wait_for_selector(".project-strip");action("Mark step complete");wait("Step marked");go("workspace");t.wait_for_selector("#route progress");assert t.input_value("#area")=="Abuja" and t.locator(".task-row input").first.is_checked()
 print('errors',errors);assert not errors
 b.close()
