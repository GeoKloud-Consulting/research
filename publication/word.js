function publicationWord(d){
 const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships';
 const esc=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff\ud800-\udfff]/gu,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const files={},links=[],mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
 function paragraph(value,size=24,center=false,heading=false){
  return '<w:p><w:pPr>'+(heading?'<w:keepNext/>':'')+'<w:spacing w:line="480" w:lineRule="auto"/>'+(center?'<w:jc w:val="center"/>':'')+(heading?'<w:outlineLvl w:val="0"/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'+(size>24?'<w:b/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+esc(value)+'</w:t></w:r></w:p>';
 }
 function figure(f){
  const id=links.length+1,path='media/figure'+id+(f.src.startsWith('data:image/png')?'.png':'.jpg');
  files['word/'+path]=Uint8Array.from(atob(f.src.split(',')[1]),c=>c.charCodeAt(0));
  links.push('<Relationship Id="img'+id+'" Type="'+rel+'/image" Target="'+path+'"/>');
  const scale=Math.min(5500000/f.width,6400000/f.height);
  const dims='cx="'+Math.round(f.width*scale)+'" cy="'+Math.round(f.height*scale)+'"';
  return '<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent '+dims+'/><wp:docPr id="'+id+'" name="Figure '+id+'"/><a:graphic><a:graphicData uri="'+ns+'drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="Figure '+id+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="img'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+dims+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'+paragraph('Figure '+id+'. '+f.caption,24,true);
 }
 let body=paragraph(d.title,32,true)+(d.author?paragraph(d.author,24,true):'');
 for(const section of d.sections){
  if(!section.text.trim()&&!section.figures.length)continue;
  if(section.heading)body+=paragraph(section.heading,28,false,true);
  if(section.text)body+=section.text.split(/\r?\n/).map(line=>paragraph(line)).join('');
  body+=section.figures.map(figure).join('');
 }
 const relationships=s=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+s+'</Relationships>';
 files['[Content_Types].xml']='<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="'+mime+'.main+xml"/></Types>';
 files['_rels/.rels']=relationships('<Relationship Id="doc" Type="'+rel+'/officeDocument" Target="word/document.xml"/>');
 files['word/_rels/document.xml.rels']=relationships(links.join(''));
 files['word/document.xml']='<w:document xmlns:w="'+ns+'wordprocessingml/2006/main" xmlns:r="'+rel+'" xmlns:wp="'+ns+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+ns+'drawingml/2006/main" xmlns:pic="'+ns+'drawingml/2006/picture"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:bottom="1440" w:right="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>';
 return new Blob([StudyExport.zip(files)],{type:mime});
}
