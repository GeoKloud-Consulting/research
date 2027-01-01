(()=>{
const {$,el,link,message,table,papers,exportsFor}=Lab;
let saved=[];
try{saved=papers()}catch{message('Matrix unavailable. Paste studies below.',true)}
$('count').textContent='('+saved.length+')';
window.addEventListener('projectpapers',e=>{
 saved=e.detail;$('saved').checked=true;
 $('count').textContent='('+saved.length+' from project only)';reset();
});
const norm=t=>String(t).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const stop=new Set('about across after among analysis based before between could during effects evidence findings found from further limitations methods results research should study studies these their there through using which within would'.split(' '));
function reset(){$('result').replaceChildren();message('')}
for(const id of ['saved','themes','studies'])$(id).oninput=reset;
$('demo').onclick=()=>{
 if($('studies').value&&!confirm('Replace pasted notes with a synthetic example?'))return;
 $('studies').value='Example A | Flood risk mapping with radar | No household surveys\nExample B | Drainage capacity and flood risk | Short observation period\nExample C | Flood risk and transport access | Rural sites excluded';
 $('saved').checked=false;$('themes').value='Flood risk, drainage, transport access, insurance';$('find').click();
};
$('find').onclick=()=>{
 reset();
 const docs=new Map(),out=$('result');
 function add(title,body,gap,url){
  if(!norm(title))return;
  docs.set(norm(title),{title,text:norm([title,body,gap].join(' ')),gap,url,body});
 }
 if($('saved').checked)for(const r of saved)add(r.title,[r.abstract,...r.notes.slice(0,3)].filter(Boolean).join(' '),r.notes[3],r.url);
 for(const line of $('studies').value.split('\n')){
  const [title,body='',gap='']=line.split('|').map(v=>v.trim());add(title,body,gap);
 }
 const items=[...docs.values()];
 if(items.length<2)return message('Include at least two different studies.',true);
 let terms=[...new Set($('themes').value.split(',').map(norm).filter(Boolean))];
 if(terms.length>12)return message('Use at most 12 themes.',true);
 if(!terms.length){
  const counts=new Map();
  for(const d of items)for(const w of new Set(d.text.split(' ')))if(w.length>=5&&!stop.has(w))counts.set(w,(counts.get(w)||0)+1);
  terms=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([w])=>w);
 }
 if(!terms.length)return message('Enter themes to compare.',true);
 const matrix=terms.map(term=>{
  const ids=items.flatMap((d,i)=>(' '+d.text+' ').includes(' '+term+' ')?[i+1]:[]);
  return [term,ids.length,ids.join(', ')||'—'];
 }).sort((a,b)=>a[1]-b[1]);
 const headers=['Theme','Studies','Study numbers'];
 out.append(el('p',items.length+' distinct titles · '+items.filter(d=>!d.body).length+' without supporting notes or abstract','tag'),table(headers,matrix));
 const questions=matrix.filter(r=>r[1]<items.length).slice(0,3).map(([t,n])=>'Which populations or settings have been studied for “'+t+'”? '+n+' of '+items.length+' entries mention this term. Search synonyms and inspect the full texts.');
 out.append(el('h3','Questions for further searching'));
 for(const q of questions.length?questions:['All themes occur in each entry. Compare study designs and populations before drawing conclusions.'])out.append(el('p',q,'notice'));
 out.append(el('p','Counts reflect literal mentions, including negative statements. Absence from this set cannot establish a research gap.','hint'),el('h3','Study register'));
 const register=items.map((d,i)=>[i+1,d.title,d.gap||'No limitation recorded',d.url||'']);
 out.append(table(['No.','Study','Gap or limitation notes'],register.map(([i,t,g,url])=>[i,url?link(t,url):t,g])));
 exportsFor(out,'Evidence comparison',['Item','Evidence','Notes','Link'],[...matrix.map(([t,n,ids])=>[t,n+' of '+items.length+' mentions','Study numbers '+ids,'']),...questions.map(q=>['Question',q,'Verify beyond this set','']),...register]);
};
})();
