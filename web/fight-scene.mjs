import * as T from './three.mjs';
import {phasePass} from './fight-effects.mjs';
import {person} from './fight-model.mjs';

const floor=376;
// One shared context for both selects and matches. Reusing the renderer
// across rematches prevents WebGL context exhaustion on phones.
export function studio(){
 const canvas=document.createElement('canvas');
 const options={alpha:true,antialias:true,powerPreference:'high-performance'};
 const context=canvas.getContext('webgl2',options);
 if(!context)return null;
 const renderer=new T.WebGLRenderer({canvas,context,...options});
 renderer.setClearColor(0,0);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-480,480,216,-216,1,3000);
 const sun=(tint,intensity,x,y,z)=>{
  const light=new T.DirectionalLight(tint,intensity);
  light.position.set(x,y,z);scene.add(light);
 };
 scene.add(new T.HemisphereLight('#fff4e8','#ab8593',1.57));
 sun('#ffedd4',2.03,-.52,1,.76);
 sun('#ffd196',2.66,.25,.6,-1);
 sun('#a9c8ff',1.08,1,.3,.85);

 const actors=new Map();
 function cast(id){
  if(actors.has(id))return actors.get(id);
  const a=person(id);actors.set(id,a);scene.add(a.root);return a;
 }
 function position(actor,p,time,face,preview,sheet){
  actor.root.visible=true;
  actor.root.rotation.y=0;
  actor.root.position.set(p.x,p.y,p.action==='punch'||p.action==='kick'?6:0);
  actor.root.scale.set(p.dir,1,1);
  return actor.update(p,time,face,preview,sheet);
 }
 function prepare(c,preview,view){
  if(context.isContextLost())return false;
  const w=preview?c.canvas.width:Math.max(1080,Math.min(1920,Math.ceil(c.canvas.clientWidth*Math.max(1.55,globalThis.devicePixelRatio||1)/20)*20));
  const h=preview?c.canvas.height:w*9/20;
  if(w!==canvas.width||h!==canvas.height)renderer.setSize(w,h,false);
  const mid=preview?0:view.x,up=preview?94:floor-216;
  const half=preview?106:216;
  camera.left=preview?-half*w/h:-480/view.scale;camera.right=-camera.left;
  camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
  camera.position.set(mid,up+69,1070);camera.lookAt(mid,up,0);
  for(const a of actors.values())a.root.visible=false;
  return true;
 }
 function draw(c,x,y,width,height){
  renderer.render(scene,camera);
  c.drawImage(canvas,x,y,width,height);
 }
 function preview(c,id,face,t,side,form,spin=0){
  if(!prepare(c,true))return false;
  const p={style:id,form,x:id>=7?(side?11:-11):0,y:0,dir:side?-1:1,age:t,action:'idle',vx:0,vy:0,skill:-1,chain:0};
  const actor=cast(id);
  position(actor,p,t,face,true);
  actor.root.rotation.y=spin;
  draw(c,-125,-220,250,234);
  return true;
 }
 function play(c,s,faces,subtick,actors,time,view,focus=-1,fade=1){
  if(!prepare(c,false,view))return false;
  const width=960/view.scale,start=view.x-width/2;
  for(const [side,source] of s.players.entries()){
   const p={...source,age:source.age+subtick};
   const pose=position(cast(p.style),p,time,faces[side],false,actors.get(p.style)?.sheet);
   if(p.style===0&&p.action==='punch'){
    camera.updateMatrixWorld();
    const point=distance=>{
     const v=new T.Vector3().fromArray(pose.hands[0]).addScaledVector(new T.Vector3().fromArray(pose.aim[0]).normalize(),distance);
     v.set(p.x+p.dir*v.x,p.y+v.y,v.z+6).project(camera);
     return [view.x+v.x*width/2,216*(1-v.y)];
    };
    source.edge=[...point(40),...point(121)];
   }
  }
  if(focus>=0&&fade<1){
   const hero=cast(s.players[focus].style),other=cast(s.players[1-focus].style);
   if(fade>.01){
    hero.root.visible=false;
    c.save();c.globalAlpha*=fade;draw(c,start,0,width,432);c.restore();
   }
   hero.root.visible=true;other.root.visible=false;
   draw(c,start,0,width,432);
   return true;
  }
  const phasing=s.players.filter(p=>p.action==='phase');
  for(const p of phasing)cast(p.style).root.visible=false;
  if(phasing.length<2)draw(c,start,0,width,432);
  if(phasing.length){
   for(const p of s.players)cast(p.style).root.visible=false;
   for(const p of phasing){
    const actor=cast(p.style);
    actor.root.visible=true;
    renderer.render(scene,camera);
    phasePass(c,p,()=>c.drawImage(canvas,start,0,width,432));
    actor.root.visible=false;
   }
  }
  return true;
 }
 return {preview,play};
}
