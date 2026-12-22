import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/client',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
const assets={};const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const files=fs.readdirSync('web').sort(),digest=crypto.createHash('sha256');for(const name of files){digest.update(name);digest.update(fs.readFileSync(path.join('web',name)));}const assetVersion=digest.digest('hex').slice(0,12);
for(const name of files){const bytes=fs.readFileSync(path.join('web',name)),ext=path.extname(name),binary=['.webp','.jpg','.png','.woff2'].includes(ext);let body=bytes.toString(binary?'base64':'utf8');if(name==='fight-offline.mjs')body=body.replace('__FIGHT_BUILD__',assetVersion).replace('/*OFFLINE_MANIFEST*/[]',JSON.stringify(files.filter(f=>/^(games\.|fight(?:er)?[.-]|chess[.-]|pool[.-]|duel[.-]|three\.|newtop-logo\.|shuttle\.|config\.|arena\.|.*\.woff2)/.test(f)&&f!==name&&!f.endsWith('.txt'))));if(ext==='.mjs')body=body.replace(/(from\s+['"])(\.[^'"]+\.mjs)(['"])/g,(_,a,b,c)=>a+b+'?v='+assetVersion+c);if(ext==='.css')body=body.replace(/url\((['"]?)([\w-]+\.(?:woff2|jpg|png))\1\)/g,(_,quote,file)=>'url('+quote+file+'?v='+assetVersion+quote+')');if(ext==='.html')body=body.replace(/((?:src|href)=")([^":?#]+\.(?:mjs|css|jpg|woff2|png))(")/g,(_,a,b,c)=>a+b+'?v='+assetVersion+c);assets['/'+name]={type:types[ext]||'application/octet-stream',body,base64:binary};fs.writeFileSync(path.join('dist/client',name),binary?bytes:body);}
// Keep each ruleset in its own scope. Both clients and the Worker run
// the same pure rules, with no DOM code on the server.
const readEngine=name=>fs.readFileSync('web/'+name+'.mjs','utf8').replace(/^export /gm,'');
const worker=fs.readFileSync('server/worker.mjs','utf8').replace(/^import .*?;\r?\n/gm,'');
const engines=['chess','pool','fight'].map(name=>
 'const '+name+'Engine=(()=>{\n'+readEngine(name+'-engine')+'\nreturn {initial,'+(name==='fight'?'step,fighterIndex':'play')+'};})();'
);
fs.writeFileSync('dist/server/index.js',[
 'const EMBEDDED_ASSETS='+JSON.stringify(assets)+';',readEngine('engine'),...engines,worker
].join('\n'));
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built GitHub Pages frontend and shared API Worker.');
