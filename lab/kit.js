(()=>{
'use strict';
const $=id=>document.getElementById(id);
function el(tag,value='',cls=''){
 const e=document.createElement(tag);e.textContent=value??'';e.className=cls;return e;
}
function btn(label,fn,cls=''){
 const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;
}
function link(label,url){
 const a=el('a',label);
 try{const u=new URL(url,location.href);if(url&&(u.protocol==='https:'||u.origin===location.origin)){a.href=u.href;a.rel='noopener noreferrer';a.target='_blank'}}catch{}
 return a;
}
function message(s,error=false){const status=$('site-note')||$('status');status.textContent=s;status.className=error?'error':''}
function table(headers,rows){
 const scroll=el('div','','scroll'),t=el('table');scroll.tabIndex=0;
 const head=t.createTHead().insertRow();
 headers.forEach(h=>head.append(el('th',h)));
 const body=t.createTBody();
 for(const row of rows){const tr=body.insertRow();for(const v of row){const td=tr.insertCell();if(v instanceof Node)td.append(v);else td.textContent=v??'—'}}
 scroll.append(t);return scroll;
}
function download(name,data){
 const a=el('a');a.download=name;a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function papers(){return JSON.parse(localStorage.getItem('geokloud.discovery.v1')||'[]')}
function db(){
 return new Promise((ok,no)=>{
  const req=indexedDB.open('geokloud.projects',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('projects',{keyPath:'id'});
  req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error);
 });
}
async function projects(op,id,fn){
 const d=await db();
 try{return await new Promise((ok,no)=>{
  const tr=d.transaction('projects',fn?'readwrite':'readonly'),store=tr.objectStore('projects');
  const req=op==='list'?store.getAll():store.get(id);
  let value;
  req.onsuccess=()=>{
   try{
    value=req.result;
    if(fn){value=fn(value);if(value)store.put(value);else store.delete(id)}
   }catch(e){tr.abort();no(e)}
  };
  tr.oncomplete=()=>ok(value);tr.onabort=()=>no(tr.error||Error('Storage unavailable'));
 })}finally{d.close()}
}
function saveButton(filename,make){
 return btn('Save to project',async()=>{
  try{
   const records=await projects('list');
   const dialog=el('dialog'),list=el('select'),name=el('input'),info=el('p');
   list.setAttribute('aria-label','Project');name.placeholder='New project name';name.setAttribute('aria-label',name.placeholder);name.maxLength=140;
   records.forEach(p=>list.add(new Option(p.name,p.id)));list.add(new Option('New project',''));
   list.onchange=()=>name.hidden=!!list.value;list.onchange();
   dialog.append(el('h2','Save to Research Workspace'),list,name,info,btn('Save',async e=>{
    e.target.disabled=true;
    try{
     if(!list.value&&!name.value.trim())throw Error('Enter a project name.');
     const blob=await make(),id=list.value||crypto.randomUUID();
     await projects('edit',id,p=>{
      if(!p&&list.value)throw Error('This project was removed.');
      const next=p||{id,name:name.value.trim(),notes:'',files:[],papers:[]};
      next.files.push(new File([blob],filename));next.updated=Date.now();return next;
     });
     dialog.close();message('Saved on this device in Research Workspace.');
    }catch(err){info.textContent=err.message;e.target.disabled=false}
   },'primary'),btn('Cancel',()=>dialog.close()));
   dialog.onclose=()=>dialog.remove();$('main').append(dialog);dialog.showModal();
  }catch{message('Browser storage unavailable. Download a copy instead.',true)}
 });
}
function exportsFor(parent,title,headers,rows){
 const bar=el('div','','row');
 const make=ext=>officeFile(ext,headers,rows,title);
 for(const [ext,label] of [['xlsx','Excel'],['docx','Word']])bar.append(btn('Download '+label,()=>download(title+'.'+ext,make(ext))));
 bar.append(saveButton(title+'.xlsx',()=>make('xlsx')));parent.append(bar);
}
function csv(text){
 const rows=[];let row=[],cell='',quoted=false;
 const sep=text.split(/\r?\n/)[0].includes('\t')?'\t':',';
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n';
  if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===sep||c==='\n')){
   row.push(cell.trim());cell='';
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else cell+=c;
 }
 if(quoted)throw Error('Unclosed quote in the data.');
 return rows;
}
let input={};
const hash=location.hash.slice(1);
if(/^gk-brief-[a-f0-9-]{36}$/.test(hash))try{
 const p=JSON.parse(sessionStorage.getItem(hash));
 if(p?.expires>Date.now()&&location.pathname==='/'+p.tool+'/'){
  input=p.input;sessionStorage.removeItem(hash);history.replaceState(null,'',location.pathname);
  $('handoff').hidden=false;$('handoff').textContent='From Copilot · '+input.question;
 }
}catch{}
window.Lab={$,el,btn,link,message,table,download,projects,saveButton,exportsFor,papers,csv,input};
})();