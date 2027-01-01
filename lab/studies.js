(()=>{
'use strict';
const {$,el,btn,projects,papers,activeId,table,download,exportsFor,saveButton,message,csv}=Lab;
const {check,fmt,pval}=Models;
const tool=location.pathname.split('/')[1],c=$('controls'),o=$('output');
const field=(title,id,value='',kind='input',parent=c)=>{
 const label=el('label',title),e=el(kind==='check'?'input':kind);e.id=id;
 if(kind==='select')for(const [key,v] of Object.entries(value))e.add(new Option(v,key));
 else if(kind==='check'){e.type='checkbox';e.checked=!!value}
 else e.value=value;
 label.append(e);parent.append(label);return e;
};
const select=(title,id,choices,parent)=>field(title,id,choices,'select',parent);
const tick=(title,id,checked=false,parent)=>field(title,id,checked,'check',parent);
const hint=text=>el('p',text,'hint');
function action(text,fn,cls=''){
 return btn(text,async e=>{const b=e.currentTarget;b.disabled=true;message('');
 try{await fn()}catch(err){message(err.message||'Could not finish. Review the inputs.',true);$('status').scrollIntoView({block:'center'})}
 finally{b.disabled=false}},cls);
}
function reset(text){message('');o.replaceChildren(el('h2','Results'),hint(text))}
function report(title,rows){
 const h=['Measure','Value','Notes'];o.replaceChildren(el('h2',title),table(h,rows));exportsFor(o,title,h,rows);
}
function sampleUI(){
 c.append(el('h2','Study design'));
 const mode=select('Purpose','mode',{survey:'Estimate a population proportion',means:'Compare two independent means'});
 for(const [key,name,v] of [['confidence','Confidence level (%)',95],['prop','Expected proportion (%)',50],['margin','Margin of error (percentage points)',5],['pop','Population size (optional)',''],['power','Power (%)',80],['d','Standardised mean difference',0.5],['design','Design effect',1],['rate','Expected response rate (%)',90]]){
  const f=field(name,key,v);f.type='number';f.step='any';
 }
 function update(){
  const survey=mode.value==='survey';
  for(const key of ['prop','margin','pop','power','d'])$(key).parentNode.hidden=survey===['power','d'].includes(key);
  reset(survey?'Use 50% when the expected proportion is unknown. Enter a population size for sampling without replacement.':'Equal allocation, two-sided test and a normal approximation. Use a pilot estimate of the difference divided by the common standard deviation.');
 }
 c.oninput=update;update();
 c.append(action('Calculate',()=>{
  const num=id=>+$(id).value,percent=id=>num(id)/100;
  const v={mode:mode.value,prop:percent('prop'),margin:percent('margin'),design:num('design'),confidence:percent('confidence'),rate:percent('rate'),power:percent('power'),pop:num('pop'),d:num('d')};
  const {n,invites}=Models.sample(v),survey=v.mode==='survey';
  report('Sample size plan',[
   ['Completed responses',survey?n:2*n,survey?'Total':n+' per group'],['Invite',survey?invites:2*invites,survey&&v.pop&&invites>v.pop?'Exceeds the population. Revisit precision or response assumptions.':survey?'Total':invites+' per group'],
   ['Design',survey?'Proportion':'Two means',survey?'p = '+num('prop')+'%, margin ±'+num('margin')+' points, N = '+(v.pop||'unbounded'):'d = '+v.d+', power '+num('power')+'%'],
   ['Confidence',num('confidence')+'%','Design effect '+v.design+', response '+num('rate')+'%'],
   ['Calculation',survey?'a = DE × z²p(1−p)/e²':'n = 2 × DE × (z₁₋α/₂ + z₁₋β)² / d²',survey?'For finite populations use aN/(N+a−1).':'Per group, equal variance approximation.'],
   ['Planning limits','Round up before adjusting for non-response.','Review small samples, rare outcomes and cluster counts with a statistician.']]);
 },'primary'));
}
function dataUI(){
 const clean=tool==='cleaning';
 let matrix;
 c.append(el('h2','Load data'));
 const upload=field('CSV or Excel · first sheet','upload');upload.type='file';upload.accept='.csv,.xlsx,.tsv';
 const paste=field('Or paste a table with headers','paste','','textarea');paste.rows=4;
 const controls=el('div');let version=0;
 function clear(){version++;matrix=null;controls.replaceChildren();reset('Load a table to begin. Use up to 50,000 rows and 100 columns.')}
 clear();paste.oninput=()=>{clear();upload.value=''};
 function read(data){
  const h=data[0]?.map(v=>String(v??'').trim());
  check(h?.length&&h.length<=100&&h.every(Boolean)&&new Set(h).size===h.length,'Use distinct, non-empty column names.');
  check(data.length>1&&data.length<=50001&&data.every(r=>r.length===h.length),'Check row lengths and the 50,000 row limit.');
  matrix=data.slice(1).map(r=>r.map(v=>v instanceof Date?v.toISOString().slice(0,10):String(v??'')));
  controls.replaceChildren(el('h3',matrix.length+' rows · '+h.length+' columns'));
  if(clean)cleanUI(h,matrix,controls);else advancedUI(h,matrix,controls);
 }
 upload.onchange=async()=>{clear();paste.value='';const v=version,f=upload.files[0];if(!f)return;
 try{check(f.size<=10485760,'Choose a file under 10 MB.');const data=/\.xlsx$/i.test(f.name)?await readXlsxFile(f):csv(await f.text(),clean);if(v===version)read(data)}catch(e){message(e.message,true)}};
 c.append(el('div','','row'),action('Read table',()=>{clear();read(csv(paste.value,clean))}),action('Try sample data',()=>{
  clear();upload.value='';
  paste.value=clean?'Site,Zone,Value\nA1,North,12\nA1,North,12\nA2,north ,10\nA3,South,15\nA4,South,\nA5,South,98\nA6,South,11':
   'Yield,Rain,Soil,Irrigated\n'+Array.from({length:64},(_,i)=>[12+i*.4+Math.sin(i)*5,600+4*i,i%7,+(i%5<2)].join(',')).join('\n');
  read(csv(paste.value,clean));message('Synthetic example loaded.');
 }),controls);
}
function cleanUI(h,rows,box){
 const trim=tick('Trim surrounding spaces','trim',true,box),dedup=tick('Remove duplicate rows','dedup',false,box),drop=tick('Drop rows with blank cells','drop',false,box);
 const column=select('Standardise case in one column','column',{'none':'Leave case unchanged'},box);
 h.forEach((v,i)=>column.add(new Option(v,i)));
 const casing=select('Case','casing',{lower:'Lowercase',upper:'Uppercase'},box);
 box.append(hint('Changes apply to the export only. Outliers are flagged for review and retained. Duplicate checks use all columns after formatting.'));
 function run(){
  const seen=new Set(),data=[];let dup=0,blank=0,changed=0;
  for(const row of rows){
   const r=row.map((v,i)=>{let s=trim.checked?v.trim():v;if(String(i)===column.value)s=casing.value==='upper'?s.toUpperCase():s.toLowerCase();if(s!==v)changed++;return s});
   const key=JSON.stringify(r);if(seen.has(key)){dup++;if(dedup.checked)continue}
   seen.add(key);if(drop.checked&&r.some(v=>!v.trim())){blank++;continue}data.push(r);
  }
  const stats=h.map((name,i)=>{
   const values=data.map(r=>r[i].trim()).filter(Boolean),nums=values.map(Number).filter(Number.isFinite).sort((a,b)=>a-b);
   const q=p=>{const u=p*(nums.length-1),a=Math.floor(u);return nums[a]+(u-a)*(nums[Math.ceil(u)]-nums[a])};
   const l=q(.25),u=q(.75),w=1.5*(u-l);
   const flagged=nums.length>=4&&nums.length===values.length?data.flatMap((r,k)=>r[i].trim()&&(+r[i]<l-w||+r[i]>u+w)?[k+2]:[]):null;
   return [name,data.length-values.length,new Set(values).size,nums.length,flagged?flagged.length+' · '+flagged.slice(0,10).join(', '):'—'];
  });
  o.replaceChildren(el('h2','Cleaning preview'),el('p',data.length+' rows retained · '+dup+' duplicate rows found · '+blank+' incomplete rows removed · '+changed+' cells reformatted'),
  table(['Field','Blank','Distinct','Numeric','Outliers · first 10 row numbers'],stats),hint('Outlier flags use 1.5 × IQR on complete numeric columns. Row numbers refer to the cleaned table, including the header.'),el('h3','First 10 rows'),table(h,data.slice(0,10)));
  if(data.length){
   const make=()=>officeFile('xlsx',h,data,'Cleaned data');
   o.append(action('Download cleaned Excel',()=>download('Cleaned data.xlsx',make()),'primary'),saveButton('Cleaned data.xlsx',make));
  }
 }
 box.onchange=run;run();
}
function advancedUI(h,rows,box){
 const m=select('Analysis','model',{linear:'Multiple linear regression',binary:'Binary logistic regression',spearman:'Spearman correlation',mw:'Mann–Whitney U'},box);
 const outcome=select('Outcome','outcome',h,box),set=el('fieldset');
 box.append(set);set.append(el('legend','Predictors or comparison variable'));
 const choices=h.map((name,i)=>tick(name,'var'+i,i===1,set));
 const guide=hint('');box.append(guide);
 function update(){
  choices.forEach((f,i)=>{f.disabled=i===+outcome.value;if(f.disabled)f.checked=false});
  guide.textContent={linear:'Select 1–10 numeric predictors. Check independence, linearity, constant residual variance and normal errors.',binary:'Select 1–10 numeric predictors and a 0/1 outcome. Check independent observations, separation and linearity on the logit scale.',mw:'Select one two-level group column and a numeric outcome. Use independent observations. A median interpretation requires similarly shaped distributions.',spearman:'Select one additional numeric or ordered variable. Check monotonicity and independent pairs.'}[m.value];
  reset('Review your design before interpretation. Blank cells in selected variables cause row omission.');
 }
 box.onchange=update;update();
 box.append(action('Run analysis',()=>{
  const ids=choices.flatMap((f,i)=>f.checked?[i]:[]),rank=['mw','spearman'].includes(m.value);
  check(rank?ids.length===1:ids.length>=1&&ids.length<=10,'Check the number of selected predictors.');
  const keys=[+outcome.value,...ids];
  const data=rows.map(r=>keys.map(i=>r[i].trim())).filter(r=>r.every(Boolean));
  check(data.length>=3,'At least three complete observations required.');
  const X=data.map(r=>r.slice(1).map(v=>m.value==='mw'?v:Number(v))),y=data.map(r=>Number(r[0]));
  check(y.every(Number.isFinite)&&(m.value==='mw'||X.every(r=>r.every(Number.isFinite))),'Use numeric data. Encode categorical predictors as indicators with one reference level.');
  const results=[['Outcome',h[outcome.value],ids.map(i=>h[i]).join(', ')],['Complete rows',data.length,(rows.length-data.length)+' omitted']];
  if(rank)results.push(...Models.rankTest(m.value,X.map(r=>r[0]),y));
  else{
   const log=m.value==='binary',{params,diagnostics}=Models.fit(X,y,log);
   results.push(...diagnostics);
   params.forEach(({estimate,se,p,lo,hi},i)=>{
    const scale=x=>{const v=log?Math.exp(x):x;return Number.isFinite(v)&&(!log||v>0)?fmt(v):'outside numeric range'};
    results.push([i?h[ids[i-1]]:'Intercept',(log?'Odds ratio ':'Coefficient ')+scale(estimate),'95% CI '+scale(lo)+' to '+scale(hi)+', coefficient SE '+fmt(se)+', p '+pval(p)]);
   });
  }
  results.push(['Checks','Review assumptions',guide.textContent+' Associations alone cannot establish causation.']);
  report(m.selectedOptions[0].textContent,results);
 },'primary'));
}
function normalise(r){
 const s=k=>String(r[k]??'').trim();
 const doi=s('doi').replace(/^https?:\/\/(dx\.)?doi\.org\//i,'').toLowerCase();
 const authors=(r.authors||[]).map(a=>({family:a.family||'',given:a.given||'',name:a.name||''}));
 return {...r,title:s('title'),year:s('year'),authors,doi,journal:s('journal'),volume:s('volume'),issue:s('issue'),pages:s('pages'),type:'journal-article',notes:r.notes||['','','',''],url:doi?'https://doi.org/'+doi:s('url'),key:doi||r.key||s('title').toLowerCase()};
}
function cite(r,style,i){
 if(style!=='Vancouver')return GKRecords.citation(r,style,i);
 const who=r.authors.map(a=>a.family?a.family+' '+a.given.split(/[ .-]+/).map(w=>w[0]).join(''):a.name);
 return (i+1)+'. '+(who.join(', ')||'Author unavailable')+'. '+r.title+'. '+[r.journal,r.year].filter(Boolean).join('. ')+(r.volume?';'+r.volume:'')+(r.issue?'('+r.issue+')':'')+(r.pages?':'+r.pages:'')+'. '+r.url;
}
async function library(review){
 const id=activeId(),project=id&&await projects('read',id);
 const key='gk.study.'+(id||'standalone');
 let snapshot=localStorage.getItem(key);
 const data=JSON.parse(snapshot||'null')||{records:[],protocol:'',decisions:{},search:''};
 data.decisions=Object.assign(Object.create(null),data.decisions);
 function save(){
  try{
   check(snapshot===localStorage.getItem(key),'This collection changed in another tab. Download your backup before reloading.');
   const json=JSON.stringify(data);localStorage.setItem(key,json);snapshot=json;message('Saved in this browser.');
  }catch(err){message('Changes not saved. Download a backup. '+err.message,true);throw err}
 }
 const jump=el('a',review?'Manage references →':'Screen these papers →');jump.href=review?'/references/':'/review/';
 c.append(jump);;
 const source=project?'Project · '+project.name:'Standalone library';
 c.append(el('h2',source),hint('These two tools share a local collection. Download a separate collection backup before deleting a project or clearing site data.'));
 function merge(records){
  let added=0;
  let duplicates=0;
  for(const raw of records){
   const r=normalise(raw);if(!r.title)continue;
   if(data.records.some(t=>t.key===r.key||(!(t.doi&&r.doi)&&t.title.toLowerCase()===r.title.toLowerCase()&&t.year===r.year))){duplicates++;continue}
   data.records.push(r);added++;
  }
  if(added||duplicates)(data.imports??=[]).push([new Date().toISOString(),added,duplicates]);
  save();draw();message(added+' added · '+duplicates+' potential duplicates skipped.');
 }
 c.append(action('Import Discovery matrix',()=>merge(papers())));
 if(project)c.append(action('Import project papers',async()=>merge((await projects('read',id)).papers)));
 const restore=field('Restore collection backup','restore');restore.type='file';restore.accept='.json';
 restore.onchange=async()=>{
  try{
   const v=JSON.parse(await restore.files[0].text());check(v.format==='GeoKloud review'&&Array.isArray(v.records)&&v.decisions,'Select a review backup.');
   const records=v.records.map(normalise);
   if(confirm('Replace this browser collection with the backup?')){
    Object.assign(data,{records,protocol:v.protocol||'',search:v.search||'',decisions:v.decisions,imports:v.imports||[]});save();location.reload();
   }
  }catch(e){message(e.message,true)}
 };
 c.append(btn('Download backup',()=>download('Review.json',JSON.stringify({...data,format:'GeoKloud review'}))));
 let draw;
 if(!review){
  const style=select('Citation style','style',{APA:'APA 7',Harvard:'Harvard',Vancouver:'Vancouver',IEEE:'IEEE'});
  c.append(hint('Plain-text journal article drafts. Check punctuation, author lists, italics and journal requirements.'));
  const fields={title:'Article title',authors:'Authors · Family, Given separated by semicolons',year:'Year',journal:'Journal',volume:'Volume',issue:'Issue',pages:'Pages or article number',doi:'DOI'};
  let editing=null;
  c.append(el('h3','Add or edit an article'));
  for(const [k,v] of Object.entries(fields))field(v,k);
  function edit(r){
   editing=r;for(const k of Object.keys(fields))$(k).value=r?(k==='authors'?GKRecords.list(r):r[k]):'';
   if(r)$('title').focus();
  }
  c.append(action('Save reference',()=>{
   const item=Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).value.trim()]));
   check(item.title,'Enter a title.');
   item.authors=item.authors.split(';').map(v=>v.trim()).filter(Boolean).map(v=>{const [family,...rest]=v.split(',');return rest.length?{family:family.trim(),given:rest.join(',').trim()}:{name:family}});
   const r=normalise({...editing,...item,key:undefined,url:''});
   check(!r.doi||/^10\.\d{4,9}\/\S+$/.test(r.doi),'Check the DOI format.');
   check(!data.records.some(t=>t!==editing&&t.key===r.key),'Already in the collection.');
   if(editing){
    data.records[data.records.indexOf(editing)]=r;
    if(editing.key!==r.key&&data.decisions[editing.key]){data.decisions[r.key]=data.decisions[editing.key];delete data.decisions[editing.key]}
   }else data.records.push(r);
   save();edit(null);draw();
  },'primary'),btn('Clear form',()=>edit(null)));
  if(project)c.append(action('Copy new references to project',async()=>{
   await projects('edit',id,p=>{check(p,'Project missing.');for(const r of data.records)if(!p.papers.some(t=>t.key===r.key))p.papers.push(r);p.updated=Date.now();return p});
   message('New papers copied to the project. Existing entries preserved.');
  }));
  const filter=field('Filter by title or author','filter','','input',c);
  draw=()=>{
   const records=data.records.filter(r=>(r.title+' '+GKRecords.list(r)).toLowerCase().includes(filter.value.toLowerCase()));
   if(['APA','Harvard'].includes(style.value))records.sort((a,b)=>GKRecords.list(a).localeCompare(GKRecords.list(b))||a.year.localeCompare(b.year));
   const lines=records.map((r,i)=>cite(r,style.value,i));
   o.replaceChildren(el('h2',records.length+' references'));
   if(!records.length){o.append(hint('Add an article or import saved papers.'));return}
   const bar=el('div','','row');
   bar.append(btn('Text',()=>download('References.txt',lines.join('\n\n'))),saveButton('References.txt',()=>new Blob([lines.join('\n\n')])));
   for(const f of ['RIS','BibTeX'])bar.append(btn(f,()=>download(f==='RIS'?'Sources.ris':'Sources.bib',records.map((r,i)=>GKRecords.exportRecord(r,f==='RIS'?'ris':'bib',i)).join('\n\n'))));
   o.append(bar);
   records.forEach((r,i)=>{
    const panel=el('div','','line');
    panel.append(el('p',lines[i]),btn('Edit',()=>edit(r)),action('Copy',()=>navigator.clipboard.writeText(lines[i])),btn('Remove',()=>{
     if(!confirm('Remove the record and its screening decisions from this collection?'))return;
     data.records.splice(data.records.indexOf(r),1);delete data.decisions[r.key];if(editing===r)edit(null);save();draw();
    }));
    if(!r.year||!r.authors.length||!r.journal)panel.append(hint('Check missing author, year or journal.'));
    o.append(panel);
   });
  };
  style.onchange=filter.oninput=draw;
 }else{
  c.append(el('h3','Review protocol'));
  for(const [k,label] of [['protocol','Question and eligibility criteria'],['search','Databases, search strings and dates']]){
   const area=field(label,k,data[k],'textarea');area.rows=4;area.oninput=()=>{data[k]=area.value;save();draw()};
  }
  const pending=new Map();
  window.addEventListener('beforeunload',event=>{if(pending.size){event.preventDefault();event.returnValue=true}});
  const filter=select('Show','stage',{all:'All records',pending:'Awaiting screening',out:'Excluded at screening',full:'Awaiting full text',excluded:'Excluded after full text',included:'Included'});
  c.append(hint('Counts describe unique records in this collection. Track duplicate removals, multiple reports of one study and unavailable texts separately for PRISMA reporting.'));
  const manual=field('Add titles · one per line','titles','','textarea');
  c.append(action('Add titles',()=>{merge(manual.value.split('\n').map(title=>({title})));manual.value=''}));
  draw=()=>{
   const rows=data.records.map(r=>[r,Object.hasOwn(data.decisions,r.key)?data.decisions[r.key]:{stage:'pending'}]);
   const count=k=>rows.filter(([,d])=>d.stage===k).length;
   o.replaceChildren(el('h2',rows.length+' records'),el('p',Array.from(filter.options).slice(1).map(opt=>opt.text+' '+count(opt.value)).join(' · ')));
   const exportRows=[['Review protocol',data.protocol],['Search log',data.search],...(data.imports||[]).map(([when,n,dup])=>['Import '+when,n+' added, '+dup+' possible duplicates skipped']),...rows.map(([r,d])=>[r.title,r.doi,d.stage,d.reason,d.design,d.finding,d.bias,d.reviewer])];
   exportsFor(o,'Review register',['Study','DOI or details','Decision','Exclusion reason','Design and sample','Extracted evidence','Bias assessment','Reviewer'],exportRows);
   for(const [r,d] of rows){
    if(filter.value!=='all'&&filter.value!==d.stage)continue;
    const panel=el('details');panel.append(el('summary',r.title+' · '+d.stage),el('p',r.abstract||'No abstract saved.'));
    if(r.url)panel.append(Lab.link('Open source',r.url));
    const inputs={},prefix='rec'+data.records.indexOf(r),working=pending.get(r.key)||d;
    const state=select('Screening decision',prefix+'stage',Object.fromEntries(Array.from(filter.options).slice(1).map(v=>[v.value,v.text])),panel);state.value=working.stage;
    for(const [k,label] of Object.entries({reviewer:'Reviewer',reason:'Reason for exclusion',design:'Study design and sample',finding:'Findings and page numbers',bias:'Risk of bias and limitations'}))inputs[k]=field(label,prefix+k,working[k]||'',k==='reviewer'?'input':'textarea',panel);
    panel.oninput=()=>{
      pending.set(r.key,{stage:state.value,...Object.fromEntries(Object.entries(inputs).map(([k,f])=>[k,f.value]))});
      message('Unsaved screening edits. Save each decision before exporting.');
    };
    if(pending.has(r.key)){panel.open=true;panel.querySelector('summary').textContent+=' · unsaved'}
    panel.append(action('Save decision',()=>{
     const record=Object.fromEntries(Object.entries(inputs).map(([k,f])=>[k,f.value.trim()]));
     if(['excluded','out'].includes(state.value))check(record.reason,'Give a reason for exclusion.');else record.reason='';
     data.decisions[r.key]={...record,stage:state.value};save();pending.delete(r.key);draw();
    },'primary'));o.append(panel);
   }
  };
  filter.onchange=draw;
 }
 draw();
}
try{
 if(tool==='sample-size')sampleUI();
 else if(['references','review'].includes(tool))library(tool==='review').catch(e=>message(e.message,true));
 else dataUI();
}catch(e){message(e.message,true)}
})();
