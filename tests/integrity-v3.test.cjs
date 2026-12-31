const test=require('node:test');
const assert=require('node:assert/strict');
const {engine,phrases}=require('../matcher.js');
function check(body,text){
 const s=engine(body);
 s.compare({name:'paper',kind:'article',text});
 return s.finish();
}
test('technical pollutant list stays visible at lower priority',()=>{
 const r=check('particulate matter (PM2.5 and PM10) and nitrogen dioxide (NO₂) and sulfur','particulate matter (PM2.5 and PM10), ozone (O3), nitrogen dioxide (NO2), sulfur');
 assert.equal(r.count,0);assert(r.matches[0].technical);
});
test('fragmented and reordered phrases carry source locations without exact points',()=>{
 const left='heavy rainfall flooded roads',right='families sheltered inside schools';
 for(const [type,source] of [['fragment',left+' before evacuation began and '+right],['reordered',right+' when suddenly '+left]]){
  const r=check(left+' at midnight while '+right,source);
  assert.equal(r.matches[0].type,type);assert.equal(r.count,0);assert.equal(r.matches[0].sourceWord,1);
 }
});
test('vocabulary overlap survives extensive reordering',()=>{
 const a='farmers recorded rainfall totals along remote mountain slopes near forest boundaries';
 const r=check(a,a.split(' ').reverse().join(' '));
 assert.equal(r.matches[0].type,'lexical');assert.equal(r.count,0);
});
test('source and manuscript positions identify the actual passage',()=>{
 const a='farmers recorded rainfall totals along remote mountain slopes near forest boundaries';
 const m=check('One “'+a+'” [1]','First two '+a.toUpperCase()).matches[0];
 assert.equal(m.sourceWord,3);assert.equal(m.position,2);assert(m.quoted);
 assert.equal(m.sourceText,a.toUpperCase());
});
test('excerpt suggestions skip contact lines and stay within disclosure limits',()=>{
 const a='Satellite rainfall estimates captured unusually high seasonal variation among remote communities.';
 const out=phrases('person@example.org '+a+'\n'+a);
 assert(out.length===1&&out[0].split(' ').length<=9&&!out[0].includes('person'));
});
