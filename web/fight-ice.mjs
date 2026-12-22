/* Translucent rime and frozen vapour. Time in simulation frames, distance in
 * arena units. The same seeded textures are shared by all fighters. */
const unit=x=>Math.max(0,Math.min(1,x));
const frac=x=>x-Math.floor(x);
const rand=i=>frac(14597.19*Math.sin(i*37.08+7.13));
const smooth=x=>x*x*(3-2*x);
const fade=x=>smooth(unit(x));
const mix=(x,y,n)=>x+(y-x)*n;
const noiseTable=Float32Array.from({length:4096},(_,i)=>rand(i));
function grain(x,y){
 const i=Math.floor(x),j=Math.floor(y),k=(i+131*j)&4095;
 const a=smooth(x-i),b=smooth(y-j),g=noiseTable;
 return mix(mix(g[k],g[(k+1)&4095],a),mix(g[(k+131)&4095],g[(k+132)&4095],a),b);
}

// Generate small irregular surfaces once. No pixel readback from the match
// canvas, no frame history, and no new textures as shards break away.
function surface(w,h,sample){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h);
 const rgba=pixels.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  sample(x,y,rgba,4*(x+y*w));
 }
 ctx.putImageData(pixels,0,0);
 return canvas;
}
let cloud,glass,chip,waiting=false,wall,prism,refraction;
// Load the larger ice sheet in idle time when the ice fighter first enters
// the arena. A direct load into an ongoing freeze still draws immediately.
export function prepareGlass(){
 if(waiting||typeof document==='undefined')return;
 waiting=true;
 const idle=globalThis.requestIdleCallback||((fn)=>setTimeout(fn,30));
 idle(()=>{wall??=iceSheet();idle(()=>{glass??=frozenSurface();idle(()=>{prism??=growPrism()})})});
}
function fog(c,x,y,width,height,opacity,angle=0){
 if(opacity<=0)return;
 cloud??=surface(112,76,(u,v,out,k)=>{
  const a=u/56-1,b=v/38-1,envelope=unit(1-a*a-b*b);
  const swirl=grain(u*.046,v*.046)*4;
  const density=grain(u*.037+swirl,v*.065+swirl)*.54+
   grain(u*.083,v*.13+swirl)*.29+grain(u*.23,v*.24)*.17;
  out[k]=189+density*55;out[k+1]=222+density*32;out[k+2]=255;
  out[k+3]=255*envelope*envelope*fade(density*1.53-.19);
 });
 c.save();c.globalAlpha*=unit(opacity);
 c.translate(x,y);c.rotate(angle);
 c.drawImage(cloud,-width/2,-height/2,width,height);c.restore();
}

function frozenSurface(){
 return surface(268,384,(u,v,out,k)=>{
  const x=(u-134)*.5,h=(383-v)*.5;
  const ridges=grain(h*.058,x*.074),rough=grain(u*.15,v*.14),fine=grain(u*.72,v*.86);
  const grainOffset=(ridges-.5)*8+(rough-.5)*4+fine;
  // Frost builds on the edges of the shoulders and below the knees. Leave
  // a clear, thin panel across the face and upper chest.
  const radius=50-19*fade((h-121)/51)+9*fade((50-h)/48);
  const side=radius-Math.abs(x-6*fade((h-123)/41))+grainOffset;
  const distance=Math.min(side,185-h-.015*(x-6)**2+grainOffset);
  if(distance<=0)return;
  const rim=fade(1-distance/15),bank=fade(1-h/75);
  const warp=grain(u*.021,v*.024)*5;
  const fold=grain(u*.06+warp,v*.013+rough*.13);
  const boundary=fade(1-Math.abs(fold-.51)*21);
  const trapped=grain(u*.17+fine*.34,v*.17)>.87?1:0;
  const light=unit(.33*ridges+.13*fine+.42*fold+.62*boundary+trapped);
  const ice=unit(.08+rim*.88+.61*bank+.32*fade((Math.abs(x)-16)/22));
  const shine=unit(.22+light*.61+rim*.2+fine*.16);
  out[k]=36+213*shine;out[k+1]=114+139*shine;out[k+2]=162+93*shine;
  out[k+3]=255*fade(distance/1.6)*unit(.06+ice*(.21+.53*light+.19*rough)+
   trapped*.38+boundary*(.07+.5*ice)+rim*fade((4-distance)/3)*.26);
 });
}

