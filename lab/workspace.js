(()=>{
const {$,el,btn,link,download,projects,message,papers,input}=Lab;
let current,dirty=false;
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
 $('heading').textContent=p?'Project details':'Start a project';
 $('name').value=current.name;$('notes').value=current.notes;$('files').value='';
 $('delete').hidden=!p;$('backup').hidden=!p;
 message('');draw();
}
async function refresh(){
 const all=await projects('list');
 $('list').replaceChildren(...all.sort((a,b)=>b.updated-a.updated).map(p=>{
  const row=el('div','','line');row.append(btn(p.name,async()=>{const latest=await projects('read',p.id);openProject(latest)}),el('p',p.files.length+' files · '+p.papers.length+' papers','hint'));return row;
 }));
}
$('new').onclick=()=>openProject();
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
   return {...current,id,name,notes:$('notes').value,updated:Date.now()};
  });
  dirty=false;openProject(stored);await refresh();message('Project saved in this browser.');
 }catch(e){message(e.message,true)}
};
$('delete').onclick=async()=>{
 if(!confirm('Delete this project and all its local attachments?'))return;
 try{await projects('edit',current.id,()=>null);dirty=false;openProject();await refresh()}catch(e){message(e.message,true)}
};
$('backup').onclick=async()=>{
 if(dirty)return message('Save your changes first.',true);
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
  await projects('edit',id,()=>({id,name:p.name+' (restored)',notes:String(p.notes||''),files,papers:p.papers,updated:Date.now()}));await refresh();message('Restored as a separate project.');
 }catch{message('Check the backup file and available browser storage.',true)}
 e.target.value='';
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
openProject();
if(input.question){$('name').value=input.focus||input.question.slice(0,140);$('notes').value=input.question;dirty=true}
refresh().catch(()=>message('Allow browser storage to save projects.',true));
})();