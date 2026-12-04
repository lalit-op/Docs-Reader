const kinds = new Set(['document','sheet','slides']);
const PROJECT_ID = /^[a-f\d-]{36}$/i;
const MAX_CONTENT = 750000;
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json = (data,status=200) => Response.json(data,{status,headers});
const fail = (error,status) => json({error},status);

function actor(request) {
 const id=request.headers.get('oai-authenticated-user-id');
 const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()||'';
 return id?{id,email}:null;
}
function validProject(body) {
 return body && typeof body.title==='string' && body.title.trim().length>0 && body.title.length<=100 &&
  body.content && typeof body.content==='object' && !Array.isArray(body.content);
}
async function readJson(request) {
 if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
 if (Number(request.headers.get('content-length'))>MAX_CONTENT) return null;
 const reader=request.body?.getReader();
 if (!reader) return null;
 const decoder=new TextDecoder();
 let text='', size=0;
 for (;;) {
  const {value,done}=await reader.read();
  if (done) break;
  size+=value.byteLength;
  if (size>MAX_CONTENT) {await reader.cancel();return null;}
  text+=decoder.decode(value,{stream:true});
 }
 try {return JSON.parse(text+decoder.decode());} catch {return null;}
}
async function readProject(db,id,visitor) {
 const row=await db.prepare(`SELECT p.*, (p.owner_id=?) AS owner
  FROM projects p WHERE p.id=? AND (p.owner_id=? OR EXISTS
   (SELECT 1 FROM project_members m WHERE m.project_id=p.id AND m.email=?))`).bind(visitor.id,id,visitor.id,visitor.email).first();
 if (!row) return null;
 return {id:row.id,kind:row.kind,title:row.title,content:JSON.parse(row.content),
  revision:row.revision,updated_at:row.updated_at,owner:!!row.owner};
}
async function collection(request,db,visitor) {
 if (request.method==='GET') {
  const rows=await db.prepare(`SELECT p.id,p.kind,p.title,p.revision,p.updated_at,(p.owner_id=?) AS owner
   FROM projects p WHERE p.owner_id=? OR EXISTS
    (SELECT 1 FROM project_members m WHERE m.project_id=p.id AND m.email=?)
   ORDER BY p.updated_at DESC LIMIT 200`).bind(visitor.id,visitor.id,visitor.email).all();
  return json({projects:rows.results,account:visitor.email});
 }
 if (request.method!=='POST') return fail('Method unavailable',405);
 const body=await readJson(request);
 if (!validProject(body)||!kinds.has(body.kind)) return fail('Choose a title and a supported project under 750 KB.',400);
 const id=crypto.randomUUID();
 await db.prepare('INSERT INTO projects(id,owner_id,kind,title,content,updated_at) VALUES(?,?,?,?,?,?)')
  .bind(id,visitor.id,body.kind,body.title.trim(),JSON.stringify(body.content),Date.now()).run();
 return json(await readProject(db,id,visitor),201);
}
async function membership(request,db,project,visitor) {
 if (!project.owner) return fail('Only the project owner can manage access.',403);
 if (request.method==='GET') {
  const list=await db.prepare('SELECT email FROM project_members WHERE project_id=? ORDER BY email').bind(project.id).all();
  return json({members:list.results.map(row=>row.email)});
 }
 if (!['POST','DELETE'].includes(request.method)) return fail('Method unavailable',405);
 const body=await readJson(request);
 const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
 if (email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email===visitor.email) return fail('Enter a teammate’s email address.',400);
 if (request.method==='POST') {
  await db.prepare(`INSERT OR IGNORE INTO project_members(project_id,email)
   SELECT ?,? WHERE (SELECT COUNT(*) FROM project_members WHERE project_id=?)<100`).bind(project.id,email,project.id).run();
  const member=await db.prepare('SELECT email FROM project_members WHERE project_id=? AND email=?').bind(project.id,email).first();
  return member?json({email}):fail('This project has reached 100 collaborators.',400);
 }
 await db.prepare('DELETE FROM project_members WHERE project_id=? AND email=?').bind(project.id,email).run();
 return json({email});
}
async function projectRoute(request,db,visitor,id,subpath) {
 const project=await readProject(db,id,visitor);
 if (!project) return fail('Project unavailable for this account.',404);
 if (subpath==='members') return membership(request,db,project,visitor);
 if (request.method==='GET') return json(project);
 if (request.method!=='PUT') return fail('Method unavailable',405);
 const body=await readJson(request);
 if (!validProject(body)||!Number.isSafeInteger(body.revision)||body.revision<1) return fail('Invalid project or save exceeds 750 KB.',400);
 const result=await db.prepare(`UPDATE projects SET title=?,content=?,revision=revision+1,updated_at=?
  WHERE id=? AND revision=? AND (owner_id=? OR EXISTS
   (SELECT 1 FROM project_members m WHERE m.project_id=projects.id AND m.email=?))`)
  .bind(body.title.trim(),JSON.stringify(body.content),Date.now(),id,body.revision,visitor.id,visitor.email).run();
 if (!result.meta.changes) {
  const latest=await readProject(db,id,visitor);
  return latest?json({error:'A newer version is available.',latest},409):fail('Project unavailable for this account.',404);
 }
 return json({id,revision:body.revision+1});
}

export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  const path=url.pathname;
  if (path.startsWith('/api/')) {
   const visitor=actor(request);
   if (!visitor) return fail('Sign in with ChatGPT to open shared projects.',401);
   if (request.method!=='GET' && request.headers.get('origin')!==url.origin) return fail('Open the workspace to make changes.',403);
   if (!env.DB) return fail('Shared storage is temporarily unavailable.',503);
   try {
    if (path==='/api/projects') return await collection(request,env.DB,visitor);
    const [,api,collectionName,id,subpath,...extra]=path.split('/');
    if (api==='api' && collectionName==='projects' && PROJECT_ID.test(id||'') && (!subpath||subpath==='members') && !extra.length) {
     return await projectRoute(request,env.DB,visitor,id,subpath);
    }
    return fail('Page unavailable.',404);
   } catch(error) {
    console.error('HR Read project request',error.message);
    return fail('Shared storage could not complete the request.',503);
   }
  }
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
  const asset=Object.hasOwn(ASSETS,path)?ASSETS[path]:null;
  if (!asset) return new Response('Page unavailable.',{status:404,headers});
  return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset[1]),character=>character.charCodeAt(0)),{
   headers:{...headers,'Content-Type':asset[0],'Cache-Control':asset[0].startsWith('text/html')?'no-cache':'public, max-age=300'},
  });
 },
};
