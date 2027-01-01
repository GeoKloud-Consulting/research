const test=require('node:test');
const assert=require('node:assert/strict');
const {engine,rank}=require('../matcher.js');
const source='regional planners surveyed informal neighbourhoods beside seasonal waterways before relocation teams arrived';
function compare(body,passage=source){
 const s=engine(body);
 s.compare({name:'Control',text:passage,kind:'article'});
 return s.finish();
}
test('known exact coverage at six levels in a 1,000-word manuscript',()=>{
 const row=Array.from({length:1000},(_,i)=>'waterway'+i);
 const article=row.join(' ');
 for(const n of [0,10,50,200,500,1000]){
  const r=compare(row.map((v,i)=>i<n?v:'building'+i).join(' '),article);
  assert.equal(r.count,n);
  assert.equal(r.details[0].back,n);
  assert.equal(r.details[0].identical,false);
 }
});
test('single edits at every position in a 12-word passage',()=>{
 const original=source.split(' ');
 for(let i=0;i<original.length;i++){
  for(const replace of [0,1]){
   const words=original.slice();words.splice(i,replace,'unexpectedly');
   const r=compare(words.join(' '));
   assert(r.matches.length,'missed edit '+i+' '+replace);
   const longest=Math.max(i,original.length-i-replace);
   assert.equal(r.count,longest>=10?longest:0);
  }
 }
});
test('negative controls with common terms, no copied passages',()=>{
 for(const text of [
  'Seasonal rainfall altered the river channel and displaced several families in May.',
  'The planners checked drainage routes to identify informal housing near the market.',
  'Regional teams classified erosion around waterways and described new transport routes.',
  'The project relied on local consultations, focus groups and semi structured interviews.'
 ]){
  const r=compare(text);assert.equal(r.count,0);assert.equal(r.matches.length,0);
 }
});
test('weak title cannot conceal exact or edited abstract wording and probes are side effect free',()=>{
 const s=engine(source);
 assert.equal(rank('Rural clinical protocols',source,['urban air pollution Abuja']),0);
 assert(s.probe(source));
 assert(s.probe(source.replace('seasonal','intermittent')));
 assert(!s.probe('astronomy '.repeat(18)));
 const r=s.finish();
 assert.equal(r.count+r.sources.length+r.matches.length+r.details.length,0);
});
test('1,000 recovered candidates do not inflate a long document score',()=>{
 const s=engine('unrelated '.repeat(14513)+source);
 for(let i=0;i<1000;i++)assert(!s.probe('Different topics and data from other studies were combined for evaluation '+i));
 assert(s.probe(source));s.compare({name:'A',text:source});s.compare({name:'B',text:source});
 assert.equal(s.finish().count,12);assert.equal(s.finish().total,14525);
});
test('typographic ligatures count for passages, not complete identity',()=>{
 const text='field officers confirmed flooding had affected five major road links across town';
 const alternate=text.replace('field','ﬁeld').replace('officers','oﬃcers');
 const s=engine(text,false,text);s.compare({name:'PDF',text:alternate,completeText:alternate,kind:'document'});
 const r=s.finish();assert.equal(r.total,r.count);assert(!r.details[0].identical);
});
test('PDF line wraps retain source positions and do not imply full-document identity',()=>{
 const body='Research teams are enhancing public access to spatial evidence across several states';
 const text=body.replace('enhancing','en-\nhancing');
 const s=engine(body,false,body);
 s.compare({name:'PDF',kind:'document',text,completeText:text});
 const r=s.finish();
 assert.equal(r.count,r.total);assert.equal(r.matches[0].sourceText,text);
 assert.equal(r.details[0].identical,false);
 const compound='We studied land cover using imagery collected during the dry season';
 const c=compare(compound,compound.replace('land cover','land-\ncover'));
 assert.equal(c.count,c.total);
});
