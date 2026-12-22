import * as T from './three.mjs';
import {moveFor} from './fight-engine.mjs';

// Build one vertex-colored mesh per moving part. Local +X follows the shaft;
// the hand socket is the origin. No geometry is allocated by update().
const tau=2*Math.PI;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const steel=0x9eaab6,edge=0xf5f2e7,iron=0x474147,brass=0xb88a46,
 gold=0xecc17a,patina=0x624427,hide=0x43261c,wood=0x865939,black=0x221f21;
const xAxis=v(1),yAxis=v(0,1),zAxis=v(0,0,1);
function forge(){
 const positions=[],colors=[],cache=new Map();
 function tri(a,b,c,col){
  if(!cache.has(col))cache.set(col,new T.Color(col).toArray());
  const rgb=cache.get(col);
  positions.push(...a,...b,...c);colors.push(...rgb,...rgb,...rgb);
 }
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
 function loft(A,B,palette,caps=false){
  for(let i=0;i<A.length;i++){
   const j=(i+1)%A.length;
   quad(A[i],A[j],B[j],B[i],Array.isArray(palette)?palette[i%palette.length]:palette);
  }
  if(caps)for(let i=1;i<A.length-1;i++){
   tri(A[0],A[i+1],A[i],Array.isArray(palette)?palette[0]:palette);
   tri(B[0],B[i],B[i+1],Array.isArray(palette)?palette[0]:palette);
  }
 }
 function rod(from,to,r,col,end=r,n=10){
  const A=v(...from),B=v(...to),d=B.clone().sub(A).normalize();
  const y=v().crossVectors(Math.abs(d.z)<.95?zAxis:yAxis,d).normalize(),z=v().crossVectors(d,y);
  const a=[],b=[];
  for(let i=0;i<n;i++){
   const t=i*tau/n,rad=y.clone().multiplyScalar(Math.cos(t)).addScaledVector(z,Math.sin(t));
   a.push(A.clone().addScaledVector(rad,r).toArray());
   b.push(B.clone().addScaledVector(rad,end).toArray());
  }
  loft(a,b,col,true);
 }
 function band(x,to,r,col,end=r,n=12){rod([x,0,0],[to,0,0],r,col,end,n)}
 function ball(x,y,z,s,col,sy=s,sz=s){
  let base;
  for(let j=0;j<=6;j++){
   const ring=[],lat=Math.PI*(j/6-.5);
   for(let i=0;i<10;i++){
    const a=tau*i/10;
    ring.push([x+s*Math.sin(lat),y+sy*Math.cos(lat)*Math.cos(a),z+sz*Math.cos(lat)*Math.sin(a)]);
   }
   if(base)loft(base,ring,col);
   base=ring;
  }
 }
 function mesh(shine=30){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
   specular:shine>38?0x858078:0x45403b,shininess:shine});
  const m=new T.Mesh(geometry,material);
  m.castShadow=m.receiveShadow=true;
  return m;
 }
 return {rod,tri,quad,loft,band,ball,mesh};
}

function blade(short){
 const {band,ball,loft,rod,mesh}=forge(),length=short?39:121;
 const guard=short?6:9,hilt=short?-7:-12;
 band(hilt,guard,short?1.55:1.9,black);
 for(let x=hilt+1;x<guard;x+=2.2)band(x,x+.73,short?1.8:2.08,short?iron:hide);
 band(hilt-1,hilt+1,2.4,short?iron:brass);
 ball(hilt-1,0,0,short?1.9:2.75,short?steel:patina);
 const trim=short?iron:brass;
 for(const d of [-1,1]){
  const span=short?6.7:10.7;
  rod([guard,0,0],[guard-1,span*d,0],2.82,trim,1.58);
  ball(guard-1,span*d,0,1.81,short?steel:gold);
 }
 band(guard,guard+2,2.75,short?steel:gold,2.3,8);
 // A diamond cross-section gives the spine two separately lit bevels.
 function profile(x,w,z){
  return [[x,w,0],[x,w*.78,z*.66],[x,0,z],[x,-w*.78,z*.66],
   [x,-w,0],[x,-w*.78,-z*.66],[x,0,-z],[x,w*.78,-z*.66]];
 }
 let last=profile(guard+1,short?3.16:2.55,1.26);
 const facets=[edge,0xc0ccd6,0x718496,edge,edge,0x718496,0xbec5ce,edge];
 for(const next of [profile(length*.61,short?2.6:1.88,.95),
  profile(length*.89,short?1.68:1.22,.84),profile(length,.035,.035)]){
  loft(last,next,facets);last=next;
 }
 for(const z of [-1,1]){
  ball(guard,0,z*2.35,1.05,short?iron:0x633521);
  rod([guard+2,0,z*1.25],[length*.71,0,z],.18,0x697480,.10,5);
 }
 return mesh(65);
}

