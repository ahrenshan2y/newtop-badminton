import * as T from './three.mjs';
import {createProps} from './fight-props.mjs';
import {sidePortrait} from './fight-profile.mjs';
import {focus} from './fight-focus.mjs';
import {transformation} from './fight-forms.mjs';
import {skeleton} from './fight-motion.mjs';

// Dimensions are in the same units as the hit tests. Each moving part is
// one indexed mesh, including its seams, armor plates and costume details.
const outfits=[
 // torso, trousers, facing, trim, leather, complexion
 ['#27252b','#292632','#49404a','#d7b57b','#342521','#d7936d'],
 ['#454a2c','#3e392e','#63734a','#c8ae70','#6e422b','#d39063'],
 ['#e7e2d5','#222027','#f3eee1','#ddc596','#402124','#cd855e'],
 ['#cf601e','#949398','#e9902a','#ffbb50','#262a37','#df986e'],
 ['#843128','#282328','#b14a34','#db8a4c','#512c26','#e39a71'],
 ['#d3dee1','#25374e','#8eb1cd','#f5eee0','#27364d','#db936c'],
 ['#1e1e27','#24212b','#423942','#b08f72','#311f24','#cd845c'],
 ['#653130','#36202a','#915348','#d0a468','#512f2a','#e7a481'],
 ['#563241','#653d39','#7a4957','#f2bf57','#462928','#9f5c3e']
];
const tape=['#ece4d0','#744029','#80271e','#2a3444','#ff7431','#95dcf8','#602025','#62332b','#e2af55'];
const sizes=[1.06,1.02,1.13,1.04,1.09,1.1,.99,.96,1.04];
const V=(a=[0,0,0])=>new T.Vector3(...a),Y=V([0,1,0]),Z=V([0,0,1]),pi=Math.PI;
const color=t=>new T.Color(t);

// A profile is a stack of elliptical sections with independent front/back
// depth. Twisting the cloth folds into the profile keeps knees and hems round.
function tailor(){
 const positions=[],indices=[],colors=[];
 function vertex(x,y,z,c,k=1){
  positions.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k);
 }
 function cloth(rows,paint,fold=0,n=20){
  const first=positions.length/3,base=color(paint);
  for(let j=0;j<rows.length;j++){
   const [y,rx,rz=rx,cz=0,light=1,cx=0]=rows[j];
   for(let i=0;i<n;i++){
    const a=2*pi*i/n,s=Math.sin(a),f=Math.cos(a);
    const ripple=fold*(.5*Math.sin(7*a+.22*j)+.32*Math.sin(11*a-.59*j)+.18*Math.cos(4*a+j));
    const bump=1+ripple;
    vertex(cx+rx*s*bump,y+fold*4*Math.sin(a*3+j),cz+rz*f*bump,base,light*(1+ripple*1.35));
    if(j){
     const u=first+(j-1)*n+i,v=first+(j-1)*n+(i+1)%n;
     indices.push(u,v,u+n,v,v+n,u+n);
    }
   }
  }
  // Sections run from wrist to shoulder (low to high in local space).
  // Wind the first cap outward too: it faces the camera on a hook.
  for(const [j,l] of [[0,1],[rows.length-1,0]]){
   const start=first+j*n;
   for(let i=1;i<n-1;i++)indices.push(start,start+i+l,start+i+1-l);
  }
 }
 function ball(pos,rx,ry,rz,paint,angle=0,n=12){
  const g=new T.SphereGeometry(1,n,Math.max(5,Math.round(n*.6)));
  g.scale(rx,ry,rz);g.rotateZ(angle);g.translate(...pos);append(g,paint);
 }
 function append(g,paint){
  const a=g.attributes.position,first=positions.length/3,c=color(paint);
  for(let i=0;i<a.count;i++)vertex(a.getX(i),a.getY(i),a.getZ(i),c);
  if(g.index)for(const i of g.index.array)indices.push(i+first);
  else for(let i=0;i<a.count;i++)indices.push(i+first);
  g.dispose();
 }
 function piping(points,r,paint){
  const path=new T.CatmullRomCurve3(points.map(V));
  append(new T.TubeGeometry(path,Math.max(5,points.length*2),r,6,false),paint);
 }
 function band(y,w,d,h,paint,offset=0){
  cloth([[y,w-.4,d-.4,offset,.62],[y+.28,w,d,offset],[y+h-.28,w,d,offset],[y+h,w-.4,d-.4,offset,1.14]],paint);
 }
 function make(mat){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;return mesh;
 }
 return {cloth,ball,piping,band,make};
}

