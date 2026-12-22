// Registered only on explicit download and scoped to games.html.
const version='__FIGHT_BUILD__',files=/*OFFLINE_MANIFEST*/[];
const cacheId='newtop-direct-'+version;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(cacheId);
 const queue=[...files];
 await Promise.all(Array.from({length:4},async()=>{
  while(queue.length){
   const f=queue.pop();
   const r=await fetch('./'+f+'?v='+version,{cache:'no-cache'});
   if(!r.ok||!r.body)throw Error('Missing '+f);
   if(f==='games.html'&&!(await r.clone().text()).includes('games.mjs?v='+version))throw Error('Version mismatch');
   await store.put('./'+f,r);
  }
 }));
 await store.put('./ready',new Response(version));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const key of await caches.keys())if(key.startsWith('newtop-direct-')&&key!==cacheId)await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url),file=url.pathname.split('/').pop();
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!files.includes(file)||
    url.pathname!==new URL('./'+file,self.location.href).pathname)return;
 event.respondWith((async()=>{
  const store=await caches.open(cacheId);
  const local=()=>store.match('./'+file);
  if(file!=='games.html'&&url.searchParams.get('v')===version)return await local()||fetch(event.request);
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),3500);
  try{
   const response=await fetch(event.request,{signal:ctrl.signal});
   if(response.ok)return response;
   return await local()||response;
  }catch{return await local()||Response.error()}
  finally{clearTimeout(timer)}
 })());
});
