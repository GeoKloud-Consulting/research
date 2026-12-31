(()=>{
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
const words=text=>[...text.matchAll(/[\p{L}\p{N}]+/gu)].map(m=>({key:m[0].toLowerCase(),start:m.index,end:m.index+m[0].length}));
const width=10;
function windows(tokens,visit){
 const keys=tokens.map(t=>t.key);
 for(let i=0;i+width<=keys.length;i++)visit(keys.slice(i,i+width).join(' '),i);
}
function engine(body){
 const tokens=words(body),index=new Map(),covered=new Uint8Array(tokens.length),matches=[],sources=[];
 if(tokens.length<width)throw Error('Add at least 10 words to the manuscript above.');
 const repeated=new Set();
 windows(tokens,(key,i)=>{
  if(!index.has(key))index.set(key,[]);
  const positions=index.get(key);
  if(positions.length&&i>=positions[0]+width)repeated.add(i);
  positions.push(i);
 });
 function collect(hits,source){
  let end=-1,entry;
  for(const i of [...hits].sort((a,b)=>a-b)){
   if(i>=end){
    entry={source,first:i};matches.push(entry);
   }
   end=i+width;
   entry.last=end;
   if(source)covered.fill(1,i,end);
  }
 }
 collect(repeated,null);
 function compare(source){
  const other=words(source.text);
  if(other.length<width)return false;
  const hits=new Set(),seen=new Set();
  windows(other,key=>{
   if(!index.has(key)||seen.has(key))return;
   seen.add(key);
   for(const i of index.get(key))hits.add(i);
  });
  sources.push(source.name);
  collect(hits,source.name);
  return true;
 }
 function finish(){
  const count=covered.reduce((n,x)=>n+x,0);
  return {sources,count,total:tokens.length,matches:matches.map(({first,last,source})=>{
   const start=tokens[first].start,end=tokens[last-1].end;
   const context=body.slice(Math.max(0,start-90),end+90);
   const cited=/\[(?:R?\d[\d,\s–-]*)\]|\([^()\n]{0,65}\b(?:19|20)\d{2}[a-z]?\b[^()\n]{0,20}\)/i.test(context);
   return {source:source||'Internal repetition',internal:!source,position:first+1,text:body.slice(start,end),note:!source?'Review repeated wording.':cited?'Nearby citation pattern detected. Verify attribution.':'No nearby bracketed number or author–year pattern found. Check attribution.'};
  })};
 }
 return {compare,finish};
}
let sequence=0,controller,report='';
function clear(){
 sequence++;controller?.abort();report='';
 $('sim-save').hidden=true;$('sim-run').disabled=false;
 for(const id of ['sim-results','sim-summary','sim-status'])$(id).replaceChildren();
}
for(const id of ['sim-form','review-form']){
 $(id).addEventListener('input',clear);
 $(id).addEventListener('reset',clear);
}
$('sim-save').onclick=()=>{
 const a=node('a','Download');
 a.href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
 a.download='GeoKloud-similarity-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
function display({sources,count,total,matches},notes){
 const summary=$('sim-summary'),results=$('sim-results');
 const score=sources.length?((100*count/total).toFixed(1)+'% text overlap · '+count+' of '+total+' words matched across '+sources.length+(sources.length===1?' source.':' sources.')):'No external sources checked. Only internal repetition was assessed.';
 const repeats=matches.filter(m=>m.internal).length;
 const stats=(matches.length-repeats)+(matches.length-repeats===1?' source match · ':' source matches · ')+repeats+(repeats===1?' repeated passage.':' repeated passages.')+' Repetitions alone do not count towards the percentage.';
 summary.append(node('strong',score),node('p',stats));
 if(sources.length){
  const d=node('details','');d.append(node('summary','Sources checked'));
  for(const name of sources)d.append(node('p',name));
  summary.append(d);
 }
 for(const note of notes)summary.append(node('p',note));
 const lines=['GeoKloud · Similarity screening',new Date().toISOString(),score,stats,$('sim-output').querySelector('.small').textContent,...notes,'','Sources checked',...sources];
 matches.sort((a,b)=>Number(a.internal)-Number(b.internal)||a.position-b.position);
 matches.forEach((m,i)=>{
  const label='Word '+m.position+' · '+m.source;
  lines.push('',label,m.text,m.note);
  if(i>=40)return;
  const card=node('article','');
  card.append(node('strong',label),node('p',''),node('mark',m.text),node('p',m.note));
  const url=m.source.match(/https:\/\/doi\.org\/\S+$/)?.[0];
  if(url){const a=node('a','Open publication ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';card.append(a)}
  results.append(card);
 });
 if(matches.length>40)summary.append(node('p','Showing 40 matches. Download the report for all passages.'));
 report=lines.join('\n');$('sim-save').hidden=false;
}

$('sim-form').onsubmit=async event=>{
 event.preventDefault();clear();
 const ticket=sequence,status=$('sim-status');
 controller=new AbortController();
 const signal=controller.signal;
 const live=()=>ticket===sequence;
 const notes=[],seen=new Set();
 async function request(path){
  const r=await fetch('https://api.crossref.org/works'+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
  if(!r.ok)throw Error();
  return (await r.json()).message;
 }
 try{
  const doc=GKIntegrity.split($('body').value);
  const scan=engine(doc.body);
  const files=[...$('sim-files').files],topic=$('sim-topic').value.trim();
  if(files.length>5)throw Error('Choose up to five source documents.');
  $('sim-run').disabled=true;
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
  function abstract(item){
   if(!item?.abstract)return;
   let doi;try{doi=GKResearch.normalizeDoi(item.DOI)}catch{return}
   if(seen.has(doi))return;
   const plain=t=>String(t).replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|nbsp|quot|apos);/g,' ').replace(/\s+/g,' ').trim();
   const name='Abstract · '+plain(item.title?.[0]||'Untitled').slice(0,200)+' · https://doi.org/'+doi;
   if(scan.compare({name,text:plain(item.abstract).slice(0,60000)}))seen.add(doi);
  }
  if(topic){
   status.textContent='Looking for abstracts…';
   try{
    const data=await request('?query.bibliographic='+encodeURIComponent(topic)+'&rows=60');
    if(!live())return;
    data.items.forEach(abstract);
    notes.push('Topic search · '+seen.size+' usable abstracts from '+data.items.length+' records. Full articles were not checked.');
   }catch{notes.push('Topic search unavailable. Try again later.')}
  }
  if(!live())return;
  if($('sim-dois').checked){
   const refs=$('refs').value.trim()||doc.refs;
   const ids=[...new Set(refs.split(/\r?\n/).map(GKIntegrity.doiOf).filter(Boolean))].slice(0,10);
   if(!ids.length)notes.push('No reference DOIs detected.');
   for(const [i,id] of ids.entries()){
    if(!live())return;
    if(seen.has(id))continue;
    status.textContent='Checking reference '+(i+1)+' of '+ids.length+'…';
    try{
     const item=await request('/'+id.split('/').map(encodeURIComponent).join('/'));
     if(!live())return;
     if(item.DOI?.toLowerCase()===id)abstract(item);
     if(!seen.has(id))notes.push('No usable abstract for '+id);
    }catch{notes.push('Could not retrieve '+id)}
   }
  }
  if(!live())return;
  display(scan.finish(),notes);
  status.textContent='Screening complete. Review the report for source coverage.';
  $('sim-output').scrollIntoView({block:'nearest'});
 }catch(e){if(live())status.textContent=e.message}
 finally{if(live())$('sim-run').disabled=false}
};
})();