// Distances to two neighbouring ice grains give irregular internal seams.
// Bake the facets once. Thin ice transmits the fighter, thicker rims scatter
// the light from the roof and the warm horizon.
function iceSheet(){
 const cells=Array.from({length:120},(_,i)=>[rand(i+27),rand(i+152),rand(i+309)]);
 return surface(288,424,(u,v,out,k)=>{
  const x=u/2-72,y=v/2-106;
  const grit=grain(u*.37,v*.37),cloudy=grain(u*.041,v*.037);
  const drift=grain(x*.026,y*.034);
  const a=(x+96+drift*4)/22,b=(y+160+x*.27+cloudy*3)/37;
  let d=10,next=10,normal=0;
  for(let i=Math.floor(a)-1;i<=a+1;i++)for(let j=Math.floor(b)-1;j<=b+1;j++){
   const cell=cells[i+j*11],dx=a-i-cell[0],dy=b-j-cell[1],z=dx*dx+dy*dy;
   if(z<d){next=d;d=z;normal=cell[2]}else if(z<next)next=z;
  }
  const radius=(Math.abs(x/68)**2.4+Math.abs((y+1)/101)**2.4)**(1/2.4);
  const depth=1-radius+.068*(drift-.5)+.047*(normal-.5)+.012*(grit-.5);
  if(depth<=0)return;
  const rim=fade(1-depth/.31),edge=fade(1-depth/.047);
  const crack=fade(1-(next-d)*35)*(.24+.76*cloudy);
  const streak=grain((u+v*.49)*.089,v*.008);
  const vein=fade(1-Math.abs(streak-.55)*26);
  const air=grit>.87&&cloudy>.4?1:0;
  const snow=fade((cloudy+grit*.45-.83)*3.2);
  const shine=unit(.04+normal*.42+crack*.62+edge*.72+vein*.29+snow*.45+air+.2*streak-.12*x/68);
  out[k]=19+235*shine;out[k+1]=85+170*Math.sqrt(shine);out[k+2]=139+116*Math.sqrt(shine);
  out[k+3]=255*fade(depth*75)*unit(.03+rim*(.29+snow*.37+normal*.25+vein*.3)+
   .25*edge+.34*air+.06*normal+crack*(.12+rim*.58)+.05*streak);
 });
}
// Refract narrow bands of the live scene through the bevels. One small GPU
// copy per active shield, with no CPU pixel reads or feedback between facets.
function bevel(c){
 if(typeof c.getTransform!=='function'||!c.canvas)return;
 const m=c.getTransform();
 if(!m?.inverse||!m.a||!m.d)return;
 if(!refraction){
  const panel=document.createElement('canvas');panel.width=288;panel.height=424;
  refraction=panel.getContext('2d');
 }
 const b=refraction;
 const r=m.inverse();
 b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,288,424);
 b.setTransform(2*r.a,2*r.b,2*r.c,2*r.d,144+2*r.e,212+2*r.f);
 const w=74*Math.abs(m.a)+108*Math.abs(m.c),h=108*Math.abs(m.d)+74*Math.abs(m.b);
 b.drawImage(c.canvas,m.e-w,m.f-h,2*w,2*h,m.e-w,m.f-h,2*w,2*h);
 c.save();c.globalAlpha*=.72;
 c.beginPath();c.ellipse(0,0,66,99,0,0,2*Math.PI);
 c.ellipse(0,0,46,76,0,0,2*Math.PI);c.clip('evenodd');
 c.drawImage(b.canvas,-77,-111,154,222);
 c.restore();
}
export function iceGuard(c,p,t){
 const age=180-p.shield,appear=fade((age+1)/12),thaw=fade((17-p.shield)/17);
 const h=p.crouch?61:97;
 c.save();
 if(!p.y)contact(c,86);
 c.translate(0,-h);c.scale(1,h/99);
 wall??=iceSheet();
 c.save();
 if(appear<1){
  c.beginPath();c.rect(-74,101-212*appear,148,220);c.clip();
 }
 c.globalAlpha*=1-thaw*.93;
 bevel(c);c.drawImage(wall,-72,-106,144,212);
 // Reflected strip light travels across the outer facets, away from the face.
 c.save();c.beginPath();c.ellipse(0,0,66,99,0,0,Math.PI*2);c.clip();
 const x=150-300*frac(age/101);
 const sheen=c.createLinearGradient(x-36,-16,x+28,14);
 for(const [stop,color] of [[0,'#e4faff00'],[.47,'#d9faff10'],[.54,'#ffffff50'],[.59,'#cbf3ff18'],[1,'#e4faff00']])sheen.addColorStop(stop,color);
 c.fillStyle=sheen;c.fillRect(-70,-104,140,208);
 for(let i=0;i<12;i++){
  const a=i*2.4;
  fracture(c,65*Math.cos(a),99*Math.sin(a),a+Math.PI+.36,6+rand(i+4)*15+thaw*35,70*i,false);
 }
 c.restore();c.restore();
 for(let i=0;i<20;i++){
  const a=i*2.4,f=frac(t*.017+rand(61+i)),spin=i+thaw*4;
  const x=(64+thaw*(15+rand(i)*30))*Math.cos(a);
  const y=95*Math.sin(a)+thaw*thaw*49-thaw*14;
  if(y>99||y<100-210*appear)continue;
  c.save();c.globalAlpha*=(1-thaw)*(.32+.68*Math.sin(f*Math.PI));
  splinter(c,x,y,.09+rand(i+12)*(.24+thaw*1.14),spin);c.restore();
 }
 fog(c,0,92,190,43,.62);
 if(appear<1)fog(c,0,95-186*appear,155,42,.96);
 c.restore();
}
export function splinter(c,x,y,size,angle){
 if(size<=0)return;
 chip??=surface(64,36,(u,v,out,k)=>{
  const xx=u/32-1,yy=v/18-1;
  const rough=grain(.18*u,.15*v);
  const a=unit(1-Math.abs(xx)**1.22-Math.abs(yy+.26*xx)**1.38+.32*(rough-.5));
  const reflection=unit(.26+grain(u*.039,v*.051)*.5+.13*rough+
   (yy<-.11+.18*xx?.2:-.18)+.46*fade(1-a*3));
  out[k]=26+reflection*228;out[k+1]=99+reflection*156;out[k+2]=141+reflection*114;
  out[k+3]=fade(a*7)*(158+92*reflection);
 });
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
 c.drawImage(chip,-9,-5,18,10);c.restore();
}

