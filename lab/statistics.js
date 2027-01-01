(()=>{
const {$,el,btn,message,table,download,exportsFor,csv}=Lab;
let headers=[],rows=[],version=0;
const method=()=>$('method').value;
function clear(){message('');$('results').replaceChildren()}
function setup(){
 clear();
 const m=method(),multi=['pca','alpha'].includes(m);
 $('multi').hidden=!multi;$('x-wrap').hidden=multi;$('y-wrap').hidden=multi||m==='describe';
 $('x-label').textContent=({describe:'Variable',anova:'Grouping variable',welch:'Grouping variable',chi:'First category',paired:'First measurement',trend:'Numeric time (e.g. year)'})[m]||'Predictor or first variable';
 $('guide').hidden=false;
 $('y-label').textContent=({paired:'Second measurement',chi:'Second category',welch:'Numeric outcome',anova:'Numeric outcome',trend:'Measurement',cor:'Second measurement'})[m]||'Numeric outcome';
 $('guide').textContent=Stats.guides[m];
}
function selected(){
 return !$('multi').hidden?[...$('items').querySelectorAll(':checked')].map(b=>+b.value):[$('x'),...($('y-wrap').hidden?[]:[$('y')])].map(x=>+x.value);
}
const goal=$('goal'),design=$('design');
for(const [key,[text]] of Object.entries(Stats.goals))goal.add(new Option(text,key));
function resetGuide(){
 const choices=Stats.designs[goal.value];
 design.replaceChildren(new Option('Choose a design',''));
 for(const [key,[text]] of Object.entries(choices||{}))design.add(new Option(text,key));
 $('design-wrap').hidden=!choices;
 advise();
}
function advise(){
 const guided=!!goal.value;
 $('manual').hidden=guided;$('recommendation').hidden=!guided;
 $('run').disabled=false;$('variables').hidden=false;
 if(!guided){setup();return}
 const r=Stats.suggest(goal.value,design.value,rows,[+$('x').value,+$('y').value]);
 const group=design.value==='independent';
 $('method').value=r.method||(group?'welch':'describe');setup();
 $('variables').hidden=!r.method&&!group;
 $('run').disabled=!r.method;
 $('suggested').textContent=r.method?'Suggested · '+$('method').selectedOptions[0].textContent:'Review the design';
 $('why').textContent=r.reason;
 $('guide').hidden=!r.method;
}
goal.onchange=resetGuide;design.onchange=advise;
$('x').onchange=$('y').onchange=()=>{if(goal.value)advise()};
function read(matrix,source){
 if(!matrix.length||matrix.length<3||matrix.length>50001)throw Error('Supply headers and between 2 and 50,000 rows.');
 const h=matrix[0].map(v=>String(v??'').trim());
 if(h.length>200||h.some(v=>!v)||new Set(h).size!==h.length)throw Error('Use up to 200 distinct, non-empty headers.');
 if(matrix.some(row=>row.length!==h.length))throw Error('Each row must have the same number of fields as the header.');
 headers=h;rows=matrix.slice(1);
 $('data-note').textContent=source+' · '+rows.length+' rows · '+h.length+' columns';
 $('preview').replaceChildren(table(h,rows.slice(0,10)));
 for(const id of ['x','y'])$(id).replaceChildren(...h.map((v,i)=>new Option(v,i)));
 $('y').selectedIndex=Math.min(1,h.length-1);
 $('items').replaceChildren();
 headers.forEach((v,i)=>{const l=el('label'),box=el('input');box.type='checkbox';box.value=i;l.append(box,v);$('items').append(l)});
 $('setup').hidden=false;goal.value='';resetGuide();
}
function invalidate(){
 version++;clear();$('data-note').textContent='';$('preview').replaceChildren();$('setup').hidden=true;
}
$('paste').oninput=()=>{invalidate();$('upload').value=''};
$('upload').onchange=async e=>{
 invalidate();const id=version,file=e.target.files[0];if(!file)return;
 $('paste').value='';
 try{
  if(file.size>10485760)throw Error('Choose a file under 10 MB.');
  message('Reading rows…');
  const data=/\.xlsx$/i.test(file.name)?await readXlsxFile(file):csv(await file.text());
  if(id===version)read(data,file.name);
 }catch(e){if(id===version)message(e.message,true)}
};
$('load').onclick=()=>{invalidate();try{read(csv($('paste').value),'Pasted table')}catch(e){message(e.message,true)}};
$('demo').onclick=()=>{
 if(($('paste').value||$('upload').value)&&!confirm('Replace the current input with the example?'))return;
 invalidate();$('upload').value='';$('paste').value='Year,Rainfall,Yield,Zone,Practice,District\n'+Array.from({length:24},(_,i)=>[2000+i,750+19*i+73*Math.sin(i*1.5),Number((2+i/11+Math.cos(i)/4).toFixed(2)),i%2?'A':'B',i%4<2?'Rainfed':'Irrigated',['North','Central','South'][i%3]].join(',')).join('\n');
 read(csv($('paste').value),'Synthetic example');$('x').value='1';$('y').value='2';
};
$('setup').oninput=clear;$('method').onchange=setup;
function plot({points,style,x,y,fit},title){
 const canvas=el('canvas');canvas.width=1800;canvas.height=1100;canvas.setAttribute('aria-label',y+' by '+x);canvas.setAttribute('role','img');
 const g=canvas.getContext('2d');g.scale(2,2);g.fillStyle='white';g.fillRect(0,0,900,550);
 const bar=style==='bar',a=points.map(p=>p[0]),b=points.map(p=>p[1]);
 let lo=bar?0:Math.min(...a),hi=bar?points.length:Math.max(...a),bottom=Math.min(...b),top=Math.max(...b);
 if(bar){bottom=Math.min(0,bottom);top=Math.max(0,top)}
 if(top===bottom){top++;bottom--}
 const X=v=>110+(v-lo)/(hi-lo)*755,Y=v=>430-(v-bottom)/(top-bottom)*330;
 g.font='bold 24px sans-serif';g.fillStyle='#0b2944';g.fillText(title,22,35,820);
 g.font='17px sans-serif';g.fillText(y,22,71,800);
 g.textAlign='right';
 for(let i=0;i<=5;i++){
  const v=bottom+(top-bottom)*i/5;
  g.fillStyle='#dce5ed';g.fillRect(110,Y(v),755,1);g.fillStyle='#18384e';g.fillText(String(+v.toPrecision(4)),101,Y(v)+5,95);
 }
 g.textAlign='center';
 if(bar){
  const step=Math.ceil(a.length/10);
  points.forEach(([label,v],i)=>{
   g.fillStyle='#137f86';g.fillRect(X(i+.12),Y(0),755*.76/points.length,Y(v)-Y(0));
   if(i%step===0){g.fillStyle='#18384e';g.fillText(String(label),X(i+.5),460,Math.min(110,755*step/a.length-4))}
  });
 }else{
  for(let i=0;i<=5;i++){const v=lo+(hi-lo)*i/5;g.fillText(String(+v.toPrecision(6)),X(v),460,95)}
  g.strokeStyle='#116699';g.lineWidth=2;g.beginPath();
  for(const [a,b] of points)g.lineTo(X(a),Y(b));
  if(style==='line')g.stroke();
  g.fillStyle='#126897a8';
  for(const [a,b] of points){g.beginPath();g.arc(X(a),Y(b),points.length>500?1.6:4.5,0,2*Math.PI);g.fill()}
  if(fit){g.save();g.beginPath();g.rect(110,98,755,335);g.clip();g.beginPath();g.moveTo(X(lo),Y(fit[0]+lo*fit[1]));g.lineTo(X(hi),Y(fit[0]+hi*fit[1]));g.strokeStyle='#bd5407';g.lineWidth=3;g.stroke();g.restore()}
 }
 g.fillStyle='#18384e';g.fillText(x,470,500,820);g.font='14px sans-serif';g.fillText('GeoKloud Research & Intelligence Centre',450,537);
 return canvas;
}
$('run').onclick=()=>{
 clear();
 try{
  const m=method(),ids=selected();
  const choice=goal.value?Stats.suggest(goal.value,design.value,rows,ids):null;
  if(choice&&choice.method!==m)throw Error('Review the suggested method and variables.');
  if(!['chi','pca','alpha'].includes(m)){
   const numerical=ids.slice(['welch','anova'].includes(m)?1:0);
   for(const i of numerical){
    const bad=rows.findIndex(row=>ids.every(id=>String(row[id]??'').trim())&&!Stats.isNumber(row[i]));
    if(bad>=0)throw Error('Check '+headers[i]+' in table row '+(bad+2)+'. Use a number without units or leave missing values blank.');
   }
  }
  const r=Stats.analyse(m,headers,rows,ids),title=$('method').selectedOptions[0].textContent;
  const out=$('results'),h=['Measure','Value','Detail'];
  const chart=plot(r.chart,title);
  out.append(el('h3',title),el('p',r.names.join(' · ')),el('span',r.n+' complete rows · '+r.excluded+' omitted','tag'),chart,btn('Download PNG',()=>chart.toBlob(b=>download('GeoKloud-chart.png',b))),table(h,r.output));
  out.prepend(el('h3','How to interpret the results'),el('p',r.interpretation),el('p','Draft wording for review. Check the assumptions below before reporting.','hint'));
  if(choice)r.notes.unshift('Method selection · '+choice.reason);
  for(const note of r.notes)out.append(el('p',note,'notice'));
  exportsFor(out,'Statistical results',h,[['Method',title,r.names.join(', ')],['Source',$('data-note').textContent,''],['Complete rows',r.n,r.excluded+' omitted'],...r.output,['Interpretation for review',r.interpretation,''],...r.notes.map(t=>['Review',t,''])]);
  message('Analysis complete.');
 }catch(e){message(e.message,true)}
};
})();
