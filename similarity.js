(()=>{
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
let sequence=0,controller,report='';
function clear(){
 $('sim-live').hidden=true;$('sim-cancel').hidden=true;sequence++;controller?.abort();report='';
 $('sim-print').hidden=true;$('sim-help').hidden=false;
 $('sim-save').hidden=true;$('sim-run').disabled=false;
 for(const id of ['sim-results','sim-summary','sim-status'])$(id).replaceChildren();
}
for(const id of ['sim-form','review-form']){
 $(id).addEventListener('input',clear);
 $(id).addEventListener('reset',clear);
}
window.GKProjectReport=()=>report;
$('sim-save').onclick=()=>{
 const a=node('a','Download');
 a.href=URL.createObjectURL(new Blob([report],{type:'text/html;charset=utf-8'}));
 a.download='GeoKloud-similarity-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};

$('sim-print').onclick=()=>{
 const popup=window.open('','_blank');
 if(!popup){$('sim-status').textContent='Allow pop-ups to print, or open the downloaded HTML report and print it.';return}
 popup.opener=null;popup.document.write(report);popup.document.close();popup.focus();popup.print();
};
function display({body,sources,count,total,matches,details},notes,online,onlineCount,identified,diagnostics,partial=false){
 $('sim-print').hidden=false;$('sim-help').hidden=true;
 const incomplete=partial||diagnostics.some(d=>!d.compared)||notes.some(n=>/^Some searches failed|^Skipped |^Full texts unavailable/.test(n));
 const summary=$('sim-summary'),results=$('sim-results');
 const repeats=matches.filter(m=>m.internal).length,near=matches.filter(m=>m.near).length;
 const exact=matches.length-repeats-near;
 const coverage=online?(onlineCount?'Limited coverage · '+onlineCount+(onlineCount===1?' online publication checked':' online publications checked'):'Online comparison incomplete. No usable online sources. Retry or edit your search terms.'):'Online search off';
 const {percent}=GKMatcher;
 const same=details.find(d=>d.identical);
 const large=details.filter(d=>d.substantial).sort((a,b)=>b.forward-a.forward);
 const bodies=details.filter(d=>d.kind==='article'||d.kind==='document').length;
 const missingOriginal=identified.some(item=>!details.some(d=>d.name===item.name&&d.kind==='document'));
 const limited=incomplete||count===0||bodies<3||missingOriginal||count===total||online&&!onlineCount;
 const score=same?'100% textual similarity · identical extracted documents':
  !count&&sources.length?(matches.some(m=>m.near&&!m.technical)?'Possible shared wording · review needed':'Inconclusive · no exact passages found'):
  limited?'Overall percentage withheld':percent(count,total)+' observed exact overlap in checked sources';
 const metric=node('strong',(partial?'Stopped · partial results. ':'')+score);metric.className='sim-metric';
 summary.append(metric);
 if(diagnostics.length){
  const full=diagnostics.filter(d=>d.full).length,read=diagnostics.filter(d=>d.compared).length;
  const bar=node('div','');bar.className='coverage-bar';bar.setAttribute('aria-hidden','true');
  for(const n of [full,read-full]){
   const segment=node('span','');segment.style.width=(n*100/diagnostics.length)+'%';bar.append(segment);
  }
  summary.append(node('p',read+' of '+diagnostics.length+' requested DOIs compared · '+full+(full===1?' article body':' article bodies')),bar,
   node('p',(read-full)+' summaries only · '+(diagnostics.length-read)+(partial?' incomplete':' unavailable')));
 }
 function warning(title,description){
  const alert=node('div','');alert.className='sim-alert';alert.append(node('strong',title),node('p',description));summary.append(alert);
 }
 if(same)warning('Complete text match',same.name+' · All extracted text, including any references, matches in order after spacing and Unicode normalisation.');
 if(identified.length&&!same){
  const best=identified[0];
  warning('Possible existing publication',best.identity+' · '+best.name+'. Check authorship and version. Metadata alone cannot confirm identical text.');
  if(urlForSource(best.name))summary.append(link(urlForSource(best.name)));
 }
 if(!same&&large.length){
  const d=large[0];
  warning('Substantial overlap with a single source',d.name+' · '+d.forward+' manuscript words match. '+d.back+' of '+d.size+' source words appear in the manuscript. Review quotations and attribution.');
 }
 const summaries=details.filter(d=>d.kind==='summary').length;
 summary.append(node('p',coverage),node('p','Article bodies or documents · '+bodies+' | Abstracts · '+(sources.length-bodies-summaries)+(summaries?' | Repository summaries · '+summaries:'')));
 if(sources.length)summary.append(node('p',count+' of '+total+' words matched exactly · '+exact+' exact passages · '+near+' for review'));
 if(!same&&limited&&(missingOriginal||count===total))summary.append(node('p',missingOriginal?'Complete original unavailable. Add it for a direct comparison.':count===total?'The body matches. Complete document identity is unverified.':'Coverage is limited.'));
 summary.append(node('p','Similarity alone cannot establish plagiarism or originality.'));
 if($('sim-repeat').checked)summary.append(node('p','Internal repetitions · '+repeats+' (excluded from score)'));
 const appendix=node('div','');
 function urlForSource(name){return name.match(/https:\/\/(?:doi\.org|europepmc\.org)\/\S+$/)?.[0]}
 const urlFor=urlForSource;
 function link(url){
  const a=node('a','Open publication ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 if(sources.length){
  const d=node('details','');d.append(node('summary','Individual source comparisons ('+sources.length+')'));
  for(const item of details.sort((a,b)=>b.forward-a.forward)){
   const {name,forward,back,size}=item;
   const url=urlFor(name),p=node('article','');
   p.append(node('p',url?name.slice(0,-url.length).replace(/ · $/,''):name));
   p.append(node("p","Manuscript · "+forward+" / "+total+" words"),node("p", (item.kind==="summary"?"Repository summary":item.kind==="abstract"?"Abstract":item.kind==="article"?"Article body":"Source body")+" · "+back+" / "+size+" words matched"+(back?" ("+percent(back,size)+" of this source)":"")));
   if(url){const a=link(url);a.textContent=url;p.append(a)}
   d.append(p);
  }
  appendix.append(d);
 }
 if(notes.length||diagnostics.length){
  const d=node('details','');d.append(node('summary','Reference coverage and retrieval gaps'));
  if(diagnostics.some(d=>!d.full))d.append(node('p','For a direct comparison, open the publication and add a copy you have permission to use under Additional comparisons.'));
  for(const entry of [...diagnostics].sort((a,b)=>(+!!a.compared + +!!a.full)-(+!!b.compared + +!!b.full))){
   const a=link('https://doi.org/'+entry.id.split('/').map(encodeURIComponent).join('/'));
   a.textContent=entry.id;
   const p=node('div','');p.className='sim-gaps';
   p.append(node('strong',entry.reason));
   if(entry.title)p.append(node('div',entry.title));
   p.append(a);
   if(entry.publicFile){const pdf=link(entry.publicFile);pdf.textContent='Verified PDF ↗';p.append(pdf)}
   if(entry.detail&&!entry.compared)p.append(node('small',entry.detail));
   d.append(p);
  }
  for(const note of notes)d.append(node('p',note));
  appendix.prepend(d);
 }
 matches.sort((a,b)=>Number(a.internal)-Number(b.internal)||Number(!!a.technical)-Number(!!b.technical)||Number(!!a.near)-Number(!!b.near)||a.position-b.position);
 const external=matches.filter(m=>!m.internal);
 const exactSources=details.filter(d=>d.forward>0);
 const flagged=external.filter(m=>!m.technical&&!m.quoted&&m.note.startsWith('No nearby'));
 const stats=node('div','');stats.className='review-stats';
 for(const [value,label] of [[exactSources.length,'Sources with exact text'],[flagged.length,'Attribution checks'],[external.filter(m=>m.quoted).length,'Possible quotes']]){
  const box=node('div','');box.append(node('strong',String(value)),node('span',label));stats.append(box);
 }
 summary.append(stats);
 if(external.length)summary.append(node('p','Attribution checks flag passages without a recognised nearby citation or quotation. Verify context manually.'));
 const reportBody=document.createElement('main');
 reportBody.append(node('h1','GeoKloud · Research Integrity Report'),node('p',new Date().toUTCString()),summary.cloneNode(true));
 let view,reading;
 const ranges=matches.filter(m=>!m.internal).sort((a,b)=>a.start-b.start);
 if(ranges.length){
  const viewer=node('details',''),page=node('div','');
  view=viewer;reading=page;
  viewer.append(node('summary','View highlighted manuscript'),node('p','Gold indicates exact text. Blue indicates wording for review. The full manuscript stays on this page and is excluded from downloads.'));
  page.className='sim-body';page.tabIndex=0;
  const spans=ranges.flatMap(m=>[[m.start,1,m.near?1:0],[m.end,-1,m.near?1:0]]).sort((a,b)=>a[0]-b[0]);
  let cursor=0;const active=[0,0];
  for(const [at,delta,kind] of spans){
   if(at>cursor){
    const text=body.slice(cursor,at);
    if(active[0]||active[1]){
     const mark=node('mark',text);if(!active[0])mark.className='review';mark.dataset.offset=cursor;page.append(mark);
    }else page.append(text);
   }
   cursor=at;active[kind]+=delta;
  }
  page.append(body.slice(cursor));viewer.append(page);results.append(viewer);
 }
 const labels={fragment:'Separated fragments',reordered:'Reordered fragments',lexical:'Similar vocabulary',close:'Close wording'};
 const controls=node('section',''),kind=node('select',''),source=node('select',''),cards=node('div',''),counter=node('p','');
 kind.setAttribute('aria-label','Passage type');source.setAttribute('aria-label','Filter passages by source');
 for(const label of ['All passages','Exact wording','Attribution checks','Close or rearranged','Possible quotations','Technical lists','Repetition'])kind.add(new Option(label,label));
 source.add(new Option('All matching sources',''));
 for(const name of new Set(matches.map(m=>m.source)))source.add(new Option(name.slice(0,110),name));
 const back=node('button','Previous'),next=node('button','Next');
 back.type=next.type='button';back.className=next.className='secondary';
 controls.append(node('h3','Review passages'),kind,source,counter);
 if(matches.length)results.append(controls,cards,back,next);
 const entries=[];let offset=0;
 function show(){
  const list=entries.filter(({m})=>(!source.value||source.value===m.source)&&[true,!m.internal&&!m.near,flagged.includes(m),!!m.near&&!m.technical,m.quoted&&!m.internal,m.technical,m.internal][kind.selectedIndex]);
  counter.textContent=list.length?(offset+1)+'–'+Math.min(list.length,offset+8)+' of '+list.length+' passages':'No passages in this filter.';
  cards.replaceChildren(...list.slice(offset,offset+8).map(r=>r.card));back.hidden=!offset;next.hidden=offset+8>=list.length;
 }
 back.onclick=()=>{offset-=8;show();controls.scrollIntoView({block:'center'})};
 next.onclick=()=>{offset+=8;show();controls.scrollIntoView({block:'center'})};
 kind.onchange=source.onchange=()=>{offset=0;show()};
 matches.forEach((m,i)=>{
  const label=m.internal?'Internal repetition':m.technical?'Possible technical list':m.near?labels[m.type]:'Exact wording';
  const card=node('article','');card.className='sim-match';
  card.append(node('strong',label+' · Manuscript word '+m.position+(m.near?' · review only':'')),node('p',m.source));
  const mark=node('mark',m.text);if(m.near)mark.className='review';card.append(mark);
  if(m.sourceWord)card.append(node('p','Source word '+m.sourceWord),node('blockquote',m.near||m.sourceText));
  card.append(node('p',(m.quoted?'Possible quotation. ':'')+m.note));
  const url=urlFor(m.source);if(url)card.append(link(url));
  const copy=card.cloneNode(true);
  if(!m.internal&&view){
   const jump=node('button','Show in manuscript');jump.className='secondary';jump.type='button';
   jump.onclick=()=>{
    view.open=true;
    reading.querySelectorAll('.selected').forEach(n=>n.classList.remove('selected'));
    const marks=Array.from(reading.querySelectorAll('mark')).filter(n=>+n.dataset.offset>=m.start&&+n.dataset.offset<m.end);
    marks.forEach(n=>n.classList.add('selected'));marks[0]?.scrollIntoView({block:'center'});
   };copy.append(jump);
  }
  entries.push({m,card:copy});
  reportBody.append(card);
 });
 if(matches.length)show();
 results.append(appendix);
 reportBody.append(appendix.cloneNode(true),$('sim-method').cloneNode(true));
 for(const d of reportBody.querySelectorAll('details'))d.open=true;
 report='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GeoKloud similarity report</title><style>body{font:16px/1.6 system-ui;color:#132843;max-width:820px;margin:auto;padding:4%;overflow-wrap:anywhere}h1{border-bottom:4px solid #1571ac}strong{display:block}.sim-gaps{border-top:1px solid #d7e2ea;padding:10px 0}.sim-gaps small{display:block}.sim-gaps a{margin-right:1em}.sim-alert{border-left:4px solid #af3919;background:#fff3eb;padding:1em;margin:1em 0}article,details{padding:1em 0;border-top:1px solid #bccddd}.sim-metric{color:#105487;font-size:1.6em}mark{background:#ffe7ab}mark.review{background:#dbeaff}blockquote{margin:1em 0;padding:1em;background:#f3f7fb}h1{color:#0b3156}a{color:#005784}@media print{article{break-inside:avoid}summary{font-weight:bold}}</style></head><body>'+reportBody.outerHTML+'</body></html>';
 $('sim-save').hidden=false;
}
function suggest(body){
 const text=body.slice(0,40000).replace(/\S*(?:@|https?:\/\/|www\.)\S*/gi,' ');
 const lines=text.split(/\n/).map(s=>s.trim()).filter(Boolean);
 const title=lines.slice(0,6).find(s=>s.length>=15&&!/^(author|university|department|faculty|submitted|abstract|by |email)/i.test(s))||'';
 const abstract=text.match(/\babstract\b\s*[:.–-]?\s*([\s\S]{0,1800}?)(?=\n\s*(?:key\s*words|introduction)|$)/i)?.[1]||text.slice(0,1800);
 const keys=text.match(/^\s*key\s*words?\s*[:–—-]\s*(.{1,220})/im)?.[1]||'';
 const stop=new Set('the and for into from about than then with that their were have has had are this these those through used using which also between across within study research analysis results findings paper authors author university department submitted abstract introduction keywords title journal chapter data showed significant based been such other among more both each our was may can all what how there will they when where first name email phone address confidential private manuscript draft'.split(' '));
 const rank=new Map();
 function add(s,weight){
  for(const word of s.toLowerCase().match(/\p{L}+/gu)||[]){
   if(word.length<3||word.length>26||stop.has(word))continue;
   rank.set(word,(rank.get(word)||0)+weight);
  }
 }
 add(keys,7);add(title.slice(0,170),3);add(abstract,1);add(text.slice(0,12000),0.15);
 return [...rank].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([w])=>w).join(' ');
}
let edited=false,ids=[],upload=null,headerEdited=false;
function documentText(){
 const body=$('body').value,refs=$('refs').value;
 if(upload&&upload.body===body&&upload.refs===refs)return upload.complete;
 return refs.trim()?body+'\nReferences\n'+refs:body;
}
const depth=()=>$('sim-mode').value==='deep'?12:3;
$('sim-mode').onchange=()=>{
 resetSharing();preview();
};
function resetSharing(){
 $('sim-share').checked=false;$('sim-quotes').value='';$('sim-excerpts').hidden=true;
}
$('sim-share').onchange=()=>{
 $('sim-excerpts').hidden=!$('sim-share').checked;
 $('sim-quotes').value=$('sim-share').checked?GKMatcher.phrases(GKIntegrity.split($('body').value).body,depth()).join('\n'):'';
};
$('review-form').addEventListener('input',resetSharing);
$('review-form').addEventListener('documentloaded',resetSharing);
for(const id of ['review-form','sim-form'])$(id).addEventListener('reset',resetSharing);
function preview(){
 const online=$('sim-online').checked;
 $('sim-network').hidden=!online;
 $('sim-run').textContent=online?'Check online sources':'Check on this device';
 if(!online){resetSharing();$('sim-more').open=true}
 const doc=GKIntegrity.split($('body').value);
 if(!headerEdited){
  $('sim-title').value=GKMatcher.titleCandidate(doc.body);
  $('sim-doi').value=GKIntegrity.doiOf(GKMatcher.header(doc.body));
 }
 if(!edited){
  $('sim-topic').value=suggest(doc.body);
  const parts=doc.body.split(/\n+|(?<=[.!?])\s+/).filter(p=>p.length>100&&!p.includes('@')&&!/https?:/i.test(p));
  const lines=[];
  const sections=depth();
  if(doc.body.length>240)for(let n=0;n<sections;n++){
   const portion=parts.slice(Math.floor(parts.length*n/sections),Math.floor(parts.length*(n+1)/sections));
   const p=portion.sort((a,b)=>b.length-a.length)[0];
   if(!p)continue;
   const terms=suggest(p.slice(0,650)).split(' ').slice(0,6);
   if(terms.length>=3)lines.push(terms.join(' '));
  }
  $('sim-passages').value=[...new Set(lines)].join('\n');
 }
 ids=$('sim-dois').checked?[...new Set(($('refs').value.trim()||doc.refs).split(/(?=\b10\.\d{4,9}\/)/i).map(GKIntegrity.doiOf).filter(Boolean))]:[];
 $('sim-ids').textContent=ids.length?ids.join(' · '):'No DOIs will be sent.';
}
$('review-form').addEventListener('input',e=>{
 if(e.target.id==='manuscript'){
  headerEdited=false;upload=null;$('sim-title').value='';$('sim-doi').value='';
  edited=false;$('sim-topic').value='';$('sim-passages').value='';ids=[];$('sim-ids').textContent='';return;
 }
 if(e.target.id==='body'||e.target.id==='refs')preview();
});
$('review-form').addEventListener('documentloaded',e=>{
 upload={body:$('body').value,refs:$('refs').value,complete:e.detail?.incomplete?null:e.detail?.text};
 edited=false;headerEdited=false;clear();preview();
});
for(const id of ['sim-title','sim-doi'])$(id).addEventListener('input',()=>{headerEdited=true});
$('review-form').addEventListener('reset',()=>{edited=false;headerEdited=false;queueMicrotask(preview)});
$('sim-form').addEventListener('reset',()=>{edited=false;headerEdited=false;queueMicrotask(preview)});
for(const id of ['sim-topic','sim-passages'])$(id).addEventListener('input',()=>{edited=true});
for(const id of ['sim-online','sim-dois'])$(id).addEventListener('change',preview);
$('sim-end').onclick=()=>$('sim-cancel').click();
preview();
$('sim-form').onsubmit=async event=>{
 event.preventDefault();clear();
 const ticket=sequence,status=$('sim-status');
 controller=new AbortController();
 const signal=controller.signal;
 const live=()=>ticket===sequence;
 const diagnostics=[],notes=[],seen=new Set(),identified=[];
 const online=$('sim-online').checked,requested=online?[...ids]:[];
 const titleQuery=online?$('sim-title').value.trim():'';
 const doiInput=online?$('sim-doi').value.trim():'';
 const headerDoi=GKIntegrity.doiOf(doiInput);
 if(doiInput&&!headerDoi){status.textContent='Correct or remove the publication DOI.';return}
 if(headerDoi&&!requested.includes(headerDoi))requested.unshift(headerDoi);
 const deep=$('sim-mode').value==='deep';
 const settings=()=>({credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(deep?25000:13000)])});
 // Retry transient failures with backoff. Respect rate limits across workers.
 const cooldown=new Map();
 function pause(ms){
  return new Promise(resolve=>{
   if(signal.aborted)return resolve();
   const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve()};
   const timer=setTimeout(done,ms);signal.addEventListener('abort',done,{once:true});
  });
 }
 async function read(url){
  const host=new URL(url).hostname;
  for(let n=0;n<=(deep?2:1);n++){
   if(!live())throw Error('Stopped');
   const delay=(cooldown.get(host)||0)-Date.now();
   if(delay>8000)throw Error('Rate limit');
   if(delay>0){await pause(delay);if(!live())throw Error('Stopped')}
   if(!live())throw Error('Stopped');
   if(host==='eutils.ncbi.nlm.nih.gov')cooldown.set(host,Date.now()+400);
   let response;
   try{response=await fetch(url,settings())}
   catch(e){if(!live()||n===(deep?2:1))throw e;await pause(450*2**n);continue}
   if(response.ok||![408,429,500,502,503,504].includes(response.status))return response;
   const retry=response.headers.get('Retry-After');
   const wait=retry?Number.isFinite(+retry)?+retry*1000:Date.parse(retry)-Date.now():0;
   cooldown.set(host,Date.now()+Math.max(wait||0,(response.status===429?1500:500)*2**n));
   if(n===(deep?2:1)){
    if(response.status===429)cooldown.set(host,Math.max(cooldown.get(host),Date.now()+60000));
    return response;
   }
  }
 }
 async function request(path){
  const r=await read('https://api.crossref.org/works'+path);
  if(!r.ok)throw Error();
  return (await r.json()).message;
 }
 try{
  const doc=GKIntegrity.split($('body').value);
  const scan=GKMatcher.engine(doc.body,$('sim-repeat').checked,documentText());
  const extra=online?$('sim-passages').value.split(/\n/).map(x=>x.trim()).filter(Boolean):[];
  if(extra.length>depth())throw Error('Keep up to '+depth()+' paragraph keyword lines in this mode.');
  const excerpts=online&&$('sim-share').checked?$('sim-quotes').value.split(/\n/).map(t=>t.trim()).filter(Boolean):[];
  if(excerpts.length>depth()||excerpts.some(t=>t.split(/\s+/).length>9||/["\\]/.test(t)))throw Error('Use at most '+depth()+' phrases of nine words each, without quotation marks or backslashes.');
  const files=[...$('sim-files').files],topic=$('sim-topic').value.trim();
  if(files.length>5)throw Error('Choose up to five source documents.');
  if(online&&!excerpts.length&&!topic&&!titleQuery&&!extra.length&&!requested.length)throw Error('Enter search terms or include reference DOIs before searching online.');
  if(!online&&!files.length&&!$('sim-repeat').checked)throw Error('Add source documents or select the internal repetition check.');
  const outcomes=new Map();
  let full=0,short=0,unreadable=0;
  function progress(label,done,total){
   $('sim-stage').textContent=label;
   const bar=$('sim-progress');
   if(total){bar.max=total;bar.value=done}else bar.removeAttribute('value');
   $('sim-count').textContent=seen.size+' online comparisons · '+full+' article bodies · '+short+' summaries';
   status.textContent=label+(total?' · '+done+' of '+total:'');
  }
  $('sim-cancel').onclick=()=>{
   if(!live())return;
   sequence++;controller.abort();
   for(const id of requested)diagnostics.push(outcomes.get(id)||{id,reason:'Not completed before stop'});
   $('sim-live').hidden=true;$('sim-run').disabled=false;$('sim-cancel').hidden=true;
   display(scan.finish(),notes,online,seen.size,identified,diagnostics,true);
   status.textContent='Stopped. Completed comparisons are in the report.';
   $('sim-output').scrollIntoView({block:'start'});
  };
  $('sim-help').hidden=true;$('sim-live').hidden=false;progress('Preparing comparisons');
  $('sim-run').disabled=true;$('sim-cancel').hidden=false;
  for(const file of files){
   status.textContent='Reading '+file.name+'…';
   try{
    if(file.size>20*1024*1024)throw Error();
    const extracted=/\.txt$/i.test(file.name)?{text:await file.text()}:await GKManuscript.extract(file,()=>{});
    if(!live())return;
    const value=extracted.text;
    if(value.length>900000||!scan.compare({name:file.name,kind:extracted.incomplete?'article':'document',completeText:extracted.incomplete?null:value,text:GKIntegrity.split(value).body}))throw Error();
   }catch{notes.push('Skipped '+file.name+' · check size, format and readable text.')}
   if(!live())return;
  }


  if(online){
   const queries=[...new Set([topic,...extra].filter(Boolean))];
   const wanted=new Set(requested),pool=new Map(),failures=new Set();
   const pm='https://www.ebi.ac.uk/europepmc/webservices/rest/';
   const plain=t=>String(t||'').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|nbsp|quot|apos);/g,' ').replace(/\s+/g,' ').trim();
   async function json(url){
    const r=await read(url);
    if(!r.ok)throw Error();
    return r.json();
   }
   function add(provider,raw,title,abstract,pmcid,links=[]){
    let doi='';
    try{doi=GKResearch.normalizeDoi(raw)}catch{}
    const id=/^PMC\d+$/.test(pmcid)?pmcid:'',key=doi||id;
    if(!key)return;
    const text=plain(abstract).slice(0,40000);
    const row=pool.get(key)||{key,title:'',text:'',id:'',provider,ref:wanted.has(doi)};
    if(!row.title)row.title=plain(title).slice(0,300);
    if(text.length>row.text.length){row.text=text;row.provider=provider}
    if(id)row.id=id;
    if(links.length)row.links=[...new Set([...(row.links||[]),...links])];
    pool.set(key,row);
   }
   const batches=[];
   for(let i=0;i<requested.length;i+=10)batches.push(requested.slice(i,i+10));
   async function cross(refs){
    const params=refs?batches.map(ids=>'filter='+ids.map(d=>'doi:'+encodeURIComponent(d)).join(',')+'&rows=10'):[...(titleQuery?['query.title='+encodeURIComponent(titleQuery)+'&rows=8']:[]),
     ...queries.map(q=>'query.bibliographic='+encodeURIComponent(q)+'&rows=40')];
    for(const path of params){
     if(!live())return;
     try{
      const result=await request('?'+path);
      for(const it of result.items)add('Crossref',it.DOI,it.title?.[0],it.abstract,null,(it.link||[]).filter(l=>l['content-type']==='application/pdf'||/\.pdf(\?|$)/i.test(l.URL)).map(l=>l.URL));
     }catch{failures.add('Crossref')}
    }
   }
   async function dataCite(){
    if(headerDoi&&/^10\.5281\/zenodo\.\d+$/.test(headerDoi)){
     try{
      const a=(await json('https://api.datacite.org/dois/'+headerDoi)).data.attributes;
      add('DataCite',a.doi,a.titles?.[0]?.title,a.descriptions?.find(d=>d.descriptionType==='Abstract')?.description);
     }catch{failures.add('DataCite DOI')}
    }
    if(!queries.length)return;
    try{
     const result=await json('https://api.datacite.org/dois?query='+encodeURIComponent(queries[0])+'&page%5Bsize%5D=8');
     for(const {attributes:a} of result.data){
      const desc=a.descriptions?.find(d=>d.descriptionType==='Abstract');
      add('DataCite',a.doi,a.titles?.[0]?.title,desc?.description);
     }
    }catch{failures.add('DataCite')}
   }
   async function europe(refs){
    const params=refs?batches.map(ids=>'('+ids.map(d=>'DOI:"'+d+'"').join(' OR ')+')'):[];
    if(!refs&&titleQuery)params.push('TITLE:"'+titleQuery.replace(/["\\]/g,' ')+'"');
    for(const q of refs?[]:queries){
     const keys=(q.match(/[\p{L}\p{N}]+/gu)||[]).slice(0,6);
     if(keys.length)params.push(keys.join(' ')+' AND LANG:eng');
    }
    const quoted=refs?[]:excerpts.map(t=>'"'+t+'" AND LANG:eng');
    for(const q of [...params,...quoted]){
     if(!live())return;
     try{
      const result=await json(pm+'search?query='+encodeURIComponent(q)+'&format=json&pageSize=20&resultType=core');
      for(const r of result.resultList.result){
       const open=r.isOpenAccess==='Y';
       add('Europe PMC',r.doi,r.title,r.abstractText,open?r.pmcid:'',open?(r.fullTextUrlList?.fullTextUrl||[]).filter(l=>l.documentStyle==='pdf'&&l.availabilityCode==='OA').map(l=>l.url):[]);
       if(quoted.includes(q)){
        let key=r.pmcid;
        try{key=GKResearch.normalizeDoi(r.doi)}catch{}
        if(pool.has(key))pool.get(key).phrase=true;
       }
      }
     }catch{failures.add('Europe PMC')}
    }
   }
   function rank(rows){return rows.map(row=>{
    const byDoi=headerDoi&&row.key===headerDoi&&GKIntegrity.doiOf(GKMatcher.header(doc.body))===row.key;
    const byTitle=GKMatcher.titleMatch(doc.body,row.title);
    const identity=byDoi&&byTitle?'Title and header DOI match':byDoi?'Header DOI match':byTitle?'Title match':'';
    return {...row,identity,score:GKMatcher.rank(row.title,row.text,queries,titleQuery)};
   })
    .filter(row=>row.identity||row.ref||row.phrase||row.score>0)
    .sort((a,b)=>b.identity.length-a.identity.length||Number(b.ref)-Number(a.ref)||Number(!!b.phrase)-Number(!!a.phrase)||b.score-a.score||a.key.localeCompare(b.key));
   }
   // Only contact recognised public hosts. Never follow arbitrary metadata URLs or redirects.
   function trusted(value){
    try{
     const u=new URL(value);
     const domains=['mdpi-res.com','plos.org','mdpi.com','frontiersin.org','nature.com','springer.com','biomedcentral.com','arxiv.org','zenodo.org','ijsshr.in','copernicus.org','scielo.br','bmj.com','oup.com','hal.science','osf.io','biorxiv.org','medrxiv.org','repository.cam.ac.uk','ora.ox.ac.uk','eprints.whiterose.ac.uk','discovery.ucl.ac.uk','repository.up.ac.za','openknowledge.worldbank.org','openknowledge.fao.org','repository.unilag.edu.ng','ir.library.ui.edu.ng','dspace.mit.edu','dash.harvard.edu','escholarship.org','research.wur.nl','edepot.wur.nl','repository.tudelft.nl','eprints.lse.ac.uk','repository.ubn.ru.nl','core.ac.uk'];
     if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))return u.href;
    }catch{}
   }
   function pdfLinks(row){
    const links=(row.links||[]).map(trusted).filter(Boolean);
    // MDPI's public archive uses the journal slug, volume and article number.
    // Only use known DOI layouts. Verify the downloaded article before comparing it.
    const mdpi=row.key.match(/^10\.3390\/(urbansci|buildings|rs|land|sustainability|water|forests|atmos|ijerph|ijgi|climate|agriculture|drones)(\d{1,2})(\d{2})(\d{4})$/);
    if(mdpi){
     const journal=mdpi[1]==='rs'?'remotesensing':mdpi[1];
     const file=journal+'-'+mdpi[2].padStart(2,'0')+'-'+mdpi[4].padStart(5,'0');
     links.unshift('https://mdpi-res.com/d_attachment/'+journal+'/'+file+'/article_deploy/'+file+'.pdf');
    }
    const arxiv=row.key.match(/^10\.48550\/arxiv\.(\d{4}\.\d{4,5}(?:v\d+)?)$/i);
    if(arxiv)links.push('https://arxiv.org/pdf/'+arxiv[1]);
    const article=row.key.match(/^10\.47191\/ijsshr\/v(\d+)-i(\d+)-(\d+)$/i);
    if(article)links.push('https://ijsshr.in/v'+article[1]+'i'+article[2]+'/Doc/'+article[3]+'.pdf');
    const journal={pone:'plosone',pmed:'plosmedicine',pbio:'plosbiology',pgen:'plosgenetics',pcbi:'ploscompbiol',ppat:'plospathogens',pntd:'plosntds'}[row.key.split('.')[2]];
    if(journal&&/^10\.1371\/journal\.[a-z]+\.\d+$/.test(row.key))links.push('https://journals.plos.org/'+journal+'/article/file?id='+row.key+'&type=printable');
    return [...new Set(links)].filter(url=>!row.tried?.has(url));
   }
   async function documentFor(row){
    const zen=row.key.match(/^10\.5281\/zenodo\.(\d+)$/);
    const urls=pdfLinks(row);
    if(zen&&!row.zen){
     row.zen=true;
     const base='https://zenodo.org/api/records/'+zen[1];
     const record=await json(base);
     const file=record.files?.find(f=>/\.pdf$/i.test(f.key)&&f.size<=20971520);
     if(file)urls.unshift(base+'/files/'+encodeURIComponent(file.key)+'/content');
    }
    for(const url of urls){
     if(!live())return;
     (row.tried??=new Set()).add(url);
     try{
      const r=await fetch(url,{...settings(),redirect:'error'});
      if(!r.ok||!r.body||Number(r.headers.get('content-length'))>20971520)continue;
      const reader=r.body.getReader(),chunks=[];
      let length=0;
      for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       length+=value.length;
       if(length>20971520){await reader.cancel();throw Error()}
       chunks.push(value);
      }
      const file=new File(chunks,'publication.pdf',{type:'application/pdf'});
      if(!(await file.slice(0,8).text()).startsWith('%PDF-'))continue;
      const pdf=await GKManuscript.extract(file,()=>{});
      if(!live())return;
      const content=GKIntegrity.split(pdf.text).body;
      const front=content.slice(0,3500).split(/^\s*(?:references|bibliography)\b/im)[0];
      const mentions=[...front.matchAll(/\b10\.\d{4,9}\/\s*[^\s<>"\u201c\u201d]+/ig)]
       .map(m=>GKIntegrity.doiOf(m[0].replace(/\/\s+/,'/'))).filter(Boolean);
      const titleMatch=GKMatcher.titleMatch(content,row.title);
      if(mentions.length?mentions[0]!==row.key:!titleMatch)continue;
      if(new URL(url).hostname==='mdpi-res.com'&&!mentions.includes(row.key))continue;
      if(content.length<100)continue;
      row.body=content;row.pdfHost=new URL(url).hostname;
      if(!pdf.incomplete)row.complete=pdf.text;
      if(row.pdfHost==='mdpi-res.com')row.publicFile=url;
      return;
     }catch{if(!live())return}
    }
   }
   // Keep one comparison per DOI. Resolve repository copies before falling back to abstracts.
   async function xmlFor(row){
    if(!row.id||row.xmlTried===row.id)return;
    row.xmlTried=row.id;
    const routes=[[pm+row.id+'/fullTextXML','Europe PMC'],
     ['https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id='+row.id.slice(3)+'&retmode=xml','NCBI PMC']];
    for(const [url,provider] of routes){
     if(!live())return;
     try{
      const response=await read(url);
      if(!response.ok||Number(response.headers.get('content-length'))>6000000)continue;
      const xml=await response.text();
      if(!live())return;
      if(xml.length>6000000||/<!ENTITY/i.test(xml))continue;
      const parsed=new DOMParser().parseFromString(xml,'application/xml');
      if(parsed.querySelector('parsererror'))continue;
      const id=parsed.querySelector('article > front article-id[pub-id-type="pmcid"]')?.textContent.trim();
      const doi=parsed.querySelector('article > front article-id[pub-id-type="doi"]')?.textContent.trim();
      if(id&&id!==row.id||doi&&row.key!==row.id&&GKIntegrity.doiOf(doi)!==row.key)continue;
      const paragraphs=selector=>Array.from(parsed.querySelectorAll(selector),p=>p.textContent.trim()).join('\n');
      const text=paragraphs('article > body p');
      if(text.length<60||text.length>900000)continue;
      row.body=paragraphs('article > front abstract p')+'\n'+text;
      row.provider=provider;return;
     }catch{if(!live())return}
    }
   }
   const encode=id=>id.split('/').map(encodeURIComponent).join('/');
   async function copies(row){
    if(row.identity&&pdfLinks(row).length)try{await documentFor(row)}catch{}
    if(!live()||row.body)return;
    await xmlFor(row);
    if(!row.body&&live()&&(pdfLinks(row).length||/^10\.5281\/zenodo\.\d+$/.test(row.key)))try{await documentFor(row)}catch{}
   }
   const array=value=>value==null?[]:Array.isArray(value)?value:[value];
   async function openAire(row){
    const result=await json('https://api.openaire.eu/search/publications?doi='+encode(row.key)+'&format=json');
    for(const hit of array(result.response?.results?.result)){
     const work=hit.metadata?.['oaf:entity']?.['oaf:result'];
     if(!work||!array(work.pid).some(p=>p['@classid']==='doi'&&GKIntegrity.doiOf(String(p.$))===row.key))continue;
     row.title||=plain(array(work.title)[0]?.$).slice(0,300);
     if(!row.text){
      const desc=array(work.description).map(d=>plain(d.$)).filter(t=>t.split(/\s+/).length>=20&&!/^https?:/i.test(t)).sort((a,b)=>b.length-a.length)[0];
      if(desc){row.text=desc.slice(0,40000);row.provider='OpenAIRE';row.summary=true}
     }
     for(const copy of array(work.children?.instance)){
      if(copy.accessright?.['@classid']!=='OPEN')continue;
      for(const link of [...array(copy.url),...array(copy.webresource).flatMap(w=>array(w.url))]){
       const url=trusted(link?.$);
       if(url&&/\.pdf(?:[?#]|$)|\/bitstream\/|\/article_deploy\//i.test(url))(row.links??=[]).push(url);
      }
     }
    }
   }
   async function resolve(row){
    const id=row.key,errors=[];
    row.errors=errors;
    if(!row.title&&row.ref){
     try{
      const it=await request('/'+encode(id));
      if(GKIntegrity.doiOf(it.DOI)===id){
       row.title=plain(it.title?.[0]);row.text=plain(it.abstract);row.provider='Crossref';
       row.links=(it.link||[]).filter(l=>l['content-type']==='application/pdf').map(l=>l.URL);
       if(GKMatcher.titleMatch(doc.body,row.title))row.identity='Title match';
      }
     }catch{errors.push('Crossref lookup unsuccessful')}
    }
    if(!live())return;
    await copies(row);
    if(row.body||!live()||!id.startsWith('10.'))return;
    if(row.ref||row.identity||row.phrase||row.rescued){
     try{
      const a=await json('https://api.semanticscholar.org/graph/v1/paper/DOI:'+encode(id)+'?fields=title,abstract,externalIds,openAccessPdf');
      if(GKIntegrity.doiOf(a.externalIds?.DOI||'')===id){
       row.title||=plain(a.title);
       if(!row.text&&a.abstract){row.text=plain(a.abstract);row.provider='Semantic Scholar'}
       const pmc=a.externalIds.PubMedCentral;
       if(/^\d+$/.test(pmc))row.id='PMC'+pmc;
       if(trusted(a.openAccessPdf?.url))row.links=[...(row.links||[]),a.openAccessPdf.url];
       await copies(row);
      }
     }catch{errors.push('Semantic Scholar lookup unsuccessful')}
    }
    if(row.body||!live())return;
    if(deep&&(row.ref||row.identity||row.phrase||row.rescued)){
     try{await openAire(row);await copies(row)}catch{errors.push('OpenAIRE unavailable')}
    }
    if(row.body||!live())return;
    if(deep&&(row.ref||row.identity||row.phrase||row.rescued||row.score>=12)){
     try{
      const a=await json('https://api.openalex.org/works/https://doi.org/'+encode(id));
      if(GKIntegrity.doiOf(a.doi||'')===id){
       row.title||=plain(a.title);
       const links=(a.locations||[]).filter(l=>l.is_oa&&trusted(l.pdf_url)).map(l=>l.pdf_url);
       row.links=[...(row.links||[]),...links];
       await copies(row);
      }
     }catch{errors.push('OpenAlex lookup unsuccessful')}
    }
    if(!row.body&&!row.text&&row.ref&&live()){
     try{
      const a=(await json('https://api.datacite.org/dois/'+encode(id))).data.attributes;
      if(GKIntegrity.doiOf(a.doi)===id){
       row.title||=plain(a.titles?.[0]?.title);
       row.text=plain(a.descriptions?.find(d=>d.descriptionType==='Abstract')?.description);
       row.provider='DataCite';
      }
     }catch{errors.push('DataCite lookup unsuccessful')}
    }
   }
   async function compareRows(rows,label){
    let next=0,done=0;
    progress(label,0,rows.length);
    async function worker(){
     while(live()&&next<rows.length){
      const row=rows[next++];
      await resolve(row);
      if(!live())return;
      if(!row.identity&&GKMatcher.titleMatch(doc.body,row.title))row.identity='Title match';
      const url=row.id?'https://europepmc.org/articles/'+row.id:'https://doi.org/'+row.key;
      const kind=row.pdfHost?'PDF · '+row.pdfHost:row.body?'Open article · '+row.provider:row.text?(row.summary?'Repository summary · ':'Abstract · ')+row.provider:'Metadata only';
      const name=(row.ref&&!row.identity?'Referenced · ':'')+kind+' · '+(row.title||row.key)+' · '+url;
      if(row.identity)identified.push({name,identity:row.identity});
      const compared=scan.compare({name,text:row.body||row.text||'',kind:row.complete?'document':row.body?'article':row.summary?'summary':'abstract',completeText:row.complete});
      if(compared){
       seen.add(row.key);
       if(row.body)full++;else short++;
      }
      if(!row.body&&(row.tried||row.xmlTried||row.zen))unreadable++;
      if(row.ref)outcomes.set(row.key,{id:row.key,compared,full:!!row.body&&compared,
       title:row.title,publicFile:row.publicFile,
       reason:compared?(row.body?'Article text compared':row.summary?'Repository summary only':'Abstract only'):row.title?'Metadata only · no usable text':'No readable record',
       detail:row.body?'':row.errors.join(' · ')});
      delete row.body;delete row.complete;
      progress(label,++done,rows.length);
      await pause(0);
     }
    }
    await Promise.all([worker(),worker()]);
   }
   if(requested.length){
    progress('Finding cited publications');
    await Promise.all([cross(true),europe(true)]);
    if(!live())return;
    const citations=requested.map(key=>pool.get(key)||{key,ref:true,title:'',text:''});
    await compareRows(rank(citations),'Checking cited publications');
    if(!live())return;
   }
   progress('Searching titles, topics and selected paragraphs');
   await Promise.all([cross(false),europe(false),dataCite()]);
   if(!live())return;
   const topics=[...pool.values()].filter(row=>!row.ref);
   const ranked=rank(topics);
   // A weak title is insufficient grounds to discard direct passage evidence.
   const retained=new Set(ranked.map(r=>r.key));
   const excluded=topics.filter(row=>!retained.has(row.key));
   let probed=0,rescued=0;
   if(deep){
    for(let i=0;i<excluded.length;i++){
     if(!live())return;
     if(i%12===0){progress('Checking lower-ranked summaries',i,excluded.length);await pause(0)}
     const row=excluded[i];
     if(!row.text||row.text.split(/\s+/).length<10)continue;
     probed++;
     if(scan.probe(row.text)){ranked.unshift({...row,rescued:true});rescued++}
    }
   }
   if(!live())return;
   await compareRows(ranked,'Comparing related publications');
   if(!live())return;
   diagnostics.push(...requested.map(id=>outcomes.get(id)));
   notes.push(deep?'Lower-ranked records · '+probed+' summaries screened locally, '+rescued+' retained for shared wording, '+(excluded.length-probed)+' lacked a usable summary.':'Quick screening · '+excluded.length+' lower-ranked candidates skipped.');
   if(unreadable)notes.push('Full texts unavailable · '+unreadable+'. Abstracts used where available.');
   if(failures.size)notes.push('Some searches failed · '+[...failures].join(', ')+'.');
  }
  if(!live())return;
  display(scan.finish(),notes,online,seen.size,identified,diagnostics);
  status.textContent=online&&!seen.size?'Online screening incomplete. See the report for details.':'Screening complete.';
  $('sim-output').scrollIntoView({block:'nearest'});
 }catch(e){if(live())status.textContent=e.message}
 finally{if(live()){$('sim-live').hidden=true;$('sim-run').disabled=false;$('sim-cancel').hidden=true}}
};
})();


