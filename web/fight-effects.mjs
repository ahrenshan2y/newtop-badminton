import {styles} from './fight-engine.mjs';

// Match coordinates, fixed 60 Hz. Particles are reconstructed from the event's
// age, so skipped frames and network snapshots need no separate emitter state.
const floor=376,tau=Math.PI*2;
const unit=v=>Math.min(1,Math.max(0,v));
const frac=v=>v-Math.floor(v);
const rand=i=>frac(Math.sin(i*37.84+3.1)*14638.997);
const dust='#d0bca5',silver='#effaff',frost='#afdbec',amber='#ffb05b';
function line(c,x,y,u,v,size,color){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
 c.strokeStyle=color;c.lineWidth=size;c.stroke();
}
function polygon(c,points,color){
 c.beginPath();c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 c.closePath();c.fillStyle=color;c.fill();
}
function haze(c,x,y,w,h,tint,alpha,turn=0){
 if(alpha<=0||w<=0||h<=0)return;
 c.save();
 c.translate(x,y);c.rotate(turn);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,tint);g.addColorStop(.52,tint+'6b');g.addColorStop(1,tint+'00');
 c.globalAlpha*=unit(alpha);c.fillStyle=g;c.fillRect(-1,-1,2,2);
 c.restore();
}
// The soft edge of each puff overlaps a few smaller eddies. Keep enough
// transparency for the background texture to show through the dust.
function mist(c,x,y,r,t,color,opacity,seed=1){
 c.save();c.globalAlpha*=opacity;
 for(let i=0;i<8;i++){
  const u=rand(seed+i*11),a=i*2.39+t*(u-.5)*.09;
  const scale=r*(.4+u*.44),d=r*(.7-u*.35);
  haze(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.72,scale,scale*.76,color,.43,a);
 }
 c.restore();
}
function scatter(c,t,n,seed,color,speed=1,lift=0,gravity=.078){
 const life=t/18;
 c.save();
 for(let i=0;i<n;i++){
  const k=seed+3*i,u=rand(k),v=rand(k+1),a=rand(k+2)*tau;
  const d=(.7+u*4.4)*speed;
  const vx=Math.cos(a)*d,vy=Math.sin(a)*d*.76-lift;
  const x=vx*t,y=vy*t+gravity*t*t;
  const streak=(.2+v*.74)*(1-life*.78);
  const end=unit((1-life*(1+u*.44))*1.6);
  if(!end)continue;
  const tint=v>.78?'#fff5d6':color;
  line(c,x,y,x-vx*streak,y-(vy+2*gravity*t)*streak,.5+v*1.14,tint+hex(end));
 }
 c.restore();
}
function hex(a){return Math.round(unit(a)*255).toString(16).padStart(2,'0')}

// Looped smoke and fine sparks drift up in stage space. The larger tongues
// overlap with increasing warmth at the center instead of an outlined flame.
function embers(c,t,x,y,size,travel=0){
 c.save();c.translate(x,y);c.scale(size,size);
 c.globalCompositeOperation='lighter';
 for(let i=0;i<15;i++){
  const f=frac(t/(28+rand(i)*32)+rand(i+9));
  const wind=Math.sin(i*2.8+f*6)*f*8;
  const px=(rand(i+5)-.5)*37+wind-travel*f;
  const py=-f*(28+rand(i+3)*54);
  const opacity=unit(4*f)*(1-f);
  line(c,px,py,px-.026*travel+wind*.14,py-1.6,1.3,amber+hex(opacity));
  if(i%3===0)haze(c,px,py,4,4,'#ff630d',opacity*.32);
 }
 c.restore();
}
function flame(c,x,y,size,t){
 c.save();c.translate(x,y);c.scale(size,size);
 mist(c,-4,-14,19,t,'#763524',.22);
 haze(c,0,-6,32,31,'#ff5e0b',.32);
 for(let i=0;i<13;i++){
  const f=frac(.061*t+rand(i)),drift=Math.sin(f*5+i)*f*6;
  const u=(rand(i+1)-.5)*18+drift,v=-f*(12+rand(i+11)*19);
  const w=2+7*(1-f);
  haze(c,u,v,w,w*(1.55+f*.42),f<.42?'#ffc03c':'#fa5c0e',.76*(1-f*f),drift*.07);
 }
 haze(c,0,-1,11,14,'#fff7b5',.95);
 c.restore();
}
function splinter(c,x,y,size,angle){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
 polygon(c,[-8,-1,-5,-4,9,0,-3,3],'#92c4d1c9');
 polygon(c,[-7,-1,-5,-4,9,0,-4,0],'#ecfffff2');
 polygon(c,[-3,3,-4,0,8,0],'#456479bd');
 c.restore();
}
function cold(c,x,y,t,n,wind){
 mist(c,x,y,22,t,frost,.33);
 for(let i=0;i<n;i++){
  const f=frac(t*.032+rand(i));
  const u=x-wind*f+12*Math.sin(i+f*3.4),v=y+(rand(i+2)-.5)*36+f*f*15;
  c.save();c.globalAlpha*=Math.sin(f*Math.PI);
  if(i%3===0)mist(c,u,v,12+f*9,t,silver,.17,i);
  else splinter(c,u,v,.12+.16*rand(i+9),i+f*3);
  c.restore();
 }
}

