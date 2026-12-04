'use strict';

const params=new URLSearchParams(location.search);
const kind=params.get('kind')==='sheet'?'sheet':'document';
const isSheet=kind==='sheet';
const main=document.querySelector('#editor'),toolbar=document.querySelector('#toolbar');
const title=document.querySelector('#project-title');
const key='hr.read.local.'+kind;
const status=document.createElement('span');status.className='editor-status';
status.setAttribute('role','status');
document.querySelector('.editor-actions').append(status);
let state={title:isSheet?'Untitled spreadsheet':'Untitled document',content:isSheet?{cells:{},rows:24,cols:10}:{html:''}};
let cloud,paper,formula,grid,active='A1';
let formulaDirty=false;
const cellButtons=new Map();
function button(text,onclick,parent=toolbar) {
 const node=document.createElement('button');node.type='button';node.textContent=text;node.addEventListener('click',onclick);parent.append(node);return node;
}
function cleanHtml(html) {
 const accepted=new Set(['P','DIV','BR','H1','H2','H3','B','STRONG','I','EM','U','UL','OL','LI','BLOCKQUOTE','S','SUB','SUP','HR']);
 const source=document.createElement('template');source.innerHTML=String(html||'');
 const output=document.createElement('div');
 function copy(node,parent) {
  if (node.nodeType===Node.TEXT_NODE) {parent.append(node.textContent);return;}
  if (node.nodeType!==Node.ELEMENT_NODE||['SCRIPT','STYLE','IFRAME','OBJECT','TEMPLATE'].includes(node.tagName)) return;
  const dest=accepted.has(node.tagName)?document.createElement(node.tagName.toLowerCase()):parent;
  if (dest!==parent) parent.append(dest);
  node.childNodes.forEach(child=>copy(child,dest));
 }
 source.content.childNodes.forEach(node=>copy(node,output));
 return output.innerHTML;
}
function normalize(data) {
 if (!data?.content) return state;
 const content=data.content;
 if (isSheet) {
  const rows=Math.max(1,Math.min(100,Math.floor(Number(content.rows)||24)));
  const cols=Math.max(1,Math.min(26,Math.floor(Number(content.cols)||10)));
  const cells=Object.fromEntries(Object.entries(content.cells||{}).filter(([key,value])=>{
   if (!/^[A-Z][1-9]\d{0,2}$/.test(key)||typeof value!=='string') return false;
   const [x,y]=hrSheet.coordinate(key);return x<cols&&y<rows&&value.length<=500;
  }));
  return {title:String(data.title||state.title).slice(0,100),content:{rows,cols,cells}};
 }
 return {title:String(data.title||state.title).slice(0,100),content:{html:cleanHtml(content.html)}};
}
try {
 if (!params.has('id')) {
  const prior=JSON.parse(localStorage.getItem(key));
  if (prior) state=normalize(prior);
 }
} catch {}
title.value=state.title;
function changed() {
 if (cloud?.isCloud()) {cloud.queueSave();return;}
 try {localStorage.setItem(key,JSON.stringify(state));status.textContent='Saved on this device';}
 catch {status.textContent='Device storage full';}
}
function canEdit() {return !cloud||cloud.canEdit();}
title.addEventListener('input',()=>{
 if (!canEdit()) {title.value=state.title;return;}
 state.title=title.value.trim()||(isSheet?'Untitled spreadsheet':'Untitled document');changed();
});
title.addEventListener('blur',()=>{title.value=state.title;});
function download(content,ext,mime) {
 const blob=content instanceof Blob?content:new Blob([content],{type:mime});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=url;link.download=state.title.replace(/[\\/:*?"<>|]/g,'-')+'.'+ext;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function pageEditor() {
 paper=document.createElement('div');paper.className='paper';paper.contentEditable='true';paper.setAttribute('role','textbox');paper.setAttribute('aria-multiline','true');paper.setAttribute('aria-label','Document body');paper.innerHTML=state.content.html;main.append(paper);
 const update=()=>{
  if (!canEdit()) {paper.innerHTML=state.content.html;return;}
  state.content.html=cleanHtml(paper.innerHTML);changed();
 };
 paper.addEventListener('input',update);
 paper.addEventListener('beforeinput',event=>{if (!canEdit()) event.preventDefault();});
 paper.addEventListener('paste',event=>{
  event.preventDefault();
  if (canEdit()) document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));
 });
 paper.addEventListener('drop',event=>event.preventDefault());
 for (const [label,command,arg] of [
  ['Paragraph','formatBlock','p'],['Heading','formatBlock','h2'],['Bold','bold'],['Italic','italic'],['Underline','underline'],
  ['Bullets','insertUnorderedList'],['Numbered list','insertOrderedList'],['Undo','undo'],['Redo','redo'],
 ]) {
  const tool=button(label,()=>{if(canEdit()){paper.focus();document.execCommand(command,false,arg);update();}});
  tool.addEventListener('mousedown',event=>event.preventDefault());
 }
 button('Download HTML',()=>download('<!doctype html><html lang="en"><meta charset="utf-8"><title>HR Read document</title><body>'+state.content.html+'</body></html>','html','text/html;charset=utf-8'));
 button('Print / PDF',()=>window.print());
}
function updateGrid() {
 const evaluate=hrSheet.evaluator(state.content.cells);
 for (const [address,node] of cellButtons) {
  const value=evaluate(address);
  node.textContent=value;
  node.setAttribute('aria-label',address+(value===''?'':', '+value));
  node.setAttribute('aria-selected',String(address===active));
 }
}
function commitFormula() {
 if (!formulaDirty||!canEdit()) return;
 const value=formula.value.trim();
 if (value) state.content.cells[active]=value;
 else delete state.content.cells[active];
 formulaDirty=false;updateGrid();changed();
}
function selectCell(address,edit=false) {
 commitFormula();
 active=address;
 formula.value=state.content.cells[address]||'';
 formula.previousElementSibling.value=address;
 for (const [name,node] of cellButtons) {
  node.tabIndex=name===active?0:-1;
  node.setAttribute('aria-selected',String(name===active));
 }
 if (edit) {formula.focus();formula.select();}
}
function drawGrid() {
 const scroll=[grid.parentElement.scrollLeft,grid.parentElement.scrollTop];
 cellButtons.clear();
 const {cols,rows}=state.content;
 const table=document.createElement('table');table.className='grid';table.setAttribute('role','grid');table.setAttribute('aria-label','Sheet 1');
 const head=table.createTHead().insertRow();
 for (let x=-1;x<cols;x++) {
  const label=document.createElement('th');label.scope='col';label.textContent=x<0?'':hrSheet.column(x);head.append(label);
 }
 const body=table.createTBody();
 for (let y=1;y<=rows;y++) {
  const row=body.insertRow();const label=document.createElement('th');label.scope='row';label.textContent=y;row.append(label);
  for(let x=0;x<cols;x++) {
   const address=hrSheet.column(x)+y;
   const node=document.createElement('button');node.type='button';node.dataset.cell=address;
   row.insertCell().append(node);cellButtons.set(address,node);
  }
 }
 grid.replaceChildren(table);
 grid.parentElement.scrollTo(...scroll);
 if (!cellButtons.has(active)) active='A1';
 updateGrid();selectCell(active);
}
function csv() {
 commitFormula();
 const evaluate=hrSheet.evaluator(state.content.cells);
 const escaped=value=>'"'+String(value).replaceAll('"','""')+'"';
 const rows=Array.from({length:state.content.rows},(_,row)=>Array.from({length:state.content.cols},(_,col)=>escaped(evaluate(hrSheet.column(col)+(row+1)))).join(','));
 download(rows.join('\r\n'),'csv','text/csv;charset=utf-8');
}
function sheetEditor() {
 button('Add row',()=>{if(canEdit()&&state.content.rows<100){commitFormula();state.content.rows++;drawGrid();changed();}});
 button('Add column',()=>{if(canEdit()&&state.content.cols<26){commitFormula();state.content.cols++;drawGrid();changed();}});
 button('Download CSV',csv);
 button('Download Excel',async()=>{commitFormula();try{download(await hrSheet.xlsx(state.content),'xlsx');}catch{status.textContent='Could not export Excel file';}});
 const bar=document.createElement('div');bar.className='formula-bar';
 const address=document.createElement('output');address.value='A1';address.setAttribute('aria-label','Selected cell');
 formula=document.createElement('input');formula.placeholder='Enter a value or formula, e.g. =SUM(A1:A5)';formula.setAttribute('aria-label','Cell value or formula');formula.maxLength=500;
 bar.append(address,formula);
 button('Apply',commitFormula,bar);
 main.before(bar);
 const wrapper=document.createElement('div');wrapper.className='grid-wrapper';grid=document.createElement('div');wrapper.append(grid);main.append(wrapper);
 grid.addEventListener('click',event=>{const cell=event.target.closest('[data-cell]');if(cell)selectCell(cell.dataset.cell,true);});
 grid.addEventListener('keydown',event=>{
  const node=event.target.closest('[data-cell]');if(!node)return;
  const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if (moves[event.key]) {
   event.preventDefault();const [x,y]=hrSheet.coordinate(node.dataset.cell),[dx,dy]=moves[event.key];
   const next=hrSheet.column(Math.max(0,Math.min(state.content.cols-1,x+dx)))+(Math.max(0,Math.min(state.content.rows-1,y+dy))+1);
   selectCell(next);cellButtons.get(next).focus();
  }
 });
 formula.addEventListener('input',()=>{
  if (!canEdit()) {formula.value=state.content.cells[active]||'';return;}
  formulaDirty=true;commitFormula();
 });
 formula.addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();commitFormula();cellButtons.get(active).focus();}
 });
 drawGrid();
}
if (isSheet) sheetEditor(); else pageEditor();
status.textContent='Saved on this device';
cloud=window.hrCloud({
 kind,read:()=>state,
 apply:data=>{
  state=normalize(data);title.value=state.title;
  if(isSheet){formulaDirty=false;drawGrid();}
  else paper.innerHTML=state.content.html;
 },
 controls:document.querySelector('#cloud-controls'),status,
});
