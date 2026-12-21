import assert from 'node:assert/strict';
import {initial,styles,formTicks,arenaLeft,arenaRight} from './web/fight-engine.mjs';
import {person} from './web/fight-model.mjs';
import {poseScale,poseFrame,in3D,followPair,composeView} from './web/fight-art.mjs';
import {introFrame} from './web/fight-cutin.mjs';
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
  const at=age=>poseFrame({...actor,action:m.action,skill:2,age},age);
  for(let i=0;i<m.hits;i++){
   const tick=m.start+i*m.interval;
   assert.notEqual(at(tick-1),at(tick),kit.name+' contact '+i);
  }
 }
}
assert.ok(Math.max(...idleHeights)-Math.min(...idleHeights)<6);
console.log('PASS 九名角色的双待机姿势、3D 站姿高度和必杀各段出手');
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
  assert.ok(a.ankles.some(foot=>foot[1]<14.5));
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
let view;
const track=(x,y,u,v)=>{
 const players=[{x,y},{x:u,y:v}];
 view=followPair(players,view,1);
 for(const p of players){
  const center=480+(p.x-view.x)*view.scale;
  assert.ok(center>=95*view.scale&&center<=960-95*view.scale);
  assert.ok(view.base-(p.y+189)*view.scale>=79.9);
 }
};
for(let i=0;i<180;i++)track(320+i*4,0,430+i*4,i%60<34?(i%60)*(34-i%60)/2:0);
assert.ok(view.x>700);
const near=view.scale;
for(let x=970;x>arenaLeft;x-=18)track(x,0,arenaRight,0);
track(arenaLeft,0,arenaRight,0);
assert.ok(view.scale<near*.55);
for(let x=arenaRight;x>arenaLeft+60;x-=9)track(arenaLeft,0,x,0);
assert.ok(view.x<0);
console.log("PASS 跟随镜头覆盖双侧边界、远端和跃起的选手");

for(const ratio of [1.4,1.77,2.16,2.67]){
 for(const duo of [true,false]){
  const game=initial([4,5]);game.phase='fight';
  const screen={ratio,duo},pair=followPair(game.players,null,0);
  assert.equal(introFrame(game),null);
  const normal=composeView(pair,game.players,null,screen);
  for(const p of game.players){
   assert.ok(Math.abs((p.x-normal.x)*normal.scale)+80*normal.scale<243*ratio);
  }
  for(const side of [0,1]){
   game.cutin={left:32,sides:[side]};
   const moment=introFrame(game);
   assert.equal(moment.side,side);assert.equal(moment.right,side===1);
   const detail=composeView(pair,game.players,moment,screen);
   assert.ok(detail.scale>normal.scale*1.6);
   const actor=game.players[side];
   assert.ok((actor.x-detail.x)*actor.dir*detail.scale<-135);
   assert.ok(detail.base-188*detail.scale>38);
   assert.deepEqual(normal,composeView(pair,game.players,introFrame(game,0,true),screen));
  }
  game.cutin.sides=[0,1];assert.ok(introFrame(game).both);
 }
}
console.log("PASS 特写镜头锁定出招者，转屏、双必杀及减少动态效果均保持构图");
