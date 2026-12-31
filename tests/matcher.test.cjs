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

test('reverse coverage counts each source position once, even with repeated manuscript passages',()=>{
 const s=engine(text+' '+text);
 s.compare({text,name:'short abstract',kind:'abstract'});
 const [d]=s.finish().details;
 assert.equal(d.forward,24);assert.equal(d.back,12);assert.equal(d.size,12);assert(!d.identical);
});
test('only complete text equality qualifies, including references, case and punctuation',()=>{
 const full=text+'\nReferences\n1. Report.';
 const s=engine(text,false,full);
 for(const completeText of [full.replaceAll(' ','  '),full+' Extra',full.toLowerCase(),full.slice(0,-1),null]){
  s.compare({name:'comparison',kind:'document',text,completeText});
 }
 s.compare({name:'abstract',kind:'abstract',text,completeText:full});
 assert.deepEqual(s.finish().details.map(d=>d.identical),[true,false,false,false,false,false]);
});
test('single-source warning independent of overall coverage',()=>{
 const passage=Array.from({length:160},(_,i)=>'w'+i).join(' ');
 const s=engine(passage+' '+'different '.repeat(5800));
 s.compare({name:'reference',kind:'abstract',text:passage+' '+'extra '.repeat(76)});
 const [d]=s.finish().details;
 assert(d.substantial);assert.equal(d.back,160);assert.equal(d.size,236);
 assert.equal(require('../matcher.js').percent(d.back,d.size),'67.8%');
 assert.equal(require('../matcher.js').percent(9999,10000),'>99.9%');
});
test('publication clues come from the header, not the bibliography',()=>{
 const {titleMatch,titleCandidate}=require('../matcher.js');
 const title='Causes and Effects of Flooding in Nigeria: A Review';
 const body='International Journal of Social Science\nDOI: 10.47191/ijsshr/v5-i10-16\n'+title+'\nABSTRACT: Text';
 assert.equal(titleCandidate(body),title);
 assert(titleMatch(body,title));
 assert(!titleMatch('An unrelated paper\nIntroduction\ncontent\nReferences\n'+title,title));
});

test('safety searches require subject evidence beyond place and ambiguous insecurity terms',()=>{
 const q=['insecurity northern nigeria spatial urban geospatial','patients food insecurity urban'];
 for(const title of [
 'Geospatial Settlement Data and Immunization Reach in Polio SIAs: Evidence from Axis of Intractable Transmission States in Northern Nigeria',
 'Food insecurity, ultra-processed food consumption, diet quality, and quality of life among young adults',
 'Gendered Pathways to Missed and Zero-Dose Polio Vaccination in Children in Nigeria',
 'Food Insecurity and Mortality From Digestive Tract Diseases in the United States',
 'Food Insecurity Among Patients with Chronic Pain in an Urban Slum of Delhi'
 ])assert.equal(rank(title,'A spatial study of urban communities in Northern Nigeria',q),0);
 assert(rank('Insecurity, Livelihoods, and Welfare in Northern Nigeria','',q)>0);
 assert(rank('Food Insecurity and Mortality From Digestive Tract Diseases','',['food insecurity mortality'])>0);
});
