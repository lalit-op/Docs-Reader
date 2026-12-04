import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';

const db=new DatabaseSync(':memory:');
db.exec(await readFile(new URL('../drizzle/0000_workspace.sql',import.meta.url),'utf8'));
const DB={
 prepare(sql) {
  return {bind(...args) {
   const statement=db.prepare(sql);
   return {
    first:()=>statement.get(...args)??null,
    all:()=>({results:statement.all(...args)}),
    run:()=>({meta:statement.run(...args)}),
   };
  }};
 },
};
const port=Number(process.env.PORT||4173);
const server=createServer(async (request,response)=>{
 try {
  const url=new URL(request.url,'http://'+request.headers.host);
  const testActor=process.env.HR_READ_TEST_ACCOUNTS==='1'?String(request.headers['x-test-actor']||'local'):'local';
  const headers=new Headers(request.headers);
  headers.set('oai-authenticated-user-id',testActor);
  headers.set('oai-authenticated-user-email',testActor+'@example.test');
  const body=['GET','HEAD'].includes(request.method)?undefined:request;
  const result=await worker.fetch(new Request(url,{method:request.method,headers,body,duplex:'half'}),{DB});
  response.writeHead(result.status,Object.fromEntries(result.headers));
  response.end(Buffer.from(await result.arrayBuffer()));
 } catch(error) {
  response.writeHead(500);response.end(error.message);
 }
});
server.listen(port,'0.0.0.0',()=>console.log('HR Read development preview listening on port '+server.address().port));
