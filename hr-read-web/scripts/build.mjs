import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';

const types={
 '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const files=await readdir('web');
const assets={};
for (const file of files) {
 const type=types[file.slice(file.lastIndexOf('.'))];
 if (type) assets['/'+file]=[type,(await readFile('web/'+file)).toString('base64')];
}
assets['/']=assets['/index.html'];
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/index.js','const ASSETS = '+JSON.stringify(assets)+';\n'+await readFile('worker/index.js','utf8'));
await writeFile('dist/.openai/hosting.json',await readFile('.openai/hosting.json'));
