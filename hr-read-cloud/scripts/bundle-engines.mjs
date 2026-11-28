import {cpSync,mkdirSync,existsSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
const source=resolve('node_modules/pdfjs-dist'),target=resolve('web/vendor/pdfjs');
if(!existsSync(source))throw Error('Run npm install first.');
mkdirSync(target,{recursive:true});
for(const file of ['pdf.mjs','pdf.worker.mjs'])copyFileSync(resolve(source,'build',file),resolve(target,file));
for(const name of ['cmaps','standard_fonts','wasm','LICENSE'])if(existsSync(resolve(source,name)))cpSync(resolve(source,name),resolve(target,name),{recursive:true});
console.log('PDF.js bundled as first-party static assets; no CDN required at runtime.');
