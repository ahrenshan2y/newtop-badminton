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
let cloud,glass,chip,waiting=false;
// Load the larger ice sheet in idle time when the ice fighter first enters
// the arena. A direct load into an ongoing freeze still draws immediately.
function prepareGlass(){
 if(glass||waiting||typeof requestIdleCallback!=='function')return;
 waiting=true;
 requestIdleCallback(()=>{glass??=frozenSurface()});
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
  const size=.49+1.24*rand(i+31);
  splinter(c,(rand(i+4)-.5)*105,-size*4,size,i*3.41);
 }
 c.restore();
 if(grounded)fog(c,0,-12,171,55,.8);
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
export function ice(c,t,ground){
 cold(c,-4,0,t,16,ground?111:74);
 if(ground){
  // A crest rolls through the floor. Individual fragments move backwards
  // after their launch, away from the head of the wave.
  for(let i=0;i<21;i++){
   const f=frac(t*.074+rand(i)),x=-f*94;
   const size=(.45+1.61*rand(i+20))*(1-f*.62);
   const y=26-size*4-f*(1-f)*(64+100*rand(i+11));
   splinter(c,x,y,size,i+.9*f);
   if(i%4===0)fog(c,x,y,81,56,.48*(1-f),f+i);
  }
  fog(c,-38,17,161,46,.86);
 }else{
  splinter(c,-8,0,2.1,0);
  splinter(c,-17,4,1.22,-.3);
  splinter(c,-10,-6,1.18,.3);
  fog(c,-8,2,53,36,.58,t*.043);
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
