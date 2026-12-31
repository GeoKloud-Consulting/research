const test=require('node:test');
const assert=require('node:assert/strict');
const {analyse}=require('../batch/engine.js');
const a='Satellite observations document changes in shoreline vegetation after the rainy season';
const b='Students measured daytime temperature across sixteen monitoring sites in the city';
const c='Geologists recorded variations in mineral content along the eastern ridge today';
const docs=(...values)=>values.map((text,i)=>({name:'doc'+i,text}));
test('counts each direction independently, including repeated passages',()=>{
 const p=analyse(docs(a,a+' '+a)).rows[0];
 assert.deepEqual([p.x,p.y,p.identical],[11,22,false]);
});
test('all pairs versus one draft, with unchanged input IDs',()=>{
 assert.equal(analyse(docs(a,b,c,a)).rows.length,6);
 const r=analyse(docs(a,b,c,a),true);
 assert.equal(r.rows.length,3);assert.equal(r.rows[0].b,3);assert(r.rows[0].identical);
});
test('reordering preserves passage coverage without claiming identity',()=>{
 const p=analyse(docs(a+' '+b,b+' '+a)).rows[0];
 assert.equal(p.x,22);assert.equal(p.y,22);assert(!p.identical);
 assert.equal(p.examples[0][0].quote,p.examples[0][1].quote);
});
test('exclude a common handout without joining fragments across it',()=>{
 const p=analyse(docs(a+' '+b,a+' '+c),false,a);
 assert.equal(p.rows[0].x,0);assert.equal(p.docs[0].removed,11);
 const halves=a.split(' ');halves.splice(5,0,b);
 assert.equal(analyse(docs(halves.join(' '),a),false,b).rows[0].x,0);
});
test('short, fully excluded or incomplete submissions do not yield a clean result',()=>{
 assert.throws(()=>analyse(docs(a,'Too short')));
 assert(!analyse(docs(a,a+' extra'),false,a).rows[0].usable);
 const f=docs(a,a);f[1].incomplete=true;assert(!analyse(f).rows[0].identical);
});
test('case, punctuation and Unicode spacing',()=>{
 const r=analyse(docs(a,a.toUpperCase()+'.',a.replaceAll(' ','  ')));
 assert(r.rows[0].identical);assert(r.rows.every(p=>p.x===11));assert.equal(r.rows.filter(p=>p.identical).length,1);
});
test('maximum class size and unique, unrelated submissions',()=>{
 const files=Array.from({length:40},(_,i)=>({name:'doc',text:Array.from({length:150},(_,j)=>'d'+i+'term'+j).join(' ')}));
 const r=analyse(files);assert.equal(r.rows.length,780);assert(r.rows.every(p=>!p.x&&!p.y));
});
