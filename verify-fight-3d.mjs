import assert from 'node:assert/strict';
import {initial,styles,formTicks,arenaLeft,arenaRight} from './web/fight-engine.mjs';
import {person} from './web/fight-model.mjs';
import {poseFrame,in3D,followPair} from './web/fight-art.mjs';
import {skeleton} from './web/fight-motion.mjs';

assert.equal(in3D(),false);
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
