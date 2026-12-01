import fs from 'node:fs';import path from 'node:path';
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/client',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
const assets={};const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.jpg':'image/jpeg'};
for(const name of fs.readdirSync('web')){const bytes=fs.readFileSync(path.join('web',name)),ext=path.extname(name),binary=ext==='.jpg';assets['/'+name]={type:types[ext]||'application/octet-stream',body:bytes.toString(binary?'base64':'utf8'),base64:binary};fs.copyFileSync(path.join('web',name),path.join('dist/client',name));}
const engine=fs.readFileSync('web/engine.mjs','utf8').replace(/^export /gm,'');const worker=fs.readFileSync('server/worker.mjs','utf8').replace(/^import .*?;\r?\n/,'');
fs.writeFileSync('dist/server/index.js','const EMBEDDED_ASSETS='+JSON.stringify(assets)+';\n'+engine+'\n'+worker);
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built GitHub Pages frontend and shared API Worker.');
