(()=>{
const {$,el,link,message,exportsFor,input}=Lab;
$('query').value=(input.focus||'').slice(0,180);
let controller,records=[],errors=[];
function render(){
 const items=records.filter(r=>!$('free').checked||r.free);
 $('results').replaceChildren();$('exports').replaceChildren();
 for(const r of items){
  const card=el('article','','paper');
  card.append(el('span',r.provider,'tag'),el('h3',r.title),el('p',[r.publisher,r.issn].filter(Boolean).join(' · '),'hint'),el('strong',r.cost),el('p',r.detail));
  const bar=el('div','','row');
  for(const [label,url] of Object.entries(r.links))if(/^https:\/\//i.test(url))bar.append(link(label,url));
  card.append(bar);$('results').append(card);
 }
 message([items.length?items.length+' candidate journals.':'No eligible records. Try a broader subject or change the filter.',...errors].join(' '));
 if(items.length)exportsFor($('exports'),'Journal shortlist',['Journal','ISSN','Publisher','APC','Evidence','Source','Links'],items.map(r=>[r.title,r.issn,r.publisher,r.cost,r.detail,r.provider,Object.values(r.links).filter(Boolean).join(' ')]));
}
$('free').onchange=render;
$('query').oninput=()=>{controller?.abort();records=[];errors=[];$('results').replaceChildren();$('exports').replaceChildren();message('')};
$('finder').onsubmit=async e=>{
 e.preventDefault();$('query').oninput();
 const q=$('query').value.trim();if(!q)return message('Enter a subject.',true);
 controller=new AbortController();const signal=controller.signal;
 message('Checking DOAJ and Crossref…');
 async function get(url){
  const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(18000)]),referrerPolicy:'no-referrer',credentials:'omit'});
  if(!r.ok)throw Error();return r.json();
 }
 const [d,c]=await Promise.allSettled([get('https://doaj.org/api/search/journals/'+encodeURIComponent(q)+'?pageSize=30'),get('https://api.crossref.org/works?query.bibliographic='+encodeURIComponent(q)+'&rows=40&filter=type:journal-article')]);
 if(signal.aborted)return;
 const seen=new Set();
 const add=r=>{const k=r.title?.trim().toLowerCase();if(!k||seen.has(k))return;seen.add(k);records.push(r)};
 if(!d.value?.results)errors.push('DOAJ unavailable. Fee information may be missing.');
 for(const {bibjson:b} of d.value?.results||[]){
  if(!b||b.language?.length&&!b.language.some(x=>/^(en|eng|english)$/i.test(x)))continue;
  const free=b.apc?.has_apc===false,fees=b.apc?.max?.map(f=>f.currency+' '+f.price).join(' / ');
  add({provider:'DOAJ',title:b.title,issn:b.eissn||b.pissn,publisher:b.publisher?.name,free,cost:free?'No APC reported':fees?'Reported maximum APC · '+fees:b.apc?.has_apc?'APC applies':'Fees unverified',detail:b.subject?.map(s=>s.term).join(', ')||'Open-access journal',links:{Journal:b.ref?.journal,Scope:b.ref?.aims_scope,'Author instructions':b.ref?.author_instructions,Fees:b.apc?.url}});
 }
 if(!c.value?.message?.items)errors.push('Crossref unavailable.');
 for(const a of c.value?.message?.items||[]){
  if(a.language&&!/^en\b/i.test(a.language)||!a.DOI||!a.title?.[0])continue;
  const issn=a.ISSN?.[0];
  add({provider:'Crossref · related article',title:a['container-title']?.[0],publisher:a.publisher,issn,cost:'Fees unverified',detail:a.title[0],links:{'Read related article':'https://doi.org/'+a.DOI,'ISSN record':issn?'https://portal.issn.org/resource/ISSN/'+encodeURIComponent(issn):''}});
 }
 render();
};
})();