'use strict';
const kinds={document:'Document',sheet:'Spreadsheet',slides:'Presentation'};
const projectPath=project=>project.kind==='slides'?'/slides.html?id='+project.id:'/editor.html?kind='+project.kind+'&id='+project.id;
const list=document.querySelector('#project-list');
const search=document.querySelector('#search');
let projects=[];
function empty(message) {
 const p=document.createElement('p');p.className='empty';p.textContent=message;
 list.replaceChildren(p);
}
function render() {
 const query=search.value.trim().toLowerCase();
 const matches=projects.filter(p=>p.title.toLowerCase().includes(query));
 if (!matches.length) {empty(query?'No matching projects.':'Create a project and choose Save to cloud to see it here.');return;}
 list.replaceChildren(...matches.map(project=>{
  const a=document.createElement('a');a.className='project-row';a.href=projectPath(project);
  const type=document.createElement('span');type.className='project-kind '+project.kind;type.textContent=kinds[project.kind];
  const title=document.createElement('strong');title.textContent=project.title;
  const info=document.createElement('small');info.textContent=(project.owner?'Owned':'Shared')+' · '+new Date(project.updated_at).toLocaleDateString();
  a.append(type,title,info);return a;
 }));
}
async function loadProjects() {
 try {
  const response=await fetch('/api/projects',{cache:'no-store'});
  if (!response.ok) throw Error(response.status===401?'Sign in to see cloud projects.':'Cloud projects are temporarily unavailable.');
  const data=await response.json();projects=data.projects;
  document.querySelector('#account').textContent=data.account||'';
  render();
 } catch(error) {empty(error.message);}
}
search.addEventListener('input',render);
loadProjects();

document.querySelector('.launch').addEventListener('click',async event=>{
 const link=event.target.closest('[data-create]');
 if (!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
 event.preventDefault();
 if (link.getAttribute('aria-busy')==='true') return;
 link.setAttribute('aria-busy','true');
 const kind=link.dataset.create;
 const defaults={
  document:{html:''},
  sheet:{cells:{},rows:24,cols:10},
  slides:{slides:[{id:crypto.randomUUID(),background:'#ffffff',items:[],notes:''}]},
 };
 try {
  const response=await fetch('/api/projects',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({kind,title:'Untitled '+kinds[kind].toLowerCase(),content:defaults[kind]}),
  });
  if (response.ok) {location.href=projectPath(await response.json());return;}
 } catch {}
 location.href=link.href;
});
