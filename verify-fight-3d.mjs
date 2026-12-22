import assert from 'node:assert/strict';
import {initial,step,styles,formTicks,arenaLeft,arenaRight} from './web/fight-engine.mjs';
import {person} from './web/fight-model.mjs';
import {poseScale,poseFrame,in3D,followPair,composeView,stageX} from './web/fight-art.mjs';
import {introFrame,formFrame} from './web/fight-cutin.mjs';
import {skeleton} from './web/fight-motion.mjs';

assert.equal(in3D(),false);
// Crown-to-heel distances in the two neutral photographs, measured
// without the bow, staff or other equipment. All offsets are in atlas px.
const guards=[[283,259],[266,261],[311,317],[289,272],[296,290],[291,274],[259,287],[296,267],[276,257]];
const idleHeights=[];
for(const [id,kit] of styles.entries()){
 const actor=initial([id,(id+1)%styles.length]).players[0];
 const poses=[...new Set(Array.from({length:300},(_,t)=>poseFrame(actor,t)))];
 assert.equal(poses.length,2);
 for(const frame of poses){
  const firstFrame=[0,5,1,0,0,0,1,0,0][id];
  const h=guards[id][Number(frame!==firstFrame)]*poseScale(id,frame);
  assert.ok(Math.abs(h-180)<7,kit.name+' height '+h);
 }
 let total=0;
 for(let t=0;t<600;t+=5)total+=skeleton(actor,t).head[1];
 idleHeights.push(total/120);
 const m=kit.moves[2];
 if(m.interval){
  const casting=age=>({...actor,action:m.action,skill:2,age,clean:age>m.start});
  const at=age=>poseFrame(casting(age),age);
  const hands=age=>skeleton(casting(age),age).hands.flat();
  for(let i=0;i<m.hits;i++){
   const tick=m.start+i*m.interval;
   assert.notEqual(at(tick-1),at(tick),kit.name+' contact '+i);
   // Each release must have its own arm motion, not just another projectile
   // emitted from a held pose. Check the motion from wind-up to contact.
   const before=hands(tick-m.interval/2);
   const travel=Math.hypot(...hands(tick).map((v,j)=>v-before[j]));
   assert.ok(travel>10,kit.name+' wind-up '+i);
  }
 }
}
assert.ok(Math.max(...idleHeights)-Math.min(...idleHeights)<4);
console.log('PASS 九名角色的双待机姿势、3D 站姿高度和必杀各段出手');
// Compare the active hand, foot or weapon tip with the actual attack lane
// at every release, including a rising sword and the return shot of the bow.
const hand=(pose,i)=>pose.hands[i][1];
const tip=(pose,i,length)=>hand(pose,i)+pose.aim[i][1]*length;
const contactLanes=[
 [p=>tip(p,0,121),p=>p.ankles[1][1]],
 [p=>hand(p,1),p=>hand(p,1)],
 [(p,i)=>hand(p,1-i),p=>p.knees[1][1]],
 [p=>hand(p,0),(p,i)=>hand(p,1-i)],
 [p=>hand(p,1),p=>p.ankles[1][1]],
 [p=>hand(p,1),p=>hand(p,0)],
 [(p,i)=>tip(p,1-i,39),(p,i)=>p.ankles[1-i][1]],
 [p=>tip(p,0,128),p=>tip(p,0,128)],
 [p=>tip(p,0,88),p=>tip(p,0,88)]
];
for(const [id,pair] of contactLanes.entries())for(const [slot,lane] of pair.entries()){
 const skill=slot+3,m=styles[id].moves[skill];
 for(let i=0;i<(m.hits||1);i++){
  const age=m.start+i*(m.interval||0);
  const height=m.heights?.[i]??(i===m.hits-1?m.finish?.height:null)??m.height;
  const actor={style:id,action:m.action,age,skill,y:['leap','rise'].includes(m.type)?55:0};
  const pose=skeleton(actor,age);
  assert.ok(Math.abs(lane(pose,i)-height)<6,m.name+' contact '+i);
  if(m.type==='slide')assert.ok(pose.head[1]<105);
 }
}
console.log('PASS 十八个方向技的手脚、武器和发射高度与判定同步');
const signatures=new Set(),stances=[];
let count=0;
for(const [id,style] of styles.entries()){
 const model=person(id),p=initial([id,(id+1)%styles.length]).players[0];
 const signaturePose=joint=>[joint.hip,...joint.hands,...joint.ankles].flat();
 const stance=signaturePose(skeleton(p,0));
 for(const other of stances)assert.ok(Math.hypot(...other.map((x,j)=>x-stance[j]))>12);
 stances.push(stance);
 for(let t=0;t<450;t+=2){
  const a=skeleton(p,t),b=skeleton(p,t+1);
  // At least one boot carries the weight. A flat sole needs both sockets
  // aligned above the ground, including when the other foot is raised.
  assert.ok(a.ankles.some((foot,i)=>Math.abs(foot[1]-9)<.001&&Math.abs(a.toes[i][1]-9)<.001));
  assert.ok(a.toes.every(toe=>toe[1]>=9-1e-6));
  assert.ok(a.ankles[0][0]<a.hip[0]&&a.hip[0]<a.ankles[1][0]);
  if(id===2)assert.ok(a.hands[1][0]-a.hands[0][0]>10,'boxing guard');
  assert.ok(Math.hypot(...signaturePose(a).map((x,i)=>x-signaturePose(b)[i]))<6);
 }
 const meshes=()=>{
  const visible=[];
  model.root.traverseVisible(obj=>{if(obj.isMesh)visible.push(obj)});
  return visible;
 };
 model.update(p,0,null,true);
 const rest=meshes(),materials=rest.map(m=>m.material);
 assert.ok(rest.length>=13);
 const signature=rest.map(m=>m.geometry.attributes.position.count).join();
 signatures.add(signature);
 for(const [variant,action,length] of [
  ['lift',style.airMoves[0].action,24],['drive',style.airMoves[1].action,31],
  ['throw','punch',35],['','down',18],['','rise',14],['','recover',10]
 ]){
  for(let age=0;age<length;age++){
   const state={...p,action,variant,age,y:['lift','drive','recover'].includes(variant||action)?24:0};
   model.update(state,age,null,false);
   model.root.updateMatrixWorld(true);
   for(const mesh of meshes())assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
   const frame=poseFrame(state,age);assert.ok(Number.isInteger(frame)&&frame>=0&&frame<16);
   count++;
  }
 }
 for(const [i,move] of [style.basic,...style.moves].entries()){
  p.action=move.action;p.skill=i-1;p.form=i===3?formTicks:0;
  for(let t=0;t<=move.length;t+=.5){
   p.age=t;
   const pose=model.update(p,t,null,false);
   for(const aim of pose.aim)assert.ok(Math.abs(Math.hypot(...aim)-1)<1e-6);
   model.root.updateMatrixWorld(true);
   for(const mesh of meshes())assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
   count++;
  }
 }
 // Directional techniques can follow the finisher in the move list.
 // Inspect the transformation in a neutral pose, independent of order.
 model.update({...p,action:'idle',skill:-1,age:0,form:formTicks},0,null,false);
 const powered=meshes();
 assert.ok(powered.length>rest.length);
 for(const body of rest){
  if(powered.includes(body))assert.equal(body.material.uniforms?.mode.value,id);
 }
 p.freeze=20;
 assert.deepEqual(skeleton(p,1),skeleton(p,120));
 p.freeze=0;p.form=0;p.action='idle';p.skill=-1;
 model.update(p,17,null,false);
 assert.deepEqual(meshes().map(m=>m.material.uuid),materials.map(m=>m.uuid));
 const sheet={naturalWidth:1254,naturalHeight:1254};
 model.update(p,18,null,false,sheet);
 const face=meshes().find(m=>m.material.map?.image===sheet);
 assert.ok(face);
 for(const uv of face.geometry.attributes.uv.array)assert.ok(uv>0&&uv<1);
 assert.ok(face.geometry.index.count>3);
 const idle=skeleton(p,1);
 const walking={...p,action:'walk',guard:true,vx:-4,age:8};
 assert.ok(Math.abs(skeleton(walking,8).head[1]-idle.head[1])<7,style.name);
 const guardHeight=[279,251,311,271,296,276,279,291,254][id];
 assert.ok(Math.abs(guardHeight*poseScale(id,poseFrame(walking,8))-180)<1);
 const crouch={...p,action:'crouch',crouch:true,age:10};
 assert.equal(poseFrame(crouch,10),10);
 assert.ok(skeleton(crouch,10).head[1]<idle.head[1]);
 assert.equal(poseFrame({...p,action:'walk',guard:true},20),4);
 model.update({...p,form:100},19,null,false,sheet);
 assert.ok(!face.visible);
 model.update(p,20,null,false,sheet);
 assert.ok(face.visible);
}
assert.equal(signatures.size,styles.length);
console.log('PASS 3D bodies, skills, frozen pose and restored materials ('+count+' poses)');