function fracture(c,x,y,angle,length,seed,main=true){
 c.beginPath();c.moveTo(x,y);
 const steps=main?8:4;
 for(let j=0;j<steps;j++){
  const a=angle+(rand(seed+j)-.5)*1.32;
  x+=Math.cos(a)*length/steps;y+=Math.sin(a)*length/steps;
  c.lineTo(x,y);
  if(main&&j%3===1){
   const b=a+(rand(seed+8+j)>.5?1:-1)*.92;
   c.lineTo(x+Math.cos(b)*length*.22,y+Math.sin(b)*length*.22);
   c.moveTo(x,y);
  }
 }
 c.lineWidth=main?1.42:.82;c.strokeStyle='#295a753d';c.stroke();
 c.lineWidth=main?.72:.49;c.strokeStyle='#edffffdb';c.stroke();
}
function contact(c,width){
 c.save();c.scale(width,8);
 const shade=c.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'#06101c89');shade.addColorStop(1,'#0d172400');
 c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
}
export function frozen(c,t,remaining,p){
 const thaw=fade((12-remaining)/11),grounded=!p?.y;
 if(grounded)contact(c,75);
 c.save();c.globalAlpha*=1-thaw*.93;
 glass??=frozenSurface();
 c.drawImage(glass,-67,-192,134,192);
 // Cracks propagate from the rough edges, branching inward at release.
 for(let i=0;i<15;i++){
  const s=i%2?1:-1,y=12+i*10;
  const x=(y<50?50:43)*s;
  const a=(s===1?Math.PI:0)+rand(i)*1.7-.85;
  fracture(c,x,-y,a,(9+rand(i+41)*17)*(1+thaw*.91),i*17,i%3===1);
 }
 for(let i=0;i<22;i++){
  const size=.22+.78*rand(i+31);
  splinter(c,(rand(i+4)-.5)*105,-size*4,size,i*3.41);
 }
 c.restore();
 if(grounded){
  for(let i=0;i<11;i++){
   const k=i-5;
   iceSpire(c,k*9,-3,6+rand(i)*6,(11+rand(i+90)*34)*(1-thaw),k*.063);
  }
  fog(c,0,-12,171,55,.8);
 }
 for(let i=0;i<5;i++){
  const f=frac(.023*t+rand(i));
  fog(c,(i%2?1:-1)*(41+9*f),-143+120*f,58,87,.43*Math.sin(Math.PI*f),i);
 }
 if(thaw>0)for(let i=0;i<32;i++){
  const s=i%2?1:-1,phase=rand(i*3+1),f=unit((thaw-phase*.3)*1.36);
  const x=s*(33+f*(14+47*phase)),y=-158*rand(i+40)+77*f*f-f*18;
  if(y<-3){
   c.save();c.globalAlpha*=Math.sin(f*Math.PI);
   splinter(c,x,y,.26+rand(i+3)*.68,i+f*3.1);c.restore();
  }
 }
}

