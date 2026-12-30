const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const domain=fs.readFileSync('CNAME','utf8').trim();
const pages=fs.readdirSync('.').filter(name=>name.endsWith('.html'));
for(const name of pages){
 const html=fs.readFileSync(name,'utf8');
 for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  const parsed=new URL(url,'https://'+domain+'/'+name);
  if(parsed.hostname!==domain)continue;
  const file=parsed.pathname.slice(1)||'index.html';
  assert(fs.existsSync(file),name+' missing '+file);
  if(parsed.hash&&file.endsWith('.html'))assert(fs.readFileSync(file,'utf8').includes('id="'+parsed.hash.slice(1)+'"'),name+' missing '+url);
 }
 assert(!html.includes('../logo.png')&&!html.includes('geokloudconsulting.com/research/'));
}
for(const file of fs.readdirSync('.').filter(name=>name.endsWith('.css'))){
 for(const [,url] of fs.readFileSync(file,'utf8').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)){
  if(!/^(data:|https?:|#)/.test(url))assert(fs.existsSync(path.resolve(url)),url);
 }
}
console.log('Checked',pages.length,'pages and local asset links');
