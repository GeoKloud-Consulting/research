(()=>{
const {activeId,activate,steps,fields,studyOf,completed,$,el,btn,link,download,projects,message,papers,input}=Lab;
let current,dirty=false;
function workflow(){
 const route=$('route');route.replaceChildren();route.hidden=!current.id;
 if(!current.id)return;
 const done=completed(current),next=steps.find(([key])=>!done.includes(key));
 const resume=el('a',next?'Next suggested step · '+next[1]+' →':'Browse all tools →');
 resume.href=next?'/'+next[0]+'/':'/tools/';
 const meter=el('progress');meter.max=steps.length;meter.value=done.length;meter.setAttribute('aria-label','Steps marked complete');
 route.append(el('h3','Project progress'),el('p',done.length+' of '+steps.length+' marked complete'),meter,resume,
 el('p','Tick finished steps and save. Open any tool in any order.','hint'));
 for(const [key,label] of steps){
  const row=el('div','','task-row'),box=el('input'),a=el('a',label+' →');
  box.type='checkbox';box.checked=done.includes(key);box.setAttribute('aria-label','Completed · '+label);
  box.onchange=()=>{current.done=box.checked?[...done,key]:done.filter(k=>k!==key);dirty=true;workflow();route.querySelectorAll('input')[steps.findIndex(([k])=>k===key)].focus()};
  a.href='/'+key+'/';row.append(box,a);route.append(row);
 }
 route.append(btn('Save progress',()=>$('edit').requestSubmit()));
 const helper=el('a','Open Copilot →');helper.href='/copilot/';route.append(helper);
}
$('route').onclick=e=>{if(dirty&&e.target.closest('a')){e.preventDefault();message('Save changes before opening another tool.',true);$('status').scrollIntoView({block:'center'})}};
function draw(){
 for(const field of ['files','papers']){
  const parent=$(field==='files'?'attachments':'papers');parent.replaceChildren();
  current[field].forEach((item,i)=>{
   const row=el('div','','line');
   row.append(field==='files'?btn(item.name+' ↓',()=>download(item.name,item)):link(item.title,item.url));
   if(item.notes?.some(Boolean))row.append(el('p',item.notes.filter(Boolean).join(' · '),'hint'));
   row.append(btn('Remove',()=>{current[field].splice(i,1);dirty=true;draw()}));parent.append(row);
  });
 }
}
function openProject(p){
 if(dirty&&!confirm('Discard unsaved changes?'))return;
 current=p?structuredClone(p):{name:'',notes:'',files:[],papers:[]};dirty=false;
 activate(current.id);
 for(const [key,value] of Object.entries(studyOf(current)))$(key).value=value;
 workflow();
 $('heading').textContent=p?'Active project':'Start a project';
 $('name').value=current.name;$('notes').value=current.notes;$('files').value='';
 $('delete').hidden=!p;$('backup').hidden=!p;
 message('');draw();
}
async function refresh(){
 const all=await projects('list');
 $('list').replaceChildren(...all.sort((a,b)=>b.updated-a.updated).map(p=>{
  const row=el('div','',p.id===current.id?'line selected-project':'line');row.append(btn(p.name,async()=>{const latest=await projects('read',p.id);openProject(latest);await refresh()}),el('p',p.files.length+' files · '+p.papers.length+' papers','hint'));return row;
 }));
}
$('new').onclick=()=>{openProject();refresh();$('name').focus()};
$('edit').oninput=()=>dirty=true;
$('files').onchange=e=>{current.files.push(...e.target.files);e.target.value='';draw()};
$('import').onclick=()=>{
 try{
  let n=0;
  for(const p of papers())if(!current.papers.some(x=>x.key===p.key)){current.papers.push(p);n++}
  if(n)dirty=true;draw();message(n+' papers added. Save to keep changes.');
 }catch{message('Could not access this browser’s matrix.',true)}
};
$('edit').onsubmit=async e=>{
 e.preventDefault();
 try{
  const name=$('name').value.trim();if(!name)throw Error('Enter a project name.');
  const id=current.id||crypto.randomUUID();
  const stored=await projects('edit',id,old=>{
   if(old?.updated!==current.updated)throw Error('Project changed elsewhere. Reload it before editing.');
   return {...current,id,name,study:Object.fromEntries(fields.map(k=>[k,$(k).value.trim()])),notes:$('notes').value,updated:Date.now()};
  });
  dirty=false;openProject(stored);await refresh();message('Project saved in this browser.');
 }catch(e){message(e.message,true)}
};
$('delete').onclick=async()=>{
 if(!confirm('Delete this project and all its local attachments?'))return;
 try{await projects('edit',current.id,p=>{if(p?.updated!==current.updated)throw Error('Reload the changed project before deleting.');return null});dirty=false;openProject();await refresh()}catch(e){message(e.message,true)}
};
$('backup').onclick=async()=>{
 if(dirty)return message('Save your changes first.',true);
 const latest=await projects('read',current.id);
 if(latest?.updated!==current.updated)return message('Reopen the updated project before downloading a backup.',true);
 try{
  const files=[];
  for(const f of current.files)files.push({name:f.name,data:await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(f)})});
  download(current.name+'.json',JSON.stringify({...current,format:'GeoKloud project',files}));
 }catch{message('Backup failed. Download individual attachments.',true)}
};
$('restore').onchange=async e=>{
 try{
  const p=JSON.parse(await e.target.files[0].text());
  if(p.format!=='GeoKloud project'||typeof p.name!=='string'||!p.papers.every(r=>typeof r.title==='string'&&Array.isArray(r.notes)))throw Error();
  const files=p.files.map(f=>new File([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))],f.name));
  const id=crypto.randomUUID();
  await projects('edit',id,()=>({id,study:studyOf(p),done:completed(p),name:p.name+' (restored)',notes:String(p.notes||''),files,papers:p.papers,updated:Date.now()}));await refresh();message('Restored as a separate project.');
 }catch{message('Check the backup file and available browser storage.',true)}
 e.target.value='';
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
async function start(){
 const id=activeId();
 try{
  openProject(id&&!input.question?await projects('read',id):null);
  if(input.question){
   $('name').value=input.focus||input.question.slice(0,140);
   for(const key of fields)$(key).value=input[key]||'';
   dirty=true;
  }
  await refresh();
 }catch{if(!current)openProject();message('Allow browser storage to save projects.',true)}
}
start();
window.addEventListener('pageshow',e=>{if(e.persisted&&!dirty)start()});
})();
