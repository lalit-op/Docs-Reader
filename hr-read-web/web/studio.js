'use strict';

const icons = {
 layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
 folder:'<path d="M3 6h7l2 2h9v11H3z"/>', play:'<path d="m8 5 12 7-12 7z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 note:'<path d="M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5"/>', sliders:'<path d="M5 4v16m7-16v16m7-16v16M2 8h6m1 7h6m1-5h6"/>',
 search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>', fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
 left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 undo:'<path d="m8 5-5 5 5 5m-5-5h12a5 5 0 0 1 0 10"/>', redo:'<path d="m16 5 5 5-5 5m5-5H9a5 5 0 0 0 0 10"/>',
 duplicate:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H4v12"/>', trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13m-8 3v6m4-6v6"/>',
 text:'<path d="M4 5h16M12 5v15M8 20h8"/>', image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m4 17 5-5 3 3 4-5 4 5"/>',
 rect:'<rect x="4" y="5" width="16" height="14" rx="1"/>', circle:'<circle cx="12" cy="12" r="8"/>',
 bold:'<path d="M7 4h6a4 4 0 0 1 0 8H7m0-8v16h7a4 4 0 0 0 0-8H7"/>', italic:'<path d="M11 4h8M5 20h8m2-16-6 16"/>',
 align:'<path d="M4 5h16M4 10h11M4 15h16M4 20h11"/>', down:'<path d="M12 4v13m-5-5 5 5 5-5M4 20h16"/>',
 up:'<path d="M12 18V5m-5 5 5-5 5 5M4 20h16"/>', palette:'<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>',
 print:'<path d="M7 8V4h10v4M7 17H4V8h16v9h-3M7 14h10v6H7z"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] || '') + '</svg>';
const $ = id => document.getElementById(id);
const canvas = $('slide');
const stage = $('stage');
const size = {width:960, height:540};
const params = new URLSearchParams(location.search);
const cloudId = params.get('id');
const storageKey = params.has('new')?'hr.read.slides.new.v1':'hr.read.slides.v1';
let cloud;
const fonts = ['Arial','Georgia','Trebuchet MS','Courier New','Verdana'];
const tabs = ['File','Home','Insert','Design','Slide Show','View'];
const themes = {
 'Indigo':{background:'#181b49',heading:'#ffffff',body:'#c6caf0',accent:'#6559f4'},
 'Paper':{background:'#ffffff',heading:'#17223c',body:'#465371',accent:'#4945db'},
 'Forest':{background:'#113630',heading:'#ffffff',body:'#ccede3',accent:'#35a98a'},
 'Dusk':{background:'#49283f',heading:'#ffffff',body:'#fae1ee',accent:'#d973a3'},
};

function id() { return crypto.randomUUID?.() || Math.random().toString(36).slice(2); }
function textItem(text, x, y, w, h, options = {}) {
 return {id:id(),type:'text',text,x,y,w,h,font:'Arial',size:30,color:'#202348',align:'left',bold:false,italic:false,...options};
}
function shapeItem(type, x, y, w, h, color) { return {id:id(),type,x,y,w,h,color}; }
function blankSlide(background='#ffffff', items=[]) { return {id:id(),background,items,notes:''}; }
function starter() {
 const cover = blankSlide('#181b49',[
  shapeItem('ellipse',676,82,180,180,'#6b60fb'),
  shapeItem('ellipse',741,159,160,160,'#373390'),
  shapeItem('rect',690,338,204,12,'#80e7d7'),
  shapeItem('rect',760,369,134,12,'#6a61fb'),
  textItem('HR  /  TEAM OPERATIONS',64,66,520,32,{size:20,bold:true,color:'#a9a2ff'}),
  textItem('Attendance\nOverview',60,129,591,178,{size:78,bold:true,color:'#ffffff'}),
  textItem('Monthly check-in and reporting',64,357,545,44,{size:30,color:'#c9cdf6'}),
  textItem('HR Read Studio',64,470,345,30,{size:19,color:'#a9a2ff'}),
 ]);
 cover.notes = 'Introduce the attendance review and the reporting period.';
 return {title:'Attendance Overview',slides:[
  cover,
  blankSlide('#f8f8ff',[
   textItem('Attendance at a glance',60,58,835,70,{size:56,bold:true}),
   shapeItem('rect',63,159,833,6,'#6559f4'),
   textItem('01   Review present and absent records\n\n02   Check leave and approved exceptions\n\n03   Confirm follow-up actions',68,212,825,260,{size:32}),
  ]),
  blankSlide('#edf8f5',[
   textItem('Next steps',62,63,825,75,{size:62,bold:true,color:'#124338'}),
   textItem('Confirm corrections, assign follow-ups,\nand set the next review date.',66,193,823,150,{size:42,color:'#205447'}),
   shapeItem('rect',67,410,160,13,'#33aa88'),
  ]),
 ]};
}

let deck = params.has('new')||cloudId?{title:'Untitled presentation',slides:[blankSlide()]}:starter();
let active = 0;
let selected = null;
let tab = 'Home';
let zoom = 100;
let scale = 1;
let showIndex = 0;
let editing = false;
let compact = false;
let undo = [];
let redo = [];
let toastTimer;
let pendingText = null;
let pendingNotes = null;

function normalize(raw) {
 const color = (value, fallback) => /^#[\da-f]{6}$/i.test(value) ? value : fallback;
 const finite = (value,min,max,fallback) => typeof value === 'number' && Number.isFinite(value) ? Math.max(min,Math.min(max,value)) : fallback;
 if (!raw || !Array.isArray(raw.slides) || !raw.slides.length || raw.slides.length > 1000) throw Error('This file is not a valid HR Slides project.');
 return {title:String(raw.title || 'Untitled presentation').slice(0,100),slides:raw.slides.map(slide => {
  if (!Array.isArray(slide?.items) || slide.items.length > 1000) throw Error('This file has invalid slide contents.');
  const items = slide.items.map(item => {
   if (!['text','rect','ellipse','image'].includes(item?.type)) throw Error('This project contains an unsupported object.');
   const out = {id:id(),type:item.type,x:finite(item.x,0,950,50),y:finite(item.y,0,530,50),w:finite(item.w,16,960,180),h:finite(item.h,16,540,70)};
   if (item.type==='image') {
    if (!/^data:image\/(png|jpeg|webp|gif);base64,[a-z\d+/=]+$/i.test(item.src)) throw Error('This project contains an invalid image.');
    out.src=item.src; out.alt=String(item.alt || 'Slide image'); return out;
   }
   out.color=color(item.color,'#202348');
   if (item.type==='text') Object.assign(out,{text:String(item.text??''),font:fonts.includes(item.font)?item.font:'Arial',size:finite(item.size,8,160,30),align:['left','center','right'].includes(item.align)?item.align:'left',bold:!!item.bold,italic:!!item.italic});
   return out;
  });
  return {...blankSlide(color(slide.background,'#ffffff'),items),notes:String(slide.notes??'')};
 })};
}

try {
 const raw = JSON.parse(localStorage.getItem(storageKey));
 if (raw && !cloudId) deck = normalize(raw);
} catch { $('saved').textContent = 'Previous draft unavailable'; }

const current = () => deck.slides[active];
const object = () => current().items.find(item => item.id === selected);
function snapshot() { return {deck:structuredClone(deck),active,selected}; }
function remember(previous=snapshot()) {
 undo.push(previous);
 if (undo.length>30) undo.shift();
 redo=[];
}
function persist() {
 if (cloud?.isCloud()) {cloud.queueSave();return;}
 try {
  localStorage.setItem(storageKey,JSON.stringify(deck));
  $('saved').textContent='Saved on this device';
 } catch { $('saved').textContent='Device storage full · export your draft'; }
}
function toast(message) {
 $('toast').textContent=message;
 $('toast').hidden=false;
 clearTimeout(toastTimer);
 toastTimer=setTimeout(() => {$('toast').hidden=true;},4000);
}
function mutate(change) {
 if (cloud&&!cloud.canEdit()) return;
 finishEdits();
 remember();
 change();
 persist();
 render();
}
function stepHistory(from,to) {
 finishEdits();
 const state=from.pop();
 if (!state) return;
 to.push(snapshot());
 ({deck,active,selected}=state);
 persist(); render();
}

function element(item, interactive=false) {
 const node=document.createElement('div');
 node.className='element '+item.type+'-element';
 Object.assign(node.style,{left:item.x+'px',top:item.y+'px',width:item.w+'px',height:item.h+'px'});
 if (item.type==='text') {
  Object.assign(node.style,{fontFamily:item.font,fontSize:item.size+'px',fontWeight:item.bold?'700':'400',fontStyle:item.italic?'italic':'normal',textAlign:item.align,lineHeight:'1.1',color:item.color});
  node.textContent=item.text;
 } else if (item.type==='image') {
  const image=new Image();
  image.src=item.src;
  image.alt=interactive?item.alt:'';
  image.draggable=false;
  node.append(image);
 } else {
  node.style.background=item.color;
  if (item.type==='ellipse') node.style.borderRadius='50%';
 }
 if (!interactive) return node;
 node.dataset.id=item.id;
 node.tabIndex=0;
 node.setAttribute('aria-label',item.type==='text' ? item.text.slice(0,90) || 'Text box' : item.alt || (item.type==='rect'?'Rectangle':'Ellipse'));
 if (item.id===selected) {
  node.classList.add('selected');
  const handle=document.createElement('span');
  handle.className='resize';
  handle.setAttribute('aria-hidden','true');
  node.append(handle);
 }
 node.addEventListener('pointerdown',event => drag(event,node,item));
 if (item.type==='text') node.addEventListener('dblclick',() => editText(item.id));
 node.addEventListener('keydown',event => {
  if (editing) return;
  if (event.key==='Enter') {
   event.preventDefault();
   if (item.type==='text') editText(item.id);
   else markSelected(item.id);
  }
 });
 return node;
}

function draw(container,slide,interactive=false) {
 container.style.background=slide.background;
 container.replaceChildren(...slide.items.map(item => element(item,interactive)));
}
function renderThumbs() {
 $('thumbs').replaceChildren(...deck.slides.map((slide,index) => {
  const button=document.createElement('button');
  button.className='thumb'+(index===active?' current':'');
  button.type='button';
  button.dataset.index=index;
  button.setAttribute('aria-label','Slide '+(index+1));
  if (index===active) button.setAttribute('aria-current','true');
  const number=document.createElement('span');
  number.className='thumb-number';
  number.textContent=index+1;
  const viewport=document.createElement('span');
  viewport.className='thumb-viewport';
  viewport.setAttribute('aria-hidden','true');
  const mini=document.createElement('span');
  mini.className='thumb-slide';
  mini.style.display='block';
  mini.style.position='relative';
  draw(mini,slide);
  viewport.append(mini);
  button.append(number,viewport);
  return button;
 }));
 fitThumbs();
}
function fitThumbs() {
 document.querySelectorAll('.thumb-viewport').forEach(view => {view.firstChild.style.transform='scale('+view.clientWidth/size.width+')';});
}
function fitCanvas() {
 const css=getComputedStyle(stage);
 const width=stage.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
 const height=stage.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom);
 scale=Math.max(.05,Math.min(width/size.width,height/size.height))*zoom/100;
 $('slide-frame').style.width=size.width*scale+'px';
 $('slide-frame').style.height=size.height*scale+'px';
 canvas.style.transform='scale('+scale+')';
 $('zoom-value').textContent=zoom+'%';
}
function selectSlide(index) {
 if (!deck.slides[index]) return;
 finishEdits();
 active=index;
 selected=null;
 render();
 $('thumbs').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});
}
function button(label,action,image,options={}) {
 return '<button type="button" data-action="'+action+'" aria-label="'+label+'" title="'+label+'"'+(options.disabled?' disabled':'')+(options.pressed===undefined?'':' aria-pressed="'+options.pressed+'"')+'>'+icon(image)+(options.short?'':label)+'</button>';
}
function group(name,commands) { return '<div class="tool-group"><div class="commands">'+commands.join('')+'</div><span class="group-name">'+name+'</span></div>'; }
function renderRibbon() {
 const item=object();
 const hasText=item?.type==='text';
 const onlyIcon={short:true};
 const disabledText={short:true,disabled:!hasText};
 const typeface='<select id="font" aria-label="Font family" '+(!hasText?'disabled':'')+'>'+fonts.map(font=>'<option '+(item?.font===font?'selected':'')+'>'+font+'</option>').join('')+'</select>';
 const fontSize='<select id="font-size" aria-label="Font size" '+(!hasText?'disabled':'')+'>'+Array.from(new Set([16,20,24,30,36,42,48,56,64,72,96,item?.size||30])).sort((a,b)=>a-b).map(n=>'<option '+(item?.size===n?'selected':'')+'>'+n+'</option>').join('')+'</select>';
 const actions={
  File:[group('Presentation',[button('New','newDeck','plus'),button('Open HR project','openProject','folder'),button('Save HR project','saveProject','down'),button('Export PowerPoint','pptx','down')])],
  Home:[
   group('History',[button('Undo','undo','undo',{...onlyIcon,disabled:!undo.length}),button('Redo','redo','redo',{...onlyIcon,disabled:!redo.length})]),
   group('Slide',[button('New slide','newSlide','plus'),button('Duplicate slide','duplicate','duplicate',onlyIcon),button('Delete slide','deleteSlide','trash',{...onlyIcon,disabled:deck.slides.length===1}),button('Move slide earlier','moveEarlier','up',{...onlyIcon,disabled:active===0}),button('Move slide later','moveLater','down',{...onlyIcon,disabled:active===deck.slides.length-1})]),
   group('Text',[typeface,fontSize,button('Bold','bold','bold',{...disabledText,pressed:!!item?.bold}),button('Italic','italic','italic',{...disabledText,pressed:!!item?.italic}),button('Cycle text alignment','align','align',disabledText)]),
   group('Objects',[button('Bring forward','forward','up',{...onlyIcon,disabled:!item||current().items.at(-1)===item}),button('Send backward','backward','down',{...onlyIcon,disabled:!item||current().items[0]===item}),button('Delete object','deleteObject','trash',{...onlyIcon,disabled:!item})])
  ],
  Insert:[group('Content',[button('Text box','text','text'),button('Image','image','image'),button('Rectangle','rect','rect'),button('Ellipse','ellipse','circle')]),group('Slide',[button('New slide','newSlide','plus')])],
  Design:[group('Apply to current slide',Object.keys(themes).map(name=>button(name,'theme:'+name,'palette')))],
  'Slide Show':[group('Start presentation',[button('From beginning','presentFirst','play'),button('From current slide','present','play')])],
  View:[group('Canvas',[button('Fit slide','fit','fit'),button(compact?'Show notes':'Hide notes','toggleNotes','note')]),group('Print',[button('Print slides','print','print')])],
 };
 $('tabs').innerHTML=tabs.map(name=>'<button class="tab '+(tab===name?'active':'')+'" data-tab="'+name+'" '+(tab===name?'aria-current="true"':'')+'>'+name+'</button>').join('');
 $('ribbon').innerHTML=actions[tab].join('');
}
function renderProperties() {
 const item=object();
 const input=(label,prop,value,type='number',extra='')=>'<label class="property">'+label+'<input type="'+type+'" data-prop="'+prop+'" value="'+value+'" '+extra+'></label>';
 const fields=[input('Background','background',current().background,'color')];
 if (item) {
  fields.unshift('<h3>'+({text:'Text box',rect:'Rectangle',ellipse:'Ellipse',image:'Image'}[item.type])+'</h3>');
  fields.push('<div class="property-grid">'+input('X','x',Math.round(item.x),'number','min="0" max="950"')+input('Y','y',Math.round(item.y),'number','min="0" max="530"')+input('Width','w',Math.round(item.w),'number','min="16" max="960"')+input('Height','h',Math.round(item.h),'number','min="16" max="540"')+'</div>');
  if (item.color) fields.push(input(item.type==='text'?'Text color':'Fill','color',item.color,'color'));
  if (item.type==='text') fields.push(button('Edit text','editText','text'));
 } else {
  fields.push('<p>Select an object to edit its position and appearance.</p>');
 }
 $('properties').innerHTML=fields.join('');
}
function render() {
 $('title').value=deck.title;
 $('notes').value=current().notes;
 $('notes').parentElement.style.display=compact?'none':'';
 $('position').textContent='Slide '+(active+1)+' of '+deck.slides.length;
 draw(canvas,current(),true);
 renderThumbs();
 renderRibbon();
 renderProperties();
 fitCanvas();
}
function markSelected(next) {
 if (selected===next) return;
 selected=next;
 for (const node of canvas.children) {
  const isSelected=node.dataset.id===selected;
  node.classList.toggle('selected',isSelected);
  node.querySelector('.resize')?.remove();
  if (isSelected) {
   const handle=document.createElement('span');
   handle.className='resize';
   handle.setAttribute('aria-hidden','true');
   node.append(handle);
  }
 }
 renderRibbon(); renderProperties();
}
function finishEdits() {
 if (editing) canvas.querySelector('.editing')?.blur();
 if (pendingNotes) {
  if (current().notes!==pendingNotes.deck.slides[active].notes) remember(pendingNotes);
  pendingNotes=null;
  persist();
 }
}
function editText(itemId) {
 if (cloud&&!cloud.canEdit()) return;
 const item=current().items.find(node=>node.id===itemId);
 if (!item || item.type!=='text' || editing) return;
 markSelected(itemId);
 const node=[...canvas.children].find(el=>el.dataset.id===itemId);
 pendingText=snapshot();
 editing=true;
 node.querySelector('.resize')?.remove();
 node.classList.add('editing');
 node.setAttribute('contenteditable','plaintext-only');
 node.focus();
 const range=document.createRange();
 range.selectNodeContents(node);
 const selection=window.getSelection();
 selection.removeAllRanges(); selection.addRange(range);
 node.addEventListener('blur',()=>{
  const value=node.innerText.replaceAll('\r','');
  if (value!==item.text) {
   remember(pendingText);
   item.text=value;
   persist();
  }
  editing=false;
  pendingText=null;
  const replacement=element(item,true);
  node.replaceWith(replacement);
  renderThumbs();
  if (!document.activeElement?.closest('#ribbon, #properties, #tabs')) {renderRibbon();renderProperties();}
 },{once:true});
}
function clamp(value,min,max) { return Math.max(min,Math.min(max,value)); }
function drag(event,node,item) {
 if (cloud&&!cloud.canEdit()) return;
 if (editing || event.button!==0) return;
 const resizing=event.target.classList.contains('resize');
 markSelected(item.id);
 const x=event.clientX,y=event.clientY,startX=item.x,startY=item.y,startW=item.w,startH=item.h;
 const previous=snapshot();
 let moved=false;
 function move(next) {
  const dx=(next.clientX-x)/scale,dy=(next.clientY-y)/scale;
  if (!moved && Math.hypot(dx,dy)*scale<4) return;
  moved=true;
  if (resizing) {
   item.w=Math.round(clamp(startW+dx,16,size.width-item.x));
   item.h=Math.round(clamp(startH+dy,16,size.height-item.y));
   node.style.width=item.w+'px'; node.style.height=item.h+'px';
  } else {
   item.x=Math.round(clamp(startX+dx,0,Math.max(0,size.width-item.w)));
   item.y=Math.round(clamp(startY+dy,0,Math.max(0,size.height-item.h)));
   node.style.left=item.x+'px'; node.style.top=item.y+'px';
  }
 }
 function stop() {
  window.removeEventListener('pointermove',move);
  window.removeEventListener('pointerup',stop);
  window.removeEventListener('pointercancel',stop);
  if (moved) {remember(previous);persist();render();}
 }
 window.addEventListener('pointermove',move);
 window.addEventListener('pointerup',stop);
 window.addEventListener('pointercancel',stop);
}