function maul(){
 const {rod,band,loft,ball,mesh}=forge();
 // Add length on either side of the two wraps, keeping the head solid
 // and both hands on their original sockets at 0 and 26.
 const head=128,butt=-35;
 band(butt,head-4,2.65,[wood,0x724729,wood,0x956a44],3.2);
 for(const x of [butt-1,head-21]){
  band(x,x+6,3.8,iron);band(x+1,x+2,4.1,brass);band(x+5,x+6,3.9,steel);
 }
 for(const x of [-8,18]){
  band(x,x+16,3.1,hide);
  for(let j=0;j<9;j++)band(x+j*1.85,x+j*1.85+.42,3.25,0x956841);
 }
 // Octagonal planes, reinforced striking caps, recessed brass-inlaid cheeks.
 function section(y,w,d){
  return [[head-w+3,y,d],[head+w-3,y,d],[head+w,y,d-3],[head+w,y,3-d],
   [head+w-3,y,-d],[head-w+3,y,-d],[head-w,y,3-d],[head-w,y,d-3]];
 }
 const faces=[0x554b47,0x95836b,0x483e3b,0x847564];
 loft(section(-16,11,9),section(16,11,9),faces,true);
 for(const d of [-1,1]){
  loft(section(14*d,12,10),section(17*d,12,10),iron,true);
  loft(section(17*d,12,10),section(20*d,10,8),[0x978777,steel],true);
  loft(section(13*d,11.3,9.3),section(14*d,11.3,9.3),brass);
  for(const z of [-9.3,9.3]){
   for(const a of [-1,1]){
    rod([head,10*d,z],[head+a*7,0,z],.63,brass,.63,6);
    ball(head+a*7,10*d,z,.96,gold);
   }
   rod([head,5*d,z],[head+3*d,0,z],.76,0x78604c);
   rod([head,5*d,z],[head-3*d,0,z],.76,0x78604c);
  }
 }
 return mesh(48);
}

function sunStaff(){
 const {rod,band,ball,mesh}=forge();
 const x=88,butt=-50;
 band(butt,x-9,2.15,[wood,hide,0x966742,hide],2.5);
 for(const [a,b] of [[butt,butt+5],[-9,-7],[6,7],[32,35],[x-22,x-12]]){
  band(a,b,2.9,brass);band(a,a+.65,3.2,gold);
 }
 band(x-14,x-9,3.1,patina,5);
 // Turned gold disk, a domed boss and two circles of hand-set ornaments.
 rod([x,0,-2],[x,0,2],10.75,patina,10.75,32);
 ball(x,0,0,7.2,brass,7.2,5);
 for(let i=0;i<20;i++){
  const a=tau*i/20,u=Math.cos(a),w=Math.sin(a);
  const radius=i%2?13:15;
  rod([x+u*9,w*9,0],[x+u*radius,w*radius,0],1.2,gold,.17,6);
  for(const z of [-2.15,2.15]){
   const b=a+tau/20;
   rod([x+10*u,10*w,z],[x+10*Math.cos(b),10*Math.sin(b),z],.64,gold,.64,6);
   if(i%2===0)ball(x+7.9*u,7.9*w,z,.74,gold);
  }
 }
 ball(x,0,0,3.9,gold,3.9,5.6);
 return mesh(50);
}