export function cold(c,x,y,t,n,wind){
 prepareGlass();
 fog(c,x,y,71,52,.83,t*.035);
 for(let i=0;i<n;i++){
  const f=frac(t*.036+rand(i));
  const u=x-wind*f+12*Math.sin(i+f*3.4),v=y+(rand(i+2)-.5)*29+f*f*15;
  const intensity=Math.sin(f*Math.PI);
  if(i%3===0)fog(c,u,v,38+f*18,23+f*22,.63*intensity,i+.9*f);
  else{
   c.save();c.globalAlpha*=intensity;
   splinter(c,u,v,.12+.19*rand(i+9),i+f*3);c.restore();
  }
 }
}
function growPrism(){
 const sheet=surface(84,248,(x,y,out,k)=>{
  const u=x/42-1,v=y/248;
  const a=grain(x*.17,y*.13),b=grain(x*.11+y*.026,y*.018);
  const w=Math.min(v*3.1,1-v*.16,3.8*(1-v)+.23)+.064*(a-.5);
  const r=w-Math.abs(u+.12*(1-v));
  if(r<0)return;
  const edge=fade(1-r/.085);
  const grainLine=fade(1-Math.abs(b-.51)*21);
  const glint=unit((u<.12-v*.37?.63:.18)+.21*a+.14*b+edge*.65+grainLine*.27);
  out[k]=19+236*glint;out[k+1]=88+166*Math.sqrt(glint);out[k+2]=148+107*Math.sqrt(glint);
  out[k+3]=fade(r*24)*(144+80*edge+23*b+34*a);
 });
 const c=sheet.getContext('2d');
 for(let i=0;i<8;i++)fracture(c,42,38+25*i,i%2?1.13:2.13,32+25*rand(i),i*6);
 return sheet;
}
export function iceSpire(c,x,y,width,height,angle){
 if(height<1)return;
 prism??=growPrism();
 c.save();c.translate(x,y);c.rotate(angle);
 c.drawImage(prism,-width,-height,width*2,height);c.restore();
}
export function iceImpact(c,t,seed){
 const age=t/18;
 fog(c,0,0,79+4*t,63+4*t,.9*(1-age));
 for(let i=0;i<9;i++){
  const a=i*2.4+rand(i+seed);
  fracture(c,0,0,a,(15+rand(seed+i+5)*27)*fade((t+1)/4),seed+i*3);
 }
 for(let i=0;i<19;i++){
  const a=rand(seed+i+5)*6.28,r=(t+1)*(1.2+rand(i+71)*3.2);
  splinter(c,r*Math.cos(a),r*Math.sin(a)-t*1.6+t*t*.19,
   (.16+rand(i+57)*.65)*(1-age),a+t*.23);
 }
}
export function ice(c,t,ground){
 cold(c,-4,0,t,16,ground?111:74);
 if(ground){
  c.save();
  c.beginPath();c.rect(-147,-130,216,157);c.clip();
  for(let i=0;i<8;i++){
   const f=frac(t*.071+i/8),x=6-f*119;
   const h=Math.sin(f*Math.PI)*(44+66*rand(i+12));
   iceSpire(c,x-4,38,10+rand(i+7)*8,h+13,.14+.33*rand(i+42));
   iceSpire(c,x+3,33,6+rand(i)*4,h*.58+8,-.25+rand(i+4)*.53);
   splinter(c,x,23,.32+rand(i+6)*.52,i+f);
   splinter(c,x,-h+16,.24+.43*rand(i+20),i+f*3);
   if(i%3===0)fog(c,x,14,81,56,.48*(1-f),f+i);
  }
  c.restore();fog(c,-43,19,201,58,.93);
 }else{
  iceSpire(c,-41,1,5,40,1.32);
  iceSpire(c,-38,0,5,39,1.8);
  iceSpire(c,-43,0,8,57,1.57+.046*Math.sin(t*.61));
  fog(c,-29,2,68,31,.54,t*.043);
 }
}

