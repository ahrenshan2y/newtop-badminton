import assert from 'node:assert/strict';
import {initial,styles,formTicks} from './web/fight-engine.mjs';
import {person} from './web/fight-model.mjs';
import {skeleton} from './web/fight-motion.mjs';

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
}
assert.equal(signatures.size,styles.length);
console.log('PASS 3D bodies, skills, frozen pose and restored materials ('+count+' poses)');