function tunic(id,mat){
 const [coat,pants,lapel,gold,hide,skin]=outfits[id],b=tailor(),female=id===7;
 const vest=id===2||id===4||id===3,base=id===4?'#252429':id===3?skin:coat;
 const depth=female?10.9:12.25;
 b.cloth([[-9,12,8.6,0,.65],[0,16,10.1],[6,16.3,10.3]],id===2?pants:[1,5,7,8].includes(id)?coat:pants,.021);
 b.cloth([[5.1,15.2,9.7,0,.8],[7,15,10],[13,13.8,9.7],
  [15,16,10.9,0,.67],[18,15,10.1],[23,14.4,10.2],[32,17.4,depth-.8],[39,19.45,depth,.4],
  [46,20.2,depth+.6,.7],[51,20.6,depth,.2],[55,21,10],[59,15.6,8.5],[62,7.5,6.6]],
  base,vest?.019:.042,30);
 if(!vest){
  // Bound diagonal edges of a wrap jacket.
  for(const s of [-1,1]){
   const line=[[s*6,60,5],[s*10,54,9],[s*6,46,13.3],[s*.6,36,12.4],[-s*7,23,9.7],[-s*10,14,7]];
   b.piping(line,1.93,lapel);b.piping(line.map(([x,y,z])=>[x+s*1.4,y,z+.9]),.52,gold);
  }
 }
 if(id===3){
  for(let j=0;j<7;j++){
   const line=[[-10,60-j*1.6,4.7],[-14,54-j*2,8],[-7,42-j*2.9,12.4],[2,34-j*2.8,11.8],[12,32-j*2.8,6]];
   b.piping(line,3.8,j%3?coat:lapel);
  }
  b.ball([-10,55,-1],10,7.3,10,coat);
 }
 if(id===4){
  for(const s of [-1,1]){
   b.ball([s*13,36,-.8],7.2,22,10,coat,-s*.035);
   b.piping([[s*6,61,4],[s*11,54,9],[s*8,43,12.5],[s*6,35,12.8],[s*7,20,9.3],[s*9,13,8]],3.5,coat);
   b.piping([[s*5,60,7],[s*8,51,11.4],[s*4,42,12.8],[s*3.2,23,11],[s*6,13,8.9]],.52,gold);
   b.piping([[s*10,58,8],[s*13,50,10],[s*7,38,12.4]],2.5,lapel);
  }
  b.ball([0,36,-7.2],17,22,5.6,coat);
 }
 if(id===2){
  b.piping([[-8,59,5],[-5,51,12],[0,49,12.8],[5,51,12],[8,59,5]],1,'#faf6e4');
  b.ball([0,54,8.6],6.1,5,3.2,skin);
 }
 if(id===7){
  for(let j=0;j<5;j++){
   const r=15+j*.76;
   b.band(19+j*6.35,r+1.3,11.8+.51*j,5.8,j%2?hide:lapel);
   for(let k=-3;k<=3;k++){
    const a=k*.37;b.ball([(r+1.45)*Math.sin(a),22+j*6.35,(12.1+.51*j)*Math.cos(a)],.74,.72,.74,gold,0,6);
   }
  }
 }
 if([1,6].includes(id)){
  const line=[[14,57,3],[11,51,9],[5,42,13.3],[-1,33,13.4],[-7,23,10],[-12,14,7]];
  b.piping(line,2.4,hide);
  b.piping(line.map(([x,y,z])=>[x+.4,y,z+2.2]),.3,gold);
  b.ball([4,41,15.2],2.35,2.9,.85,gold,-.43);
 }
 if([0,5,8].includes(id)){
  for(let j=0;j<5;j++){
   const y=24+j*5.6;
   b.piping([[-3,y,12],[0,y,13],[3,y,12.8]],.5,gold);
   b.ball([2,y,13],.86,.89,.92,gold,0,7);
  }
 }
 if(id===0||id===5||id===6||id===8){
  b.band(55,10,9,7,id===0?'#eadcc5':lapel);
  b.band(58,10.4,9.4,2.1,id===0?'#fff0d6':gold);
 }
 const sash=id===6?'#b82e27':id===2?'#842326':hide;
 b.band(5,16.95,11.6,8.3,sash);
 if(id===2){
  b.band(7.5,17.1,11.7,2.1,lapel);
  b.band(11,17.1,11.7,1,lapel);
 }else{
  b.band(6,17.1,11.72,.9,id===6?'#6a1016':gold);b.band(12,17.1,11.72,.85,id===6?sash:gold);
  b.ball([0,9.2,11.4],3.7,3.6,1.55,gold);
  b.ball([0,9.2,12.2],2.65,2.65,1.2,hide);
 }
 if(id===8||id===1||id===7)b.ball([-14,8,7],4.7,6,3.8,hide,.16);
 return b.make(mat);
}

