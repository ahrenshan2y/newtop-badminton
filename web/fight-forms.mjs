import * as T from './three.mjs';
import {formTicks} from './fight-engine.mjs';

// Each form keeps the articulated body, grip sockets and hit timing of the
// normal model. All meshes share a single shader program, even in a mirror.
const hues=[
 [0x100d2e,0x443399,0x76adff,0xe7fbff], // ionized edges
 [0x052630,0x087573,0x6ce1b6,0xeaffd1],
 [0x141925,0x495565,0xc0cfdf,0xff7840],
 [0x06183b,0x1350ac,0x40b6ff,0xc6faff],
 [0x210f0c,0xa52a09,0xff7015,0xffe6a3],
 [0x0b263e,0x387899,0xa6d7e6,0xf2fcff],
 [0x0c041d,0x291549,0x8548c8,0xff79be],
 [0x28141a,0x78483a,0xc79462,0xffcb58],
 [0x451736,0xb1593e,0xffbd36,0xfffbc3]
];
const vertexShader=`
 varying vec3 localPos, normalV, albedo, stagePos;
 uniform vec3 origin;
 uniform float shell;
 void main(){
  localPos=position;
  stagePos=(modelMatrix*vec4(position,1.)).xyz-origin;
  normalV=normalMatrix*normal;
  albedo=color;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*shell,1.);
 }
`;
const fragmentShader=`
 varying vec3 localPos, normalV, albedo, stagePos;
 uniform vec3 deep,mid,high,light;
 uniform float clock,burst,shell;
 uniform int mode;
 float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
 }
 float field(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
 }
 void main(){
  vec3 n=normalize(normalV);
  float rim=1.-min(1.,abs(n.z));
  float edge=rim*rim;
  float key=clamp(dot(n,vec3(-.45,.68,.58))*.5+.5,0.,1.);
  float luma=dot(albedo,vec3(.31,.53,.16));
  float detail=clamp(.65*sqrt(max(luma,0.))+.16,.0,1.);
  vec2 uv=vec2(localPos.x+.38*localPos.z,localPos.y-.19*localPos.z);
  float h=localPos.y;
  float gloss=pow(max(0.,dot(n,normalize(vec3(-.42,.51,1.)))),13.);
  float shade=.48*key+.55*detail;
  vec3 col=mix(deep,mid,shade);
  col=mix(col,high,smoothstep(.57,.98,shade)*.9)+high*edge*.66+light*gloss*.43;
  float alpha=1.;
  if(mode==4){
   // Advect buoyant hot gas vertically across joints, even when the arm
   // rotates. The smaller dark flakes stay on the surface of each sleeve.
   vec2 f=(stagePos.xy+stagePos.z*vec2(.36,-.18))*vec2(.087,.043);
   f.y-=clock*2.72;
   vec2 curl=vec2(field(f+clock*.33),field(f.yx*.87-clock*.45))-.5;
   vec2 flow=f+curl*1.35;
   float hot=.56*field(flow)+.30*field(flow*2.17+clock*.6)+.14*field(flow*4.68);
   float ash=field(uv*.52);
   float fuel=hot+.32*rim+.14*detail+.062*key+.14*(ash-.5);
   float fire=smoothstep(.50,.83,fuel);
   float white=smoothstep(.77,1.08,fuel);
   vec3 cloth=deep*(.36+key)+albedo*vec3(.69,.33,.13)*(.3+key);
   col=mix(cloth,mid,smoothstep(.36,.74,fuel)*.84);
   col=mix(col,high,fire*fire);
   col=mix(col,light,white)+light*(.34*gloss+.31*edge);
   if(shell>0.){
    col=mix(high,light,white);
    alpha=(.08+.68*rim)*(.26+.74*fire);
   }
  }else if(mode==5){
   // Frost sticks to the garment, with warped hairline fractures and
   // separate moving specular highlights on the clear outer glaze.
   vec2 f=uv*.108;
   float grain=field(f*5.7);
   float frost=field(f+vec2(.27,-.39)*grain);
   float vein=abs(field(f*1.89+vec2(.39*frost,grain*.13))-.48);
   float crack=(1.-smoothstep(.006,.072,vein))*smoothstep(.35,.68,frost);
   float facet=clamp(.62*key+.41*detail+.31*(frost-.5)+.1*(grain-.5),0.,1.);
   vec3 base=mix(deep,mid,smoothstep(.11,.67,facet));
   col=mix(base,high,smoothstep(.49,1.,facet));
   vec3 halfV=normalize(vec3(.29+.12*sin(clock*1.78),.61,.91));
   float sparkle=pow(max(0.,dot(n,halfV)),52.);
   col+=light*(edge*.71+gloss*.32+sparkle*.81+crack*.49);
   if(shell>0.){
    col=mix(high,light,grain);
    alpha=.05+.50*edge+.16*crack+.18*gloss;
   }
  }else if(mode==7){
   vec2 f=uv*.08;
   f.x+=f.y*.51;
   vec2 cell=floor(f),v=fract(f);
   float facet=hash(cell+step(v.x,v.y)*35.1);
   float line=min(min(v.x,v.y),min(abs(v.x-v.y),min(1.-v.x,1.-v.y)));
   float glint=pow(.5+.5*cos(facet*20.+clock*2.5),12.);
   col*=.51+.7*facet;
   col+=light*(1.-smoothstep(.013,.052,line))*(.2+.65*glint)*step(.4,facet);
  }else if(mode==2){
   float band=sin(dot(n,vec3(3.,7.,6.))+.12*h);
   col=mix(deep,high,pow(.5+.5*band,4.)*.83+edge*.45)*(.45+detail)+mid*key;
   col+=light*(1.-smoothstep(.03,.13,abs(sin(h*.32))))*.77+gloss;
  }else if(mode==6){
   col=col*.53+light*edge*.48+high*.38*pow(.5+.5*sin(.42*h+uv.x*.27-clock*4.),6.);
  }else if(mode==8){
   col+=light*(.15+.46*edge+.24*pow(.5+.5*cos(h*.5-clock*4.),6.));
  }else{
   float flow=mode==0?field(uv*.2+clock*2.)*4.:sin(.3*uv.x+clock*2.);
   float wave=sin(.5*h+.15*uv.x+flow-clock*4.);
   col+=light*(.15+.85*pow(.5+.5*wave,mode==0?37.:7.))*(.22+detail*.65);
  }
  gl_FragColor=vec4(col+light*burst*.74,alpha);
  #include <colorspace_fragment>
 }
`;
function energySkin(id,origin){
 const [deep,mid,high,light]=hues[id].map(c=>({value:new T.Color(c)}));
 return new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,vertexShader,fragmentShader,
  uniforms:{deep,mid,high,light,mode:{value:id},clock:{value:0},burst:{value:0},
   origin:{value:origin},shell:{value:0}}});
}