function quiver(){
 const {rod,tri,mesh}=forge();
 rod([-9,-51,-7],[-20,1,-1],5.3,[hide,0x714734,0x5a3426],8,14);
 for(const d of [0,4,42]){
  rod([-20+d*.21,-d,-1-d*.115],[-19.6+d*.21,-d-1.6,-1.23-d*.115],8.3-d*.05,
   d===4?brass:patina,8.2-d*.05,14);
 }
 rod([-20,1,-1],[-20.2,1.3,-1],7.3,black);
 for(let i=0;i<7;i++){
  const h=(21+(i*5)%9)*1.3,z=(i*4)%13-7,x=-24+i*1.41;
  const tip=x-11+i*1.4;
  rod([x,0,z],[tip,h,z],.55,wood,.55,6);
  for(const s of [-1,1]){
   tri([tip,h-1,z],[tip+1.6*s,h-2,z],[tip+1,h-8,z],i%2?0xa78a64:0xe9d2a3);
  }
 }
 return mesh(19);
}
// Shared recurve tip for both the wood and the moving string.
const tipX=-25,tipY=82;
function bowLimb(sign){
 const {rod,mesh}=forge();
 const path=[[-.1,0,2.1],[-.2,9,2.35],[-1.5,20,2.2],[-6,34,2.1],
  [-14,46,1.96],[-22,56,1.82],[-29,66,1.6],[-31,73,1.55],[-29,78,1.41],[tipX,tipY,.73]];
 for(let i=1;i<path.length;i++){
  const [x,y,r]=path[i-1],[a,b,w]=path[i];
  const tone=i===1?hide:i===2||i===8?brass:i===9?black:wood;
  rod([x,y*sign,0],[a,b*sign,0],r,tone,w);
  if(i>=2)rod([x,y*sign,r*.89],[a,b*sign,w*.89],.36,0xe3bc7d,.35,5);
 }
 for(let i=0;i<5;i++)rod([0,i*1.6*sign,0],[0,(i*1.6+.54)*sign,0],2.42,patina);
 return mesh(22);
}
function arrow(){
 const {band,tri,mesh}=forge();
 band(0,122,.68,wood,.68,7);
 band(117,120,1.13,iron);band(119.5,127,2.3,steel,.045,4);
 for(let i=0;i<3;i++){
  const y=2.3*Math.sin(i*tau/3),z=2.3*Math.cos(i*tau/3);
  tri([0,y,z],[4,0,0],[13,0,0],0xf7dfb4);
  tri([0,y,z],[13,0,0],[9,y,z],0xf7dfb4);
 }
 return mesh(20);
}
function beads(){
 const {rod,ball,mesh}=forge();
 let prev;
 for(let i=0;i<=22;i++){
  const a=(i/22-.5)*Math.PI*1.47;
  const x=15.8*Math.cos(a),y=-6-22*Math.cos(a*.7)**2,z=15*Math.sin(a);
  ball(x,y,z,i===11?3:2.16,i%5===1?0x764b2a:0x3e2315);
  if(prev)rod(prev,[x,y,z],.58,patina,.58,5);
  prev=[x,y,z];
 }
 rod([16,-28,0],[16,-35,0],.78,brass);
 ball(16,-34,0,1.95,gold);
 return mesh(21);
}