// Curved streaks are strongest along the leading metal edge and disappear
// over a handful of ticks. Their tip tracks the attack's actual reach.
function sweep(c,x,y,length,t,reverse,tint){
 c.save();c.translate(x,y);c.scale(length/100,(reverse?-1:1)*length/100);
 c.rotate(-.16+.095*t);
 const blur=c.createLinearGradient(36,-94,86,17);
 blur.addColorStop(0,tint+'00');blur.addColorStop(.73,tint+'5a');blur.addColorStop(1,tint+'00');
 c.beginPath();c.moveTo(12,-96);
 c.bezierCurveTo(64,-90,105,-62,100,23);
 c.bezierCurveTo(81,-39,64,-82,12,-96);
 c.fillStyle=blur;c.fill();
 for(let i=0;i<3;i++){
  c.beginPath();c.moveTo(18+i*11,-94+i*5);
  c.bezierCurveTo(72,-82,104-i*5,-47,99-i*4,20-i*5);
  c.strokeStyle=blur;c.lineWidth=i?.8:2.6;c.stroke();
 }
 haze(c,98,-16,3,17,tint,.67,.04);
 c.restore();
}

function arrow(c,fast){
 // Steel point, wrapped carbon shaft, and split fletching. Keep the point
 // centered over the physics sample so the shaft visibly trails it.
 const blur=c.createLinearGradient(-112,0,-12,0);
 blur.addColorStop(0,'#e1ece800');blur.addColorStop(1,'#e1ece86b');
 line(c,-112,0,-21,0,fast?5:3,blur);
 line(c,-65,.3,-5,.3,3.8,'#201e1a');
 line(c,-65,-.5,-5,-.5,1.3,'#c9b894');
 polygon(c,[-12,-5,4,0,-12,5,-9,0],'#39484b');
 polygon(c,[-12,-5,4,0,-9,0],silver);
 for(const dir of [-1,1]){
  polygon(c,[-65,dir,-71,dir*5,-58,dir*5,-49,dir],dir<0?'#eadabd':'#a4754a');
  line(c,-67,dir*4,-61,dir,1,'#48372c');
 }
 haze(c,-2,0,9,3,'#fffada',.68);
}
function cinder(c,t,sky){
 if(sky)c.rotate(Math.atan2(13,6));
 else c.scale(.8,.8);
 for(let i=0;i<8;i++){
  const u=frac(t*.07+i/8),x=-u*94,y=8*Math.sin(i+u*5);
  haze(c,x,y,23,11+9*u,u<.39?'#ed5c16':'#614137',.68*(1-u),.07);
 }
 // Fire rises locally toward the wake of a falling or advancing projectile.
 c.save();c.rotate(-Math.PI/2);
 flame(c,0,0,1.75,t);
 c.restore();
 embers(c,t,0,11,1.1,96);
 for(let i=0;i<7;i++){
  const u=frac(.074*t+rand(i)),y=.5+Math.cos(i*41)*25;
  line(c,-80*u,y,-86*u-3,y-1,1.4,amber+hex(1-u));
 }
}
function ice(c,t,ground){
 cold(c,0,0,t,13,75);
 if(ground){
  for(let i=0;i<9;i++){
   const u=frac(t*.078+i/9),x=-u*65;
   splinter(c,x,14,1.8-u,-1.23+.46*Math.sin(i+u));
  }
  mist(c,-19,20,25,t,silver,.52);
 }else{
  splinter(c,-8,0,2.1,0);
  splinter(c,-10,5,1.35,-.32);
  splinter(c,-11,-4,1.53,.39);
 }
}
function spray(c,t,low){
 const base=low?21:4;
 for(let i=0;i<26;i++){
  const u=frac(t*.058+rand(i)),height=18+rand(i+8)*28;
  const x=-u*72,y=base-(4*u*(1-u))*height;
  if(i<11)haze(c,x,y,19,12,'#b4d2d7',.38,-.48+u);
  line(c,x,y,x+2.7,y+1.6-3*u,.6+rand(i+2),silver+hex(1-u*.77));
 }
 mist(c,0,base-10,23,t,silver,.61);
}
export function energy(c,shot){
 const {style,type}=shot,t=shot.age||0;
 c.save();c.translate(shot.x,floor-shot.y);c.scale(shot.dir||1,1);c.lineCap='round';
 if(style===1||type==='arrow')arrow(c,shot.skill>=0);
 else if(style===4||type==='meteor')cinder(c,t,type==='meteor');
 else if(style===5)ice(c,t,type==='wave');
 else if(style===3)spray(c,t,type==='wave');
 else if(style===6){
  // Thrown steel knife, with a blurred trailing edge.
  c.rotate(.1*Math.sin(t*.57));
  haze(c,-30,0,36,7,'#c7ccd1',.33);
  line(c,-38,0,-19,0,4,'#352926');line(c,-23,-5,-23,5,2,'#ac9867');
  polygon(c,[-21,-4,10,0,-21,4],'#839098');
  polygon(c,[-21,-4,10,0,-19,0],silver);
 }else if(style===8){
  haze(c,-14,0,85,11,'#ffd688',.7);
  const trail=c.createLinearGradient(-111,0,8,0);
  trail.addColorStop(0,'#f3bb5500');trail.addColorStop(1,'#fffbd9');
  line(c,-111,0,8,0,4,trail);
  for(let i=0;i<20;i++){
   const f=frac(.12*t+rand(i)),y=(rand(i+3)-.5)*30*f;
   line(c,-96*f,y,-97*f-5,y,1.15,'#ffecb6'+hex(1-f));
  }
  haze(c,0,0,19,17,'#ffffe4',.89);
 }else if(style===2){
  mist(c,-7,0,35,t,dust,.72);
  for(let i=0;i<10;i++){
   const f=frac(.04*t+rand(i)),y=Math.sin(i*12)*23;
   line(c,-60*f,y,-65*f-4,y,1.4,amber+hex(1-f));
  }
  haze(c,0,0,16,19,'#fff4d6',.7);
 }else{
  sweep(c,-50,20,62,3,false,silver);
  mist(c,1,-1,23,t,silver,.42);
  scatter(c,1+t%8,12,43,silver,.67);
 }
 c.restore();
}