// Faceted ornaments are built in joint-local space once. Rings, feathers,
// gauntlets and crystal shards deform with the actual attacking limbs.
function ornaments(part,mat,build){
 const xyz=[],tint=[];
 const vec=a=>new T.Vector3(...a);
 function triangle(a,b,c,k){
  for(const p of [a,b,c]){xyz.push(p.x,p.y,p.z);tint.push(k,k,k)}
 }
 function spike(a,b,r,tip=0,n=5,k=.68){
  const A=vec(a),B=vec(b),axis=B.clone().sub(A).normalize();
  const x=new T.Vector3(Math.abs(axis.y)>.9?1:0,Math.abs(axis.y)>.9?0:1,0).cross(axis).normalize();
  const y=axis.clone().cross(x);
  const point=(i,base,radius)=>{
   const w=Math.PI*2*i/n;
   return base.clone().addScaledVector(x,Math.sin(w)*radius).addScaledVector(y,Math.cos(w)*radius);
  };
  for(let i=0;i<n;i++){
   const h=i%2?k:k*.6;
   const c=point(i,A,r),d=point(i+1,A,r),e=point(i,B,tip),f=point(i+1,B,tip);
   triangle(c,d,e,h);triangle(A,d,c,h*.78);
   if(tip){triangle(d,f,e,h);triangle(B,e,f,k)}
  }
 }
 function hoop(center,r,w,tilt=0){
  const f=a=>[center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)*Math.sin(tilt),center[2]+r*Math.sin(a)*Math.cos(tilt)];
  for(let i=0;i<32;i++)spike(f(i*Math.PI/16),f((i+1)*Math.PI/16),w,w,4,1);
 }
 build(spike,hoop);
 if(!xyz.length)return;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);mesh.visible=false;
 part.add(mesh);
 return mesh;
}