const clamp=x=>Math.max(0,Math.min(x,1));
function equipBow(root){
 const pack=quiver(),shaft=arrow();
 const arms=[bowLimb(1),bowLimb(-1)];
 const strings=arms.map(()=>new T.Mesh(new T.CylinderGeometry(.32,.32,1,6),
  new T.MeshPhongMaterial({color:0xe7d8b7})));
 root.add(pack,shaft,...arms,...strings);
 const x=v(),y=v(),z=v(),u=v(),end=v(),nock=v(),grip=v(),d=v(),M=new T.Matrix4();
 // When the archer falls, let the quiver roll onto the back shoulder
 // so the extended fletchings come to rest above the ground.
 const resting=new T.Quaternion().setFromRotationMatrix(M.makeBasis(zAxis,v(-1),v(0,-1)));
 return (p,pose,t,torso)=>{
  pack.position.fromArray(pose.neck);pack.quaternion.copy(torso);
  if(p.action==='ko')pack.quaternion.slerp(resting,clamp((75-pack.position.y)/50));
  const firing=p.action==='punch'||p.action==='special',f=p.age;
  const move=firing?moveFor(p.style===1?p:{...p,style:1}):null;
  const shot=move&&(move.type==='arrow'||move.action==='special'||move.projectile)?move:null;
  // Return the string to the bow for four frames after every release,
  // then pick up the next arrow in the low pair or the full volley.
  const interval=shot?.interval||(shot?.type==='echo'?shot.end-shot.start:0);
  const next=interval&&f>=shot.start+4;
  const start=next?Math.min(shot.end,shot.start+interval*(1+Math.floor((f-shot.start-4)/interval))):shot?.start;
  const phase=next?f-(start-interval+4):f;
  const notch=shot&&f<start?clamp(phase/Math.max(1,(next?interval-4:start)-3)):0;
  grip.fromArray(pose.hands[1]);
  y.fromArray(pose.aim[1]).normalize();
  x.set(1,0,.12);
  if(notch){
   u.fromArray(pose.hands[0]);d.subVectors(grip,u).normalize();
   x.lerp(d,notch);
  }
  z.crossVectors(x,y);
  if(z.lengthSq()<.001)z.copy(zAxis);
  z.normalize();x.crossVectors(y,z).normalize();
  const stretch=notch*clamp((grip.distanceTo(u)+tipX)/(79+tipX));
  // Bend wood under tension. After release the string settles around the
  // braced position with a small damped oscillation.
  const recoil=shot&&f>=start?4*Math.cos((f-start)*1.79)*Math.exp(-(f-start)*.59):0;
  nock.copy(grip).addScaledVector(x,tipX+recoil).addScaledVector(y,3);
  if(notch)nock.lerp(u,notch);
  M.makeBasis(x,y,z);
  for(let i=0;i<2;i++){
   const arm=arms[i],cord=strings[i],sign=i?-1:1;
   arm.position.copy(grip);arm.quaternion.setFromRotationMatrix(M);
   arm.rotateZ(sign*(stretch*.39-recoil*.008));
   end.set(tipX,tipY*sign,0).applyQuaternion(arm.quaternion).add(grip);
   d.subVectors(end,nock);
   cord.position.copy(nock).lerp(end,.5);cord.scale.y=d.length();
   cord.quaternion.setFromUnitVectors(yAxis,d.normalize());
  }
  shaft.visible=notch>.15;
  if(shaft.visible){
   d.copy(grip).addScaledVector(y,3.8).sub(nock).normalize();
   shaft.position.copy(nock);shaft.quaternion.setFromUnitVectors(xAxis,d);
  }
 };
}

export function createProps(id){
 const root=new T.Group();
 const weapons=[];
 if(id===0)weapons.push(blade(false));
 if(id===6)weapons.push(blade(true),blade(true));
 if(id===7)weapons.push(maul());
 if(id===8)weapons.push(sunStaff());
 for(const item of weapons)root.add(item);
 const necklace=id===3?beads():null;
 if(necklace)root.add(necklace);
 const bow=id===1?equipBow(root):null;
 const x=v(),y=v(),z=v(),tmp=v(),M=new T.Matrix4(),torso=new T.Quaternion();
 function update(p,pose,t){
  for(let i=0;i<weapons.length;i++){
   const item=weapons[i];
   item.position.fromArray(pose.hands[i]);
   x.fromArray(pose.aim[i]).normalize();
   y.crossVectors(Math.abs(x.z)<.94?zAxis:yAxis,x).normalize();
   z.crossVectors(x,y);
   item.quaternion.setFromRotationMatrix(M.makeBasis(x,y,z));
  }
  if(!(necklace||bow))return;
  y.fromArray(pose.neck).sub(tmp.fromArray(pose.hip)).normalize();
  z.fromArray(pose.shoulders[0]).sub(tmp.fromArray(pose.shoulders[1]));
  x.crossVectors(y,z).normalize();z.crossVectors(x,y).normalize();
  torso.setFromRotationMatrix(M.makeBasis(x,y,z));
  if(necklace){
   necklace.position.fromArray(pose.neck);
   necklace.quaternion.copy(torso);
   necklace.rotateZ(Math.sin(t*.14)*.017);
  }
  if(bow)bow(p,pose,t,torso);
 }
 return {root,update};
}