export function impact(c,e){
 const t=e.age||0;
 if(t>=18)return;
 const seed=13*(e.style??e.side??0)+Math.floor(e.x),age=t/18;
 const ground=e.kind==='jump'||e.kind==='dash',burst=e.kind==='burst';
 const block=e.kind==='guard',fire=e.style===4,ice=e.style===5;
 c.save();c.translate(e.x,floor-e.y);c.lineCap='round';
 c.globalAlpha*=1-age*age;
 if(ground){
  const dash=e.kind==='dash';
  for(let i=0;i<6;i++){
   const d=(i%2?1:-1)*(.5+rand(seed+i)*2);
   haze(c,d*(t+3),-t*(.3+rand(i)),10+t,3+t*.52,dust,.24);
  }
  scatter(c,t,8,seed,dust,.8,2.7,.1);
  if(dash)mist(c,0,-10,11+t,t,dust,.22);
 }else if(burst){
  // The engine also emits this at wind-up. Keep it softer than a hit.
  if(fire)embers(c,t,0,5,.65);
  if(ice)mist(c,0,0,16+t,t,frost,.31);
  if(e.skill===2)scatter(c,t,11,seed,ice?silver:amber,.84,1);
 }else{
  const metal=block||[0,6,7,8].includes(e.style);
  const color=ice?frost:fire||metal?amber:silver;
  haze(c,0,0,24,17,ice?silver:'#fff1d4',unit(1-t*.23)*.86);
  mist(c,0,0,10+t*1.1,t,ice?frost:dust,.37);
  scatter(c,t+1,block?10:17,seed,color,block?.68:1.04,.93);
  if(fire)flame(c,0,0,.98-age,t);
  if(ice)for(let i=0;i<7;i++){
   const a=tau*rand(seed+i),r=(t+1)*(1+rand(seed-i)*2.1);
   splinter(c,Math.cos(a)*r,Math.sin(a)*r+t*t*.068,.25+rand(i)*.25,a+t*.15);
  }
 }
 c.restore();
}

