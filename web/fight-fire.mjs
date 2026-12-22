// 64 frames of buoyant hot gas, simulated offline with curl confinement.
// Every emitter samples the same field at its own phase and velocity. State
// is a pure function of the match tick, including after a room reconnect.
let atlas,loading;
const clamp=n=>Math.min(1,Math.max(0,n)),frac=x=>x-Math.floor(x);
const rand=i=>frac(14597.19*Math.sin(i*37.08+7.13));
const tau=2*Math.PI;
export function prepareFire(){
 if(loading||typeof Image==='undefined')return;
 loading=true;
 const image=new Image(),url=new URL('./fight-plume.webp',import.meta.url);
 url.search=new URL(import.meta.url).search;
 image.onload=()=>{atlas=image};
 image.onerror=()=>{loading=false};
 image.src=url.href;
}
function glow(c,x,y,width,height,opacity,core=false){
 if(opacity<=0)return;
 c.save();c.translate(x,y);c.scale(width,height);
 c.globalCompositeOperation='lighter';
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,core?'#ffe9a8':'#ff771f');
 g.addColorStop(.21,core?'#ff8b1dbc':'#ff4e09b0');
 g.addColorStop(.57,'#ff44042e');g.addColorStop(1,'#ff240000');
 c.globalAlpha*=clamp(opacity);c.fillStyle=g;c.fillRect(-1,-1,2,2);
 c.restore();
}
// The brightest gas is at 89% of the frame. Anchor that point to the
// emitter and turn only the exhaust into the slipstream.
function plume(c,t,x,y,width,height,opacity,angle=0,mirror=1){
 if(opacity<=0||width<1||height<1)return;
 if(!atlas){glow(c,x,y-5,width*.47,height*.46,opacity);return}
 const frame=Math.floor(t)&63;
 c.save();c.translate(x,y);c.rotate(angle);
 c.scale(mirror,1);c.globalAlpha*=clamp(opacity);
 c.drawImage(atlas,frame%8*144,Math.floor(frame/8)*208,144,208,
  -width*.49,-height*.89,width,height);
 c.restore();
}
export function embers(c,t,x,y,size,travel=0,n=17){
 c.save();c.translate(x,y);c.scale(size,size);
 c.globalCompositeOperation='lighter';
 const alpha=c.globalAlpha;
 for(let i=0;i<n;i++){
  const k=i*7,f=frac(t/(24+rand(k+5)*35)+rand(k+9));
  const wind=Math.sin(i*2.8+f*6)*f*11;
  const px=(rand(k+5)-.5)*41+wind-travel*f;
  const py=-f*(33+rand(k+3)*79);
  c.globalAlpha=alpha*clamp(7*f)*Math.pow(1-f,.74)*(.78+.22*Math.sin(t*.6+i));
  c.strokeStyle=i%4?'#ff7b12':'#ffe094';
  c.lineWidth=.48+rand(k+4)*1.12;c.beginPath();c.moveTo(px,py);
  c.lineTo(px-.033*travel+wind*.16,py-1-rand(k+7)*2.1);c.stroke();
 }
 c.restore();
}
// Compressed flames collect at the rear fist, trail the dash and flare
// with each contact. The last strike opens a much wider exhaust cone.
export function fireRush(c,t,age,move,index,dt,hit){
 const last=index===move.hits-1,life=clamp((move.end+10-age)/9);
 if(!life)return;
 c.save();c.globalAlpha*=life;
 const charge=clamp(age/5)*clamp((move.start-age)/7);
 if(charge>0){
  glow(c,-9,-85,74,57,.8*charge,true);
  for(let i=0;i<12;i++){
   const a=i*2.4+age*.24,r=(94-age*5)*(i%3+2)*.34;
   const x=-9+r*Math.cos(a),y=-85+r*Math.sin(a);
   c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a-.57)*19,y+Math.sin(a-.57)*19);
   c.lineWidth=1+i%3;c.strokeStyle=i%2?'#ff8b20':'#ffeeb1';c.stroke();
  }
 }
 if(age>4&&age<move.start+4){
  const speed=clamp((age-4)/4)*clamp((move.start+4-age)/5);
  for(let i=0;i<3;i++)plume(c,t+i*8,6,-34-i*32,41,194-i*23,.72*speed,-1.47,i%2?1:-1);
  embers(c,t,2,-9,1.36,171,29);
 }
 if(hit>0){
  const x=44+hit*(last?75:57),y=-move.height;
  glow(c,x,y,last?89:57,last?63:36,hit*.69,true);
  for(const d of [-1,1])plume(c,t+5*d,x,y+d*10,last?66:34,last?164:83,hit*.71,-1.57+d*.34,d);
  embers(c,t,x,y+21,last?1.32:.78,96,19);
 }
 c.restore();
}
export function fist(c,t,x,y,force=0,form=false,trail=true){
 const power=force+(form?.57:0),r=18+power*16;
 glow(c,x,y,r*1.6,r*1.4,.51+power*.22,true);
 plume(c,t*.84,x,y+4,r*1.6,r*1.9,.86,-.2-force*.54);
 if(trail&&force>.02){
  plume(c,t+21,x+1,y+2,37+power*24,42+force*78,force*.93,-1.47,-1);
  embers(c,t,x,y+10,.81,99,19);
 }
}
// Strike anchors measured on the intact photos, in sheet pixels.
const hands=[
 [231,183,85,180],[536,128,480,101],[820,175,728,184],[1194,95,1024,141],
 [186,368],[524,468,404,470],[911,382,728,430],[1216,400,1095,420],
 [162,693,130,701],[473,684,387,721],[877,907,670,775],[1168,684,975,726],
 [130,958,206,1120],[573,1026,375,1118],[850,1067,717,1129]
];
export function fireHands(c,p,t,frame,scale,low,rect,force){
 const kick=p.action==='kick',cast=p.action==='special';
 const [x,y,w,h]=rect;
 const points=low?(kick?[]:[x+.96*w,y+.36*h]):hands[frame];
 const active=p.form>0;
 if(!points||p.action==='ko'||p.freeze)return;
 for(let i=0;i<points.length;i+=2){
  c.save();c.translate(points[i],points[i+1]);c.scale(1/scale,1/scale);
  const isStrike=!i&&!kick;
  const power=isStrike?force:0;
  if(frame===4||i&&frame===1)c.globalAlpha*=.56;
  fist(c,t+31*i,0,0,power,active,!cast);
  c.restore();
 }
 if(kick&&force>0){
  const tip=low?[x+w*.94,y+h*.89]:frame===9?[603,680]:frame===8?[207,813]:null;
  if(!tip)return;
  c.save();c.translate(...tip);c.scale(1/scale,1/scale);c.globalAlpha*=force;
  fist(c,t,0,0,force*.89,active);c.restore();
 }
}
export function inferno(c,t,front,tint,p){
 const low=p.crouch||p.variant==='low',rush=p.action==='phase'||p.action==='dash';
 const h=low?.63:rush?.78:1,wind=(p.vx||0)*(p.dir||1);
 const sway=Math.sin(t*.083)*.054-wind*.038;
 const flicker=.86+.067*Math.sin(t*.347)+.061*Math.cos(t*.17);
 if(!front){
  // Feet throw two warm pools onto the floor. When airborne the cast
  // light stays at floor level and weakens with distance.
  const air=p.y||0;
  glow(c,0,air,127,23,.59*flicker/(1+air*.033));
  glow(c,0,-94*h,108,151*h,.75*flicker);
  plume(c,t*.74,-23,-72*h,117,166*h,.94,sway-.12);
  plume(c,t*.68+37,27,-85*h,104,161*h,.89,sway+.14,-1);
  plume(c,t*.8+29,0,-130*h,98,118*h,.83,sway);
  for(const sign of [-1,1]){
   const x=sign*(low?30:42);
   plume(c,t*.8+sign*17,x,-10,94,114*h,.92,sway-sign*.18,sign);
   plume(c,t*.9+sign*7,x*.74,-47*h,87,98*h,.86,sway+sign*.22,-sign);
   embers(c,t+sign*12,x*.96,-109*h,1.12,wind*6+sign*14);
  }
 }else{
  for(const sign of [-1,1]){
   const x=sign*(low?34:49),phase=t*.88+sign*22;
   plume(c,phase,x,-8,50,53*h,.81,sway-sign*.13,sign);
   plume(c,phase+19,x*.68,-51*h,44,74*h,.63,sway+sign*.12,-sign);
   embers(c,phase,x,-39*h,.92,wind*5-sign*6,11);
  }
 }
}
export function burning(c,t,p){
 const tail=clamp(p.burn/24),low=p.crouch||p.variant==='low',h=low?.65:1;
 const wind=-(p.vx||0)*(p.dir||1)*.025;
 c.save();c.globalAlpha*=tail;
 glow(c,1,-69*h,84,104*h,.37);
 const centers=[[-29,17,64],[18,46,74],[-16,88,60],[29,99,52]];
 for(const [i,[x,y,size]] of centers.entries()){
  const phase=t*.94+i*16.5;
  const r=size*(.72+.28*tail)*(.9+.12*Math.sin(phase*.13));
  glow(c,x,-y*h,r*.63,r*.38,.59);
  plume(c,phase,x,-y*h,r*.89,r*h,.89,wind+.24*Math.cos(i*3+t*.09),i%2?-1:1);
 }
 embers(c,t,-16,-87*h,.8,4,14);embers(c,t+21,19,-64*h,.92,-11,11);
 c.restore();
}

