// Minimal uncompressed OOXML packages. All cell contents are literal strings.
(function(){
'use strict';
const enc=new TextEncoder(),u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];
const table=Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);
 return n;
});
function zip(files,type){
 const parts=[],entries=[];
 let offset=0,size=0;
 for(const [path,xml] of Object.entries(files)){
  const name=enc.encode(path),data=enc.encode(xml);
  let crc=-1;
  for(const v of data)crc=(crc>>>8)^table[(crc^v)&255];
  const fields=[20,0,0,0,0,0,0,0,33,0,...u32(~crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0];
  const head=new Uint8Array([80,75,3,4,...fields,...name]);
  const entry=new Uint8Array([80,75,1,2,20,0,...fields,0,0,0,0,0,0,0,0,0,0,...u32(offset),...name]);
  parts.push(head,data);entries.push(entry);
  size+=entry.length;offset+=head.length+data.length;
 }
 const n=u16(entries.length);
 return new Blob([...parts,...entries,new Uint8Array([80,75,5,6,0,0,0,0,...n,...n,...u32(size),...u32(offset),0,0])],{type});
}
const x=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff\ud800-\udfff]/gu,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',pkg=ns+'package/2006/';
const relationships=items=>'<Relationships xmlns="'+pkg+'relationships">'+items.map(([type,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join('')+'</Relationships>';
globalThis.officeFile=function(format,headers,rows,title="Literature review",extra=[]){
 const excel=format==='xlsx',path=excel?'xl/workbook.xml':'word/document.xml';
 const mime='application/vnd.openxmlformats-officedocument.'+(excel?'spreadsheetml.sheet':'wordprocessingml.document');
 const sheet=ns+'spreadsheetml/2006/main';
 const files={'_rels/.rels':relationships([['officeDocument',path]])};
 let types='<Override PartName="/'+path+'" ContentType="'+mime+'.main+xml"/>';
 if(excel){
  files[path]='<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="'+x(title).replace(/"/g,"&quot;")+'" sheetId="1" r:id="rId1"/></sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']=relationships([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]);
  for(const [file,kind] of [['worksheets/sheet1','worksheet'],['styles','styles']])types+='<Override PartName="/xl/'+file+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+kind+'+xml"/>';
  files['xl/styles.xml']='<styleSheet xmlns="'+sheet+'"><fonts count="2"><font><sz val="11"/></font><font><b/><sz val="12"/><color rgb="FF164778"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2">'+[0,1].map(i=>'<xf fontId="'+i+'" fillId="0" borderId="0" numFmtId="0" xfId="0" applyAlignment="1" applyFont="1"><alignment vertical="top" wrapText="1"/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const col=j=>String.fromCharCode(65+j);
  files['xl/worksheets/sheet1.xml']='<worksheet xmlns="'+sheet+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="'+headers.length+'" width="38" customWidth="1"/></cols><sheetData>'+
  [headers,...rows].map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+col(j)+(i+1)+'" s="'+(i?0:1)+'" t="inlineStr"><is><t xml:space="preserve">'+x(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+col(headers.length-1)+(rows.length+1)+'"/></worksheet>';
  for(const [i,[name,labels,values]] of extra.entries()){
   const no=i+2;
   files[path]=files[path].replace('</sheets>','<sheet name="'+x(name).replace(/"/g,'&quot;')+'" sheetId="'+no+'" r:id="rId'+(no+1)+'"/></sheets>');
   files['xl/_rels/workbook.xml.rels']=files['xl/_rels/workbook.xml.rels'].replace('</Relationships>','<Relationship Id="rId'+(no+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+no+'.xml"/></Relationships>');
   types+='<Override PartName="/xl/worksheets/sheet'+no+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
   files['xl/worksheets/sheet'+no+'.xml']='<worksheet xmlns="'+sheet+'"><sheetData>'+[labels,...values].map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+col(j)+(i+1)+'" s="'+(i?0:1)+'" t="inlineStr"><is><t xml:space="preserve">'+x(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
  }
 }else{
  const p=(v,b=false)=>'<w:p><w:r>'+(b?'<w:rPr><w:b/><w:color w:val="164778"/><w:sz w:val="28"/></w:rPr>':'')+'<w:t xml:space="preserve">'+x(v).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>';
  files[path]='<w:document xmlns:w="'+ns+'wordprocessingml/2006/main"><w:body>'+p('GeoKloud · '+title,true)+rows.map((row,i)=>p((i+1)+'. '+row[0],true)+row.slice(1).map((v,j)=>p(headers[j+1]+' · '+(v||'—'))).join('')).join('')+'</w:body></w:document>';
 }
 files['[Content_Types].xml']='<Types xmlns="'+pkg+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+types+'</Types>';
 return zip(files,mime);
};
})();