function limb(id,mat,part,side){
 const [coat,pants,lapel,gold,hide,skin]=outfits[id],b=tailor(),wrapped=id===5||id===4;
 const fill=id===2||id===3?skin:coat;
 if(part==='upper'){
  const bare=id===2||id===3;
  b.cloth([[-4.8,1.9],[-2,5.6],[2,6.2],[7,6.62],[13,7.78],[19,8.52],[23,8.8],
   [28,9.54],[32,9],[36,7],[39,3]],fill,bare?0:.058);
  b.ball([0,.4,0],6.21,6.03,6.11,fill);
  if(bare){
   b.ball([0,27,0],9.51,12,10.15,skin);
   b.ball([0,15,2.3],8.1,11.25,7.37,skin);
   if(id===3)b.band(18,9.45,9.9,3.8,coat);
  }else if(id===7||id===1||id===8){
   for(let j=0;j<3;j++){
    const d=9.9+j*.56;
    b.band(17+j*5.25,d,d,5.5,hide);
    b.band(17+j*5.25,d+.25,d+.25,.88,gold);
   }
   b.ball([0,31,0],10.75,7.4,11,lapel);
  }else{
   // Wide folded sleeve narrowing at the armpit. A dark inner fold
   // separates the bent forearm from the elbow in the side view.
   b.cloth([[3,8.4,8.3,0,.53],[7,9.3],[9,8.72,8.74,0,.68],[11,9.68],
    [16,9.14],[23,8.45]],coat,.067);
   b.band(3,9.32,9.31,4,lapel);
   if(wrapped)b.band(6,9.5,9.5,1.35,gold);
   if(id===6)b.band(19,9.73,9.73,2.9,'#a0322c');
  }
 }
 if(part==='fore'){
  const flesh=id===2||id===3||id===4;
  b.cloth([[1,4.8],[7,5.2],[12,5.77],[19,7.68],[24,8.14],[29,7.05],[32,6.1],[35,3.8]],flesh?skin:lapel,flesh?0:.05);
  const c=id===5?'#b8e4ed':id===4?'#b93c1e':hide;
  if(id===2)b.band(5,7.55,7.55,9.7,'#682127');
  else if(id===3){
   b.band(2,6.72,6.72,11.6,'#ddc9aa');
   b.band(12,7.17,7.17,2,hide);
  }
  else{
   b.cloth([[2,5.42],[6,6.47],[11,7.25],[17,8.25],[21,8.8]],c,.04);
   for(let j=0;j<(wrapped?5:3);j++){
    const d=6.75+j*(wrapped?.55:1.08);
    b.band(5+j*(wrapped?3.43:7),d,d,1.5,wrapped?tape[id]:j===1?lapel:gold);
   }
   if(id===5){
    for(let i=0;i<5;i++){
     const x=5*Math.cos(i*1.25),z=5*Math.sin(i*1.25);
     b.ball([x,14+i%3,z],2.65,7,2.8,i%2?'#80bfdc':'#d7f3fa',-.14,5);
    }
   }
  }
  if(id===2){
   // Padded knuckles, rolled palm and a tucked thumb, with the cuff
   // visibly breaking the silhouette at the wrist.
   b.cloth([[-10.5,4.5,4.8],[-9,7.8,7.5],[-5,9.7,8.7],[1,9.9,8.9],
    [5.4,8.4,8.25],[8,6.72,6.9,0,.66]],'#aa2624',0,16);
   b.ball([4.9*side,2.8,5.4],4.52,6.9,4.35,'#8a211d',.5*side);
   b.band(7,8.21,8.21,2.65,'#efe5d2');
   b.band(12.4,7.88,7.88,1.22,'#bb342a');
  }else if(![3,4,5].includes(id)){
   const hand=wrapped?tape[id]:[0,3,8].includes(id)?skin:hide;
   b.ball([0,0,0],5.87,6.21,5.18,hand);
   for(let i=0;i<4;i++)b.ball([i*2.5-3.75,-2.36,2.25],1.59,3.96,2.67,hand,0,8);
   b.ball([side*3.1,.8,3.7],2.15,4,1.98,hand,side*.73);
  }
 }
 if(part==='thigh'){
  const ragged=[0,1,3,5,8].includes(id);
  const leg=id===2?skin:pants;
  const skirt=[0,1,5,7,8].includes(id);
  if(skirt)b.cloth([[-6,5.2],[-3,7.8],[2,8.7],[6,9.9],[9,9,9,0,.71],[15,10.9],[23,11.8]],leg,.053);
  else b.cloth([[-6,5.1],[-3,7.2],[2,8.5],[7,9.3],[10,ragged?11:9.6],
   [15,ragged?12.9:10.87],[26,ragged?14.1:12.4],[36,12.38],[43,11.5],[49,8.9]],leg,id===2?0:ragged?.075:.03);
  if(id===2){
   b.cloth([[12,12,12],[13,13,13],[24,13.7,13.7],[38,12.8,12.8],[48,11.2,11.2]],pants,.061);
   b.band(12,13.5,13.5,2.35,lapel);
   b.piping([[side*9,13,9.6],[side*9,30,10.2],[side*8,43,9.5]],1.54,'#b73027');
  }
  if(skirt){
   const level=id===0||id===5?4:11;
   b.cloth([[level,13.4,13.8,-1,.78],[level+5,13,13.4,-1],[level+9,13.4,13.8,-1],[24,12.5,12.9,-1],[30,12.6,13,-1],[34,12.95,13.3,-1],[41,11.4,11.7,-1],[47,10.5,11,-1]],coat,.062,26);
   b.band(level,13.9,14.4,1.2,gold,-1);
   b.piping([[side*10,level,8.2],[side*10.4,28,8.1],[side*8,44,7.9]],.92,lapel);
  }
  if(id===6)b.band(25,11,11,3.2,hide);
 }
 if(part==='leg'){
  const calf=id===2?skin:id===3?'#dac9ad':id===4?pants:hide;
  b.cloth([[-1,5.1],[6,5.5],[12,5.6,6,-.6],[19,6.6,7.3,-.85],[28,8.38,9.6,-1.4],
   [34,8.18,8.9,-.85],[40,7.2,7.6],[44,7.12,7.24],[49,3]],calf,id===2?0:.031);
  if(id===3){
   for(let i=0;i<4;i++){
    const y=4+i*8,r=5.8+i*.75;
    b.piping([[-r,y,0],[0,y+3,r],[r,y+7,0]],.72,hide);
    b.piping([[r,y,0],[0,y+3,r+.24],[-r,y+7,0]],.72,hide);
   }
  }else{
   const top=id===2?20:35;
   for(let i=0;i<3;i++)b.band(3.2+i*2.25,6.12+i*.07,6.08+i*.1,1.24,hide);
   if(id===2){
    b.cloth([[0,6.2],[8,6.8],[18,7.25]],'#221e20');
    for(let j=0;j<5;j++)b.band(2+j*3,6.65+j*.17,6.65+j*.17,.68,'#907672');
   }else if(id===7||id===1||id===5){
    b.ball([0,26,6.1],6.42,15.2,3.35,lapel);
    b.piping([[0,11,6.7],[0,26,9.64],[0,40,7.4]],.65,gold);
   }
   const d=id===2?7.66:8.85;
   b.band(top-3,d,d+.78,3.5,id===2?'#dac9b9':hide,-.57);b.band(top,d+.13,d+.81,1.42,gold,-.57);
  }
 }
 if(part==='shoe'){
  const leather=id===3?'#28242a':id===2?'#231d20':hide;
  b.cloth([[-9,6.5,13.6,4.8,.58],[-8,7.2,14.1,4.8],[-6,7.21,14.1,4.8]],'#211d20');
  b.band(-6.5,7.26,14.18,1.26,id===2||id===3?'#e1cfb5':'#917255',4.8);
  b.cloth([[-5.7,6.97,13.94,4.8],[-2,7.1,13.27,4.95],[.34,6.82,11.65,4.1],
   [1.32,6.4,9.91,2.89],[4,6.24,7.13,.53],[7,5.94,6.51,.1]],leather);
  for(let i=0;i<3;i++)b.piping([[-3.9,3.2-i*.98,5.8+i*2],[0,4.3-i*1.04,6+i*2],[3.9,3.2-i*.98,5.8+i*2]],.51,id===2?'#efe3c9':'#8c725b');
 }
 return b.make(mat);
}