export function transformation(id,root,torso,head,limbs){
 const elemental=id===4||id===5;
 const skin=energySkin(id,root.position),trim=[],original=[],parts=[];
 root.traverse(obj=>{
  if(obj.isMesh&&obj!==head.panel){
   original.push(obj.material);parts.push(obj);
  }
 });
 function add(...args){
  const piece=ornaments(...args);
  if(piece)trim.push(piece);
  return piece;
 }
 const both=[-1,1];
 if(elemental){
  // Rim light follows each hand even as it opens. The thin outer layer
  // reuses the limb geometry and uniforms without adding another skeleton.
  const glaze=skin.clone();
  glaze.uniforms={...skin.uniforms,shell:{value:id===4?.76:.43}};
  glaze.transparent=true;glaze.depthWrite=false;glaze.side=T.FrontSide;
  glaze.blending=T.AdditiveBlending;
  for(const {fore,palm} of limbs){
   for(const joint of [fore,palm]){
    const film=new T.Mesh(joint.geometry,glaze);
    film.visible=false;joint.add(film);trim.push(film);
   }
  }
 }else{
  const glow=new T.MeshBasicMaterial({color:new T.Color(hues[id][3]).multiplyScalar(1.7),side:T.DoubleSide});
  add(head.skull,glow,spike=>{
   for(const s of both)spike([s*1.35,-.18,8.85],[s*6,1.08,7.44],.63,.88,6);
  });
 }
 add(head.skull,skin,(spike,hoop)=>{
  if(id===8)hoop([0,5,-12],19,1.22,1.47);
  if(id===3)hoop([0,6,0],10.4,.86);
  if(id===2)spike([0,-6,0],[0,2,0],8.3,9.25,8);
  for(const s of both){
   if(id===0||id===1||id===6){
    spike([7*s,4,0],[s*(id===0?18:12),id===6?15:19,-13],3.51);
    if(id===1)spike([7*s,3,-2],[s*14,9,-19],3.08);
    if(id===6)spike([s*4,-3,6],[s*2,-10,8],4,2);
   }
   if(id===7)spike([0,7,0],[s*10,8,0],9,7,7);
   if(id===7)spike([7*s,1,1],[s*10,18,-7],2.7);
  }
 });
 const crest=add(torso,skin,(spike,hoop)=>{
  if(id===3){
   hoop([0,41,-16],30,1.46,1.39);
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5,x=31*Math.cos(a),y=31*Math.sin(a);
    spike([x,41+y,-16],[x-y*.42,41+y+x*.42,-17],3.4,.4);
   }
  }
  if(id===8){
   hoop([0,43,-17],38,1.24,1.6);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.cos(a),y=Math.sin(a);
    spike([x*37,43+y*37,-17],[x*47,43+y*47,-17],2.35);
   }
  }
  for(const s of both){
   if(id===0)for(let j=0;j<3;j++){
    const u=j*13+2;
    spike([s*13,36-u,-13],[s*(34+u*.44),69-u*1.6,-22],3.15,.42,4);
   }
   if(id===1)for(let j=0;j<7;j++){
    spike([s*10,52-j*3,-7],[s*(33+5*Math.sin(j/2)),77-j*11,-55-j*2],4.6,.24,4);
   }
   if(id===2||id===7)for(let j=0;j<3;j++){
    spike([s*13,46-j*6,7],[s*2,40-j*6,13],5.3,3.8,5,.3);
   }
   if(id===6)for(let j=0;j<3;j++){
    spike([s*9,55-j*4,-7],[s*17,41-j*11,-49],4.2,0,4,.09);
   }
   if(id===7)spike([s*13,51,-6],[s*32,68,-7],10,5,5);
  }
 });
 for(const {fore,upper} of limbs){
  add(upper,skin,(spike,hoop)=>{
   if(id===2||id===7)spike([0,19,0],[0,35,0],11.66,13.2,7);
   if(id===7){
    for(let i=0;i<5;i++){
     const a=i*1.257;
     spike([6*Math.cos(a),29,6*Math.sin(a)],[16*Math.cos(a),41+i%3,16*Math.sin(a)],4.85,0,5);
    }
   }
   if(id===3||id===8)hoop([0,19,0],12.2,1.1);
  });
  add(fore,skin,(spike,hoop)=>{
   if(id===6){
    for(let i=0;i<5;i++){
     const a=i*1.257;
     spike([4*Math.cos(a),9,4*Math.sin(a)],[11*Math.cos(a),26+i%2*4,11*Math.sin(a)],3.5);
    }
   }
   if(id===2||id===7){
    spike([0,-6,0],[0,9,0],10.6,11.9,8);
    spike([0,8,0],[0,24,0],10,12.6,8);
    hoop([0,13,0],11.3,1.22);
   }
   if([0,1,3,8].includes(id)){
    hoop([0,7,0],8.3,.97);hoop([0,14,0],9.3,.64);
   }
  });
 }
 let previous=false;
 return function updateForm(p,t){
  const active=p.form>0;
  if(active!==previous){
   previous=active;
   for(let i=0;i<parts.length;i++)parts[i].material=active?skin:original[i];
   for(const mesh of trim)mesh.visible=active;
  }
  const faceVisible=elemental||!active;
  head.panel.visible=!!head.panel.material.map&&faceVisible;
  head.features.visible=!head.panel.material.map&&faceVisible;
  if(active){
   skin.uniforms.clock.value=t/60;
   skin.uniforms.burst.value=Math.max(0,1-(formTicks-p.form)/13);
   if(id===8)crest.rotation.y=Math.sin(t*.048)*.2;
  }
 };
}
