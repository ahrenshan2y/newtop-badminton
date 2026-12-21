import * as T from './three.mjs';

const tau=Math.PI*2;
const tint=hex=>new T.Color(hex).toArray();
function geometry(points,colors,indices,channels=3){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,channels));
 if(indices)g.setIndex(indices);
 g.computeVertexNormals();
 return g;
}

// The cut crystal has an asymmetric crown and pavilion. Separate triangles
// keep each plane's reflection sharp as it turns in the stage lighting.
function crystal(parent){
 const points=[],colors=[];
 const facet=(a,b,c,color)=>{
  points.push(...a,...b,...c);
  const rgb=tint(color);colors.push(...rgb,...rgb,...rgb);
 };
 const ring=(i,r,h,offset=0)=>[r*Math.cos(tau*i/6+offset),h,r*Math.sin(tau*i/6+offset)];
 for(let i=0;i<6;i++){
  const a=ring(i,6.6,-1.7),b=ring(i+1,6.6,-1.7);
  const c=ring(i,5,3.8,.29),d=ring(i+1,5,3.8,.29);
  facet(c,[0,9,0],d,i%2?0xb7eaff:0xf9ffff);
  facet(a,c,b,i%2?0x449ecb:0x9addea);
  facet(c,d,b,i%3?0x7bbddf:0xf0ffff);
  facet(a,b,[0,-8.6,0],i%2?0x78cadf:0x3975aa);
 }
 const mesh=new T.Mesh(geometry(points,colors),new T.MeshPhongMaterial({
  vertexColors:true,shininess:62,specular:0xf7ffff,emissive:0x082b44,
  side:T.DoubleSide
 }));
 parent.add(mesh);
 return t=>{
  mesh.rotation.set(.16*Math.sin(.039*t),t*.026,.21*Math.cos(.045*t));
 };
}

// Four nested, tapered volumes. Each cross-section sways a little later than
// the one below it, carrying the motion up through the tips.
function fire(parent){
 const sides=9,rows=9,points=[],colors=[],indices=[],samples=[];
 const hot=[0xff9928,0xffdc62,0xfff9bf,0xffd041,0xff9923,0xff6314,0xff4513,0xff340f,0xfc4413];
 for(let k=0;k<4;k++)for(let j=0;j<=rows;j++){
  const h=j/rows,base=points.length/3,angle=tau*k/3;
  const radius=(k===3?4.7:2.6)*Math.sin(Math.PI*h**.65)**.68;
  const rgb=tint(hot[Math.min(j,hot.length-1)]);
  samples.push({h,k,angle,radius,base});
  for(let i=0;i<sides;i++){
   points.push(0,0,0);
   colors.push(...rgb,Math.min(1,(1-h)*2.5));
   if(j===0)continue;
   const a=base+i,b=base+(i+1)%sides;
   indices.push(a,b,a-sides,b,b-sides,a-sides);
  }
 }
 const g=geometry(points,colors,indices,4),position=g.attributes.position;
 position.setUsage(T.DynamicDrawUsage);
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({
  vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,forceSinglePass:true
 }));
 mesh.frustumCulled=false;mesh.renderOrder=3;parent.add(mesh);
 return t=>{
  for(const {h,k,angle,radius,base} of samples){
   const f=.17*t-5*h+k*2.7;
   const orbit=k===3?0:3.2;
   const x=orbit*Math.cos(angle)+h*(1.9*Math.sin(f)+.87*Math.sin(f*1.63));
   const z=orbit*Math.sin(angle)+h*1.15*Math.sin(.15*t+3*k-4*h);
   const length=(k===3?18:12)+2*Math.sin(.18*t+angle)+1.4*Math.cos(.28*t+angle);
   const r=radius*(1+.11*Math.cos(f));
   for(let i=0;i<sides;i++){
    const a=tau*i/sides;
    position.setXYZ(base+i,x+r*Math.cos(a),length*h-8,z+r*Math.sin(a));
   }
  }
  position.needsUpdate=true;
 };
}

// One transparent mesh carries a soft halo and a handful of drifting flecks.
// No texture, extra light pass or browser canvas is needed.
function atmosphere(parent,warm){
 const n=20,count=7,points=[0,0,0],indices=[];
 const glow=tint(warm?0xff7926:0x7cdfff),spark=tint(warm?0xffdb77:0xf0ffff);
 const colors=[...glow,.54];
 for(let j=1;j<=3;j++)for(let i=0;i<n;i++){
  const a=tau*i/n,r=[0,7,12,18][j],base=1+(j-1)*n,b=base+(i+1)%n;
  points.push(r*Math.cos(a),r*Math.sin(a),0);
  colors.push(...glow,[0,.36,.13,0][j]);
  if(j===1)indices.push(0,i+1,b);
  else indices.push(base+i,b,b-n,b-n,base+i-n,base+i);
 }
 const start=points.length/3;
 for(let i=0;i<count;i++){
  const o=start+i*4;indices.push(o,o+1,o+2,o+2,o+3,o);
  for(let j=0;j<4;j++){points.push(0,0,0);colors.push(...spark,.88)}
 }
 const g=geometry(points,colors,indices,4),pos=g.attributes.position;
 pos.setUsage(T.DynamicDrawUsage);
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({
  vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,
  blending:T.AdditiveBlending,toneMapped:false,forceSinglePass:true
 }));
 mesh.frustumCulled=false;mesh.renderOrder=2;
 parent.add(mesh);
 return t=>{
  for(let i=0;i<count;i++){
   const age=(i*.417+t/(warm?47+i:87+i))%1;
   const phase=i*4.58+age*(warm?1.39:4.7);
   const x=(warm?5+age*5:9)*Math.cos(phase),z=7*Math.sin(phase);
   const y=warm?age*23-4:age*18-9;
   const r=.68*Math.sin(age*Math.PI),v=r*(warm?1.93:1.23),o=start+i*4;
   pos.setXYZ(o,x-r,y,z);pos.setXYZ(o+1,x,y+v,z);
   pos.setXYZ(o+2,x+r,y,z);pos.setXYZ(o+3,x,y-v,z);
  }
  pos.needsUpdate=true;
  mesh.material.opacity=(warm?.92:.72)+.09*Math.sin(t*(warm?.21:.07));
 };
}

export function focus(id,root){
 if(id!==4&&id!==5)return ()=>{};
 const group=new T.Group(),warm=id===4;
 group.visible=false;
 group.name=warm?'palm-ember':'palm-crystal';
 root.add(group);
 const animate=warm?fire(group):crystal(group),drift=atmosphere(group,warm);
 return (p,pose,t=0)=>{
  group.visible=p.action==='idle'&&!(p.form>0||p.freeze>0);
  if(!group.visible)return;
  group.position.fromArray(pose.hands[1]);
  group.position.y+=15.5+1.3*Math.sin(.072*t);
  group.position.x+=.66*Math.cos(.054*t);
  const entry=Math.min(1,((p.age??10)+1)/10);
  group.scale.setScalar(.25+.75*entry*(2-entry));
  animate(t);drift(t);
 };
}