// Map the participant's poster portrait onto a curved facial surface.
// The UI avatar remains separate; it may be a logo or a personal photo.
function makeHead(id,mat){
 const skin=outfits[id][5],b=tailor(),hair='#201b1a';
 const profile=[[-11,3.8,4,3.2],[-9.5,5.9,6.6,1.26],[-6.3,7.15,7.85,.3],
  [-3.8,7.62,8.52,.04],[-1.2,7.94,8.72,-.2],[1,8.14,8.6,-.3],
  [3.8,8.36,8.97,-.2],[7,7.62,8.2,-.54],[9,6.7,7,-.83],[11,4,5,-.77]];
 b.cloth(profile,skin,0,24);
 for(const side of [-1,1]){
  b.ball([side*7.85,-1.92,-.38],1.45,3.28,1.69,skin,-side*.1);
  b.ball([side*7.9,.8,-1.87],1.37,5.85,3.45,hair);
 }
 const deep=id===8?'#231915':'#161519';
 b.ball([0,5.8,-1.55],8.95,7.3,9.3,deep,0,22);
 b.ball([0,1.5,-5.24],8.04,9.7,5.33,deep,0,18);
 if(id===7){
  b.ball([0,3,-11.55],5.55,5.75,5.9,hair);
  b.ball([0,-3,-12.1],3.7,7,3.55,deep);
 }
 const short=id===6,sidePart=[2,3,7].includes(id),length=short?2.45:sidePart?5.3:id===4?5.5:4.3;
 for(let j=0;j<20;j++){
  const a=j*2.39996,u=Math.sqrt(j/20);
  const x=6.9*Math.cos(a)*u,z=7.4*Math.sin(a)*u+1.24;
  b.ball([x,10.05-u*1.35+(id===8?1.7:0),z],2.65,length*.8,3.8,j%3===0?'#2d2424':deep,
   sidePart?1.03:id===5?.12+.47*Math.sin(j):.57*Math.cos(j));
 }
 if(!short)for(let j=-4;j<=4;j++){
  const offset=j*1.77;
  b.ball([offset,(id===4?6.1:8.45)+Math.cos(j*2.2),8.02-Math.abs(j)*.77],
   1.9,length*(.8+.2*Math.cos(j*2.7)),1.92,hair,sidePart?-.97:.2*j+.22*Math.sin(j));
 }
 if(id===0||id===7){
  const r=id===7?3.7:3.26,rim=id===7?'#302425':'#ae895b';
  for(const s of [-1,1]){
   const edge=[];
   for(let j=0;j<=16;j++){
    const a=pi*j/8,x=(3.84+r*Math.cos(a))*s;
    edge.push([x,.38+r*.79*Math.sin(a),10.2-.048*x*x]);
   }
   b.piping(edge,.238,rim);b.piping([[s*7,.46,7.84],[s*8.6,.57,5],[s*8.6,.15,-.4]],.23,rim);
  }
  b.piping([[-1,.66,10],[0,.91,10.18],[1,.66,10]],.27,rim);
 }
 const skull=b.make(mat);skull.scale.setScalar(.957);
 const xyz=[],uv=[],idx=[],shade=[];
 // Eased side seams disappear into skin, with nose bridge and cheek relief.
 const across=28;
 profile.forEach(([y,xr,zr,z0],j)=>{
  for(let i=0;i<=across;i++){
   const a=(i/across-.5)*2.87;
   const nose=2.76*Math.exp(-a*a*19-((y+2)**2)/10);
   xyz.push(Math.sin(a)*(xr+.19),y,Math.cos(a)*(zr+.25)+z0+nose);
   uv.push(.466+.269*Math.sin(a),1-(.47-y*.031));
   shade.push(1,1,1,Math.min(1,i*.19,(across-i)*.19,j*.7,(profile.length-1-j)*.49));
   if(j&&i){
    const k=j*(across+1)+i;
    idx.push(k-across-2,k-across-1,k-1,k-across-1,k,k-1);
   }
  }
 });
 const surface=new T.BufferGeometry();
 for(const [name,data,size] of [['position',xyz,3],['uv',uv,2],['color',shade,4]])surface.setAttribute(name,new T.Float32BufferAttribute(data,size));
 surface.setIndex(idx);surface.computeVertexNormals();
 const material=new T.MeshLambertMaterial({transparent:true,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const panel=new T.Mesh(surface,material);panel.visible=false;skull.add(panel);
 const detail=tailor();
 for(const s of [-1,1]){
  detail.ball([s*3.47,.5,7.74],1.45,.54,.67,hair,-.08*s);
  detail.ball([s*3.4,2.2,7.91],2.28,.53,.53,hair,.13*s);
 }
 detail.ball([0,-2.14,8.4],1.32,2.3,2,skin);
 detail.ball([0,-5.6,7.93],2.6,.45,.56,'#874337');
 const features=detail.make(mat);skull.add(features);
 function photo(image){
  if(!image||material.map?.image===image)return;
  material.map?.dispose();
  const map=new T.Texture(image);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  material.map=map;material.needsUpdate=true;features.visible=false;panel.visible=true;
 }
 return {skull,photo,panel,features};
}

const x=V(),y=V(),z=V(),tmp=V(),matrix=new T.Matrix4();
function align(mesh,a,b,length){
 mesh.position.fromArray(a);y.fromArray(b).sub(mesh.position);
 mesh.scale.y=y.length()/length;y.normalize();
 x.crossVectors(y,Math.abs(y.z)<.97?Z:Y).normalize();
 z.crossVectors(x,y);
 mesh.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z));
}
function palm(id,mat,side){
 const b=tailor(),c=id===3?outfits[id][5]:tape[id];
 b.ball([0,1.3,0],4.7,5.2,3.54,c);
 for(let i=0;i<4;i++){
  const u=i-1.5;
  b.ball([2.12*u,6.65-.67*Math.abs(u),.28],1.22,4.52-.57*Math.abs(u),1.49,c,-.07*u,8);
 }
 b.ball([side*4.4,2.25,1.3],1.78,4,1.77,c,-side*.41);
 return b.make(mat);
}
function shoe(mesh,a,b){
 mesh.position.fromArray(a);
 z.fromArray(b).sub(mesh.position).normalize();
 x.crossVectors(Math.abs(z.y)<.98?Y:Z,z).normalize();y.crossVectors(z,x);
 mesh.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z));
}

