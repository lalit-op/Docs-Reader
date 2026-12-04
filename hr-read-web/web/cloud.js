'use strict';

window.hrCloud = function connectCloud({kind, read, apply, controls, status}) {
 const url=new URL(location.href);
 let id=url.searchParams.get('id');
 let project=null;
 let pending=false;
 let saving=false;
 let conflict=null;
 let enabled=!id;
 let timer;
 let loadFailed=false;
 const localKey=()=>id?'hr.cloud.pending.'+id:null;
 const setStatus=value=>{status.textContent=value;};
 const button=(label,handler)=>{
  const node=document.createElement('button');
  node.type='button';node.textContent=label;node.addEventListener('click',handler);return node;
 };
 const save=button(id?'Save now':'Save to cloud', saveNow);
 const share=button('Share',openSharing);
 share.disabled=true;
 save.disabled=!!id;
 controls.classList.add('cloud-controls');
 controls.append(save,share);
 const dialog=document.createElement('dialog');
 dialog.className='cloud-modal';
 dialog.setAttribute('aria-label','Project sharing');
 document.body.append(dialog);

 async function api(path='',method='GET',body) {
  const response=await fetch('/api/projects'+path,{
   method,cache:'no-store',
   ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),
  });
  const data=await response.json().catch(()=>({}));
  if (!response.ok) throw Object.assign(Error(data.error||'Cloud storage is unavailable.'),{status:response.status,latest:data.latest});
  return data;
 }
 function recovery() {
  try {return localKey()?JSON.parse(localStorage.getItem(localKey())):null;} catch {return null;}
 }
 function saveRecovery() {
  try {if (localKey()) localStorage.setItem(localKey(),JSON.stringify({...read(),revision:project.revision}));} catch {}
 }
 function clearRecovery(key=localKey()) {
  try {if (key) localStorage.removeItem(key);} catch {}
 }
 function cloudReady(value) {
  if (value.kind!==kind) throw Error('This project belongs to another editor.');
  if (!Number.isSafeInteger(value.revision)||value.revision<1) throw Error('Could not read this project.');
  apply(value);
  project=value;enabled=true;loadFailed=false;pending=false;conflict=null;
  save.disabled=false;share.disabled=false;save.textContent='Save now';
  setStatus('Saved to cloud');
 }
 async function load() {
  if (!id) return;
  try {
   const recent=await api('/'+id);
   const draft=recovery();
   cloudReady(recent);
   if (draft && draft.title && draft.content) {
    apply(draft);pending=true;
    if (draft.revision===recent.revision) {
     setStatus('Recovered unsaved edits');
     queueSave();
    } else {
     conflict=recent;setStatus('Your draft and cloud version differ');
     showConflict();
    }
   }
  } catch(error) {
   loadFailed=true;save.disabled=false;save.textContent='Retry loading';
   setStatus(error.message);
   const draft=recovery();
   if (draft?.title&&draft?.content) {
    try {apply(draft);setStatus('Recovered local copy · cloud unavailable');} catch {}
   }
  }
 }
 function queueSave() {
  clearTimeout(timer);
  if (!project) return;
  pending=true;saveRecovery();
  if (conflict) return;
  setStatus('Unsaved cloud changes');
  timer=setTimeout(saveNow,1000);
 }
 async function saveNow() {
  if (saving) return;
  if (loadFailed) {await load();return;}
  if (id&&!enabled) return;
  if (conflict) {showConflict();return;}
  if (project&&!pending) {await checkRemote();return;}
  clearTimeout(timer);
  const snapshot=structuredClone(read());
  saving=true;save.disabled=true;setStatus('Saving to cloud…');
  try {
   if (!project) {
    const created=await api('','POST',{kind,...snapshot});
    id=created.id;project=created;enabled=true;
    url.searchParams.set('id',id);url.searchParams.delete('new');
    window.history.replaceState(null,'',url);
    share.disabled=false;
    save.textContent='Save now';
   } else {
    const result=await api('/'+id,'PUT',{...snapshot,revision:project.revision});
    project={...project,...result};
   }
   pending=JSON.stringify(read())!==JSON.stringify(snapshot);
   if (pending) queueSave();
   else {clearRecovery();setStatus('Saved to cloud');}
  } catch(error) {
   if (error.status===409&&error.latest) {
    conflict=error.latest;pending=true;setStatus('Cloud conflict · your draft is preserved');showConflict();
   } else {
    setStatus(error.message);
   }
  } finally {
   saving=false;save.disabled=false;
  }
 }
 async function checkRemote() {
  if (document.hidden||!project||pending||saving||conflict) return;
  try {
   const latest=await api('/'+id);
   if (!pending&&!saving&&!conflict&&latest.revision>project.revision) {
    cloudReady(latest);
    setStatus('Updated from cloud');
   }
  } catch(error) {if (error.status===404) setStatus('Cloud project access is unavailable');}
 }
 function heading(title,description) {
  const h=document.createElement('h2');h.textContent=title;
  const p=document.createElement('p');p.textContent=description;
  dialog.replaceChildren(h,p);
 }
 function openDialog() {if (!dialog.open) dialog.showModal();}
 function showConflict() {
  heading('A teammate saved a newer version','Keep your changes as a new cloud project, or load the latest shared version.');
  const actions=document.createElement('div');actions.className='modal-actions';
  const copy=button('Save my draft as a copy',async()=>{
   copy.disabled=true;
   try {
    const draft=read();
    const created=await api('','POST',{kind,...draft,title:(draft.title||'Untitled').slice(0,92)+' (copy)'});
    location.href=(kind==='slides'?'/slides.html?':'/editor.html?kind='+kind+'&')+'id='+encodeURIComponent(created.id);
   } catch(error) {report(error.message);copy.disabled=false;}
  });
  actions.append(copy,
   button('Load shared version',()=>{const latest=conflict;clearRecovery();cloudReady(latest);dialog.close();}),
   button('Keep reviewing draft',()=>dialog.close()));
  dialog.append(actions);openDialog();
 }
 function report(message) {
  let note=dialog.querySelector('.cloud-message');
  if (!note) {note=document.createElement('p');note.className='cloud-message';note.setAttribute('role','status');dialog.append(note);}
  note.textContent=message;
 }
 async function openSharing() {
  if (!project) return;
  heading('Share this project','Teammates need access to the private HR Read website and must sign in with the email added here.');
  const link=document.createElement('input');link.className='shared-link';link.readOnly=true;link.value=location.href;
  link.setAttribute('aria-label','Project link');
  dialog.append(link,button('Copy link',async()=>{try {await navigator.clipboard.writeText(link.value);report('Link copied.');}catch {link.select();}}),
   button('Close',()=>dialog.close()));
  openDialog();
  if (!project.owner) return;
  const form=document.createElement('form');form.className='member-row';
  const email=document.createElement('input');email.type='email';email.required=true;email.maxLength=254;email.placeholder='Teammate’s email';email.setAttribute('aria-label','Teammate’s email');
  const submit=document.createElement('button');submit.textContent='Add editor';
  form.append(email,submit);
  const members=document.createElement('ul');
  dialog.append(form,members);
  const refresh=async()=>{
   const data=await api('/'+id+'/members');
   members.replaceChildren(...data.members.map(address=>{
    const item=document.createElement('li');
    const remove=button('Remove',async()=>{
     remove.disabled=true;
     try {await api('/'+id+'/members','DELETE',{email:address});await refresh();}
     catch(error) {report(error.message);remove.disabled=false;}
    });
    remove.setAttribute('aria-label','Remove '+address);
    item.append(address,remove);return item;
   }));
  };
  form.addEventListener('submit',async event=>{
   event.preventDefault();submit.disabled=true;
   try {await api('/'+id+'/members','POST',{email:email.value});email.value='';await refresh();}
   catch(error) {report(error.message);}
   finally {submit.disabled=false;}
  });
  try {await refresh();} catch(error) {report(error.message);}
 }
 if (id) {
  setStatus('Opening cloud project…');
  load();
 }
 window.addEventListener('beforeunload',event=>{if (pending) {event.preventDefault();event.returnValue='';}});
 setInterval(checkRemote,6000);
 return {queueSave, canEdit:()=>enabled, isCloud:()=>!!id};
};
