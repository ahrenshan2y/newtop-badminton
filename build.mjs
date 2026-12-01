import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/client',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
const assets={};const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.jpg':'image/jpeg'};
const files=fs.readdirSync('web').sort(),digest=crypto.createHash('sha256');for(const name of files){digest.update(name);digest.update(fs.readFileSync(path.join('web',name)));}const assetVersion=digest.digest('hex').slice(0,12);
for(const name of files){const bytes=fs.readFileSync(path.join('web',name)),ext=path.extname(name),binary=ext==='.jpg';let body=bytes.toString(binary?'base64':'utf8');if(ext==='.mjs')body=body.replace(/(from\s+['"])(\.[^'"]+\.mjs)(['"])/g,(_,a,b,c)=>a+b+'?v='+assetVersion+c);if(ext==='.html')body=body.replace(/((?:src|href)=")([^":?#]+\.(?:mjs|css|jpg))(")/g,(_,a,b,c)=>a+b+'?v='+assetVersion+c);assets['/'+name]={type:types[ext]||'application/octet-stream',body,base64:binary};fs.writeFileSync(path.join('dist/client',name),binary?bytes:body);}
const engine=fs.readFileSync('web/engine.mjs','utf8').replace(/^export /gm,'');const worker=fs.readFileSync('server/worker.mjs','utf8').replace(/^import .*?;\r?\n/,'');
fs.writeFileSync('dist/server/index.js','const EMBEDDED_ASSETS='+JSON.stringify(assets)+';\n'+engine+'\n'+worker);
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built GitHub Pages frontend and shared API Worker.');
