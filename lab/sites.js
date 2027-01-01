(()=>{
const {$,el,btn,table,csv,download,saveButton,message}=Lab;
let rows,dates,map;
function reset(){
 if(map)map.remove();map=null;
 $('site-out').hidden=true;$('site-empty').hidden=false;message('');
}
for(const id of ['site-unit','site-paste','tiles'])$(id).oninput=reset;
$('site-file').onchange=async e=>{
 reset();const f=e.target.files[0];if(!f)return;
 if(f.size>4000000)return message('Choose a file under 4 MB.',true);
 $('site-paste').value=await f.text();e.target.value='';
};
$('site-demo').onclick=()=>{
 if($('site-paste').value&&!confirm('Replace current observations with the synthetic example?'))return;
 $('site-unit').value='Example rainfall (mm)';
 $('site-paste').value='site,longitude,latitude,date,value\n'+[0,1,2].flatMap(i=>[['A',7.4,9.1,60+i*6],['B',7.48,9.02,70-i*8],['C',7.52,9.12,58+i*4]].map(([s,x,y,v])=>[s,x,y,(2023+i)+'-07-01',v].join(','))).join('\n');
 $('site-run').click();
};
$('site-run').onclick=()=>{
 reset();
 try{
  const [h,...data]=csv($('site-paste').value),unit=$('site-unit').value.trim();
  if(!unit||!data.length||data.length>20000)throw Error('Supply an indicator and between 1 and 20,000 observations.');
  const ix=['site','longitude','latitude','date','value'].map(k=>h.findIndex(v=>v.toLowerCase()===k));
  if(ix.includes(-1))throw Error('Include site, longitude, latitude, date and value columns.');
  const sites=new Map(),seen=new Set();
  rows=data.map((r,i)=>{
   const [s,x,y,d,v]=ix.map(k=>r[k]);
   if(!s||!x||!y||!v||![x,y,v].every(t=>Number.isFinite(+t))||Math.abs(+x)>180||Math.abs(+y)>85||!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error('Check coordinates, date and value on data row '+(i+1)+'. Latitude must be within ±85° for this map.');
   if(seen.has(s+d))throw Error('Duplicate site and date on data row '+(i+1)+'.');
   if(sites.has(s)&&sites.get(s)!==[+x,+y].join())throw Error('Site '+s+' has different coordinates across visits.');
   sites.set(s,[+x,+y].join());seen.add(s+d);
   return {s,x:+x,y:+y,d,v:+v};
  });
  dates=[...new Set(rows.map(r=>r.d))].sort();
  for(const id of ['date1','date2'])$(id).replaceChildren(...dates.map(d=>new Option(d,d)));
  $('date2').value=dates.at(-1);$('site-title').textContent=unit;
  $('site-out').hidden=false;$('site-empty').hidden=true;
  if(window.L){
   map=L.map('site-map',{preferCanvas:true,scrollWheelZoom:false}).setView([9,7],6);
   if($('tiles').checked)L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',maxZoom:18}).addTo(map);
  }else $('site-map').textContent='Mapping library unavailable. Table and downloads still work.';
  render();
 }catch(e){message(e.message,true)}
};
const fmt=n=>Number(n.toPrecision(7));
let markers;
function render(){
 const a=$('date1').value,b=$('date2').value,out=$('site-summary'),single=a===b;
 out.replaceChildren();message('');
 if(markers)markers.remove();
 if(a>b)return message('Choose a baseline on or before the comparison date.',true);
 const first=new Map(rows.filter(r=>r.d===a).map(r=>[r.s,r.v])),second=rows.filter(r=>r.d===b);
 const data=second.filter(r=>first.has(r.s)).map(r=>({...r,baseline:first.get(r.s),change:r.v-first.get(r.s)}));
 if(!data.length)return message('No matching sites on these dates.',true);
 const max=Math.max(...data.map(r=>Math.abs(single?r.v:r.change)))||1;
 if(map){
  markers=L.layerGroup().addTo(map);
  for(const r of data){
   const v=single?r.v:r.change;
   L.circleMarker([r.y,r.x],{radius:6+14*Math.sqrt(Math.abs(v)/max),color:single||v>0?'#095991':v<0?'#b5470a':'#566578',fillOpacity:.74}).bindPopup(el('div',r.s+' · '+fmt(v)+' · '+$('site-title').textContent)).addTo(markers);
  }
  map.fitBounds(data.map(r=>[r.y,r.x]),{maxZoom:13,padding:[28,28]});
 }
 const avg=data.reduce((sum,r)=>sum+(single?r.v:r.change),0)/data.length;
 out.append(el('p',data.length+' sites · '+(single?'Mean value ':'Mean change ')+fmt(avg)+' · '+(first.size+second.length-data.length*2)+' unmatched records on selected dates','notice'),el('p','Unweighted site means. The observations do not estimate an area-wide average.','hint'));
 const labels=single?['Site',a]:['Site',a,b,'Change'];
 out.append(table(labels,data.map(r=>single?[r.s,r.v]:[r.s,r.baseline,r.v,fmt(r.change)])));
 const file=()=>new Blob([JSON.stringify({type:'FeatureCollection',features:data.map(r=>({type:'Feature',geometry:{type:'Point',coordinates:[r.x,r.y]},properties:{site:r.s,indicator:$('site-title').textContent,start:a,end:b,baseline:r.baseline,value:r.v,change:single?null:r.change}}))})],{type:'application/geo+json'});
 const bar=el('div','','row');
 bar.append(btn('Download GeoJSON',()=>download('observations.geojson',file())),saveButton('observations.geojson',file),btn('Excel',()=>download('observations.xlsx',officeFile('xlsx',[...labels,'Longitude','Latitude','Indicator'],data.map(r=>[r.s,r.baseline,...(single?[]:[r.v,r.change]),r.x,r.y,$('site-title').textContent]),'Observations'))));
 out.append(bar);
}
$('date1').onchange=$('date2').onchange=render;
})();