// A fast cross-up, a jump and a full retreat cannot outrun the camera.
let view,pair;
const track=(x,y,u,v)=>{
 const players=[{x,y},{x:u,y:v}];
 pair=followPair(players,pair,1);
 view=composeView(pair,players);
 for(const p of players){
  const center=480+(stageX(view,p.x)-view.x)*view.scale;
  assert.ok(center>=95*view.scale&&center<=960-95*view.scale);
  assert.ok(view.base-(p.y+189)*view.scale>=79.9);
 }
};
for(let i=0;i<180;i++)track(320+i*4,0,430+i*4,i%60<34?(i%60)*(34-i%60)/2:0);
assert.ok(view.x>700);
pair=null;track(975,0,arenaRight,0);
const near=view.scale;
for(let x=970;x>arenaLeft;x-=18)track(x,0,arenaRight,0);
track(arenaLeft,0,arenaRight,0);
assert.ok(view.scale>=near*.85-1e-8&&view.scale<near*.86);
for(let x=arenaRight;x>arenaLeft+60;x-=9)track(arenaLeft,0,x,0);
assert.ok(view.x<0);
for(const screen of [null,{ratio:1.4,gap:270,shift:73},{ratio:2.16,gap:541},{ratio:1.8,duo:true,base:345}]){
 let scale,previous=0,previousScale=Infinity;
 for(let d=62;d<=arenaRight-arenaLeft;d++){
  const players=[{x:arenaLeft,y:0},{x:arenaLeft+d,y:0}];
  const camera=composeView(followPair(players,null,0),players,null,screen);
  scale??=camera.scale;
  const ratio=camera.scale/scale;
  assert.ok(ratio>=.85-1e-8&&ratio<=1+1e-8);
  assert.ok(camera.scale<=previousScale+1e-9);
  if(d<=230)assert.equal(ratio,1);
  if(d===620)assert.ok(Math.abs(ratio-.925)<1e-8);
  if(d>=1010)assert.ok(Math.abs(ratio-.85)<1e-8);
  previousScale=camera.scale;
  const x=v=>stageX(camera,v);
  const lo=x(arenaLeft),hi=x(arenaLeft+d);
  assert.ok((hi-lo)*camera.scale>previous);
  previous=(hi-lo)*camera.scale;
  for(const a of [hi,lo])assert.ok((Math.abs(a-camera.x)+92)*camera.scale<Math.min(480,243*(screen?.ratio||2)));
  assert.ok(Math.abs(x(arenaLeft+d-45)-(hi-45))<1e-6);
  assert.ok(Math.abs(x(arenaLeft+45)-(lo+45))<1e-6);
  assert.ok(Math.abs(x(arenaLeft+d/2)-(lo+hi)/2)<1e-6);
 }
}
// A sudden retreat and a return to melee are eased rather than snapped.
const close=[{x:395,y:0},{x:565,y:0}],far=[{x:arenaRight,y:0},{x:arenaLeft,y:0}];
let moving=followPair(close,null,0);
for(const actors of [far,close]){
 const from=moving.scale,to=followPair(actors,null,0).scale;
 moving=followPair(actors,moving,1);
 assert.ok(Math.abs(moving.scale-from)<Math.abs(to-from)*.2);
 for(let i=0;i<100;i++)moving=followPair(actors,moving,1);
 assert.ok(Math.abs(moving.scale-to)<1e-6);
}
console.log("PASS 双方后撤平滑缩放至 85%，近身恢复原尺寸，飞行物与接触点同步");
const simultaneous=initial([4,5]);
simultaneous.phase='fight';
simultaneous.players.forEach(p=>p.energy=100);
step(simultaneous,[2048,2048]);
for(let i=0;i<60;i++){
 for(const p of simultaneous.players){
  const flash=formFrame(simultaneous,p,.5);
  assert.equal(flash.age,i+.5);assert.ok(flash.alpha>=0&&flash.alpha<=1);
  assert.equal(formFrame(simultaneous,p,0,true).slide,0);
 }
 step(simultaneous);
}
assert.ok(simultaneous.players.every(p=>!formFrame(simultaneous,p)&&p.form===formTicks-60&&p.ultimateReady));
const quick=initial([0,5]);quick.phase='fight';quick.players[0].energy=100;
step(quick,[2048,0]);step(quick,[64,0]);assert.ok(quick.cutin);
assert.equal(formFrame(quick,quick.players[0]),null);
while(quick.cutin)step(quick);
assert.equal(formFrame(quick,quick.players[0]),null);
console.log("PASS 同时变身的展示与计时同步，立即放必杀时特写优先");

