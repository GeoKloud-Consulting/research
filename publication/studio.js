(()=>{
'use strict';
const {$,el,btn,activeId,projects,studyOf,download,saveButton}=Lab;
const templates=[
 ['Abstract','Introduction','Methods','Results','Discussion','Conclusion','References'],
 ['Abstract','Chapter 1 · Introduction','Chapter 2 · Literature review','Chapter 3 · Methodology','Chapter 4 · Results and discussion','Chapter 5 · Conclusions and recommendations','References','Appendices'],
 ['Executive summary','Background and objectives','Approach','Findings','Limitations','Recommendations','References','Appendices']
];
const blank=heading=>({heading,text:'',figures:[]});
let sections=templates[0].map(blank),index=0,format=0,dirty=false,materials=[];
const current=()=>sections[index];
const draft=()=>({type:'GeoKloud publication',title:$('title').value,author:$('author').value,format,sections});
const backup=()=>new Blob([JSON.stringify(draft())],{type:'application/json'});
function tell(text){$('feedback').textContent=text}
function attempt(fn){return async()=>{tell('');try{await fn()}catch(e){tell(e.message||'Unable to read this file.')}}}
function preview(){
 const d=draft(),out=$('preview');
 out.replaceChildren(el('h2',d.title),el('p',d.author,'author'));
 let number=0,empty=0;
 for(const s of sections){
  if(!s.text.trim()&&!s.figures.length){empty++;continue}
  if(s.heading)out.append(el('h3',s.heading));
  out.append(el('p',s.text));
  for(const f of s.figures){
   const box=el('figure'),img=el('img');img.src=f.src;img.alt=f.caption;
   box.append(img,el('figcaption','Figure '+(++number)+'. '+f.caption));out.append(box);
  }
 }
 const words=sections.reduce((n,s)=>n+(s.text.match(/\S+/g)||[]).length,0);
 $('count').textContent=words+' words · '+number+' figures · '+empty+' empty sections omitted';
}
function select(i){
 index=i;
 $('section').replaceChildren(...sections.map((s,j)=>new Option((j+1)+' · '+s.heading,j)));
 $('section').selectedIndex=i;
 $('heading').value=current().heading;$('body').value=current().text;
 $('up').disabled=!i;$('down').disabled=i===sections.length-1;$('remove').disabled=sections.length===1;
 $('figures').replaceChildren();
 current().figures.forEach((f,j)=>{
  const img=el('img'),label=el('label','Caption and source'),field=el('input');
  img.src=f.src;img.alt='Section figure '+(j+1);field.value=f.caption;
  field.oninput=()=>{f.caption=field.value;change()};label.append(field);
  $('figures').append(img,label,btn('Remove figure',()=>{current().figures.splice(j,1);change();select(index)}));
 });
 preview();
}
function change(){dirty=true;$('status').textContent='Unsaved edits';preview()}
$('section').onchange=()=>{tell('');select(+$('section').value)};
$('heading').oninput=e=>{current().heading=e.target.value;$('section').selectedOptions[0].textContent=(index+1)+' · '+current().heading;change()};
$('body').oninput=()=>{current().text=$('body').value;change()};
$('title').oninput=$('author').oninput=change;
$('template').onchange=e=>{
 const next=e.target.selectedIndex;
 if(!confirm('Replace the section outline? All written sections and figures will be kept.')){e.target.selectedIndex=format;return}
 format=next;
 const keep=sections.filter(s=>s.text||s.figures.length);
 sections=templates[format].map(h=>{
  const i=keep.findIndex(s=>s.heading===h);
  return i<0?blank(h):keep.splice(i,1)[0];
 }).concat(keep);
 change();select(0);tell('Review the order of retained sections.');
};
$('add').onclick=()=>{sections.splice(index+1,0,blank('New section'));change();select(index+1);$('heading').select()};
$('remove').onclick=()=>{if(confirm('Remove this section and its contents?')){sections.splice(index,1);change();select(Math.min(index,sections.length-1))}};
for(const [id,move] of [['up',-1],['down',1]])$(id).onclick=()=>{
 const next=index+move;[sections[index],sections[next]]=[sections[next],sections[index]];change();select(next);
};
async function picture(src,caption){
 const image=new Image();image.src=src;await image.decode();
 const width=image.naturalWidth,height=image.naturalHeight;
 if(width*height>50000000)throw Error('Use a figure under 50 megapixels.');
 return {src,caption,width,height};
}
async function addFigure(file,target){
 if(file.size>15000000)throw Error('Choose a PNG or JPEG under 15 MB.');
 const data=await file.arrayBuffer(),bytes=new Uint8Array(data);
 const mime=bytes[0]===137?'image/png':'image/jpeg';
 const src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(new Blob([data],{type:mime}))});
 const fig=await picture(src,'');
 if(!sections.includes(target))return;
 target.figures.push(fig);change();select(sections.indexOf(target));tell('Add a caption and source below the image.');
}
$('image').onchange=attempt(async()=>{const file=$('image').files[0];$('image').value='';if(file)await addFigure(file,current())});
async function restore(file){
 if(!file)return;
 const d=JSON.parse(await file.text());
 if(d?.type!=='GeoKloud publication'||!Number.isInteger(d.format)||!templates[d.format]||!Array.isArray(d.sections)||!d.sections.length)throw Error('Choose a GeoKloud publication draft.');
 const restored=[];
 for(const s of d.sections){
  const entry=blank(String(s.heading));entry.text=String(s.text);
  for(const f of s.figures){
   if(typeof f.src!=='string'||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(f.src))throw Error('Invalid embedded figure.');
   entry.figures.push(await picture(f.src,String(f.caption)));
  }
  restored.push(entry);
 }
 if(dirty&&!confirm('Discard unsaved edits and open this draft?'))return;
 sections=restored;format=d.format;$('template').selectedIndex=format;
 $('title').value=d.title;$('author').value=d.author;dirty=false;select(0);$('status').textContent='Draft opened.';
}
$('open').onclick=()=>$('restore').click();
$('restore').onchange=attempt(async()=>{const f=$('restore').files[0];$('restore').value='';await restore(f)});
$('backup').onclick=()=>{download('Publication.draft.json',backup());$('status').textContent='Draft download requested. Check the file before leaving.'};
$('actions').append(saveButton(()=>($('title').value.trim()||'Publication').slice(0,90).replace(/[^\p{L}\p{N} ._-]/gu,'_')+'.draft.json',backup));
window.addEventListener('projectchange',()=>{dirty=false});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
function ready(){
 if(!$('title').value.trim()||!sections.some(s=>s.text.trim()||s.figures.length)){$('status').textContent='Add a title and content before exporting.';return false}
 if(sections.some(s=>s.figures.some(f=>!f.caption.trim()))){$('status').textContent='Add a caption and source for each figure.';return false}
 return true;
}
$('word').onclick=()=>{if(ready())try{download('Publication.docx',publicationWord(draft()))}catch(e){$('status').textContent=e.message}};
$('print').onclick=()=>{if(ready())window.print()};
function reference(r){
 const authors=(r.authors||[]).map(a=>a.name||[a.family,a.given].filter(Boolean).join(', ')).join(', ');
 return [authors,r.year&&'('+r.year+')',r.title,r.journal,r.volume,r.issue&&'('+r.issue+')',r.pages,r.doi?'https://doi.org/'+r.doi:r.url].filter(Boolean).join(' · ');
}
async function sources(){
 const id=activeId(),p=id&&await projects('read',id);
 materials=[];$('source').replaceChildren();
 const add=(label,fn)=>{materials.push(fn);$('source').add(new Option(label,materials.length-1))};
 if(p){
  const study=studyOf(p);
  const details=[study.question,study.area,study.period].filter(Boolean).join('\n');
  if(details)add('Research question and scope',()=>details);
  if(p.papers.length)add('Reference list · '+p.papers.length,()=>p.papers.map((r,i)=>'['+(i+1)+'] '+reference(r)).join('\n'));
  p.papers.forEach((r,i)=>{
   add('Cite ['+(i+1)+'] '+r.title,()=>'['+(i+1)+']');
   if(r.notes.some(Boolean))add('Reading notes · '+r.title,()=>r.notes.filter(Boolean).join('\n')+' ['+(i+1)+']');
  });
  p.files.forEach((f,i)=>{
   const label=(i+1)+' · '+f.name;
   if(/\.draft\.json$/i.test(f.name))add('Open draft · '+label,()=>restore(f));
   else if(/\.(png|jpe?g)$/i.test(f.name))add('Figure · '+label,target=>addFigure(f,target));
   else if(/\.txt$/i.test(f.name))add(label,()=>f.text());
   else if(/\.xlsx$/i.test(f.name))add('Statistical findings · '+label,async()=>{
    const rows=await readXlsxFile(f);
    const result=rows.find(row=>row[0]==='Interpretation for review');
    if(!result)throw Error('Choose a Statistical Analysis Studio workbook with an interpretation.');
    return [rows.find(row=>row[0]==='Method')?.[1],result[1],...rows.filter(row=>row[0]==='Review').map(row=>row[1])].filter(Boolean).join('\n');
   });
  });
 }
 $('materials').hidden=!materials.length;
 $('source-note').textContent=p?'From '+p.name+'. Use TXT briefs, saved papers, statistical workbooks, saved drafts or PNG and JPEG figures.':'Open a project to reuse its research materials. You can also write directly.';
}
$('source').onchange=()=>{
 const choice=$('source').selectedOptions[0]?.text||'';
 $('insert').textContent=choice.startsWith('Open draft')?'Open saved draft':'Insert into this section';
};
$('insert').onclick=attempt(async()=>{
 const target=current(),choice=$('source').selectedOptions[0].text;
 const text=await materials[+$('source').value](target);
 if(!text||!sections.includes(target))return;
 if(choice.startsWith('Cite ')&&target===current()){
  const field=$('body');field.setRangeText(text,field.selectionStart,field.selectionEnd,'end');target.text=field.value;
 }else target.text+=(target.text?'\n\n':'')+text;
 change();select(sections.indexOf(target));tell('Added to '+target.heading+'. Review the wording and reference numbers.');
});
function refresh(){sources().then($('source').onchange).catch(()=>tell('Project storage unavailable. You can still write and download a document.'))}
window.addEventListener('projectchange',refresh);select(0);refresh();
})();
