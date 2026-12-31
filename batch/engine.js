/* GeoKloud institutional comparison pilot. All positions use the extracted word stream. */
(function(root){
'use strict';
const width=10,templateWidth=6;
const canonical=t=>t.normalize('NFC').trim().replace(/\s+/gu,' ');
function tokens(text){
 return Array.from(text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu),m=>({key:m[0].normalize('NFC').toLowerCase(),start:m.index,end:m.index+m[0].length}));
}
const run=(keys,i,n)=>keys.slice(i,i+n).join(' ');
function analyse(files,referenceMode=false,template=''){
 if(files.length<2||files.length>40)throw Error('Select 2–40 documents.');
 if(files.reduce((n,f)=>n+f.text.length,template.length)>3000000)throw Error('Use a smaller batch (3 million characters including the template).');
 const supplied=tokens(template).map(t=>t.key),mask=new Set();
 if(template.trim()&&supplied.length<templateWidth)throw Error('A template needs at least six words.');
 for(let i=0;i<=supplied.length-templateWidth;i++)mask.add(run(supplied,i,templateWidth));
 const index=new Map(),pairs=new Map();
 let total=0;
 const docs=files.map((f,id)=>{
  const list=tokens(f.text),keys=list.map(t=>t.key);
  total+=keys.length;
  if(total>250000)throw Error('Split this batch into groups of at most 250,000 words.');
  if(list.length<width)throw Error('Document '+(id+1)+' has fewer than ten readable words.');
  const excluded=new Uint8Array(list.length);
  if(mask.size)for(let i=0;i<=keys.length-templateWidth;i++){
   if(mask.has(run(keys,i,templateWidth)))excluded.fill(1,i,i+templateWidth);
  }
  let eligible=0;
  // Literal keys avoid fingerprint collisions. Never join across excluded words.
  for(let i=0;i<=keys.length-width;i++){
   if(mask.size&&excluded.subarray(i,i+width).includes(1))continue;
   const k=run(keys,i,width);
   let records=index.get(k);
   if(!records){records=[];index.set(k,records)}
   let record=records.at(-1);
   if(!record||record.id!==id){record={id,starts:[]};records.push(record)}
   record.starts.push(i);eligible++;
  }
  const removed=excluded.reduce((a,b)=>a+b,0);
  return {id,name:f.name,list,keys,text:f.text,removed,eligible,partial:!!f.incomplete,available:list.length-removed};
 });
 for(let a=0;a<(referenceMode?1:docs.length-1);a++){
  for(let b=a+1;b<docs.length;b++){
   const left=docs[a],right=docs[b];
   pairs.set(a*files.length+b,{a,b,left:new Uint8Array(left.list.length),right:new Uint8Array(right.list.length),
    identical:!left.partial&&!right.partial&&canonical(left.text)===canonical(right.text),
    usable:!!(left.eligible&&right.eligible),seeds:[]});
  }
 }
 for(const group of index.values()){
  if(group.length<2||referenceMode&&group[0].id!==0)continue;
  for(let i=0;i<(referenceMode?1:group.length-1);i++)for(let j=i+1;j<group.length;j++){
   const l=group[i],r=group[j],p=pairs.get(l.id*files.length+r.id);
   for(const x of l.starts)p.left.fill(1,x,x+width);
   for(const y of r.starts)p.right.fill(1,y,y+width);
   if(p.seeds.length<8&&(!p.seeds.length||l.starts[0]>=p.seeds.at(-1).x+width)){
    p.seeds.push({x:l.starts[0],y:r.starts[0]});
   }
  }
 }
 const rows=[];
 const context=(d,start,n)=>{
  const a=d.list[start].start,b=d.list[start+n-1].end;
  return {word:start+1,before:d.text.slice(Math.max(0,a-70),a),quote:d.text.slice(a,b),after:d.text.slice(b,b+70)};
 };
 for(const p of pairs.values()){
  const l=docs[p.a],r=docs[p.b],count=v=>v.reduce((a,b)=>a+b,0);
  const x=count(p.left),y=count(p.right),examples=[];
  let end=-1;
  for(const seed of p.seeds){
   if(seed.x<end)continue;
   let n=width;
   while(n<80&&seed.x+n<l.keys.length&&seed.y+n<r.keys.length&&p.left[seed.x+n]&&p.right[seed.y+n]&&l.keys[seed.x+n]===r.keys[seed.y+n])n++;
   examples.push([context(l,seed.x,n),context(r,seed.y,n)]);end=seed.x+n;
  }
  rows.push({a:p.a,b:p.b,x,y,identical:p.identical,usable:p.usable,examples,
   priority:p.identical?2:p.usable?Math.max(x/l.available,y/r.available):-1});
 }
 rows.sort((a,b)=>b.priority-a.priority||b.x+b.y-a.x-a.y);
 return {mode:referenceMode?'First document against references':'Every submission pair',width,templateWidth,templateUsed:!!mask.size,
  docs:docs.map(({id,name,removed,available,partial,eligible})=>({id,name,removed,available,partial,eligible})),rows};
}
if(typeof module==='object')module.exports={analyse};
else root.onmessage=event=>{
 try{const {files,referenceMode,template}=event.data;root.postMessage({result:analyse(files,referenceMode,template)})}
 catch(e){root.postMessage({error:e.message})}
};
})(globalThis);
