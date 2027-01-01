const {test}=require('node:test'),assert=require('node:assert/strict');
const {sample,fit,rankTest}=require('../lab/models.js');
const X=Array.from({length:50},(_,i)=>[i,i%7]),y=X.map(([i])=>+(i%5<2||i>40));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
// Values computed independently using numpy.linalg.lstsq, scipy.optimize and scipy.stats.
test('linear and binary estimates and standard errors',()=>{
 for(const [mode,b,se] of [[false,[.32761905,.00936832,-.01263362],[.16615577,.00487789,.03477948]],[true,[-.7168268,.03934403,-.05446267],[.69797637,.02110359,.14653571]]]){
  fit(X,y,mode).params.forEach((p,i)=>{near(p.estimate,b[i]);near(p.se,se[i])});
 }
});
test('reject collinear, separated and nonbinary models',()=>{
 assert.throws(()=>fit(X.map(([i])=>[i,i*2]),y,false));
 assert.throws(()=>fit(X,X.map(([i])=>+(i>25)),true));
 assert.throws(()=>fit(X,y.map(v=>v+1),true));
});
test('rank tests with tied ranks',()=>{
 const a=X.map(v=>v[0]),b=X.map(v=>v[1]);
 const r=rankTest('spearman',a,b);near(r[0][1],.083196167);near(r[1][1],.5656947165);
 const m=rankTest('mw',y,a);near(m[0][1],408);near(m[2][1],.0636739017);
});
test('survey correction and per-arm power planning',()=>{
 const v={mode:'survey',confidence:.95,rate:.9,design:1,prop:.5,margin:.05};
 assert.deepEqual(sample(v),{n:385,invites:428});
 assert.equal(sample({...v,pop:1000}).n,278);
 assert.equal(sample({...v,mode:'means',power:.8,d:.5}).n,63);
 assert.throws(()=>sample({...v,rate:0}));
});
