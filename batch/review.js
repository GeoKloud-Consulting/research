(()=>{
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,t='')=>{const e=document.createElement(tag);e.textContent=t;return e};
let worker,version=0;
function clear(){
 version++;worker?.terminate();worker=null;
 $('report').replaceChildren();$('output').hidden=true;$('status').textContent='';$('start').disabled=false;
}
function mode(){
 const single=$('mode').value==='reference';
 $('draft-field').hidden=!single;$('draft').required=single;
 $('file-label').textContent=single?'Reference files':'Student submissions';
}
$('compare').onchange=()=>{clear();mode()};
$('compare').onreset=()=>{clear();queueMicrotask(mode)};
mode();
async function read(file){
 if(!file||file.size>20971520)throw Error('Choose a readable file under 20 MB.');
 if(/\.txt$/i.test(file.name))return {name:file.name,text:await file.text()};
 const doc=await GKManuscript.extract(file,()=>{});
 return {name:file.name,text:doc.text,incomplete:doc.incomplete};
}
function render({mode,docs,rows,templateUsed}){
 const report=$('report');
 const id=d=>'D'+(d.id+1);
 const label=d=>id(d)+' · '+d.name;
 const rate=(n,d)=>n===d?'all eligible words':(100*n/d>=99.95?'>99.9%':100*n/d<.05?'<0.1%':(100*n/d).toFixed(1)+'%');
 const stat=(n,d)=>n+' / '+d.available+' words'+(n?' ('+rate(n,d.available)+')':'');
 report.append(node('h2','GeoKloud · Submission comparison'),node('p',new Date().toUTCString()+' · '+mode),
 node('p','Documents · '+docs.length+' | Pairs reviewed · '+rows.length+' | Pairs with shared passages · '+rows.filter(r=>r.x>0).length),
 node('p','Only the selected files were checked. Each direction counts distinct word positions in exact runs of 10 or more words, ignoring case and punctuation. Quotations and references may match. Edited passages may be missed. Review the source context before drawing conclusions.'),
 node('p',templateUsed?'Six-word template runs excluded from coverage.':'No template excluded.'),
 node('p','Complete equality compares all extracted text before exclusions, preserving case and punctuation and normalising spacing and Unicode. Similarity cannot determine authorship, copying direction or misconduct.'));
 const roster=node('details');roster.append(node('summary','Documents and exclusions'));
 for(const d of docs)roster.append(node('p',label(d)+' · '+d.available+' eligible words · '+d.removed+' excluded'+(d.partial?' · Warning: some pages unreadable':'')+(!d.eligible?' · No usable ten-word windows':'')));
 report.append(roster);
 if(docs.some(d=>d.partial))report.append(node('strong','Some pages had no readable text. Check the document list.'));
 for(const p of rows){
  const a=docs[p.a],b=docs[p.b];
  const row=node('details');
  const title=!p.usable?'Insufficient eligible text':p.identical?'100% textual similarity · identical extracted documents':!p.x?'No exact passage found':id(a)+' '+stat(p.x,a)+' · '+id(b)+' '+stat(p.y,b);
  row.append(node('summary',id(a)+' ↔ '+id(b)+' · '+title),node('p',label(a)+' ↔ '+label(b)));
  if(p.usable)row.append(node('p','Coverage after exclusions · '+id(a)+' '+stat(p.x,a)+' · '+id(b)+' '+stat(p.y,b)));
  if(p.examples.length)row.append(node('p','Selected matching excerpts · positions in extracted text'));
  for(const pair of p.examples){
   const grid=node('div');grid.className='columns';
   pair.forEach((part,i)=>{
    const card=node('div'),line=node('p');
    line.append(part.before,node('mark',part.quote),part.after);
    card.append(node('strong',id(i?b:a)+' · Word '+part.word),line);grid.append(card);
   });
   row.append(grid);
  }
  report.append(row);
 }
 $('output').hidden=false;
}
$('compare').onsubmit=async e=>{
 e.preventDefault();clear();const ticket=version,referenceMode=$('mode').value==='reference';
 const files=[...$('files').files];if(referenceMode)files.unshift($('draft').files[0]);
 const fail=msg=>{if(ticket===version){clear();$('status').textContent=msg}};
 $('start').disabled=true;
 try{
  if(files.length<2||files.length>40)throw Error('Select 2–40 documents in total.');
  const templateFile=$('template').files[0],template=templateFile?await read(templateFile):null;
  if(template&&(!template.text.trim()||template.incomplete))throw Error('The template could not be read completely.');
  const data=[];let size=template?.text.length||0;
  for(const file of files){
   if(ticket!==version)return;
   $('status').textContent='Reading document '+(data.length+1)+' of '+files.length+'…';
   const doc=await read(file);size+=doc.text.length;
   if(size>3000000)throw Error('Reduce the batch to 3 million extracted characters.');
   data.push(doc);
  }
  if(ticket!==version)return;
  $('status').textContent='Comparing passages locally…';
  worker=new Worker('engine.js');
  worker.onerror=()=>fail('Comparison failed. Try fewer or shorter files.');
  worker.onmessage=({data})=>{
   if(ticket!==version)return;
   if(data.error)return fail(data.error);
   worker.terminate();worker=null;
   render(data.result);$('start').disabled=false;$('status').textContent='Review ready. Expand a pair to inspect its evidence.';
  };
  worker.postMessage({files:data,template:template?.text||'',referenceMode});
 }catch(err){fail(err.message)}
};
$('save').onclick=()=>{
 const copy=$('report').cloneNode(true);
 copy.querySelectorAll('details').forEach(d=>d.open=true);
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GeoKloud comparison</title><style>body{font:16px/1.6 system-ui;color:#102a45;max-width:1080px;margin:auto;padding:3%}'+document.querySelector('style').textContent+'</style></head><body><main>'+copy.outerHTML+'</main></body></html>';
 const a=node('a');a.download='GeoKloud-comparison.html';a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
})();