// The scarf and split tails follow the fighter's acceleration, and are
// anchored to actual shoulder / belt points instead of screen positions.
function silk(id,root){
 const sections=id===0||id===6?3:[1,3,5,7,8].includes(id)?2:0;
 const ribbons=[];
 for(let k=0;k<sections;k++){
  const scarf=k===2,cloth=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(11*3*3),3),ind=[],tint=[];
  for(let j=0;j<11;j++)for(let i=0;i<3;i++){
   const n=j*3+i,c=color(i===1?scarf?(id===0?'#efe4c9':'#ab2125'):id===3?'#3e4253':outfits[id][0]:scarf?(id===0?'#c2af8d':'#812226'):outfits[id][2]);
   tint.push(c.r,c.g,c.b);if(i&&j)ind.push(n-4,n-3,n-1,n-3,n,n-1);
  }
  cloth.setAttribute('position',pos);cloth.setAttribute('color',new T.Float32BufferAttribute(tint,3));cloth.setIndex(ind);
  const mesh=new T.Mesh(cloth,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  mesh.frustumCulled=false;root.add(mesh);ribbons.push(mesh);
 }
 return (pose,p,t)=>{
  for(const [k,mesh] of ribbons.entries()){
   const scarf=k===2,a=scarf?pose.neck:pose.hips[k],attr=mesh.geometry.attributes.position;
   const waving=(p.freeze?0:t)*.12,flow=Math.max(-5,Math.min(9,p.vx*p.dir));
   const ground=-p.y+2;
   for(let j=0;j<11;j++)for(let i=0;i<3;i++){
    const u=j/10,wave=Math.sin(waving-5*u+k*2.7),d=i-1;
    const spread=u*(scarf?53:29)+flow*2*u;
    const width=(scarf?5.77:id===3?3.4:10)*(1+.22*u);
    const dx=scarf?0:d*width*.83;
    attr.setXYZ(j*3+i,a[0]-spread-5+dx+u*5*wave,
      Math.max(ground,a[1]+(scarf?-2:7)-u*(scarf?16:id===6?33:61)+u*(wave*4.8+flow)+(scarf?width*d:0)),
      a[2]+(scarf?1:(k?-1:1)*3)+u*(wave*4+d*d*1.1)+(scarf?0:d*width*.64));
   }
   attr.needsUpdate=true;mesh.geometry.computeVertexNormals();
  }
 };
}

