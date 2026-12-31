(function(root){
'use strict';
const clean=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&(?:nbsp|lt|gt|quot|apos);/g,' ').replace(/\s+/g,' ').trim();
function safe(v){
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
const fields=['Objective','Methodology','Findings','Research gap'];
function record(item,source){
 const cr=source==='Crossref',title=clean(cr?item.title?.[0]:item.title);
 if(!title)return;
 const lang=clean(item.language).toLowerCase();
 const confirmed=/^(en|eng)([-_][a-z]{2,4})?$/.test(lang);
 if(!confirmed){
  if(lang&&lang!=='und')return;
  const clues=title.toLowerCase().match(/\b(?:the|of|and|for|from|with|using|on|by|through|between|within|based|under|into|during|across|among|towards|effects|impact|assessment|analysis|study|mapping|review|evidence|changes|development|applications|approach|detection|risk|estimating|evaluation|spatial|research|monitoring|management)\b/g);
  if(new Set(clues).size<2)return;
 }
 let doi='';
 try{doi=GKResearch.normalizeDoi(cr?item.DOI:item.doi)}catch{}
 const epId=/^[A-Z]+$/.test(item.source)&&/^[a-z0-9]+$/i.test(item.id)?item.source+'/'+item.id:'';
 if(!doi&&!epId)return;
 const url=doi?'https://doi.org/'+doi:'https://europepmc.org/article/'+epId;
 const journal=item.journalInfo||{};
 const authorList=cr?item.author:item.authorList?.author;
 const authors=(authorList||[]).map(a=>({family:clean(a.family||a.lastName),given:clean(a.given||a.firstName||a.initials),name:clean(a.name||a.collectiveName||a.fullName)})).filter(a=>a.family||a.name);
 const year=Number(cr?item.published?.['date-parts']?.[0]?.[0]:item.pubYear)||null;
 const oa=cr?(item.license||[]).some(l=>/^https?:\/\/creativecommons\.org\/(licenses|publicdomain)\//i.test(l.URL)&&l['content-version']!=='tdm'&&(!l.start?.timestamp||l.start.timestamp<=Date.now())):item.isOpenAccess==='Y';
 const links=item.fullTextUrlList?.fullTextUrl||[];
 const pdf=oa?safe(cr?item.link?.find(l=>l['content-type']==='application/pdf')?.URL:links.find(l=>l.documentStyle==='pdf'&&l.availabilityCode==='OA')?.url):'';
 const cited=cr?item['is-referenced-by-count']:item.citedByCount;
 return {key:doi||epId,title,authors,year,doi,url,oa,pdf,confirmed,source,
  journal:clean(cr?item['container-title']?.[0]:journal.journal?.title||item.journalTitle),
  volume:clean(cr?item.volume:journal.volume),issue:clean(cr?item.issue:journal.issue),
  pages:clean(cr?item.page||item['article-number']:item.pageInfo),
  type:cr?item.type:'journal-article',abstract:clean(cr?item.abstract:item.abstractText).slice(0,15000),
  cited:Number.isFinite(cited)?cited:null,citedBy:source};
}
function merge(map,r){
 if(!r)return;
 const a=map.get(r.key);
 if(!a){map.set(r.key,r);return}
 if(!a.source.includes(r.source))a.source+=' + '+r.source;
 for(const key of ['pdf','oa','confirmed','year','journal','volume','issue','pages'])a[key]||=r[key];
 if(!a.authors.length)a.authors=r.authors;
 if(r.abstract.length>a.abstract.length)a.abstract=r.abstract;
 if(a.cited===null&&r.cited!==null){a.cited=r.cited;a.citedBy=r.source}
}
const name=a=>a.family?[a.family,a.given].filter(Boolean).join(', '):a.name;
const list=r=>r.authors.map(name).join('; ');
function citation(r,style,i){
 const ieee=style==='IEEE',apa=style==='APA';
 const names=r.authors.map(a=>{
  if(!a.family)return a.name;
  const init=a.given.split(/[\s.-]+/).filter(Boolean).map(w=>Array.from(w)[0]+'.').join(' ');
  return ieee?[init,a.family].filter(Boolean).join(' '):[a.family,init].filter(Boolean).join(', ');
 });
 const last=names.pop();
 const who=names.length?names.join(', ')+(apa?', & ':' and ')+last:last||'Author unavailable';
 const y=r.year||'n.d.';
 const v=r.volume+(r.issue?'('+r.issue+')':'');
 const loc=[r.journal,v,r.pages].filter(Boolean).join(', ');
 if(ieee)return '['+(i+1)+'] '+[who,'“'+r.title+'”',r.journal,r.volume&&'vol. '+r.volume,r.issue&&'no. '+r.issue,r.pages&&'pp. '+r.pages,y].filter(Boolean).join(', ')+'. '+r.url;
 return who+' ('+y+')'+(apa?'. '+r.title:" ‘"+r.title+"’")+(loc?(apa?'. ':', ')+loc:'')+'. '+r.url;
}
const bib=v=>String(v).replace(/[\\{}]/g,' ').replace(/[%$#&_]/g,'\\$&');
function exportRecord(r,format,i){
 const article=r.type==='journal-article';
 if(format==='bib'){
  const info={title:r.title,author:r.authors.map(name).join(' and '),year:r.year,journal:r.journal,volume:r.volume,number:r.issue,pages:r.pages,doi:r.doi,url:r.url};
  return '@'+(article?'article':'misc')+'{GeoKloud'+(i+1)+',\n'+Object.entries(info).filter(([,v])=>v).map(([k,v])=>'  '+k+' = {'+bib(v)+'}').join(',\n')+'\n}';
 }
 return [['TY',article?'JOUR':'GEN'],['TI',r.title],...r.authors.map(a=>['AU',name(a)]),['PY',r.year],['JO',r.journal],['VL',r.volume],['IS',r.issue],['SP',r.pages],['DO',r.doi],['UR',r.url],['AB',r.abstract]].filter(([,v])=>v).map(([k,v])=>k+'  - '+clean(v)).join('\r\n')+'\r\nER  -\r\n';
}
function excerpts(abstract){
 const sentences=abstract.split(/(?<=[.!?])\s+/).filter(s=>s.length>=25&&s.length<850);
 return [/\b(aims?|aimed|objectives?|purpose|investigate[ds]?|examine[ds]?)\b/i,/\b(methods?|survey|sample[ds]?|interview\w*|regression|randomi[sz]ed|analysed|analyzed|we used)\b/i,/\b(results?|found|showed|revealed|indicated|findings|associated)\b/i].map(re=>sentences.find(s=>re.test(s)));
}
root.GKRecords={record,merge,fields,list,citation,exportRecord,excerpts,safe};
})(globalThis);
