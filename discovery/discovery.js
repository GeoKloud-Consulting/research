(function(){
'use strict';
const $=id=>document.getElementById(id),S=GKSuite;
const element=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
function link(title,url){
 const a=element('a',title);a.href=url;
 if(url.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer';}
 return a;
}

const R=GKRecords,key='geokloud.discovery.v1',saved=new Map();
const button=(name,fn,cls='secondary')=>{
 const b=element('button',name);b.type='button';b.className=cls;b.onclick=fn;return b;
};
function download(ext,data){
 const a=element('a','Download');
 a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/plain;charset=utf-8'}));
 a.download='GeoKloud-'+(ext==='json'?'search':'literature-review')+'.'+ext;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function details(label,text){
 const d=element('details','');d.append(element('summary',label),element('p',text));return d;
}
const local='Saved in this browser only. Download a copy before clearing site data or changing devices.';
const warning='Browser storage unavailable or full. Download your work before leaving this page.';
try{
 for(const r of JSON.parse(localStorage.getItem(key)||'[]')){
  if(r?.key&&R.safe(r.url)&&Array.isArray(r.notes)&&Array.isArray(r.authors))saved.set(r.key,r);
 }
 $('storage').textContent=local;
}catch{$('storage').textContent=warning}
function persist(){
 try{localStorage.setItem(key,JSON.stringify([...saved.values()]));$('storage').textContent=local}
 catch{$('storage').textContent=warning}
}
const reference=(r,i)=>R.citation(r,$('style').value,i);
function refs(){
 $('refs').replaceChildren(...[...saved.values()].map((r,i)=>element('li',reference(r,i))));
}
$('style').onchange=refs;
function matrix(){
 $('library-link').textContent='Review matrix ('+saved.size+') ↓';
 $('matrix-tools').hidden=!saved.size;
 $('rows').replaceChildren();
 for(const r of saved.values()){
  const row=element('tr',''),info=element('td','');
  info.append(link(r.title,r.url),element('p',[R.list(r),r.year].filter(Boolean).join(' · ')));
  if(r.abstract)info.append(details('Abstract',r.abstract));
  info.append(button('Remove',()=>{
   if(r.notes.some(Boolean)&&!confirm('Remove this paper and its notes?'))return;
   saved.delete(r.key);persist();matrix();render();
  },'remove'));
  row.append(info);
  const suggested=R.excerpts(r.abstract);
  R.fields.forEach((name,i)=>{
   const cell=element('td',''),area=element('textarea','');
   cell.dataset.label=name;area.setAttribute('aria-label',name+' for '+r.title);
   area.maxLength=12000;area.value=r.notes[i];
   area.oninput=()=>{r.notes[i]=area.value;persist()};
   cell.append(area);
   if(suggested[i]){
    const d=details('Review excerpt',suggested[i]);
    d.append(button('Add quotation',()=>{
     const value=[area.value,'“'+suggested[i]+'”'].filter(Boolean).join('\n');
     if(value.length>area.maxLength){area.focus();return}
     area.value=value;area.oninput();d.open=false;area.focus();
    }));
    cell.append(d);
   }
   row.append(cell);
  });
  $('rows').append(row);
 }
 refs();
}
$('export').onclick=()=>{
 const format=$('format').value,items=[...saved.values()];
 if(['xlsx','docx'].includes(format)){
  const headers=['Title','Authors','Year',...R.fields,'Publication','DOI','Link','Database','Draft reference ('+$('style').value+')'];
  const rows=items.map((r,i)=>[r.title,R.list(r),r.year,...r.notes,r.journal,r.doi,r.url,r.source,reference(r,i)]);
  download(format,officeFile(format,headers,rows));
 }else download(format,items.map((r,i)=>format==='txt'?reference(r,i):R.exportRecord(r,format,i)).join('\r\n\r\n'));
};
matrix();
let state;
function card(r){
 const li=element('li',''),meta=element('span',[r.year,r.source,r.confirmed?'English':'Likely English',r.oa?'Open access':''].filter(Boolean).join(' · '));
 meta.className='meta';
 li.append(meta,element('h3',r.title),element('p',(r.authors.length>5?R.list({...r,authors:r.authors.slice(0,4)})+' et al.':R.list(r))||'Authors unavailable'));
 li.append(element('p',[r.journal,r.cited!==null?r.cited+' citations ('+r.citedBy+')':''].filter(Boolean).join(' · ')));
 li.append(r.abstract?details('Read abstract',r.abstract):element('p','Abstract unavailable'));
 const actions=element('div','');actions.className='actions';
 actions.append(link('Publication ↗',r.url));
 if(r.pdf)actions.append(link('PDF ↗',r.pdf));
 const add=button('Save to matrix',()=>{
  saved.set(r.key,{...r,notes:R.fields.map(()=>'')});persist();matrix();mark();
 });
 function mark(){add.disabled=true;add.textContent='Saved ✓'}
 if(saved.has(r.key))mark();
 actions.append(add);li.append(actions);return li;
}
function render(){
 if(!state)return;
 const {map,visible,errors,busy,offset,cursor}=state;
 const sort=$('sort').value;
 const rows=[...map.values()].sort((a,b)=>{
  if(sort==='new')return (b.year||0)-(a.year||0);
  if(sort==='old')return (a.year||Infinity)-(b.year||Infinity);
  if(sort==='cited')return (b.cited??-1)-(a.cited??-1);
  return Number(b.confirmed)-Number(a.confirmed);
 });
 $('results').replaceChildren(...rows.slice(0,visible).map(card));
 $('result-bar').hidden=!rows.length;
 $('save-search').hidden=busy;
 $('more').hidden=busy||!(visible<rows.length||cursor||offset!==null);
 $('results-note').textContent=[
  rows.length?'Showing '+Math.min(rows.length,visible)+' of '+rows.length+' loaded publications. Citation counts vary by database.':'',
  busy?'Searching publications…':!rows.length?(errors.size>=2?'Search unavailable. Please retry.':'No eligible English records on these pages. Try a broader search or adjust the filters.'):'',
  ...errors
 ].filter(Boolean).join(' ');
}
$('sort').onchange=render;
$('more').onclick=()=>{
 state.visible+=12;
 if(state.visible>state.map.size)loadPage(state);
 else render();
};
$('save-search').onclick=()=>download('json',JSON.stringify({...state.info,records:[...state.map.values()],warnings:[...state.errors]},null,2));
async function fetchPage(q,cr,titleOnly=false){
 const {from,to,open,query}=q.info;
 let url;
 if(cr){
  if(!titleOnly&&q.offset===null)return [];
  const filters=[from&&'from-pub-date:'+from+'-01-01',to&&'until-pub-date:'+to+'-12-31',open&&'has-license:true'].filter(Boolean);
  const params=new URLSearchParams({[titleOnly?'query.title':'query.bibliographic']:titleOnly?q.info.topic:query,rows:40,offset:titleOnly?0:q.offset});
  if(filters.length)params.set('filter',filters.join(','));
  url='https://api.crossref.org/works?'+params;
 }else{
  if(!q.cursor)return [];
  const term='('+query+') AND LANG:eng'+(from||to?' AND FIRST_PDATE:['+(from||1000)+'-01-01 TO '+(to||2999)+'-12-31]':'')+(open?' AND OPEN_ACCESS:y':'');
  url='https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query:term,format:'json',pageSize:30,resultType:'core',cursorMark:q.cursor});
 }
 const control=new AbortController(),abort=()=>control.abort();
 q.ctrl.signal.addEventListener('abort',abort);
 const timer=setTimeout(abort,20000);
 try{
  const response=await fetch(url,{signal:control.signal,referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error();
  const json=await response.json();
  const items=cr?json.message.items:json.resultList.result;
  if(!Array.isArray(items))throw Error();
  if(cr){
   const next=q.offset+items.length;
   if(!titleOnly)q.offset=items.length&&next<json.message['total-results']&&next<10000?next:null;
  }else q.cursor=items.length&&json.nextCursorMark!==q.cursor?json.nextCursorMark:null;
  return items.map(item=>{try{return R.record(item,cr?'Crossref':'Europe PMC')}catch{return null}})
   .filter(r=>r&&(!open||r.oa)&&(!from||r.year>=from)&&(!to||(r.year&&r.year<=to)));
 }catch{
  q.errors.add((cr?'Crossref':'Europe PMC')+' could not load. Retry the search for complete results.');
  if(cr){if(!titleOnly)q.offset=null}else q.cursor=null;
  return [];
 }finally{clearTimeout(timer);q.ctrl.signal.removeEventListener('abort',abort)}
}
async function loadPage(q){
 q.busy=true;render();
 const [a,b]=await Promise.all([fetchPage(q,true),fetchPage(q,false)]);
 if(state!==q)return;
 for(let i=0;i<Math.max(a.length,b.length);i++){R.merge(q.map,a[i]);R.merge(q.map,b[i])}
 if(!q.map.size&&q.visible===12&&!q.errors.size){
  const fallback=await fetchPage(q,true,true);
  if(state!==q)return;
  for(const r of fallback)R.merge(q.map,r);
  if(q.map.size)q.errors.add('Included a broader title search for the topic alone.');
 }
 q.busy=false;render();
}
GKMethods.attach(document);
function reset(){
 state?.ctrl.abort();state=null;
 for(const id of ['results','results-note','steps','related'])$(id).replaceChildren();
 for(const id of ['save-search','more','result-bar'])$(id).hidden=true;
 $('method-note').textContent='Search to refresh the suggested approach.';
}
$('discover').oninput=reset;
$('discover').onsubmit=e=>{
 e.preventDefault();reset();
 const topic=$('topic').value.trim(),from=Number($('from').value)||null,to=Number($('to').value)||null,open=$('open-only').checked;
 if(!topic){$('results-note').textContent='Enter a research topic.';return}
 if(from&&to&&from>to){$('results-note').textContent='The start year must be on or before the end year.';return}
  const primary=$('primary-method').value.trim(),secondary=$('secondary-method').value.trim();
  const additional=$('extra-methods').value.trim();
  const methods=GKMethods.design({question:topic,focus:primary||secondary||additional?topic:'literature',primary,secondary,additional,area:'Study area',period:'Study period',deliverable:'Report'});
  const query=$('use-methods').checked?[topic,...methods.methods].join(' '):topic;
  $('method-note').textContent=methods.methods.join(' + ')||'Broad evidence review';
  $('steps').replaceChildren(...methods.steps.concat(methods.checks).map(x=>element('li',x)));
  const datasets=S.datasets.filter(d=>d[3].split(' ').some(tag=>methods.tags.includes(tag)));
  for(const [label,title,url] of datasets){
   const row=element('div','');row.append(element('strong',label),link(title+' ↗',url));$('related').append(row);
  }
  if(!datasets.length)$('related').append(...methods.sources.map(text=>element('p',text)),link('Browse the Data Hub','/imagery/'));

 const info={topic,query,from,to,open,approaches:methods.methods,methods:methods.steps,checks:methods.checks,sources:methods.sources,datasets};
 state={info,ctrl:new AbortController(),map:new Map(),errors:new Set(),offset:0,cursor:'*',visible:12};
 loadPage(state);
};
})();