for(const ratio of [1.4,1.77,2.16,2.67]){
 for(const duo of [true,false]){
  const game=initial([4,5]);game.phase='fight';
  const screen={ratio,duo},pair=followPair(game.players,null,0);
  assert.equal(introFrame(game),null);
  const normal=composeView(pair,game.players,null,screen);
  for(const p of game.players){
   assert.ok(Math.abs((stageX(normal,p.x)-normal.x)*normal.scale)+80*normal.scale<243*ratio);
  }
  for(const side of [0,1]){
   game.cutin={left:32,sides:[side]};
   const moment=introFrame(game);
   assert.equal(moment.side,side);assert.equal(moment.right,side===1);
   const detail=composeView(pair,game.players,moment,screen);
   assert.ok(detail.scale>normal.scale*1.6);
   const actor=game.players[side];
   assert.ok((stageX(detail,actor.x)-detail.x)*actor.dir*detail.scale<-135);
   assert.ok(detail.base-188*detail.scale>38);
   assert.deepEqual(normal,composeView(pair,game.players,introFrame(game,0,true),screen));
  }
  game.cutin.sides=[0,1];assert.ok(introFrame(game).both);
 }
}
console.log("PASS 特写镜头锁定出招者，转屏、双必杀及减少动态效果均保持构图");
