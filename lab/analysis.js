(function(root){
'use strict';
const j=typeof module==='object'?require('./jstat.min.js'):root.jStat;
const sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>sum(a)/a.length;
const sq=(x,m=mean(x))=>sum(x.map(v=>(v-m)**2));
const variance=x=>sq(x)/(x.length-1);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const fmt=v=>typeof v==='number'?Number(v.toPrecision(6)):v;
const number=v=>{
 const s=String(v).trim();
 check(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(+s),'Use numeric data without units or thousands separators. Blank cells are omitted.');
 return +s;
};
const dot=(x,y)=>sum(x.map((v,i)=>v*y[i]));
// Symmetric Jacobi rotations. Each eigenvector is a column of V.
function eigen(A){
 const k=A.length,V=A.map((row,i)=>row.map((_,l)=>Number(l===i)));
 for(let step=0;step<80*k*k;step++){
  let p=0,q=1;
  for(let i=0;i<k;i++)for(let l=i+1;l<k;l++)if(Math.abs(A[i][l])>Math.abs(A[p][q])){p=i;q=l}
  if(Math.abs(A[p][q])<1e-11)return A.map((row,i)=>({value:Math.max(0,row[i]),vector:V.map(v=>v[i])})).sort((a,b)=>b.value-a.value);
  const a=A[p][p],b=A[q][q],d=A[p][q],angle=Math.atan2(2*d,b-a)/2,c=Math.cos(angle),s=Math.sin(angle);
  for(let i=0;i<k;i++){
   if(i!==p&&i!==q){
    const x=A[i][p],y=A[i][q];A[i][p]=A[p][i]=c*x-s*y;A[i][q]=A[q][i]=s*x+c*y;
   }
   const x=V[i][p],y=V[i][q];V[i][p]=c*x-s*y;V[i][q]=s*x+c*y;
  }
  A[p][p]=c*c*a+s*s*b-2*c*s*d;A[q][q]=s*s*a+c*c*b+2*c*s*d;A[p][q]=A[q][p]=0;
 }
 throw Error('Components did not converge.');
}
const guides={
 describe:'Check units, outliers and whether the sample represents your population.',
 cor:'Use independent paired observations. Check linearity, outliers and approximate bivariate normality for inference.',
 reg:'Check independence, a linear mean, constant residual variance and approximately normal errors. Association alone cannot establish cause.',
 trend:'Use numeric time in consistent units with one value per date. Residual autocorrelation or seasonality can invalidate ordinary regression inference.',
 paired:'Match each pair within a row. Check that differences are approximately normal and pairs are independent.',
 welch:'Use two independent groups. Check distributions and extreme observations, especially in small samples.',
 anova:'Check independent observations, roughly normal residuals and similar group variances. Follow up with adjusted pairwise comparisons if warranted.',
 chi:'Use one independent observation per row with mutually exclusive categories. Small expected counts weaken the approximation.',
 alpha:'Use items on compatible scales. Reverse-code negatively worded items first. Reliability does not establish validity.',
 pca:'Standardised variables use the sample correlation matrix. Review outliers, sample size and component stability. Coefficient signs can reverse.'
};
function analyse(method,headers,rows,ids){
 const names=ids.map(i=>headers[i]),k=ids.length,groups=['welch','anova','chi'].includes(method);
 check(new Set(ids).size===k&&k>=(method==='describe'?1:2),'Choose distinct variables.');
 check(k<=20,'Choose at most 20 items for this analysis.');
 const data=rows.map(r=>ids.map(i=>String(r[i]??'').trim())).filter(r=>r.every(Boolean))
  .map(r=>r.map((v,i)=>method==='chi'||groups&&i===0?v:number(v)));
 const n=data.length;
 check(n>=2,'At least two complete observations are required.');
 const cols=ids.map((_,i)=>data.map(r=>r[i])),[x,y]=cols;
 const twoSided=(t,df)=>t===0?1:Math.min(1,2*j.studentt.cdf(-Math.abs(t),df));
 const output=[],notes=[guides[method]];
 let chart={style:'line',points:x.map((v,i)=>[i+1,v]),x:'Row',y:names[0]};
 function add(label,value,detail=''){check(typeof value!=='number'||Number.isFinite(value),'Calculation outside the supported numeric range. Check the data.');output.push([label,fmt(value),detail])}
 function pvalue(p,label){
  check(Number.isFinite(p)&&p>=0&&p<=1,'Probability unavailable for these data.');
  add('p-value',p<.000001?'<0.000001':p,label);
  notes.push((p<.05?'Evidence against ':'Insufficient evidence against ')+label+' at α = 0.05, subject to the assumptions above.');
 }
 function test(diff,se,df,label){
  check(se>0&&Number.isFinite(df),'The test requires variation in the observations.');
  const t=diff/se,h=j.studentt.inv(.975,df)*se;
  if(method!=='reg'&&method!=='trend')add('Estimate',diff);add('95% confidence interval',fmt(diff-h)+' to '+fmt(diff+h));add('t',t);add('Degrees of freedom',df);
  pvalue(twoSided(t,df),label);
 }
 if(method==='describe'){
  const sorted=[...x].sort((a,b)=>a-b);
  function quant(p){const i=(n-1)*p,a=Math.floor(i);return sorted[a]+(i-a)*(sorted[Math.ceil(i)]-sorted[a])}
  const low=quant(.25),high=quant(.75),iqr=high-low;
  add('Mean',mean(x));add('Sample SD',Math.sqrt(variance(x)));add('Variance',variance(x));add('Minimum',sorted[0]);add('Q1',low);add('Median',quant(.5));add('Q3',high);add('Maximum',sorted[n-1]);add('IQR',iqr);
  add('Possible outliers',x.filter(v=>v<low-1.5*iqr||v>high+1.5*iqr).length,'1.5 × IQR rule');
  const bins=Math.min(20,Math.ceil(Math.sqrt(n))),w=(sorted.at(-1)-sorted[0])/bins;
  chart={style:'bar',points:Array.from({length:w?bins:1},(_,i)=>[fmt(sorted[0]+w*i),0]),x:'Bin start · '+names[0],y:'Count'};
  for(const v of x)chart.points[w?Math.min(bins-1,Math.floor((v-sorted[0])/w)):0][1]++;
 }else if(['cor','reg','trend'].includes(method)){
  check(n>=3&&sq(x)>0&&sq(y)>0,'Use at least three complete pairs with variation in both variables.');
  if(method==='trend')check(new Set(x).size===n,'Aggregate duplicate time points before estimating a trend.');
  const a=mean(x),b=mean(y),xx=sq(x),yy=sq(y),xy=sum(x.map((v,i)=>(v-a)*(y[i]-b)));
  const slope=xy/xx,intercept=b-slope*a,r=Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
  add('Pearson r',r);add('R²',r*r);
  const rss=sum(x.map((v,i)=>(y[i]-intercept-slope*v)**2));
  if(method!=='cor'){
   add('Intercept',intercept);add('Slope',slope,names[1]+' per unit of '+names[0]);
   notes.push('Estimated change per unit of '+names[0]+' is '+fmt(slope)+' in '+names[1]+'.');
  }
  if(rss<=1e-25*yy||Math.abs(r)===1)notes.push('Essentially perfect fit. Check for duplicate or derived variables. Inference withheld.');
  else if(method==='cor')pvalue(twoSided(r*Math.sqrt((n-2)/(1-r*r)),n-2),'zero population correlation');
  else test(slope,Math.sqrt(rss/(n-2)/xx),n-2,'zero linear slope');
  chart={style:method==='trend'?'line':'scatter',points:[...data].sort((a,b)=>a[0]-b[0]),x:names[0],y:names[1],fit:[intercept,slope]};
 }else if(method==='paired'){
  const d=x.map((v,i)=>v-y[i]);
  test(mean(d),Math.sqrt(variance(d)/n),n-1,'zero mean paired difference (first minus second)');
  chart.points=d.map((v,i)=>[i+1,v]);chart.y='Paired difference';
 }else if(groups){
  const map=new Map();
  for(const [g,v] of data){if(!map.has(g))map.set(g,[]);map.get(g).push(v)}
  const sets=[...map],g=sets.length;
  check(g>=2&&g<=50,'Choose a grouping variable with 2 to 50 categories.');
  chart={style:'bar',points:sets.map(([l,v])=>[l,method==='chi'?v.length:mean(v)]),x:names[0],y:method==='chi'?'Count':'Mean '+names[1]};
  if(method==='chi'){
   const levels=[...new Set(y)];check(levels.length>=2&&levels.length<=50,'Choose a second variable with 2 to 50 categories.');
   const totals=levels.map(l=>y.filter(v=>v===l).length);
   let stat=0,small=0;
   for(const [l,v] of sets)levels.forEach((level,i)=>{
    const obs=v.filter(z=>z===level).length,expected=v.length*totals[i]/n;
    stat+=(obs-expected)**2/expected;if(expected<5)small++;
    add(l+' × '+level,obs,'Expected '+fmt(expected));
   });
   const df=(g-1)*(levels.length-1);
   add('Pearson χ²',stat);add('Degrees of freedom',df);add('Cramér’s V',Math.sqrt(stat/n/Math.min(g-1,levels.length-1)));
   if(small)notes.push(small+' cells have expected counts below five. Asymptotic p-value withheld.');
   else pvalue(1-j.chisquare.cdf(stat,df),'independence of the two variables');
  }else{
   for(const [l,v] of sets){check(v.length>=2,'Each group needs at least two observations.');add(l,mean(v),'n = '+v.length+', SD = '+fmt(Math.sqrt(variance(v))))}
   if(method==='welch'){
    check(g===2,'Welch’s test requires exactly two groups.');
    const [[l,a],[m,b]]=sets,u=variance(a)/a.length,v=variance(b)/b.length;
    notes.push('Difference calculated as '+l+' minus '+m+'.');
    test(mean(a)-mean(b),Math.sqrt(u+v),(u+v)**2/(u*u/(a.length-1)+v*v/(b.length-1)),'equal group means');
   }else{
    const overall=mean(y),between=sum(sets.map(([,v])=>v.length*(mean(v)-overall)**2)),within=sum(sets.map(([,v])=>sq(v)));
    check(within>0,'ANOVA requires within-group variation.');
    const f=(between/(g-1))/(within/(n-g));
    add('F',f);add('Degrees of freedom',(g-1)+', '+(n-g));add('Eta squared',between/(between+within));
    pvalue(1-j.centralF.cdf(f,g-1,n-g),'equal means across all groups');
    if(Math.max(...sets.map(([,v])=>variance(v)))>4*Math.min(...sets.map(([,v])=>variance(v))))notes.push('Group variances differ substantially. Review equal-variance assumptions.');
   }
  }
 }else if(method==='alpha'){
  const total=data.map(sum);check(variance(total)>0,'Total score has zero variance.');
  const alpha=k/(k-1)*(1-sum(cols.map(variance))/variance(total));add('Cronbach’s alpha',alpha);
  if(alpha<0)notes.push('Negative alpha. Check item coding and construct consistency.');
  chart={style:'bar',points:cols.map((v,i)=>[names[i],mean(v)]),x:'Item',y:'Item mean'};
  for(const [i,v] of cols.entries())add(names[i],mean(v),'Item mean');
 }else{
  check(n>k,'Use more observations than selected variables.');
  const z=cols.map(col=>{const m=mean(col),s=Math.sqrt(variance(col));check(s>0,'Remove constant columns.');return col.map(v=>(v-m)/s)});
  const pcs=eigen(z.map(a=>z.map(b=>dot(a,b)/(n-1))));
  chart={style:'bar',points:pcs.map((p,i)=>['PC'+(i+1),p.value*100/k]),x:'Component',y:'Variance (%)'};
  pcs.forEach(({value,vector},i)=>{
   add('PC'+(i+1),value,'Eigenvalue · '+fmt(value*100/k)+'% variance');
   vector.forEach((v,l)=>add('PC'+(i+1)+' · '+names[l],v,'Eigenvector coefficient'));
  });
 }
 return {n,excluded:rows.length-n,output,notes,chart,names};
}
const api={analyse,guides};
if(typeof module==='object')module.exports=api;else root.Stats=api;
})(globalThis);