const test=require('node:test');
const assert=require('node:assert/strict');
const {rank,engine}=require('../matcher.js');
const text='Among local households reported flooding displaced families near the eastern railway bridge';
const scan=(passage,source)=>{
 const s=engine(passage);
 s.compare({name:'Test',text:source});
 return s.finish();
};
test('exact matches ignore case and punctuation, duplicate sources count once',()=>{
 const s=engine(text);
 for(const name of ['A','B'])s.compare({name,text:text.toUpperCase().replace('FLOODING','FLOODING,')});
 assert.equal(s.finish().count,12);
 assert.equal(s.finish().matches.length,2);
});
test('edited and rearranged passages do not inflate exact overlap',()=>{
 for(const edited of [text.replace('displaced','affected'),text.replace('families near','near families')]){
  const r=scan(text,edited);
  assert.equal(r.count,0);assert.equal(r.matches[0].near,edited);
 }
});
test('unrelated, very short and internal-only sources',()=>{
 const s=engine(text+' '+text,true);
 assert.equal(s.compare({name:'short',text:'too short'}),false);
 s.compare({name:'other',text:'Vegetation indices are computed from reflectance data and used for monitoring seasonal changes.'});
 assert.equal(s.finish().count,0);assert(s.finish().matches.every(m=>m.internal));
});
test('city names alone do not determine relevance',()=>{
 const queries=['open spaces crime owerri city centre'];
 const relevant=rank('A GIS-based analysis of open space and the likelihood of crime hotspot in Abuja city centre','',queries);
 assert(relevant>0);
 for(const title of ['Sociodemographic and risk factors of cervical cancer among female staff of Federal Medical Centre, Owerri, Imo State, Nigeria','Analysis of Rainfall Trend and Pattern in Owerri, Imo State, Nigeria','Information and directional signages on utilization of university library resources by postgraduate students of National Open University Nigeria, Owerri Study Centre','The topology of cyberspace and cybercrime journeys','Childhood socioeconomic status and adult health']){
  assert.equal(rank(title,'',queries),0);
 }
});