export function person(id){
 const root=new T.Group();
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:10,specular:0x100f10});
 // Use object-space grain, so a moving sleeve carries its own fabric texture.
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nweave=position;');
  shader.fragmentShader='varying vec3 weave;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float fiber=fract(52.982*fract(dot(weave,vec3(0.067,0.0058,0.081))));
   float fold=sin(weave.y*1.013+0.38*weave.x+sin(weave.z*.4))*sin(.64*weave.y+weave.z*.18);
   diffuseColor.rgb*=0.935+.13*fiber+.055*fold;
  `);
 };
 const torso=tunic(id,mat),head=makeHead(id,mat),neckBuild=tailor();
 neckBuild.cloth([[-4,8.1,7],[1,6.26,5.87],[6,5.49,5.55],[12,6,6.2],[16,6.8,6.6]],outfits[id][5]);
 if([0,4,5,6].includes(id)){
  neckBuild.band(-4,9.35,8.88,7.33,id===0?'#eadcc5':outfits[id][0]);
  neckBuild.band(.2,9.68,9,2.15,id===0?'#ffebc5':outfits[id][2]);
 }
 const neck=neckBuild.make(mat),props=createProps(id),ribbons=silk(id,root);
 root.add(torso,head.skull,neck,props.root);
 const halves=[0,1].map(i=>{
  const parts={};
  for(const part of ['upper','fore','thigh','leg','shoe']){
   const child=parts[part]=limb(id,mat,part,i?1:-1);root.add(child);
   child.scale.x=child.scale.z=sizes[id];
  }
  if([3,4,5].includes(id)){parts.palm=palm(id,mat,i?1:-1);root.add(parts.palm)}
  return parts;
 });
 const changeForm=transformation(id,root,torso,head,halves);
 const displayFocus=focus(id,root),profile=sidePortrait(id,root),memory={};
 const status=new T.PointLight(0xff8234,0,175,2);root.add(status);
 function update(p,t,photo,preview,sheet){
  const pose=skeleton(p,t,preview,memory);
  const {hip,neck:n,head:h,shoulders,elbows,hands,hips,knees,ankles,toes}=pose;
  const scale=sizes[id];
  torso.position.fromArray(hip);y.fromArray(n).sub(torso.position).normalize();
  x.fromArray(shoulders[1]).sub(tmp.fromArray(shoulders[0])).normalize();z.crossVectors(x,y).normalize();x.crossVectors(y,z);
  torso.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z));torso.scale.set(scale,1,scale);
  align(neck,n,h,16);
  head.photo(photo);head.skull.position.fromArray(h);head.skull.position.y-=2.2;
  head.skull.rotation.set(pose.nod,pose.yaw,pose.tilt-Math.atan2(n[0]-hip[0],n[1]-hip[1])*.55,'ZXY');
  for(const [i,half] of halves.entries()){
   align(half.thigh,knees[i],hips[i],44);
   align(half.leg,ankles[i],knees[i],44);
   align(half.upper,elbows[i],shoulders[i],32);
   align(half.fore,hands[i],elbows[i],32);
   shoe(half.shoe,ankles[i],toes[i]);
   if(half.palm){
    const gesture=i?pose.open:pose.prayer;
    const hand=half.palm,flat=i&&id!==3;
    hand.position.fromArray(hands[i]);
    hand.scale.set(1,.54+.46*gesture,1-.34*gesture);
    hand.rotation.set(gesture*(i?-.24:.15),flat?.06:.85,flat?-1.35*gesture:(i?.14:-.1)*gesture,'ZXY');
   }
  }
  props.update(p,pose,t);ribbons(pose,p,t);changeForm(p,t);displayFocus(p,pose,t);profile(head.skull,p,sheet,preview);
  const icy=p.freeze>0,flame=p.burn>0;
  mat.emissive.setHex(icy?0x28699a:flame?0x651903:0);
  status.color.setHex(icy?0x78d5ff:0xff6224);
  status.position.fromArray(pose.chest);status.position.y-=25;status.position.z+=43;
  status.intensity=icy?5200:flame?4200+900*Math.sin(t*.61):0;
  return pose;
 }
 return {root,update};
}
