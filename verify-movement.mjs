import assert from 'node:assert/strict';
import {project} from './web/duel-court.mjs';
import {freshMatch,playLocal,sign} from './web/duel-model.mjs';
import {makePlayers,walk,approach,mark,flight3D,aimFor,position,serveFrom,returnFrom,opportunity,distanceTo,shuttleAt,SPEED} from './web/duel-movement.mjs';

let checks=0;
function test(name,check){check();checks++;console.log('PASS '+name)}
const point=(p,view)=>project(p.x*sign(view),p.z*sign(p.side)*sign(view));
test('主客视角中自己位于近场，前后左右均跟随屏幕方向，同屏也能控制远场',()=>{
 for(const view of [0,1])for(const side of [0,1]){
  const players=makePlayers(),p=players[side];
  assert.ok(point(players[view],view).y>point(players[1-view],view).y);
  const a=point(p,view);
  walk(p,1,0,85,view);
  assert.ok(point(p,view).x>a.x);
  walk(p,-1,0,85,view);assert.deepEqual(point(p,view),a);
  walk(p,0,-1,85,view);
  assert.ok(point(p,view).y<a.y&&point(p,view).k<a.k);
  walk(p,0,1,85,view);assert.deepEqual(point(p,view),a);
 }
});
test('斜向归一化、停止、四边界及球员间互不干扰',()=>{
 const [p,q]=makePlayers();
 const initial=position(p);
 walk(p,1,-1,80,0);
 assert.ok(Math.abs(Math.hypot(initial.x-p.x,initial.z-p.z)-SPEED*.08)<1e-6);
 for(let i=0;i<60;i++)walk(p,1,-1,80,0);
 assert.deepEqual(position(p),{x:285,z:35});
 for(let i=0;i<60;i++)walk(p,-1,1,80,0);
 assert.deepEqual(position(p),{x:-285,z:700});
 walk(p,0,0,80,0);assert.deepEqual(position(p),{x:-285,z:700});
 assert.deepEqual(q,makePlayers()[1]);
});
test('击球判定同时要求站位、球高和时机，无法隔场击球',()=>{
 for(const kind of ['clear','drop'])for(const aim of [-220,215]){
  const [server,receiver]=makePlayers();
  const next=playLocal(freshMatch(),serveFrom(server,kind,aim));
  const f=flight3D(next),at=Math.round((f.open+f.close)/2);
  const event={kind:'clear',at,aim:-aim};
  Object.assign(receiver,{x:aim<0?270:-270,z:kind==='clear'?50:665});
  assert.equal(returnFrom(receiver,f,event),null);
  assert.ok(distanceTo(receiver,shuttleAt(f,at))>1);
  assert.equal(opportunity(receiver,f,'clear',at-78).ready,false);
  for(let i=0;i<90;i++)approach(receiver,mark(f),16);
  assert.ok(distanceTo(receiver,shuttleAt(f,at))<=1);
  assert.equal(opportunity(receiver,f,'clear',at-78).ready,true);
  assert.equal(returnFrom(receiver,f,{...event,at:f.open-1}),null);
  const shot=returnFrom(receiver,f,event);
  assert.equal(shot.px,position(receiver).x);
  assert.equal(shot.pz,position(receiver).z);
  assert.equal(shot.aim,-aim);
  const incoming=shuttleAt(f,at),outgoing=shuttleAt(flight3D(playLocal(next,shot)),0);
  assert.ok(Math.abs(incoming.x-outgoing.x)<1&&Math.abs(incoming.z-outgoing.z)<1);
 }
});
test('移动发球可控方向，网前与后场极限站位的轨迹均在画面内',()=>{
 for(const side of [0,1])for(const z of [35,49,185,305,640,700])
 for(const x of [-285,-107,0,285])for(const kind of ['clear','drop'])for(const d of [-1,1]){
  const p={side,x,z};
  const aim=aimFor(p,0,sign(side)*d);
  assert.equal(Math.sign(aim)*sign(side),d);
  const serve=serveFrom(p,kind,aim);
  assert.ok(serve.x>=55&&serve.x<=1145);
  const f=flight3D(playLocal({...freshMatch(),turn:side},serve));
  assert.ok(shuttleAt(f,f.duration*f.netT).h>110);
  assert.ok(Math.abs(shuttleAt(f,f.duration).x-aim)<.001);
  assert.ok(f.close>f.open);
  for(let n=0;n<36;n++){
   const q=shuttleAt(f,f.duration*n/36);
   for(const s of [-1,1]){
    const a=project(q.x*s,q.z*s,q.h);
    assert.ok(a.x>20&&a.x<1180&&a.y>=23&&a.y<600);
   }
  }
 }
});
console.log('Verified '+checks+' court control groups.');
