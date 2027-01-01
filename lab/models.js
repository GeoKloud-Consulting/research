(function(root){
'use strict';
const j=typeof module==='object'?require('./jstat.min.js'):root.jStat;
const sum=a=>a.reduce((s,x)=>s+x,0),avg=a=>sum(a)/a.length,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const fmt=x=>Number(x.toPrecision(6)),pval=p=>p<1e-6?'<0.000001':fmt(p);
function sample({mode,confidence,power,rate,design,pop=0,prop,margin,d}){
 check(confidence>0&&confidence<1&&rate>0&&rate<=1&&design>=1,'Check confidence, response rate and design effect.');
 const z=j.normal.inv(.5+confidence/2,0,1);
 let raw;
 if(mode==='survey'){
  check(prop>0&&prop<1&&margin>0&&margin<1,'Expected proportion and margin must be between 0 and 100 percent.');
  check(pop===0||Number.isSafeInteger(pop)&&pop>=2,'Use a whole population size of at least two or leave blank.');
  raw=z*z*prop*(1-prop)*design/(margin*margin);
  if(pop)raw=raw/(1+(raw-1)/pop);
 }else{
  check(power>.5&&power<1&&d>0,'Enter power above 50% and below 100%, and a positive standardised difference.');
  raw=2*((z+j.normal.inv(power,0,1))/d)**2*design;
 }
 const n=Math.max(2,Math.ceil(raw)),invites=Math.ceil(n/rate);
 check(Number.isSafeInteger(invites),'Check input ranges.');
 return {n,invites};
}
function ranks(values){
 const order=values.map((v,i)=>i).sort((a,b)=>values[a]-values[b]),r=[];
 let ties=0;
 for(let a=0,b;a<order.length;a=b){
  b=a+1;while(b<order.length&&values[order[b]]===values[order[a]])b++;
  for(let k=a;k<b;k++)r[order[k]]=(a+b+1)/2;
  ties+=(b-a)**3-(b-a);
 }
 check(ties<values.length**3-values.length,'The ranked variable is constant.');
 return {r,ties};
}
function rankTest(mode,x,y){
 const n=y.length,b=ranks(y);
 if(mode==='spearman'){
  const a=ranks(x),centre=v=>v-(n+1)/2,u=a.r.map(centre),v=b.r.map(centre);
  const rho=dot(u,v)/Math.sqrt(dot(u,u)*dot(v,v));
  return [['Spearman ρ',fmt(rho),'Average tied ranks'],['Approximate two-sided p',n<30||Math.abs(rho)>=1?'Withheld':pval(2*j.studentt.cdf(-Math.abs(rho)*Math.sqrt((n-2)/(1-rho*rho)),n-2)),'Use a permutation test for small samples or many ties.']];
 }
 const groups=[...new Set(x)];check(groups.length===2,'Select exactly two independent groups.');
 const a=x.filter(v=>v===groups[0]).length,c=n-a;
 const u=sum(b.r.filter((_,i)=>x[i]===groups[0]))-a*(a+1)/2;
 const sd=Math.sqrt(a*c/12*(n+1-b.ties/(n*(n-1))));
 const z=Math.max(0,Math.abs(u-a*c/2)-.5)/sd;
 return [['Mann–Whitney U',u,groups[0]+' versus '+groups[1]],['Rank-biserial correlation',fmt(2*u/(a*c)-1),'Positive favours the first group'],['Approximate two-sided p',Math.min(a,c)<10?'Withheld':pval(2*j.normal.cdf(-z,0,1)),'Normal approximation with tie and continuity corrections. For small groups use an exact test.']];
}
function inverse(m){
 const n=m.length,a=m.map((row,i)=>[...row,...row.map((_,k)=>+(k===i))]);
 for(let i=0;i<n;i++){
  let pivot=i;for(let k=i+1;k<n;k++)if(Math.abs(a[k][i])>Math.abs(a[pivot][i]))pivot=k;
  [a[i],a[pivot]]=[a[pivot],a[i]];
  const v=a[i][i];check(Number.isFinite(v)&&Math.abs(v)>1e-9,'Singular or unstable model. Remove redundant predictors or check separation.');
  a[i]=a[i].map(t=>t/v);
  for(let k=0;k<n;k++)if(k!==i){const f=a[k][i];a[k]=a[k].map((t,l)=>t-f*a[i][l])}
 }
 return a.map(row=>row.slice(n));
}
function fit(X,y,logistic){
 const n=y.length,k=X[0].length+1,df=n-k;
 check(df>0&&k<=11,'Select up to ten predictors with more complete rows than coefficients.');
 const cols=X[0].map((_,a)=>X.map(row=>row[a])),m=cols.map(avg);
 const sd=cols.map((c,i)=>Math.sqrt(sum(c.map(x=>(x-m[i])**2))/n));
 check(sd.every(x=>x>0&&Number.isFinite(x))&&new Set(y).size>1,'Remove constant variables or check numeric ranges.');
 if(logistic)check(y.every(t=>t===0||t===1),'Use a binary 0/1 outcome.');
 const A=X.map(row=>[1,...row.map((x,i)=>(x-m[i])/sd[i])]);
 const mat=(w)=>A[0].map((_,i)=>A[0].map((_,l)=>A.reduce((s,row,h)=>s+w[h]*row[i]*row[l],0)));
 let b=A[0].map(()=>0),cov,disp=1;
 const diagnostics=[];
 for(let it=0;it<60;it++){
  const mu=A.map(row=>logistic?1/(1+Math.exp(-dot(row,b))):0);
  const weights=mu.map(v=>logistic?v*(1-v):1);
  cov=inverse(mat(weights));
  const score=b.map((_,i)=>A.reduce((s,row,h)=>s+row[i]*(y[h]-mu[h]),0));
  const delta=cov.map(row=>dot(row,score));
  if(logistic&&Math.max(...delta.map(Math.abs))<1e-8)break;
  b=b.map((v,i)=>v+delta[i]);
  if(!logistic)break;
  check(it<59&&b.every(v=>Math.abs(v)<80),'Logistic fit did not converge. Check separation and sparse outcomes.');
 }
 if(logistic){
  const ones=sum(y);diagnostics.push(['Outcome counts',ones+' events, '+(n-ones)+' non-events',Math.min(ones,n-ones)<10*(k-1)?'Sparse data relative to predictors. Estimates may be unstable.':'Review calibration and independent validation.']);
 }else{
  const rss=sum(A.map((row,i)=>(y[i]-dot(row,b))**2)),mean=avg(y),tss=sum(y.map(v=>(v-mean)**2));
  check(rss>1e-24*tss,'Essentially perfect fit. Check for derived variables or duplicate measurements.');
  disp=rss/df;
  diagnostics.push(['R²',fmt(1-rss/tss),'Adjusted R² = '+fmt(1-rss/tss*(n-1)/df)],['Residual standard error',fmt(Math.sqrt(disp)),df+' residual degrees of freedom'],['Maximum VIF',fmt(Math.max(...cov.slice(1).map((row,i)=>row[i+1]*n))),'Large values indicate correlated predictors.']);
 }
 const critical=logistic?1.95996398454:j.studentt.inv(.975,df);
 const params=b.map((_,i)=>{
  const T=i?b.map((_,h)=>h===i?1/sd[i-1]:0):[1,...m.map((v,h)=>-v/sd[h])];
  const estimate=dot(T,b),se=Math.sqrt(disp*dot(T,cov.map(row=>dot(row,T))));
  check(Number.isFinite(estimate)&&Number.isFinite(se)&&se>0,'Unstable fit. Check variable scaling.');
  const z=-Math.abs(estimate/se);
  const p=2*(logistic?j.normal.cdf(z,0,1):j.studentt.cdf(z,df));
  return {estimate,se,p,lo:estimate-critical*se,hi:estimate+critical*se};
 });
 return {params,diagnostics};
}
const api={sample,fit,rankTest,fmt,pval,check};
if(typeof module==='object')module.exports=api;else root.Models=api;
})(globalThis);
