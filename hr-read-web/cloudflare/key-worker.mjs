import workspace from '../dist/server/index.js';

const cookieName = '__Host-hr_read';
const cookieFlags = 'Path=/; Secure; HttpOnly; SameSite=Lax';
const noStore = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const validKey = /^[A-Za-z0-9_-]{43}$/;

const page = (error=false) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HR Read | Sign in</title><style>body{font:16px system-ui;color:#1b2340;background:#f4f6fc;display:grid;place-items:center;min-height:100vh;margin:0}main{box-sizing:border-box;width:min(90vw,390px);background:white;padding:30px;border:1px solid #dfe4f1;border-radius:16px}h1{margin:0 0 8px;font-size:1.6rem}p{line-height:1.5}form,label{display:grid;gap:8px}form{gap:14px}input,button{font:inherit;padding:10px;border:1px solid #dfe4f1;border-radius:8px;min-width:0}button{background:#443dbd;color:white;border:0;cursor:pointer}small{color:#a52f39}</style><main><h1>HR Read Studio</h1><p>Enter your workspace access key.</p><form method="post" action="/session"><label>Access key<input name="access_key" type="password" required minlength="43" maxlength="43" autocomplete="current-password"></label>${error?'<small role="alert">That access key was rejected.</small>':''}<button type="submit">Open workspace</button></form></main></html>`, {
 status:error?403:200,headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin'},
});
function cookie(request) {
 return (request.headers.get('Cookie')||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
}
async function owner(key,env) {
 const target=env.HR_READ_KEY_DIGEST;
 if (!validKey.test(key)||!/^[0-9a-f]{64}$/.test(target||'')) return null;
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));
 let difference=0;
 for (const [index,byte] of digest.entries()) difference|=byte^Number.parseInt(target.slice(index*2,index*2+2),16);
 if (difference) return null;
 return {id:'hr-read-owner',email:env.HR_READ_OWNER_EMAIL||'owner@hr-read.invalid'};
}
function redirect(setCookie) {
 return new Response(null,{status:303,headers:{...noStore,Location:'/','Set-Cookie':setCookie}});
}
async function loginKey(request) {
 if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get('content-type')||'')) return '';
 const reader=request.body?.getReader();
 if (!reader) return '';
 const decoder=new TextDecoder();
 let text='',bytes=0;
 for (;;) {
  const {value,done}=await reader.read();
  if (done) break;
  bytes+=value.byteLength;
  if (bytes>512) {await reader.cancel();return '';}
  text+=decoder.decode(value,{stream:true});
 }
 return new URLSearchParams(text+decoder.decode()).get('access_key')||'';
}
export default {
 async fetch(request,env,ctx) {
  const url=new URL(request.url);
  const path=url.pathname;
  if (path==='/session'||path==='/session/logout') {
   if (request.method==='GET'||request.method==='HEAD') return new Response(null,{status:303,headers:{...noStore,Location:'/'}});
   if (request.method!=='POST'||request.headers.get('Origin')!==url.origin) return new Response('Open the workspace to sign in or out.',{status:403,headers:noStore});
   if (path==='/session/logout') return redirect(`${cookieName}=; ${cookieFlags}; Max-Age=0`);
   const key=await loginKey(request);
   if (!await owner(key,env)) return page(true);
   return redirect(`${cookieName}=${key}; ${cookieFlags}; Max-Age=43200`);
  }
  const visitor=await owner(cookie(request),env);
  if (!visitor) {
   if ((path==='/'||path==='/index.html')&&request.method==='GET') return page();
   return path.startsWith('/api/')?Response.json({error:'Sign in to HR Read first.'},{status:401,headers:noStore}):
    new Response(null,{status:302,headers:{...noStore,Location:'/'}});
  }
  const headers=new Headers(request.headers);
  headers.set('oai-authenticated-user-id',visitor.id);
  headers.set('oai-authenticated-user-email',visitor.email);
  const result=await workspace.fetch(new Request(request,{headers}),env,ctx);
  if (request.method==='GET'&&(path==='/'||path==='/index.html')&&result.ok) {
   const form='<form method="post" action="/session/logout" style="margin-top:12px"><button type="submit">Sign out</button></form>';
   const html=(await result.text()).replace('id="account"></div>','id="account"></div>'+form);
   const responseHeaders=new Headers(result.headers);
   responseHeaders.set('Referrer-Policy','same-origin');
   return new Response(html,{status:result.status,headers:responseHeaders});
  }
  return result;
 },
};