function quake(c,age,reach){
 for(let i=0;i<13;i++){
  const f=age-i*.42;
  if(f<0||f>16)continue;
  const x=41+i*(reach-45)/12;
  haze(c,x,-5-f*.84,13+f,7+f*.94,dust,.4*(1-f/16));
  for(let n=0;n<3;n++){
   const k=i*9+n;
   const dx=(rand(k)-.5)*f*2.7;
   const y=f*(.15*f-1.6-rand(k+7)*2.1);
   if(y<0)line(c,x+dx,y,x+dx+rand(k+5)*3,y-1.5,2,'#b39877bb');
  }
 }
}
function frozen(c,t,strength){
 c.save();c.globalAlpha*=strength;
 for(let i=0;i<10;i++){
  const x=Math.sin(38*i)*33;
  splinter(c,x,-11-rand(i)*4,1.3+rand(i+8)*.89,-1.47+.4*Math.sin(i));
 }
 mist(c,7,-24,36,t,frost,.5);
 c.restore();
}
export function accent(c,p,t,side){
 const {style,action}=p,f=p.age||0;
 const model=styles[style];
 const move=model?.moves?.[p.skill]||(action==='punch'?model?.basic:null);
 const contact=move?.start??(action==='kick'?9:5);
 const dt=f-contact,hit=unit((dt+4)/4)*unit((7-dt)/6);
 const alive=action!=='ko',active=action==='punch'||action==='kick';
 t=(t||0)+(side===1?17:0);
 c.save();c.translate(p.x,floor-p.y);c.scale(p.dir||1,1);c.lineCap='round';
 if(alive&&(style===4||style===5)){
  const fire=style===4;
  if(action==='punch'||action==='special'||action==='kick'){
   const casting=action==='special',foot=action==='kick';
   const level=casting?unit(f/11)*unit((19-f)/5):hit;
   if(level>0){
    const x=39+(casting?25:foot?64:55)*level;
    const y=foot?(move?.type==='sweep'?-36:p.y?-41:-93):-(move?.height??108);
    c.save();c.globalAlpha*=level;
    if(fire){
     flame(c,x,y,casting?1.06:.84,t);
     embers(c,t,x,y+7,.78,56);
    }else cold(c,x,y,t,12,56);
    c.restore();
   }
  }
  if(action!=='hurt'){
   c.save();c.globalAlpha*=.59;
   if(fire)embers(c,t,-26,-68,.7,6);
   else cold(c,-20,-64,t,5,14);
   c.restore();
  }
 }
 if(action==='hurt'&&p.stun>0&&p.stun+f>=28){
  frozen(c,t,unit(p.stun/9));
 }
 if(move?.type==='slam')quake(c,dt,move.reach);
 if(active&&action==='punch'&&[0,6,7,8].includes(style)){
  const pulse=move?.hits>1&&dt>=0?dt%7:dt;
  const on=unit((pulse+3)/3)*unit((5-pulse)/4);
  if(on>0&&dt<=(move?.end??contact)-contact+4){
   const rise=move?.type==='rise'||p.chain===2;
   const center=style===7?68:style===6?54:62;
   c.save();c.globalAlpha*=on;
   sweep(c,center,-(move?.height??108),move.reach-center,pulse,rise,style===7||style===8?'#ffdda1':silver);
   c.restore();
  }
 }
 if(action==='dash'||(move?.speed&&active&&Math.abs(p.vx)>6)){
  mist(c,-37,-9,16,t,dust,.25);
 }
 c.restore();
}