export function winter(c,t,front,tint,p={}){
 prepareGlass();
 const bias=-(p.vx||0)*(p.dir||1);
 const height=p.crouch||p.variant==='low'?118:187;
 if(!front&&!p.y){
  contact(c,104);
  for(let i=0;i<16;i++){
   const size=.4+rand(i+6)*1.18;
   splinter(c,(rand(i+19)-.5)*146,-4*size,size,i);
  }
 }
 // Breath and dry-ice fog creep over the roof and follow the fighter's
 // momentum. High flecks catch the light independently of this layer.
 for(let i=0;i<(front?4:9);i++){
  const f=frac(t*(.009+.01*rand(i))+rand(i+10)),s=i%2?1:-1;
  const x=s*(18+74*f)+bias*3*f,y=-6-(1-f)*(7+rand(41+i)*24);
  fog(c,x,y,80+61*f,34+39*(1-f),Math.sin(f*Math.PI)*(front?.37:.64),s*(f-.5)*.8);
 }
 if(!front)for(let i=0;i<6;i++){
  const f=frac(t*.016+rand(i*11)),x=(i%2?1:-1)*(39+29*f)+bias*2*f;
  fog(c,x,-height*(.98-.89*f),81,111,.38*Math.sin(f*Math.PI),i+.74*f);
 }
 for(let i=0;i<(front?16:31);i++){
  const k=i+(front?42:16),f=frac(t*(.008+rand(k)*.013)+rand(k+2));
  const spin=f*8+k*9,s=i%2?1:-1;
  const x=s*(36+14*Math.sin(spin)+33*rand(k+9))+bias*f*3,y=-height*(1.15-f*1.1);
  const opacity=Math.sin(Math.PI*f)*(.59+.41*Math.sin(spin*1.9));
  c.save();c.globalAlpha*=opacity;
  if(i%4===0)splinter(c,x,y,.2+rand(k+7)*.29,spin);
  else{
   c.fillStyle=tint;c.fillRect(x,y,1,1.85);
   c.fillStyle='#f6ffff';c.fillRect(x,y,1.23,1.27);
  }
  c.restore();
 }
}