export function cinder(c,t,sky){
 if(sky)c.rotate(Math.atan2(13,6));
 else c.scale(.72,.72);
 const span=sky?Math.min(183,64+15*t):Math.min(137,46+18*t);
 const r=sky?1.12:.9;
 glow(c,-38,0,132,49,.62);
 for(let i=0;i<3;i++){
  const j=i-1;
  plume(c,t*1.33+i*25,1,j*9,66*r,span*(1-.19*Math.abs(j)),.94,-Math.PI/2+j*.12,i%2?-1:1);
 }
 glow(c,-4,0,48,44,.95,true);
 glow(c,0,0,26,23,.95,true);
 for(let i=0;i<22;i++){
  const u=frac(t*.069+rand(i+9)),y=(rand(i)-.5)*(29+55*u);
  c.save();c.globalAlpha*=(1-u);c.lineWidth=.6+rand(i+1);
  c.strokeStyle=i%2?'#ff8f2d':'#fff1c2';
  c.beginPath();c.moveTo(-span*u,y);c.lineTo(-span*u-3-11*rand(i+14),y*(1+u*.16));c.stroke();
  c.restore();
 }
}
export function ignition(c,t,e,seed){
 const superHit=e.skill===2,blocked=e.kind==='guard';
 const size=superHit?1.65:blocked?.53:e.skill<0?.69:1;
 const decay=1-t/18;
 c.save();c.scale(size,size);
 glow(c,0,0,90,75,decay*.95,true);
 glow(c,0,0,57,38,clamp(1-t*.16),true);
 const n=superHit?10:6;
 for(let i=0;i<n;i++){
  const a=(i+rand(i+seed)*.72)*tau/n;
  const dist=t*(1.9+rand(i*2)*2.4);
  const length=(24+rand(2*i+seed)*41)*(1-.4*t/18);
  plume(c,t*1.4+i*21,Math.cos(a)*dist,Math.sin(a)*dist-t*.93,37,length,decay,a-Math.PI/2+t*.025,i%2?-1:1);
 }
 c.restore();
}
