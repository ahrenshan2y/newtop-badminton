import assert from 'node:assert/strict';
import {createCamera} from './web/duel-camera.mjs';
import {project} from './web/duel-court.mjs';
import {freshMatch,playLocal,sign} from './web/duel-model.mjs';
import {flight3D,serveFrom,returnFrom,shuttleAt} from './web/duel-movement.mjs';

const screens=[[1200,750],[920,950]],offsets=[-65,0,65];
let checks=0;
function test(name,check){check();checks++;console.log('PASS '+name)}
function close(a,b){assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)}
function same(a,b){close(a.x,b.x);close(a.y,b.y);close(a.k,b.k)}
function visible(c,p){
 if(!(p.x>0&&p.x<c.width&&p.y>0&&p.y<c.height&&Number.isFinite(p.k)&&p.k>0))
  assert.fail(`${c.width}×${c.height} 投影越界 ${JSON.stringify(p)}`);
}

test('默认投影使用桌面尺寸，手机和桌面跟拍相互独立',()=>{
 const desktop=createCamera(1200,750),phone=createCamera(920,950);
 for(const [w,h] of screens){
  const c=createCamera(w,h);
  assert.equal(c.width,w);assert.equal(c.height,h);
 }
 const anchor=desktop.project(107,540,95);
 same(project(107,540,95),anchor);
 phone.track(65);
 same(desktop.project(107,540,95),anchor);
 desktop.track(-65);
 assert.ok(Math.abs(desktop.project(107,540,95).x-anchor.x)>1);
 same(project(107,540,95),anchor);
 desktop.track(0);
 same(desktop.project(107,540,95),anchor);
});

test('两种画幅均保留球场纵深，近处的等距场线间距和球员比例更大',()=>{
 for(const [w,h] of screens){
  const c=createCamera(w,h);
  const far=c.project(0,-670),net=c.project(0,0),near=c.project(0,670);
  assert.ok(near.y-far.y>h*.5);
  assert.ok(near.y-net.y>net.y-far.y);
  assert.ok(near.k>net.k&&net.k>far.k);
  const span=z=>c.project(305,z).x-c.project(-305,z).x;
  assert.ok(span(670)>span(0)&&span(0)>span(-670));
  const size=z=>c.project(0,z).y-c.project(0,z,150).y;
  assert.ok(size(670)>size(-670));
  for(const x of [-285,0,285])for(let z=-700;z<700;z+=50){
   const a=c.project(x,z),b=c.project(x,z+50);
   assert.ok(b.y>a.y&&b.k>a.k);
  }
 }
});

test('横移两端仍能看到双打四角、网柱、球员极限站位和底线',()=>{
 for(const [w,h] of screens)for(const offset of offsets){
  const c=createCamera(w,h);
  c.track(offset);
  for(const s of [-1,1]){
   for(const z of [-670,-198,0,198,670])visible(c,c.project(305*s,z));
   for(const z of [-700,700])for(const height of [0,150])visible(c,c.project(285*s,z,height));
   const base=c.project(305*s,0),tape=c.project(305*s,0,110);
   visible(c,tape);
   assert.ok(tape.y<base.y);
  }
 }
});

test('主客视角各自位于近场，左右镜像时高度和缩放保持一致',()=>{
 for(const [w,h] of screens)for(const offset of offsets){
  const cam=createCamera(w,h),mirror=createCamera(w,h);
  cam.track(offset);mirror.track(-offset);
  for(const view of [0,1])for(const x of [-245,0,145])for(const z of [-610,0,392])for(const height of [0,110,220]){
   const p={x,z,h:height},s=sign(view);
   const screen=cam.world(p,view);
   same(screen,cam.project(x*s,z*s,height));
   same(screen,cam.world({x:-x,z:-z,h:height},1-view));
   const inverse=mirror.world({x:-x,z,h:height},view);
   close(screen.x+inverse.x,w);close(screen.y,inverse.y);close(screen.k,inverse.k);
  }
 }
});

test('跟拍时球场、影子和选手足点使用同一地面位移',()=>{
 for(const [w,h] of screens){
  const c=createCamera(w,h);
  for(const z of [-700,-670,-198,0,198,670,700])for(const x of [-285,0,285]){
   c.track(0);
   const still=c.project(x,z);
   close(c.planeShift(still.y),0);
   for(const dx of [-65,-32,23,65]){
    c.track(dx);
    const moving=c.project(x,z);
    close(moving.y,still.y);
    close(moving.k,still.k);
    close(moving.x-still.x,c.planeShift(still.y));
   }
  }
 }
});

test('相同球路在对侧视角反转横向与纵深方向，升降方向保持一致',()=>{
 for(const [w,h] of screens){
  const c=createCamera(w,h);
  const a={x:22,z:-160,h:100},b={x:67,z:285,h:100};
  const toward=c.velocity(a,b,0),away=c.velocity(a,b,1);
  assert.ok(toward.x>0&&toward.y>0&&toward.z>0);
  for(const key of ['x','y','z'])close(toward[key],-away[key]);
  const rise={...a,h:170};
  const up=c.velocity(a,rise,0);
  const guest=c.velocity(a,rise,1);
  for(const key of ['x','y','z'])close(up[key],guest[key]);
  assert.ok(up.y<0&&up.x===0);
 }
});

// Generate legal serves and returns, including both ends of a smash window.
// All projections share one physical trajectory, regardless of camera movement.
function* trajectories(){
 for(const side of [0,1])for(const x of [-285,285])for(const z of [35,365,700])
 for(const aim of [-245,245])for(const kind of ['clear','drop'])for(const power of [0,50,100]){
  const m=playLocal({...freshMatch(),turn:side},serveFrom({side,x,z},kind,aim,power));
  const f=flight3D(m);
  yield f;
  if(kind==='drop')continue;
  for(const at of [f.rise,f.fall]){
   const ball=shuttleAt(f,at);
   const receiver={side:m.turn,x:ball.x,z:Math.abs(ball.z)+28};
   const shot=returnFrom(receiver,f,{kind:'smash',at,aim:-aim,power});
   assert.ok(shot);
   yield flight3D(playLocal(m,shot));
  }
 }
}

test('高远、吊球、扣杀全程可见，过网时高于网带，落地前不与地面重合',()=>{
 const cameras=screens.flatMap(([w,h])=>offsets.map(offset=>{
  const c=createCamera(w,h);c.track(offset);return c;
 }));
 for(const f of trajectories()){
  const samples=[f.netT*f.duration,f.duration-1];
  for(let i=0;i<36;i++)samples.push(f.duration*i/36);
  for(const c of cameras)for(const view of [0,1]){
   for(const ms of samples){
    const p=shuttleAt(f,ms),ball=c.world(p,view);
    visible(c,ball);
    const shadow=c.world({...p,h:0},view);
    visible(c,shadow);
    assert.ok(ball.y<shadow.y);
   }
   const net=shuttleAt(f,f.netT*f.duration);
   close(net.z,0);
   assert.ok(c.world(net,view).y<c.world({...net,h:110},view).y);
   const end=shuttleAt(f,f.duration);
   const landing=c.world(end,view);
   visible(c,landing);
   same(landing,c.world({...end,h:0},view));
  }
 }
});
console.log('Verified '+checks+' court depth groups.');
