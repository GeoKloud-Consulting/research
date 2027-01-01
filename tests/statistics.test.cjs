const test=require('node:test'),assert=require('node:assert/strict');
const {analyse}=require('../lab/analysis.js');
// Expected results from SciPy and NumPy, independently calculated on the same arrays.
const x=[2,4,5,6,8,11,12,14],y=[7,4,11,9,13,10,19,20],z=[4,11,2,8,2,4,9,8];
function calculate(name,...cols){
 const ids=cols.map((_,i)=>i);
 return analyse(name,ids.map(String),cols[0].map((_,i)=>cols.map(col=>col[i])),ids);
}
function approximately(r,field,ref){
 const v=r.output.find(x=>x[0]===field)?.[1];
 assert(Math.abs(v-ref)<Math.max(1,Math.abs(ref))*0.000006,field+' = '+v);
}
test('summary, regression, correlation and trend',()=>{
 approximately(calculate('describe',x),'Median',7);
 for(const m of ['cor','reg','trend']){
  const r=calculate(m,x,y);approximately(r,'Pearson r',.852078941);
  approximately(r,'p-value',.007220396);
  if(m!=='cor'){approximately(r,'Slope',1.11752988);approximately(r,'Intercept',2.96414343)}
 }
 approximately(calculate('cor',[1,2,1,2],[1,1,2,2]),'p-value',1);
});
test('paired, unequal variance and one-way comparisons',()=>{
 approximately(calculate('paired',x,y),'t',-3.716603514);
 approximately(calculate('paired',x,y),'p-value',.007489458);
 approximately(calculate('welch',[1,1,1,2,2,2,2,2],y),'p-value',.067195787);
 approximately(calculate('anova',[1,1,1,2,2,2,3,3],y),'p-value',.009724249);
});
test('contingencies, reliability and principal components',()=>{
 const data=[[10,20],[22,16]].flatMap((r,i)=>r.flatMap((n,l)=>Array.from({length:n},()=>[i,l])));
 approximately(analyse('chi',['a','b'],data,[0,1]),'p-value',.043924695);
 approximately(calculate('alpha',x,y,z),'Cronbach’s alpha',.653108851);
 const pcs=calculate('pca',x,y,z);
 [1.87856073,.9850225,.13641678].forEach((n,i)=>approximately(pcs,'PC'+(i+1),n));
});
test('missing data, invalid types and constant predictors',()=>{
 assert.equal(calculate('describe',[1,null,2,'']).excluded,2);
 assert.throws(()=>calculate('describe',[1,'abc',4]));
 assert.throws(()=>calculate('reg',[1,1,1],[1,3,4]));
 assert.throws(()=>calculate('trend',[1,1,2],[1,3,4]));
});
test('recommendations use complete groups and respect paired or unsupported designs',()=>{
 const {suggest}=require('../lab/analysis.js');
 const rows=[['A',3],['B',4],['C','']];
 const choose=d=>suggest('compare',d,rows,[0,1]).method;
 assert.equal(choose('independent'),'welch');
 rows[2][1]=0;
 assert.equal(choose('independent'),'anova');
 assert.equal(choose('paired'),'paired');
 for(const d of ['repeated','clustered'])assert.equal(choose(d),null);
 for(const d of ['binary','ordinal'])assert.equal(suggest('association',d,rows,[0,1]).method,null);
});
test('report keeps withheld inference and missing data visible',()=>{
 for(const r of [calculate('cor',x,x),calculate('reg',x,x),calculate('chi',[1,2],[3,4])]){
  assert.match(r.interpretation,/withheld/);
  assert.doesNotMatch(r.interpretation,/p =|undefined|NaN|95% CI/);
 }
 assert.match(calculate('describe',[1,2,null]).notes.join(' '),/missingness/);
});
test('interpretation uses the selected contrast and the numerical evidence',()=>{
 const a=calculate('paired',x,y);
 assert.match(a.interpretation,/0 minus 1/);
 assert.match(a.interpretation,/provide evidence against/);
 assert.match(a.interpretation,/95% CI/);
 assert.match(calculate('welch',[1,1,1,2,2,2,2,2],y).interpretation,/insufficient evidence/);
});
