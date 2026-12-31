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
 if($('sim-repeat').checked)collect(repeated,null);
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
 a.href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
 a.download='GeoKloud-similarity-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
function display({sources,count,total,matches},notes,online,onlineCount){
 const summary=$('sim-summary'),results=$('sim-results');
 const score=sources.length?((100*count/total).toFixed(1)+'% text overlap · '+count+' of '+total+' words matched across '+sources.length+(sources.length===1?' source.':' sources.')):'No comparison sources available. No similarity percentage can be calculated.';
 const repeats=matches.filter(m=>m.internal).length;
 const stats=(sources.length?(matches.length-repeats)+(matches.length-repeats===1?' source match · ':' source matches · '):'')+($('sim-repeat').checked?repeats+(repeats===1?' internal repetition':' internal repetitions')+' (excluded from score).':'Internal repetition check off.');
 const coverage=online?(onlineCount?onlineCount+' online publication'+(onlineCount===1?'':'s')+' checked':'Online comparison incomplete. No usable online sources. Try different keywords or retry later.'):'Online search off';
 summary.append(node('strong',coverage));
 const scope=online&&!onlineCount&&sources.length?'Uploaded documents only · ':'';
 summary.append(node('strong',scope+score));
 if(sources.length||repeats)summary.append(node('p',stats));
 if(sources.length){
  const d=node('details','');d.append(node('summary','Sources checked'));
  for(const name of sources)d.append(node('p',name));
  summary.append(d);
 }
 for(const note of notes)summary.append(node('p',note));
 const lines=['GeoKloud · Similarity screening',new Date().toISOString(),coverage,scope+score,stats,$('sim-output').querySelector('.small').textContent,...notes,'','Sources checked',...sources];
 matches.sort((a,b)=>Number(a.internal)-Number(b.internal)||a.position-b.position);
 matches.forEach((m,i)=>{
  const label='Word '+m.position+' · '+m.source;
  lines.push('',label,m.text,m.note);
  if(i>=40)return;
  const card=node('article','');
  card.append(node('strong',label),node('p',''),node('mark',m.text),node('p',m.note));
  const url=m.source.match(/https:\/\/(?:doi\.org|europepmc\.org)\/\S+$/)?.[0];
  if(url){const a=node('a','Open publication ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';card.append(a)}
  results.append(card);
 });
 if(matches.length>40)summary.append(node('p','Showing 40 matches. Download the report for all passages.'));
 report=lines.join('\n');$('sim-save').hidden=false;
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
 if(!edited)$('sim-topic').value=suggest(doc.body);
 ids=$('sim-dois').checked?[...new Set(($('refs').value.trim()||doc.refs).split(/\r?\n/).map(GKIntegrity.doiOf).filter(Boolean))].slice(0,10):[];
 $('sim-ids').textContent=ids.length?ids.join(' · '):'No DOIs will be sent.';
}
$('review-form').addEventListener('input',e=>{
 if(e.target.id==='manuscript'){
  edited=false;$('sim-topic').value='';ids=[];$('sim-ids').textContent='';return;
 }
 if(e.target.id==='body'||e.target.id==='refs')preview();
});
$('review-form').addEventListener('documentloaded',()=>{edited=false;clear();preview()});
$('review-form').addEventListener('reset',()=>{edited=false;queueMicrotask(preview)});
$('sim-form').addEventListener('reset',()=>{edited=false;queueMicrotask(preview)});
$('sim-topic').addEventListener('input',()=>{edited=true});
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
  const scan=engine(doc.body);
  const files=[...$('sim-files').files],topic=$('sim-topic').value.trim();
  if(files.length>5)throw Error('Choose up to five source documents.');
  if(online&&!topic&&!requested.length)throw Error('Enter search terms or include reference DOIs before searching online.');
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

  const abstracts=new Map(),articles=[];
  const plain=t=>String(t).replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|nbsp|quot|apos);/g,' ').replace(/\s+/g,' ').trim();
  function add(item){
   if(!item?.abstract)return;
   let doi;try{doi=GKResearch.normalizeDoi(item.DOI)}catch{return}
   const name='Abstract · '+plain(item.title?.[0]||'Untitled').slice(0,200)+' · https://doi.org/'+doi;
   const text=plain(item.abstract).slice(0,60000);
   if(words(text).length>=width)abstracts.set(doi,{name,text});
  }
  async function crossref(){
   if(topic){
    try{
     const data=await request('?query.bibliographic='+encodeURIComponent(topic)+'&rows=60');
     if(!live())return;
     data.items.forEach(add);
     notes.push('Crossref · '+data.items.length+' topic records returned.');
    }catch{notes.push('Crossref topic search unavailable.')}
   }
   const pending=requested.filter(id=>!abstracts.has(id));
   async function next(){
    while(live()&&pending.length){
     const id=pending.shift();
     try{
      const item=await request('/'+id.split('/').map(encodeURIComponent).join('/'));
      if(!live())return;
      if(item.DOI?.toLowerCase()===id)add(item);
      if(!abstracts.has(id))notes.push('No usable abstract for '+id);
     }catch{notes.push('Could not retrieve '+id)}
    }
   }
   await Promise.all([next(),next()]);
  }
  async function europe(){
   const terms=(topic.match(/[\p{L}\p{N}]+/gu)||[]).slice(0,3);
   if(!terms.length)return;
   const base='https://www.ebi.ac.uk/europepmc/webservices/rest/';
   try{
    let candidates=[];
    for(const n of new Set([terms.length,Math.min(2,terms.length)])){
     if(!live())return;
     const query=terms.slice(0,n).join(' ')+' AND OPEN_ACCESS:y AND LANG:eng';
     const r=await fetch(base+'search?query='+encodeURIComponent(query)+'&format=json&pageSize=5',settings());
     if(!r.ok)throw Error();
     candidates=(await r.json()).resultList.result.filter(item=>/^PMC\d+$/.test(item.pmcid));
     if(candidates.length)break;
    }
    if(!candidates.length)notes.push('Europe PMC · no eligible open articles found.');
    await Promise.all(candidates.slice(0,3).map(async item=>{
     if(!live())return;
     const id=item.pmcid;
     try{
      const r=await fetch(base+id+'/fullTextXML',settings());
      if(!r.ok||Number(r.headers.get('content-length'))>6000000)throw Error();
      const xml=await r.text();
      if(!live())return;
      if(xml.length>6000000||/<!ENTITY/i.test(xml))throw Error();
      const doc=new DOMParser().parseFromString(xml,'application/xml');
      if(doc.querySelector('parsererror'))throw Error();
      const paragraphs=selector=>Array.from(doc.querySelectorAll(selector),p=>p.textContent.trim()).join('\n');
      const body=paragraphs('article > body p');
      if(body.length<60||body.length>900000)throw Error();
      const text=paragraphs('article > front abstract p')+'\n'+body;
      const name='Open article · '+plain(item.title||id).slice(0,200)+' · https://europepmc.org/articles/'+id;
      articles.push({name,text,id,doi:item.doi?.toLowerCase()});
     }catch{notes.push('Could not read article '+id)}
    }));
   }catch{notes.push('Europe PMC search unavailable.')}
  }
  if(online){
   status.textContent='Searching publications and retrieving available texts…';
   await Promise.all([crossref(),europe()]);
   if(!live())return;
   status.textContent='Comparing published text with your manuscript…';
   let full=0,short=0;
   for(const article of articles){
    const key=article.doi||article.id;
    if(!seen.has(key)&&scan.compare(article)){seen.add(key);full++}
   }
   for(const [doi,source] of abstracts){
    if(!seen.has(doi)&&scan.compare(source)){seen.add(doi);short++}
   }
   notes.unshift('Compared '+full+' open article bodies from Europe PMC and '+short+' abstracts from Crossref.');
  }
  if(!live())return;
  display(scan.finish(),notes,online,seen.size);
  status.textContent=online&&!seen.size?'Online screening incomplete. See the report for details.':'Screening complete. Review the sources and matches.';
  $('sim-output').scrollIntoView({block:'nearest'});
 }catch(e){if(live())status.textContent=e.message}
 finally{if(live()){$('sim-run').disabled=false;$('sim-cancel').hidden=true}}
};
})();
