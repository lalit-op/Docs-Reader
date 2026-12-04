'use strict';

(() => {
 const A='http://schemas.openxmlformats.org/drawingml/2006/main';
 const P='http://schemas.openxmlformats.org/presentationml/2006/main';
 const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const PKG='http://schemas.openxmlformats.org/package/2006/relationships';
 const CONTENT='application/vnd.openxmlformats-officedocument.presentationml.';
 const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const esc=value=>String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
 const emu=pixels=>Math.round(pixels*12700);
 const solid=color=>'<a:solidFill><a:srgbClr val="'+color.slice(1)+'"/></a:solidFill>';
 const rel=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+R+'/'+type+'" Target="'+target+'"/>';
 const rels=items=>XML+'<Relationships xmlns="'+PKG+'">'+items.join('')+'</Relationships>';
 const spaces=' xmlns:a="'+A+'" xmlns:r="'+R+'" xmlns:p="'+P+'"';
 const rootGroup='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
 const pos=item=>'<a:xfrm><a:off x="'+emu(item.x)+'" y="'+emu(item.y)+'"/><a:ext cx="'+emu(item.w)+'" cy="'+emu(item.h)+'"/></a:xfrm>';
 const geometry=type=>'<a:prstGeom prst="'+type+'"><a:avLst/></a:prstGeom>';
 const name=(id,label)=>'<p:cNvPr id="'+id+'" name="'+esc(label)+'"/>';
 const part=(path,type)=>'<Override PartName="/'+path+'" ContentType="'+CONTENT+type+'+xml"/>';

 function textShape(item,id) {
  const alignment={left:'l',center:'ctr',right:'r'}[item.align];
  const props='<a:rPr lang="en-US" sz="'+Math.round(item.size*100)+'" b="'+Number(item.bold)+'" i="'+Number(item.italic)+'">'+solid(item.color)+'<a:latin typeface="'+esc(item.font)+'"/></a:rPr>';
  const paragraphs=item.text.split('\n').map(line=>'<a:p><a:pPr algn="'+alignment+'"><a:lnSpc><a:spcPct val="110000"/></a:lnSpc></a:pPr><a:r>'+props+'<a:t xml:space="preserve">'+esc(line)+'</a:t></a:r><a:endParaRPr lang="en-US" sz="'+Math.round(item.size*100)+'"/></a:p>').join('');
  return '<p:sp><p:nvSpPr>'+name(id,'Text box '+id)+'<p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>'+pos(item)+geometry('rect')+'<a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"/><a:lstStyle/>'+paragraphs+'</p:txBody></p:sp>';
 }
 function shape(item,id) {
  return '<p:sp><p:nvSpPr>'+name(id,'Shape '+id)+'<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>'+pos(item)+geometry(item.type)+solid(item.color)+'<a:ln><a:noFill/></a:ln></p:spPr></p:sp>';
 }
 function picture(item,id,rid) {
  return '<p:pic><p:nvPicPr>'+name(id,item.alt)+'<p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId'+rid+'"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+pos(item)+geometry('rect')+'</p:spPr></p:pic>';
 }
 function notesSlide(text) {
  const placeholder=(id,type,label,content)=>'<p:sp><p:nvSpPr>'+name(id,label)+'<p:cNvSpPr/><p:nvPr><p:ph type="'+type+'"'+(type==='body'?' idx="1"':'')+'/></p:nvPr></p:nvSpPr><p:spPr/>'+content+'</p:sp>';
  const paragraphs=text.split('\n').map(line=>'<a:p><a:r><a:t xml:space="preserve">'+esc(line)+'</a:t></a:r></a:p>').join('');
  return XML+'<p:notes'+spaces+'><p:cSld><p:spTree>'+rootGroup+
   placeholder(2,'sldImg','Slide Image','')+
   placeholder(3,'body','Speaker Notes','<p:txBody><a:bodyPr/><a:lstStyle/>'+paragraphs+'</p:txBody>')+
   '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>';
 }
 window.makePowerPoint=async deck=>{
  const response=await fetch('blank.pptx');
  if (!response.ok) throw Error('PowerPoint template is unavailable');
  const zip=await JSZip.loadAsync(await response.arrayBuffer());
  const contents=[];
  const slideIds=[];
  const slideRels=[];
  const extensionTypes=new Map();
  for (const [index,slide] of deck.slides.entries()) {
   const n=index+1, rid=n+20;
   const path='ppt/slides/slide'+n+'.xml';
   const resources=[rel(1,'slideLayout','../slideLayouts/slideLayout7.xml')];
   const objects=[];
   if (slide.notes) {
    const notesPath='ppt/notesSlides/notesSlide'+n+'.xml';
    zip.file(notesPath,notesSlide(slide.notes));
    zip.file('ppt/notesSlides/_rels/notesSlide'+n+'.xml.rels',rels([rel(1,'notesMaster','../notesMasters/notesMaster1.xml'),rel(2,'slide','../slides/slide'+n+'.xml')]));
    contents.push(part(notesPath,'notesSlide'));
    resources.push(rel(2,'notesSlide','../notesSlides/notesSlide'+n+'.xml'));
   }
   for (const [i,item] of slide.items.entries()) {
    const objectId=i+2;
    if (item.type==='text') objects.push(textShape(item,objectId));
    else if (item.type==='image') {
     const match=/^data:image\/(png|jpeg|gif|webp);base64,(.+)$/i.exec(item.src);
     if (!match) throw Error('Unsupported picture data');
     let extension=match[1].toLowerCase(),bytes=match[2];
     if (extension==='webp') {
      const image = new Image();image.src=item.src;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      canvas.getContext('2d').drawImage(image,0,0);
      extension='png';bytes=canvas.toDataURL().split(',')[1];
     }
     extensionTypes.set(extension,'image/'+extension);
     const media='image'+n+'-'+objectId+'.'+extension;
     const imageId=objectId+10;
     zip.file('ppt/media/'+media,bytes,{base64:true});
     resources.push(rel(imageId,'image','../media/'+media));
     objects.push(picture(item,objectId,imageId));
    } else objects.push(shape(item,objectId));
   }
   zip.file(path,XML+'<p:sld'+spaces+'><p:cSld><p:bg><p:bgPr>'+solid(slide.background)+'<a:effectLst/></p:bgPr></p:bg><p:spTree>'+rootGroup+objects.join('')+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>');
   zip.file('ppt/slides/_rels/slide'+n+'.xml.rels',rels(resources));
   contents.push(part(path,'slide'));
   slideIds.push('<p:sldId id="'+(index+256)+'" r:id="rId'+rid+'"/>');
   slideRels.push(rel(rid,'slide','slides/slide'+n+'.xml'));
  }
  async function replace(path,transform) {
   zip.file(path,transform(await zip.file(path).async('string')));
  }
  await replace('ppt/presentation.xml',xml=>xml.replace(/<p:sldSz\b/, '<p:notesMasterIdLst><p:notesMasterId r:id="rId7"/></p:notesMasterIdLst><p:sldIdLst>'+slideIds.join('')+'</p:sldIdLst><p:sldSz').replace('type="screen4x3"','type="screen16x9"'));
  await replace('ppt/_rels/presentation.xml.rels',xml=>xml.replace('</Relationships>',slideRels.join('')+'</Relationships>'));
  await replace('[Content_Types].xml',xml=>{
   const defaults=[...extensionTypes].filter(([ext])=>!xml.includes('Extension="'+ext+'"')).map(([ext,mime])=>'<Default Extension="'+ext+'" ContentType="'+mime+'"/>');
   return xml.replace('</Types>',defaults.join('')+contents.join('')+'</Types>');
  });
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
 };
})();
