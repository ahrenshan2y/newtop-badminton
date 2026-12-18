import assert from 'node:assert/strict';
import {assignRoles,posterLayout,roster} from './web/duel-roles.mjs';
import {freshMatch,playLocal} from './web/duel-model.mjs';

const original=globalThis.fetch;
const people=[{name:'Ada',id:'a',confirmed:true},{name:'Bob',id:'b',confirmed:true}];
const payload={state:{players:[...people,{name:'Hidden',id:'h',confirmed:false}]}};
try{
 let lookups=0;
 globalThis.fetch=async (url,options)=>{
  assert.ok(url.endsWith('/api/state'));
  assert.equal(options.method||'GET','GET');
  lookups++;
  if(lookups===1)return Response.json(payload,{headers:{ETag:'"15"'}});
  assert.equal(options.headers['If-None-Match'],'"15"');
  return new Response(null,{status:304});
 };
 const [a,b]=await Promise.all([roster(),roster()]);
 assert.equal(a,b);
 assert.deepEqual(a.map(r=>r.id),['a','b']);
 assert.equal(a[0].face,null);
 assert.equal(lookups,1);
 assert.equal(a,await roster(true));
 assert.equal(lookups,2);
 console.log('PASS lobby participants, request sharing and unchanged roster');
 const match={...freshMatch(['A','B']),playerIds:['b','a']};
 const serve=playLocal(match,{kind:'drop',at:0,power:25});
 const won=playLocal(serve,{kind:'miss',at:1500});
 assert.deepEqual(assignRoles(null,won),[a[1],a[0]]);
 assert.deepEqual(assignRoles(a,{...match,playerIds:['a','a']}),[a[0],a[0]]);
 assert.deepEqual(assignRoles(a,freshMatch()),[{name:'蓝方'},{name:'橙方'}]);
 assert.deepEqual(assignRoles(a,{...match,playerIds:['b','unknown']}),[a[1],{name:'B'}]);
 console.log('PASS role IDs survive a point, nicknames, mirror matches and legacy rooms');
 const pixels=new Uint8ClampedArray(16*16*4);
 assert.equal(posterLayout(pixels),false);
 pixels.fill(255);
 assert.equal(posterLayout(pixels),false);
 for(let y=0;y<4;y++)for(let x=0;x<16;x++)pixels[(16*y+x)*4]=0;
 assert.equal(posterLayout(pixels),true);
 console.log('PASS poster and centered replacement photo layouts');
 console.log('Verified 3 match roster groups.');
}finally{globalThis.fetch=original}
