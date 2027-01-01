(function(root){
'use strict';
// Keep offsets into the original passage. Rejoin a line break only when the
// unbroken spelling is attested, so genuine compounds keep their two tokens.
const keyOf=s=>s.replace(/[ﬀﬁﬂﬃﬄ]/g,c=>c.normalize('NFKC')).toLowerCase();
function words(text,known){
 const tokens=Array.from(text.matchAll(/[\p{L}\p{N}]+/gu),m=>({key:keyOf(m[0]),start:m.index,end:m.index+m[0].length}));
 if(!/[-\u00ad]\s*\n|\u00ad/u.test(text))return tokens;
 const vocabulary=new Set(tokens.map(t=>t.key)),out=[];
 for(const t of tokens){
  const prev=out.at(-1);
  if(prev&&/^(?:\u00ad|[-\u00ad][ \t]*\r?\n[ \t]*)$/u.test(text.slice(prev.end,t.start))&&
     /^\p{Ll}/u.test(text.slice(t.start,t.end))&&/^\p{L}+$/u.test(prev.key+t.key)&&
     (known?.has(prev.key+t.key)||vocabulary.has(prev.key+t.key))){
   prev.key+=t.key;prev.end=t.end;
  }else out.push(t);
 }
 return out;
}
const stem=w=>w.length>4?w.replace(/s$/,''):w;
const terms=s=>new Set(words(s).map(t=>stem(t.key)).filter(w=>w.length>2));
// A region and a generic method can help rank results, but do not establish a subject.
const generic=new Set(('the and for with from through using based among over into between under across during about '+
 'study research review method analysis assessment evaluation case impact effect factor evidence result approach implication '+
 'area state city centre region district community country north south east west northern southern eastern western central urban rural '+
 'data spatial geospatial mapping gis nigeria nigerian africa african').split(' ').map(stem));
function subjects(text){
 const cleaned=text.replace(/\b(?:north|south|east|west)(?:ern)?(?:[\s-]+(?:central|east|west))?\s+[\p{L}]+/giu,' ');
 return [...terms(cleaned)].filter(k=>!generic.has(k)&&!/\d/.test(k));
}
function rank(title,abstract,queries,manuscriptTitle=''){
 const focus=[...new Set([...subjects(manuscriptTitle),...subjects(queries[0]||'')])];
 const intent=manuscriptTitle+' '+(queries[0]||'');
 // Distinguish food insecurity from personal safety when the query supplies that context.
 const food=/\b(?:food|nutrition|nutritional|diet|hunger)\b/i;
 const safety=/\b(?:banditry|conflict|violence|crime|terrorism|insurgency|kidnapping|insecurity|security|safety)\b/i;
 const foodPhrase=/\bfood[\s-]+(?:in)?security\b/gi;
 const safetyOnly=safety.test(intent)&&!food.test(intent);
 const topicTitle=safetyOnly?title.replace(foodPhrase,' '):title;
 if(safetyOnly&&/\bfood[\s-]+(?:in)?security\b/i.test(title)&&!safety.test(topicTitle))return 0;
 const titleTopics=terms(topicTitle);
 const inTitle=focus.filter(k=>titleTopics.has(k)).length;
 if(focus.length&&!inTitle){
  const inAbstract=terms(safetyOnly?abstract.slice(0,1500).replace(foodPhrase,' '):abstract.slice(0,1500));
  if(focus.filter(k=>inAbstract.has(k)).length<2)return 0;
 }
 if(focus.length>=3&&inTitle<2&&focus.filter(k=>terms(topicTitle+' '+abstract.slice(0,1500)).has(k)).length<2)return 0;
 const head=terms(title),text=title+' '+abstract.slice(0,3000),all=terms(text);
 const sequence=words(text).map(t=>stem(t.key));
 const pairs=new Set(sequence.slice(1).map((word,i)=>sequence[i]+' '+word));
 let best=0;
 for(const q of queries){
  const keys=[...terms(q)];
  const h=keys.filter(k=>head.has(k)).length,n=keys.filter(k=>all.has(k)).length;
  const phrases=keys.slice(1).filter((word,i)=>pairs.has(keys[i]+' '+word)).length;
  if(!keys.length||n<Math.min(2,keys.length))continue;
  if(!subjects(q).some(k=>all.has(k)))continue;
  if(keys.length>=5&&n<4&&!phrases)continue;
  if(h>=Math.min(2,keys.length)||h&&n>=3||n>=4)best=Math.max(best,3*h+n+2*n/keys.length+phrases*2);
 }
 return best?best+inTitle*3:0;
}
// Full-text identity is stricter than token overlap. Preserve order, case and punctuation.
const canonical=s=>String(s||'').normalize('NFC').replace(/\s+/gu,' ').trim();
const titleKey=s=>words(s).map(t=>t.key).join(' ');
function header(text){
 return text.slice(0,2200).split(/^\s*(?:abstract|introduction|keywords|references)\b/im)[0];
}
function titleCandidate(text){
 const lines=header(text).split(/\n/).map(canonical).filter(Boolean);
 const i=lines.findIndex(line=>line.length>=14&&line.length<=260&&words(line).length>=3&&
  !/journal|volume|issn|copyright|published|^page|^doi|https?:|www\.|@|university|department|^\d|[.!?]$/i.test(line));
 if(i<0)return '';
 const next=lines[i+1]||'';
 const more=/\b(?:of|in|the|a|on|and|for|with|from|to|an|by)$|[:-]$/i.test(lines[i])||/^[a-z]/.test(next);
 return canonical(lines[i]+(more&&next&&!/@|\d|https?:/i.test(next)?' '+next:'')).slice(0,260);
}
function titleMatch(text,title){
 const candidate=titleKey(title||'');
 return candidate.length>=16&&candidate.split(' ').length>=4&&(' '+titleKey(header(text))+' ').includes(' '+candidate+' ');
}
function percent(n,d){
 if(!d)return '—';
 if(n===d)return '100%';
 if(n*100/d>=99.95)return '>99.9%';
 return n&&n*100/d<0.05?'<0.1%':(n*100/d).toFixed(1)+'%';
}
// Offer short excerpts from different sections of the manuscript. Sharing is opt-in.
function phrases(text,parts=3){
 const sentences=text.split(/\n+|(?<=[.!?])\s+/).filter(s=>s.length>=60&&!/@|https?:|www\.|\d{5}|doi\b/i.test(s));
 const result=new Set();
 for(let part=0;part<parts;part++){
  let best='',value=0;
  for(const s of sentences.slice(Math.floor(part*sentences.length/parts),Math.floor((part+1)*sentences.length/parts))){
   const a=words(s.slice(0,1200)).map(t=>t.key);
   for(let i=0;i+9<=a.length;i+=4){
    const q=a.slice(i,i+9).join(' ');
    const weight=subjects(q).filter(k=>k.length>=5).length;
    if(weight>value&&weight>=3&&q.length<=150&&!result.has(q)){value=weight;best=q}
   }
  }
  if(best)result.add(best);
 }
 return [...result];
}
function engine(body,repeat=false,completeText=null){
 const details=[],original=canonical(completeText);
 const tokens=words(body),keys=tokens.map(t=>t.key),covered=new Uint8Array(keys.length);
 if(keys.length<10)throw Error('Add at least 10 words to the manuscript above.');
 // Index informative terms by paragraph and sentence for a second, order-independent pass.
 function blocks(text,t){
  const out=[];let start=0;
  for(let j=0;j<t.length;j++){
   if(j+1<t.length&&j-start<49&&!/[.!?\n]/.test(text.slice(t[j].end,t[j+1].start)))continue;
   const terms=new Set(t.slice(start,j+1).map(x=>stem(x.key)).filter(w=>w.length>=4&&!generic.has(w)));
   if(terms.size>=8)out.push({start,end:j+1,terms});
   start=j+1;
  }
  return out;
 }
 const index=new Map();
 for(const b of blocks(body,tokens))for(const w of b.terms){
  if(!index.has(w))index.set(w,[]);
  if(index.get(w).length<13)index.get(w).push(b);
 }
 const vocabulary=new Set(keys);
 const anchors=new Map(),matches=[],sources=[],repeats=new Set();
 const gram=(a,i,n)=>a.slice(i,i+n).join(' ');
 const excerpt=(text,t,i,n)=>text.slice(t[i].start,t[i+n-1].end);
 function record(source,i,n,near='',type='',sourceWord=null,sourceText=''){
  const start=tokens[i].start,end=tokens[i+n-1].end;
  const context=body.slice(Math.max(0,start-90),end+90);
  const cited=/\[(?:R?\d[\d,\s–—-]*)\]|\([^()\n]{0,65}\b(?:19|20)\d{2}[a-z]?\b[^()\n]{0,20}\)/i.test(context);
  const quoted=/["“«][^"“”»]{0,120}$/.test(body.slice(Math.max(0,start-121),start))&&/^[^"“”»]{0,120}["”»]/.test(body.slice(end,end+121));
  const technical=!!near&&n<=16&&((body.slice(start,end).match(/\b(?:PM|NO|SO|CO|O)[\d₀-₉]+/gi)||[]).length>=2||(/[,/].*[,/]/.test(body.slice(start,end))&&/\b[A-Z]{2,}\b/.test(body.slice(start,end))));
  matches.push({start,end,quoted,technical,type,sourceWord,sourceText,source:source||'Internal repetition',internal:!source,near,position:i+1,text:body.slice(start,end),
   note:!source?'Review repeated wording.':cited?'Nearby citation pattern. Verify attribution.':'No nearby citation pattern detected. Check attribution.'});
 }
 // All exact hits are counted, even when common short anchors are skipped for fuzzy matching.
 const exact=new Map();
 for(let i=0;i+10<=keys.length;i++){
  const key=gram(keys,i,10);
  if(!exact.has(key))exact.set(key,[]);
  const list=exact.get(key);
  if(repeat&&list.length&&i>=list[0]+10)repeats.add(i);
  list.push(i);
 }
 for(let i=0;i+3<=keys.length;i++){
  const a=gram(keys,i,3);
  if(!anchors.has(a))anchors.set(a,[]);
  if(anchors.get(a).length<=12)anchors.get(a).push(i);
 }
 function merge(hits,source,local,positions,other,probe){
  function emit(){
   if(first<0)return;
   const j=positions?.get(first);
   record(source?.name,first,last-first,'','exact',j==null?null:j+1,
    j==null?'':excerpt(source.text,other,j,last-first));
  }
  let first=-1,last=-1;
  for(const i of [...hits].sort((a,b)=>a-b)){
   if(positions&&first>=0&&i<last&&positions.get(i)-positions.get(first)!==i-first){
    const next=positions.get(first)+i-first;
    if(next+10<=other.length&&other[next+9].key===keys[i+9]&&i===last-9)positions.set(i,next);
   }
   if(i>=last||positions&&first>=0&&positions.get(i)-positions.get(first)!==i-first){
    emit();
    first=i;
   }
   last=i+10;
   if(source){local.fill(1,i,last);if(!probe)covered.fill(1,i,last)}
  }
  emit();
 }
 if(repeat)merge(repeats,null);
 function compare(source,probe=false){
  const before=matches.length;
  const other=words(source.text,vocabulary),a=other.map(t=>t.key);
  if(a.length<10)return false;
  const positions=new Map(),hits=new Set(),seen=new Set(),local=new Uint8Array(keys.length),reverse=new Uint8Array(a.length);
  for(let j=0;j+10<=a.length;j++){
   const key=gram(a,j,10);
   if(exact.has(key))reverse.fill(1,j,j+10);
   if(exact.has(key)&&!seen.has(key)){
    seen.add(key);
    for(const i of exact.get(key)){hits.add(i);positions.set(i,j)}
   }
  }
  if(probe&&hits.size)return true;
  merge(hits,source,local,positions,other,probe);
  const sum=arr=>arr.reduce((n,v)=>n+v,0);
  const forward=sum(local),back=sum(reverse);
  const identical=!!original&&source.kind==='document'&&original===canonical(source.completeText);
  const substantial=forward>=100||(forward>=40&&(back*2>=a.length||forward*4>=keys.length));
  if(!probe)details.push({name:source.name,kind:source.kind,forward,back,size:a.length,identical,substantial,identity:source.identity||''});
  // Probe 12-word windows around a shared three-word anchor. Never add these to the score.
  for(let j=0;j+3<=a.length;j++){
   const positions=anchors.get(gram(a,j,3));
   if(!positions||positions.length>12)continue;
   for(const pos of positions){
    if(local[pos])continue;
    for(const offset of [0,3,6,9]){
     const i=pos-offset,k=j-offset;
     if(i<0||k<0||i+12>keys.length||k+12>a.length||local.subarray(i,i+12).some(Boolean))continue;
     const window=keys.slice(i,i+12),candidate=a.slice(k,k+12);
     const common=new Set(window.filter(w=>candidate.includes(w)));
     if(common.size<9||window.filter(w=>common.has(w)).length<10)continue;
     const pairs=new Set(candidate.slice(1).map((w,n)=>candidate[n]+' '+w));
     if(window.slice(1).filter((w,n)=>pairs.has(window[n]+' '+w)).length<6)continue;
     record(source.name,i,12,excerpt(source.text,other,k,12),'close',k+1);
     local.fill(1,i,i+12);break;
    }
   }
  }
  // Join disjoint four-word runs across small insertions, deletions or reordered clauses.
  // Bounded anchors keep common phrases from dominating. Never touch exact coverage.
  let previous=[];
  for(let j=0;j+4<=a.length;j++){
   const points=anchors.get(gram(a,j,3));
   if(!points||points.length>12)continue;
   previous=previous.filter(p=>j-p.j<=18);
   for(const i of points){
    if(local[i]||keys[i+3]!==a[j+3])continue;
    for(const p of previous){
     if(j-p.j<4||Math.abs(i-p.i)<4||Math.abs(i-p.i)>18)continue;
     const left=Math.min(i,p.i),right=Math.max(i,p.i)+4;
     if(local.subarray(left,right).some(Boolean))continue;
     const shared=new Set([...keys.slice(i,i+4),...keys.slice(p.i,p.i+4)].filter(w=>w.length>3&&!generic.has(w)));
     if(shared.size<4)continue;
     record(source.name,left,right-left,excerpt(source.text,other,p.j,j-p.j+4),i<p.i?'reordered':'fragment',p.j+1);
     local.fill(1,left,right);break;
    }
    previous.push({i,j});
   }
  }
  for(const b of blocks(source.text,other)){
   const votes=new Map();
   for(const w of b.terms){
    const postings=index.get(w);
    if(postings&&postings.length<=12)for(const d of postings)votes.set(d,(votes.get(d)||0)+1);
   }
   for(const [d,n] of votes){
    if(n<8||2*n/(d.terms.size+b.terms.size)<0.78||local.subarray(d.start,d.end).some(Boolean))continue;
    record(source.name,d.start,d.end-d.start,excerpt(source.text,other,b.start,b.end-b.start),'lexical',b.start+1);
    local.fill(1,d.start,d.end);
   }
  }
  if(probe){
   const found=matches.length>before;
   matches.length=before;
   return found;
  }
  sources.push(source.name);
  return true;
 }
 // Probe candidate text without adding a source, a match or any coverage.
 return {compare:source=>compare(source),probe:text=>compare({text,name:'candidate'},true),finish:()=>({body,count:covered.reduce((n,x)=>n+x,0),total:keys.length,sources,matches,details})};
}
const api={phrases,engine,rank,percent,header,titleCandidate,titleMatch};
if(typeof module==='object')module.exports=api;else root.GKMatcher=api;
})(globalThis);