function addItem(item) {
 mutate(()=>{current().items.push(item);selected=item.id;});
}
function moveSlide(offset) {
 const next=active+offset;
 if (!deck.slides[next]) return;
 mutate(()=>{[deck.slides[active],deck.slides[next]]=[deck.slides[next],deck.slides[active]];active=next;});
}
function formatText(update) {
 finishEdits();
 if (object()?.type==='text') mutate(()=>update(object()));
}
function layer(offset) {
 const items=current().items;
 const index=items.findIndex(item=>item.id===selected);
 if (index<0 || !items[index+offset]) return;
 mutate(()=>{[items[index],items[index+offset]]=[items[index+offset],items[index]];});
}
function fileName(ext) {
 return (deck.title.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,'-')||'presentation')+'.'+ext;
}
function download(blob,name) {
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');
 link.href=url;
 link.download=name;
 document.body.append(link);
 link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function applyTheme(name) {
 const theme=themes[name];
 if (!theme) return;
 mutate(()=>{
  current().background=theme.background;
  current().items.forEach(item=>{
   if (item.type==='text') item.color=item.size>=50?theme.heading:theme.body;
   else if (item.type!=='image') item.color=theme.accent;
  });
 });
}
function fitShow() {
 const frame=$('show-slide');
 const dialog=$('presentation');
 const ratio=Math.min(dialog.clientWidth/size.width,dialog.clientHeight/size.height);
 frame.style.transform='scale('+ratio+')';
}
function showSlide(index) {
 showIndex=clamp(index,0,deck.slides.length-1);
 draw($('show-slide'),deck.slides[showIndex]);
 $('show-position').textContent=(showIndex+1)+' / '+deck.slides.length;
 document.querySelector('[data-action="prevShow"]').disabled=showIndex===0;
 document.querySelector('[data-action="nextShow"]').disabled=showIndex===deck.slides.length-1;
 fitShow();
}
function present(index) {
 finishEdits();
 if (!$('presentation').open) $('presentation').showModal();
 showSlide(index);
 $('presentation').querySelector('[data-action="exitShow"]').focus();
}
function printSlides() {
 finishEdits();
 const pages=document.createElement('div');
 pages.id='print-slides';
 for (const slide of deck.slides) {
  const page=document.createElement('section');
  page.className='print-page';
  const contents=document.createElement('div');
  contents.className='print-slide';
  draw(contents,slide);
  page.append(contents);
  pages.append(page);
 }
 document.body.append(pages);
 try {window.print();} finally {pages.remove();}
}
const actions={
 newSlide:()=>mutate(()=>{deck.slides.splice(++active,0,blankSlide());selected=null;}),
 duplicate:()=>mutate(()=>{const copy=structuredClone(current());copy.id=id();deck.slides.splice(++active,0,copy);selected=null;}),
 deleteSlide:()=>{if (deck.slides.length>1) mutate(()=>{deck.slides.splice(active,1);active=Math.min(active,deck.slides.length-1);selected=null;});},
 moveEarlier:()=>moveSlide(-1),
 moveLater:()=>moveSlide(1),
 undo:()=>stepHistory(undo,redo),
 redo:()=>stepHistory(redo,undo),
 text:()=>{addItem(textItem('Type your text',80,Math.min(410,96+current().items.length*13),480,80));editText(selected);},
 rect:()=>addItem(shapeItem('rect',130,150,230,125,'#6559f4')),
 ellipse:()=>addItem(shapeItem('ellipse',165,147,150,150,'#35a98a')),
 image:()=>$('image-file').click(),
 editText:()=>editText(selected),
 bold:()=>formatText(item=>{item.bold=!item.bold;}),
 italic:()=>formatText(item=>{item.italic=!item.italic;}),
 align:()=>formatText(item=>{const alignments=['left','center','right'];item.align=alignments[(alignments.indexOf(item.align)+1)%alignments.length];}),
 forward:()=>layer(1),
 backward:()=>layer(-1),
 deleteObject:()=>{if (object()) mutate(()=>{current().items=current().items.filter(item=>item.id!==selected);selected=null;});},
 fit:()=>{zoom=100;$('zoom').value=100;fitCanvas();stage.scrollTo(0,0);},
 toggleNotes:()=>{finishEdits();compact=!compact;render();},
 newDeck:()=>$('confirm-new').showModal(),
 openProject:()=>$('project-file').click(),
 saveProject:()=>{finishEdits();download(new Blob([JSON.stringify(deck)],{type:'application/json'}),fileName('hrslides'));},
 pptx:async()=>{finishEdits();try {const name=fileName('pptx');const blob=await window.makePowerPoint(structuredClone(deck));download(blob,name);toast('PowerPoint file exported');} catch {toast('Export failed. Save an HR project to keep your edits.');}},
 present:()=>present(active),
 presentFirst:()=>present(0),
 prevShow:()=>showSlide(showIndex-1),
 nextShow:()=>showSlide(showIndex+1),
 exitShow:()=>$('presentation').close(),
 print:printSlides,
};
document.querySelectorAll('[data-icon]').forEach(node=>node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon)));
document.addEventListener('pointerdown',event=>{
 if (editing && event.target.closest('[data-action],[data-tab],.thumb')) event.preventDefault();
});
document.addEventListener('click',event=>{
 const tool=event.target.closest('[data-action]');
 const nextTab=event.target.closest('[data-tab]');
 const thumb=event.target.closest('.thumb');
 if (tool) {
  const action=tool.dataset.action;
  if (action.startsWith('theme:')) applyTheme(action.slice(6));
  else actions[action]?.();
 } else if (nextTab) {
  finishEdits();
  tab=nextTab.dataset.tab;
  renderRibbon();
  $('tabs').querySelector('[aria-current="true"]')?.focus();
 } else if (thumb) {
  const index=Number(thumb.dataset.index);
  selectSlide(index);
  $('thumbs').querySelector('[aria-current="true"]')?.focus();
 }
});
canvas.addEventListener('click',event=>{if (event.target===canvas) {finishEdits();markSelected(null);}});
$('ribbon').addEventListener('change',event=>{
 if (event.target.id==='font') formatText(item=>{item.font=event.target.value;});
 if (event.target.id==='font-size') formatText(item=>{item.size=Number(event.target.value);});
});
$('properties').addEventListener('change',event=>{
 const {value,dataset:{prop}}=event.target;
 if (prop==='background') mutate(()=>{current().background=value;});
 else if (object() && prop==='color') mutate(()=>{object().color=value;});
 else if (object() && ['x','y','w','h'].includes(prop)) {
  if (value==='') {renderProperties();return;}
  const item=object();
  const bounds={x:[0,Math.max(0,960-item.w)],y:[0,Math.max(0,540-item.h)],w:[16,Math.max(16,960-item.x)],h:[16,Math.max(16,540-item.y)]};
  mutate(()=>{item[prop]=Math.round(clamp(Number(value),...bounds[prop]));});
 }
});
$('title').addEventListener('change',event=>{const name=event.target.value.trim()||'Untitled presentation';if(name!==deck.title) mutate(()=>{deck.title=name;});else event.target.value=name;});
$('title').addEventListener('keydown',event=>{if(event.key==='Enter') event.target.blur();});
$('notes').addEventListener('focus',()=>{pendingNotes=snapshot();});
$('notes').addEventListener('input',event=>{if (cloud&&!cloud.canEdit()) {event.target.value=current().notes;return;}current().notes=event.target.value;persist();});
$('notes').addEventListener('blur',finishEdits);
$('zoom').addEventListener('input',event=>{zoom=Number(event.target.value);fitCanvas();});
$('confirm-new').addEventListener('close',()=>{if ($('confirm-new').returnValue==='new') mutate(()=>{deck={title:'Untitled presentation',slides:[blankSlide()]};active=0;selected=null;tab='Home';});$('confirm-new').returnValue='';});
$('project-file').addEventListener('change',async event=>{
 const file=event.target.files[0];event.target.value='';
 if (!file) return;
 try {
  if (file.size>20*1024*1024) throw Error('Choose an HR project smaller than 20 MB.');
  const incoming=normalize(JSON.parse(await file.text()));
  mutate(()=>{deck=incoming;active=0;selected=null;tab='Home';});
  toast('Presentation opened');
 } catch(error) {toast(error instanceof SyntaxError?'Choose a valid HR Slides project.':error.message);}
});
$('image-file').addEventListener('change',async event=>{
 const file=event.target.files[0];event.target.value='';
 if (!file) return;
 if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size>8*1024*1024) {toast('Choose a PNG, JPEG, GIF, or WebP image under 8 MB.');return;}
 const target=current().id;
 const url=URL.createObjectURL(file);
 try {
  const image=new Image();image.src=url;await image.decode();
  const ratio=Math.min(1,1200/image.width,675/image.height);
  const bitmap=document.createElement('canvas');bitmap.width=Math.max(1,Math.round(image.width*ratio));bitmap.height=Math.max(1,Math.round(image.height*ratio));
  bitmap.getContext('2d').drawImage(image,0,0,bitmap.width,bitmap.height);
  if (target!==current().id) {toast('Select the original slide and insert the image again.');return;}
  const display=Math.min(1,560/image.width,340/image.height);
  const w=Math.max(16,Math.round(image.width*display)),h=Math.max(16,Math.round(image.height*display));
  const source=bitmap.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.85);
  addItem({id:id(),type:'image',x:(960-w)/2,y:(540-h)/2,w,h,src:source,alt:file.name});
 } catch {toast('This image could not be opened.');} finally {URL.revokeObjectURL(url);}
});
document.addEventListener('keydown',event=>{
 if ($('presentation').open) {
  if (['ArrowRight','ArrowDown',' ','PageDown'].includes(event.key)) {event.preventDefault();showSlide(showIndex+1);}
  if (['ArrowLeft','ArrowUp','PageUp'].includes(event.key)) {event.preventDefault();showSlide(showIndex-1);}
  return;
 }
 if ($('confirm-new').open) return;
 if (event.target.matches('input,textarea,select,[contenteditable]')) {
  if (event.key==='Escape' && editing) event.target.blur();
  return;
 }
 const command=event.ctrlKey||event.metaKey;
 if (command && ['z','y'].includes(event.key.toLowerCase())) {
  event.preventDefault();
  (event.shiftKey || event.key.toLowerCase()==='y')?actions.redo():actions.undo();
 }
 if (event.key==='Delete' && object()) {event.preventDefault();actions.deleteObject();}
 if (event.key==='Escape') markSelected(null);
});
new ResizeObserver(()=>{fitCanvas();fitThumbs();if($('presentation').open) fitShow();}).observe(stage);
window.addEventListener('resize',()=>{if($('presentation').open) fitShow();});
render();

cloud = window.hrCloud({
 kind:'slides',
 read:()=>({title:deck.title,content:{slides:deck.slides}}),
 apply:project=>{
  deck=normalize({title:project.title,slides:project.content.slides});
  active=Math.min(active,deck.slides.length-1);selected=null;undo=[];redo=[];render();
 },
 controls:$('cloud-controls'),status:$('saved'),
});
