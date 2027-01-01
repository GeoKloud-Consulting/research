(()=>{
const {$,btn,el,message,download,saveButton,input}=Lab;
let rows=[],editing=-1;
const examples={
 farm:['Agriculture and irrigation',['crop','Main crop','text'],['area_ha','Cultivated area in hectares','decimal'],['water_source','Which water sources do you use?','select_multiple','Rainfall\nRiver\nBorehole\nOther']],
 community:['Community services',['ward','Ward or district','text'],['travel_time','Minutes to the nearest clinic','integer'],['access','How accessible is the clinic?','select_one','Easy\nDifficult\nVery difficult']],
 training:['Programme evaluation',['programme','Programme name','text'],['rating','How useful was the training?','select_one','Very useful\nUseful\nUnsure\nOf little use'],['feedback','What could we improve?','text']]
};
$('title').value=input.focus||'';
function reset(){editing=-1;$('builder').reset();$('cancel').hidden=true;$('submit').textContent=$('mode').textContent='Add question';toggle()}
function toggle(){$('options').hidden=!$('type').value.startsWith('select');$('required-wrap').hidden=$('type').value==='note'}
$('type').onchange=toggle;
$('apply').onclick=()=>{
 if(rows.length&&!confirm('Replace this questionnaire? Download the current draft first.'))return;
 const [title,...entries]=examples[$('template').value]||[''];
 $('title').value=title;rows=entries.map(([variable,label,type,choices=''])=>({variable,label,type,choices:choices.split('\n').filter(Boolean),required:false}));
 reset();draw();
};
function make(){
 const title=$('title').value.trim();
 if(!title||!rows.length||editing!==-1)throw Error('Add a title and questions and finish any open edit first.');
 const survey=[],choices=[];
 for(const q of rows){
  const list='list_'+q.variable;
  survey.push([q.type+(q.choices.length?' '+list:''),q.variable,q.label,q.required?'yes':'']);
  q.choices.forEach((c,i)=>choices.push([list,'option_'+(i+1),c]));
 }
 const extra=choices.length?[['choices',['list_name','name','label'],choices]]:[];
 const id='gk_'+title.toLowerCase().replace(/[^a-z0-9]+/g,'_').slice(0,45);
 extra.push(['settings',['form_title','form_id'],[[title,id]]]);
 return officeFile('xlsx',['type','name','label','required'],survey,'survey',extra);
}
$('builder').onsubmit=e=>{
 e.preventDefault();
 try{
  const q={label:$('label').value.trim(),variable:$('variable').value.trim(),type:$('type').value,required:!$('required-wrap').hidden&&$('required').checked,choices:[]};
  if(!q.label||/^(instanceid|meta|start|end|today|deviceid|username|data)$/i.test(q.variable))throw Error('Enter a question and use a non-reserved variable name.');
  if(rows.some((row,i)=>i!==editing&&row.variable.toLowerCase()===q.variable.toLowerCase()))throw Error('Choose a unique variable name.');
  if(!$('options').hidden){
   q.choices=$('choices').value.split('\n').map(x=>x.trim()).filter(Boolean);
   if(q.choices.length<2||new Set(q.choices.map(x=>x.toLowerCase())).size!==q.choices.length)throw Error('Enter two or more distinct choices.');
  }
  if(editing<0)rows.push(q);else rows[editing]=q;
  reset();draw();
 }catch(e){message(e.message,true)}
};
$('cancel').onclick=()=>{reset();draw()};
function draw(){
 message(rows.length+' questions · Preview only');
 $('preview').replaceChildren();
 rows.forEach((q,i)=>{
  const card=el('div','','paper');card.append(el('small',q.variable+' · '+q.type),el('h3',(i+1)+'. '+q.label+(q.required?' *':'')));
  if(q.choices.length)for(const c of q.choices){
   const l=el('label'),x=el('input');x.type=q.type==='select_one'?'radio':'checkbox';x.name='p'+i;l.append(x,c);card.append(l);
  }else if(q.type!=='note'){
   const x=el('input');x.disabled=true;x.type=q.type==='date'?'date':'text';x.placeholder=q.type==='geopoint'?'GPS captured in field app':q.type;card.append(x);
  }
  const bar=el('div','','row');
  const move=n=>{rows.splice(i,1);rows.splice(i+n,0,q);draw()};
  if(editing===-1){
   bar.append(btn('Edit',()=>{editing=i;for(const k of ['variable','label','type'])$(k).value=q[k];$('choices').value=q.choices.join('\n');$('required').checked=q.required;$('cancel').hidden=false;$('mode').textContent='Edit question '+(i+1);$('submit').textContent='Save changes';toggle();draw();$('label').focus()}));
   if(i)bar.append(btn('Move up',()=>move(-1)));
   if(i<rows.length-1)bar.append(btn('Move down',()=>move(1)));
   bar.append(btn('Remove',()=>{if(confirm('Remove this question?')){rows.splice(i,1);draw()}}));
  }
  card.append(bar);$('preview').append(card);
 });
 $('exports').hidden=!rows.length||editing!==-1;
}
const bar=el('div','','row');
bar.append(btn('Download XLSForm',()=>{try{download('GeoKloud-survey.xlsx',make())}catch(e){message(e.message,true)}},'primary'),saveButton('GeoKloud-survey.xlsx',make));
$('exports').append(bar,el('p','Import the workbook into KoboToolbox and test the form before deploying.','hint'));draw();
})();