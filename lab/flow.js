(()=>{
'use strict';
const {$,el,btn,projects,steps,activeId,activate,completed,studyOf,papers}=Lab;
const tool=location.pathname.split('/')[1];
const strip=el('aside','','project-strip'),bar=el('div','','wrap'),note=el('span');
strip.setAttribute('aria-label','Active research project');note.setAttribute('role','status');
strip.hidden=true;strip.append(bar);$('main').before(strip);
function anchor(label,path){const a=el('a',label);a.href='/'+path+'/';return a}
function plannerStudy(){return studyOf({study:Object.fromEntries(new FormData($('planner-form')))})}
if(tool==='planner'){
 const button=Lab.saveButton('Research brief.txt',()=>new Blob([window.GKPlanner.text()],{type:'text/plain'}),plannerStudy);
 button.className='secondary';
 $('plan-download').after(button);
}
let version=0;
async function show(){
 const token=++version,id=activeId();
 strip.hidden=true;
 if(!id)return;
 const p=await projects('read',id);
 if(token!==version||id!==activeId())return;
 if(!p){activate(null);return}
 const s=studyOf(p),topic=s.focus||p.name,done=completed(p);
 const pos=steps.findIndex(([k])=>k===tool);
 const next=steps.slice(pos+1).concat(steps.slice(0,Math.max(0,pos))).find(([k])=>!done.includes(k));
 bar.replaceChildren(anchor('Project · '+p.name,'workspace'),el('span',done.length+'/'+steps.length+' steps'));
 strip.hidden=false;
 function action(label,fn){
  const b=btn(label,async()=>{
   b.disabled=true;note.textContent='';
   try{
    if(activeId()!==id)throw Error('Reopen the project to continue.');
    const result=await fn();note.textContent=result||'';
   }catch(e){note.textContent=e.message||'Could not read local data.'}
   finally{b.disabled=false}
  });bar.append(b);
 }
 function apply(entries){
  const changes=Object.entries(entries).filter(([key,v])=>$(key)&&v&&$(key).value!==v);
  if(!changes.length)return 'These details are already in place.';
  if(changes.some(([key])=>$(key).value.trim())&&!confirm('Replace the corresponding entries on this page with project details?'))return;
  for(const [key,v] of changes){
   const f=$(key);f.value=String(v).slice(0,f.maxLength>0?f.maxLength:300000);
   for(const ev of ['input','change'])f.dispatchEvent(new Event(ev,{bubbles:true}));
  }
  return 'Project details applied. Review before continuing.';
 }
 const data={
  planner:{'research-focus':topic,question:s.question,'study-area':s.area,'study-period':s.period,'plan-box':s.bbox,deliverable:s.deliverable},
  copilot:{focus:topic,question:s.question,area:s.area,period:s.period,extent:s.bbox,deliverable:s.deliverable},
  discovery:{topic:[topic,s.area].filter(Boolean).join(' ')},journals:{query:topic},
  questionnaire:{title:topic},map:{'map-title':[topic,s.area].filter(Boolean).join(' · ')},
  scripts:{box:s.bbox},imagery:{bbox:s.bbox},environment:{bbox:s.bbox}
 }[tool];
 if(data&&Object.values(data).some(Boolean))action('Use project details',()=>apply(data));
 async function update(fn){
  await projects('edit',id,old=>{
   if(!old)throw Error('Project removed.');
   fn(old);old.updated=Date.now();return old;
  });
  await show();
 }
 function save(label,name,make){
  action(label,async()=>{
   const file=make();if(!file)throw Error('Prepare the result first.');
   await update(old=>old.files.push(new File([file],name,{type:file.type||'text/plain'})));
   return 'Saved a copy in '+p.name+'.';
  });
 }
 if(tool==='planner')action('Save brief to project',async()=>{
  if($('plan-result').hidden)throw Error('Build the research brief first.');
  const study=plannerStudy();
  const file=new File([window.GKPlanner.text()],'Research brief.txt',{type:'text/plain'});
  if(!confirm('Save a copy of this brief and update the study details in '+p.name+'?'))return;
  await update(old=>{
   if(old.updated!==p.updated)throw Error('Project changed. Reload before updating the study details.');
   old.study=study;old.files.push(file);
  });
  return 'Brief and study details saved.';
 });
 if(tool==='discovery')action('Copy matrix to project',async()=>{
  const rows=papers();
  if(!rows.length)throw Error('Save publications to the review matrix first.');
  if(!confirm('Copy the current matrix ('+rows.length+' papers) to '+p.name+'? Matching papers will receive the current matrix notes.'))return;
  await update(old=>{
   const all=new Map(old.papers.map(r=>[r.key||r.title,r]));
   for(const r of rows)all.set(r.key||r.title,r);
   old.papers=[...all.values()];
  });
  return 'Matrix copied to the project.';
 });
 if(tool==='gaps'&&p.papers.length)action('Use project papers',()=>{
  window.dispatchEvent(new CustomEvent('projectpapers',{detail:p.papers}));
  return 'Using '+p.papers.length+' project papers plus any pasted studies.';
 });
 if(tool==='integrity'){
  if(p.papers.length)action('Use project references',()=>apply({refs:p.papers.map((r,i)=>'['+(i+1)+'] '+[r.title,r.year,r.url].filter(Boolean).join(' ')).join('\n')}));
  save('Save similarity report','Similarity report.html',()=>window.GKProjectReport?.());
 }
 if(tool==='doi'){
  const items=p.papers.filter(r=>r.doi);
  if(items.length){
   const select=el('select');select.setAttribute('aria-label','Project publication');
   items.forEach(r=>select.add(new Option(r.title)));bar.append(select);
   action('Use publication',()=>{const r=items[select.selectedIndex];return apply({doi:r.doi,'expected-title':r.title,'expected-year':String(r.year||'')})});
  }
 }
 if(tool==='scripts')action('Save script',async()=>{
  if($('code-save').disabled)throw Error('Prepare a valid script first.');
  const file=new File([$('code').textContent],'Geospatial script.'+($('target').value==='gee'?'js':'py'),{type:'text/plain'});
  await update(old=>old.files.push(file));return 'Saved a copy in '+p.name+'.';
 });
 if(tool==='map')action('Save map figure',async()=>{
  const figure=await window.GKMapFigure();
  await update(old=>old.files.push(new File([figure],'Map figure.png',{type:'image/png'})));
  return 'PNG saved. Open Publication Studio to add a caption and source.';
 });
 if(tool==='map')save('Save editable map','GeoKloud-map.project.json',()=>window.GKProjectMap?.());
 const inputs={
  cleaning:[['upload',/\.(csv|xlsx)$/i,'table']],advanced:[['upload',/\.(csv|xlsx)$/i,'table']],statistics:[['upload',/\.(csv|xlsx)$/i,'table']],
  environment:[['site-file',/\.csv$/i,'observations']],
  map:[['project-file',/\.project\.json$/i,'editable map'],['map-vector',/\.(geojson|csv|gpkg|zip|kml)$/i,'layer'],['map-raster',/\.(tiff?|png|jpe?g)$/i,'image']],
  integrity:[['manuscript',/\.(pdf|docx)$/i,'manuscript'],['sim-files',/\.(pdf|docx|txt)$/i,'comparison']]
 }[tool]||[];
 for(const [field,re,label] of inputs){
  const files=p.files.filter(f=>re.test(f.name)).reverse();if(!files.length)continue;
  const select=el('select');select.setAttribute('aria-label','Project '+label);
  files.forEach((f,i)=>select.add(new Option(f.name+' · '+(files.length-i))));
  bar.append(select);
  action('Load '+label,()=>{
   const f=files[select.selectedIndex],input=$(field);
   if(!confirm('Load '+f.name+' as '+label+'? This can replace current work in this tool.'))return;
   const transfer=new DataTransfer();transfer.items.add(f);input.files=transfer.files;
   for(let n=input.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;
   input.dispatchEvent(new Event('change',{bubbles:true}));
   if(!input.hidden)input.scrollIntoView({block:'center'});
   return 'Selected '+f.name+'. Review the tool below.';
  });
 }
 if(next)bar.append(anchor('Next · '+next[1]+' →',next[0]));
 if(steps.some(([key])=>key===tool)){
  const finished=done.includes(tool);
  action(finished?'Reopen step':'Mark step complete',async()=>{
   await update(old=>{
    const other=completed(old).filter(k=>k!==tool);
    old.done=finished?other:[...other,tool];
   });
   return finished?'Step reopened.':'Step marked complete.';
  });
 }
 action('Leave project',()=>{
  if(!confirm('Leave the active project and reload this tool? Unsaved inputs on this page will be cleared.'))return;
  activate(null);location.reload();
 });
 note.textContent='';bar.append(note);
}
const refresh=()=>show().catch(()=>{strip.hidden=true});
window.addEventListener('projectchange',refresh);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
})();
