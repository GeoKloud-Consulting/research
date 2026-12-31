(()=>{
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
let sequence=0,controller,report='';
function clear(){
 $('sim-cancel').hidden=true;sequence++;controller?.abort();report='';
 $('sim-save').hidden=true;$('sim-run').disabled=false;
 for(const id of ['sim-results','sim-summary','sim-status'])$(id).replaceChildren();
}
for(const id of ['sim-form','review-form']){
 $(id).addEventListener('input',clear);
 $(id).addEventListener('reset',clear);
}
$('sim-save').onclick=()=>{
 const a=node('a','Download');
 a.href=URL.createObjectURL(new Blob([report],{type:'text/html;charset=utf-8'}));
 a.download='GeoKloud-similarity-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};

function display({sources,count,total,matches},notes,online,onlineCount){
 const summary=$('sim-summary'),results=$('sim-results');
 const repeats=matches.filter(m=>m.internal).length,near=matches.filter(m=>m.near).length;
 const exact=matches.length-repeats-near;
 const coverage=online?(onlineCount?'Limited coverage · '+onlineCount+' online publications checked':'Online comparison incomplete. No usable online sources. Retry or edit your search terms.'):'Online search off';
 const scope=online&&!onlineCount&&sources.length?'Uploaded documents only · ':'';
 const pct=count&&count*100/total<.05?'<0.1':(100*count/total).toFixed(1);
 const score=sources.length?scope+pct+'% observed exact overlap':'No comparison sources available. No percentage calculated.';
 const metric=node('strong',score);metric.className='sim-metric';
 summary.append(node('strong',coverage),metric);
 if(sources.length){
  summary.append(node('p',count+' of '+total+' manuscript words matched exactly across '+sources.length+' sources.'),
   node('p','Exact passages · '+exact+' | Close matches for review · '+near));
  if(!count)summary.append(node('p','No exact passage of 10 words was found in the material checked.'));
 }
 summary.append(node('strong','Originality remains inconclusive. This report cannot clear a manuscript for submission.'));
 if($('sim-repeat').checked)summary.append(node('p','Internal repetitions · '+repeats+' (excluded from score)'));
 if(notes.length)summary.append(node('p',notes.shift()));
 const urlFor=name=>name.match(/https:\/\/(?:doi\.org|europepmc\.org)\/\S+$/)?.[0];
 function link(url){
  const a=node('a','Open publication ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 if(sources.length){
  const d=node('details','');d.append(node('summary','Sources checked ('+sources.length+')'));
  for(const name of sources){
   const url=urlFor(name),p=node('p',name);
   if(url)p.append(' ',link(url));
   d.append(p);
  }
  summary.append(d);
 }
 if(notes.length){
  const d=node('details','');d.append(node('summary','Reference coverage and retrieval gaps'));
  for(const note of notes)d.append(node('p',note));
  summary.append(d);
 }
 matches.sort((a,b)=>Number(a.internal)-Number(b.internal)||Number(!!a.near)-Number(!!b.near)||a.position-b.position);
 const reportBody=document.createElement('main');
 reportBody.append(node('h1','GeoKloud · Similarity screening'),node('p',new Date().toUTCString()),summary.cloneNode(true),$('sim-output').querySelector('.small').cloneNode(true));
 for(const d of reportBody.querySelectorAll('details'))d.open=true;
 matches.forEach((m,i)=>{
  const label=m.internal?'Internal repetition':m.near?'Close wording · review only':'Exact wording';
  const card=node('article','');
  card.append(node('strong',label+' · Word '+m.position),node('p',m.source),node('mark',m.text));
  if(m.near)card.append(node('p','Source wording · '+m.near));
  card.append(node('p',m.note));
  const url=urlFor(m.source);
  if(url)card.append(link(url));
  if(i<40)results.append(card.cloneNode(true));
  reportBody.append(card);
 });
 if(matches.length>40)summary.append(node('p','Showing 40 matches. Download the report for all passages.'));
 report='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GeoKloud similarity report</title><style>body{font:16px/1.6 system-ui;color:#132843;max-width:820px;margin:auto;padding:4%;overflow-wrap:anywhere}h1{border-bottom:4px solid #1571ac}strong{display:block}article,details{padding:1em 0;border-top:1px solid #bccddd}.sim-metric{color:#105487;font-size:1.6em}mark{background:#ffe7ab}a{color:#005784}@media print{article{break-inside:avoid}summary{font-weight:bold}}</style></head><body>'+reportBody.outerHTML+'</body></html>';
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
let edited=false,ids=[];
function preview(){
 const online=$('sim-online').checked;
 $('sim-network').hidden=!online;
 $('sim-run').textContent=online?'Check online sources':'Check on this device';
 if(!online)$('sim-more').open=true;
 const doc=GKIntegrity.split($('body').value);
 if(!edited){
  $('sim-topic').value=suggest(doc.body);
  const parts=doc.body.split(/\n+|(?<=[.!?])\s+/).filter(p=>p.length>100&&!p.includes('@')&&!/https?:/i.test(p));
  const lines=[];
  if(doc.body.length>800)for(let n=0;n<3;n++){
   const portion=parts.slice(Math.floor(parts.length*n/3),Math.floor(parts.length*(n+1)/3));
   const p=portion.sort((a,b)=>b.length-a.length)[0];
   if(!p)continue;
   const terms=suggest(p.slice(0,650)).split(' ').slice(0,5);
   if(terms.length>=3)lines.push(terms.join(' '));
  }
  $('sim-passages').value=[...new Set(lines)].join('\n');
 }
 ids=$('sim-dois').checked?[...new Set(($('refs').value.trim()||doc.refs).split(/(?=\b10\.\d{4,9}\/)/i).map(GKIntegrity.doiOf).filter(Boolean))]:[];
 $('sim-ids').textContent=ids.length?ids.join(' · '):'No DOIs will be sent.';
}
$('review-form').addEventListener('input',e=>{
 if(e.target.id==='manuscript'){
  edited=false;$('sim-topic').value='';$('sim-passages').value='';ids=[];$('sim-ids').textContent='';return;
 }
 if(e.target.id==='body'||e.target.id==='refs')preview();
});
$('review-form').addEventListener('documentloaded',()=>{edited=false;clear();preview()});
$('review-form').addEventListener('reset',()=>{edited=false;queueMicrotask(preview)});
$('sim-form').addEventListener('reset',()=>{edited=false;queueMicrotask(preview)});
for(const id of ['sim-topic','sim-passages'])$(id).addEventListener('input',()=>{edited=true});
for(const id of ['sim-online','sim-dois'])$(id).addEventListener('change',preview);
$('sim-cancel').onclick=()=>{clear();$('sim-status').textContent='Screening stopped.'};
preview();
$('sim-form').onsubmit=async event=>{
 event.preventDefault();clear();
 const ticket=sequence,status=$('sim-status');
 controller=new AbortController();
 const signal=controller.signal;
 const live=()=>ticket===sequence;
 const notes=[],seen=new Set();
 const online=$('sim-online').checked,requested=online?[...ids]:[];
 const settings=()=>({credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(13000)])});
 async function request(path){
  const r=await fetch('https://api.crossref.org/works'+path,settings());
  if(!r.ok)throw Error();
  return (await r.json()).message;
 }
 try{
  const doc=GKIntegrity.split($('body').value);
  const scan=GKMatcher.engine(doc.body,$('sim-repeat').checked);
  const extra=$('sim-passages').value.split(/\n/).map(x=>x.trim()).filter(Boolean).slice(0,3);
  const files=[...$('sim-files').files],topic=$('sim-topic').value.trim();
  if(files.length>5)throw Error('Choose up to five source documents.');
  if(online&&!topic&&!extra.length&&!requested.length)throw Error('Enter search terms or include reference DOIs before searching online.');
  if(!online&&!files.length&&!$('sim-repeat').checked)throw Error('Add source documents or select the internal repetition check.');
  $('sim-run').disabled=true;$('sim-cancel').hidden=false;
  for(const file of files){
   status.textContent='Reading '+file.name+'…';
   try{
    if(file.size>20*1024*1024)throw Error();
    const value=/\.txt$/i.test(file.name)?await file.text():(await GKManuscript.extract(file,()=>{})).text;
    if(!live())return;
    if(value.length>900000||!scan.compare({name:file.name,text:GKIntegrity.split(value).body}))throw Error();
   }catch{notes.push('Skipped '+file.name+' · check size, format and readable text.')}
   if(!live())return;
  }


  if(online){
   const queries=[topic,...extra].filter(Boolean);
   const wanted=new Set(requested),pool=new Map(),failures=new Set();
   const pm='https://www.ebi.ac.uk/europepmc/webservices/rest/';
   const plain=t=>String(t||'').replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|nbsp|quot|apos);/g,' ').replace(/\s+/g,' ').trim();
   async function json(url){
    const r=await fetch(url,settings());
    if(!r.ok)throw Error();
    return r.json();
   }
   function add(provider,raw,title,abstract,pmcid){
    let doi='';
    try{doi=GKResearch.normalizeDoi(raw)}catch{}
    const id=/^PMC\d+$/.test(pmcid)?pmcid:'',key=doi||id;
    if(!key)return;
    const text=plain(abstract).slice(0,40000);
    const row=pool.get(key)||{key,title:'',text:'',id:'',provider,ref:wanted.has(doi)};
    if(!row.title)row.title=plain(title).slice(0,300);
    if(text.length>row.text.length){row.text=text;row.provider=provider}
    if(id)row.id=id;
    pool.set(key,row);
   }
   const batches=[];
   for(let i=0;i<requested.length;i+=10)batches.push(requested.slice(i,i+10));
   async function cross(){
    const params=[...batches.map(ids=>'filter='+ids.map(d=>'doi:'+encodeURIComponent(d)).join(',')+'&rows=10'),
     ...queries.map(q=>'query.bibliographic='+encodeURIComponent(q)+'&rows=40')];
    for(const path of params){
     if(!live())return;
     try{
      const result=await request('?'+path);
      for(const it of result.items)add('Crossref',it.DOI,it.title?.[0],it.abstract);
     }catch{failures.add('Crossref')}
    }
   }
   async function dataCite(){
    if(!queries.length)return;
    try{
     const result=await json('https://api.datacite.org/dois?query='+encodeURIComponent(queries[0])+'&page%5Bsize%5D=8');
     for(const {attributes:a} of result.data){
      const desc=a.descriptions?.find(d=>d.descriptionType==='Abstract');
      if(desc)add('DataCite',a.doi,a.titles?.[0]?.title,desc.description);
     }
    }catch{failures.add('DataCite')}
   }
   async function europe(){
    const params=batches.map(ids=>'('+ids.map(d=>'DOI:"'+d+'"').join(' OR ')+')');
    for(const q of queries){
     const keys=(q.match(/[\p{L}\p{N}]+/gu)||[]).slice(0,3);
     if(keys.length)params.push(keys.join(' ')+' AND LANG:eng');
    }
    for(const q of params){
     if(!live())return;
     try{
      const result=await json(pm+'search?query='+encodeURIComponent(q)+'&format=json&pageSize=20&resultType=core');
      for(const r of result.resultList.result)add('Europe PMC',r.doi,r.title,r.abstractText,r.isOpenAccess==='Y'?r.pmcid:'');
     }catch{failures.add('Europe PMC')}
    }
   }
   status.textContent='Looking up references and searching three publication databases…';
   await Promise.all([cross(),europe(),dataCite()]);
   if(!live())return;
   const ranked=[...pool.values()].map(row=>({...row,score:GKMatcher.rank(row.title,row.text,queries)}))
    .filter(row=>row.ref||row.score>0)
    .sort((a,b)=>Number(b.ref)-Number(a.ref)||b.score-a.score||a.key.localeCompare(b.key));
   const fullCandidates=ranked.filter(r=>r.id).slice(0,10);
   let full=0,short=0,unreadable=0,processed=0;
   const usedIds=new Set();
   async function fullText(){
    while(fullCandidates.length&&live()){
     const row=fullCandidates.shift(),id=row.id;
     if(usedIds.has(id))continue;
     usedIds.add(id);
     status.textContent='Reading open articles · '+usedIds.size+' requested…';
     try{
      const r=await fetch(pm+id+'/fullTextXML',settings());
      if(!r.ok||Number(r.headers.get('content-length'))>6000000)throw Error();
      const xml=await r.text();
      if(!live())return;
      if(xml.length>6000000||/<!ENTITY/i.test(xml))throw Error();
      const parsed=new DOMParser().parseFromString(xml,'application/xml');
      if(parsed.querySelector('parsererror'))throw Error();
      const paragraphs=selector=>Array.from(parsed.querySelectorAll(selector),p=>p.textContent.trim()).join('\n');
      const body=paragraphs('article > body p');
      if(body.length<60||body.length>900000)throw Error();
      row.body=paragraphs('article > front abstract p')+'\n'+body;
     }catch{unreadable++}
    }
   }
   await Promise.all([fullText(),fullText()]);
   if(!live())return;
   for(const row of ranked){
    if(!live())return;
    if(!row.body&&!row.ref&&short>=60)continue;
    const url=row.id?'https://europepmc.org/articles/'+row.id:'https://doi.org/'+row.key;
    const name=(row.ref?'Referenced · ':'')+(row.body?'Open article · Europe PMC':'Abstract · '+row.provider)+' · '+(row.title||row.key)+' · '+url;
    if(scan.compare({name,text:row.body||row.text})){
     seen.add(row.key);
     if(row.body)full++;else short++;
    }
    if(++processed%4===0||row.body){
     status.textContent='Comparing passages · '+seen.size+' publications checked…';
     await new Promise(resolve=>setTimeout(resolve,0));
    }
   }
   const missing=requested.filter(id=>!seen.has(id));
   notes.push(full+' open article bodies and '+short+' abstracts compared. '+(pool.size-ranked.length)+' candidate records excluded by the relevance filter.');
   if(requested.length)notes.push((requested.length-missing.length)+' of '+requested.length+' requested reference DOIs compared.');
   if(unreadable)notes.push(unreadable+' article downloads failed. Available abstracts were used where possible.');
   if(failures.size)notes.push('Some searches failed · '+[...failures].join(', ')+'. Retry for wider coverage.');
   if(missing.length)notes.push('No readable text retrieved for '+missing.join(', '));
   if(!full)notes.unshift('No online article bodies checked. Add full source files for a more complete comparison.');
  }
  if(!live())return;
  display(scan.finish(),notes,online,seen.size);
  status.textContent=online&&!seen.size?'Online screening incomplete. See the report for details.':'Screening complete. Review the sources and matches.';
  $('sim-output').scrollIntoView({block:'nearest'});
 }catch(e){if(live())status.textContent=e.message}
 finally{if(live()){$('sim-run').disabled=false;$('sim-cancel').hidden=true}}
};
})();
