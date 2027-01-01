const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const domain=fs.readFileSync('CNAME','utf8').trim();
const pages=['index.html',...fs.readdirSync('.').filter(name=>fs.existsSync(name+'/index.html')).map(name=>name+'/index.html')];
for(const name of pages){
 const html=fs.readFileSync(name,'utf8');
 for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  const parsed=new URL(url,'https://'+domain+'/'+name.replace('index.html',''));
  if(parsed.hostname!==domain)continue;
  assert(!parsed.pathname.endsWith('.html'),name+' old route '+url);
  const file=parsed.pathname.slice(1)+(parsed.pathname.endsWith('/')?'index.html':'');
  assert(fs.existsSync(file),name+' missing '+file);
  if(parsed.hash&&file.endsWith('.html'))assert(fs.readFileSync(file,'utf8').includes('id="'+parsed.hash.slice(1)+'"'),name+' missing '+url);
 }
 assert(!html.includes('../logo.png')&&!html.includes('geokloudconsulting.com/research/'));
}
for(const file of fs.readdirSync('.').filter(name=>name.endsWith('.css'))){
 for(const [,url] of fs.readFileSync(file,'utf8').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)){
  if(!/^(data:|https?:|#)/.test(url))assert(fs.existsSync(path.resolve(url.split("?")[0])),url);
 }
}
// Check the known-good original bytes, including any trailing binary data.
const {createHash}=require('node:crypto');
const originals={
  "logo.png": "5aba90d63f5979193f8aa8cbbf721eac7bdcf3164e5be94c17e3e7042a82f855",
  "assets/field-landscape.webp": "856bdf2173ccb9e4bf55d62c83e5e26363cfacd5dbf4278f45c03ee48c32c07d",
  "assets/river-landscape.webp": "3b4d55ca20cc67509e02e456227d0816e1838be9e883e2d2db2a9f9e41b62bea",
  "assets/urban-landscape.webp": "3042972c1f7c1b5771fe568210a1d1f00fd7929ae519eb075b420a9985ce7e50"
};
for(const [file,expected] of Object.entries(originals)){
 assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),expected,file+' differs from the verified original');
}
console.log('Checked',pages.length,'pages and local asset links');
