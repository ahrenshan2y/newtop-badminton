import {formTicks,moveFor,phaseTicks} from './fight-engine.mjs';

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

// Compact contact flashes linger for precisely the short stop of the
// blow. A parry shows a thin arc instead of the solid direct-hit flare.
function contactFlash(c,t,e,seed,guard,color){
 const stop=e.stop||3;
 if(t>stop+2)return;
 const f=t/(stop+2),base=guard?16:stop*3.1+11;
 c.save();
 c.scale(e.side===1?-1:1,1);
 c.globalAlpha*=(1-f)**1.25;
 c.globalCompositeOperation='lighter';
 if(guard){
  for(let j=0;j<2;j++){
   c.strokeStyle=j?'#97cde3':'#fffbea';
   c.lineWidth=j?1.1:2.6;
   c.beginPath();c.arc(10,0,base+2*t+j*5,Math.PI*.6,Math.PI*1.41);c.stroke();
  }
 }else{
  c.rotate((rand(seed)-.5)*.49);
  for(let i=0;i<8;i++){
   const a=i*tau/8+(rand(i+seed)-.5)*.38;
   const length=base*(.55+rand(i+2*seed))*(1+.45*f)*(i===0?1.56:1);
   c.save();c.rotate(a);
   polygon(c,[3,0,7,-1.62,length,0,8,1.27],i%2?color:'#fff5da');
   c.restore();
  }
  haze(c,0,0,base*.67,base*.49,color,.66);
 }
 c.restore();
}
// During a phase step the full silhouette dissolves. Draw the same real
// pose at earlier positions, with a bright edge at the moving front.
export function phasePass(c,p,paint){
 const n=unit((p.age+.6)/phaseTicks),strength=Math.sin(n*Math.PI);
 const d=p.dash||p.dir;
 for(const [offset,opacity] of [[4,.13],[2,.26],[1,.34],[0,1]]){
  if(offset>p.age+1)continue;
  c.save();
  c.translate(-d*offset*17,0);
  c.globalAlpha*=offset?opacity*strength:1-.63*strength;
  if(offset)c.globalCompositeOperation='lighter';
  paint();
  c.restore();
 }
 c.save();c.translate(p.x,floor-p.y);c.scale(d,1);
 c.globalCompositeOperation='lighter';c.globalAlpha*=strength;
 const color=forms[p.style][0];
 for(let i=0;i<22;i++){
  const y=-13-rand(i)*136;
  const x=rand(i+11)*63-12-47*frac(n*1.6+i*.083);
  const w=(.45+rand(i+9))*Math.min(89,p.age*17+10);
  const fade=c.createLinearGradient(x-w,0,x,0);
  fade.addColorStop(0,color+'00');fade.addColorStop(.85,color+'79');fade.addColorStop(1,silver+'ce');
  line(c,x-w,y,x,y-1,.55+rand(i+20),fade);
 }
 haze(c,0,-76,47,105,color,.28);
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
 if(e.kind==='phase'){
  const color=forms[e.style][0];
  haze(c,0,0,30+t,94-t*2,color,.36*(1-age));
  scatter(c,t,17,seed,color,.7,1);
 }else if(e.kind==='form'){
  const color=forms[e.style][0];
  haze(c,0,0,45+4*t,125,color,.44*(1-age));
  scatter(c,t+1,19,seed,color,1.3,1.2);
 }else if(ground){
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
  contactFlash(c,t,e,seed,block,color);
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

// Cracks and facets are anchored to the frozen stance, not the camera. The
// face stays visible through the upper facets. Splinters break away as the
// final ticks of the freeze counter expire.
function frozen(c,t,remaining){
 const crack=unit((10-remaining)/10),strength=unit(remaining/6);
 c.save();c.globalAlpha*=strength;
 const rim=[[-46,1],[-45,-59],[-40,-97],[-46,-137],[-27,-177],[-3,-183],
  [17,-151],[40,-127],[31,-73],[48,-35],[41,1]];
 const glass=c.createLinearGradient(-24,-176,25,0);
 glass.addColorStop(0,'#dcfaff36');glass.addColorStop(.24,'#8bd7ff4b');
 glass.addColorStop(.72,'#56bbf585');glass.addColorStop(1,'#297aa4b6');
 polygon(c,rim.flat(),glass);
 for(let i=0;i<rim.length-1;i++){
  const [x,y]=rim[i],[u,v]=rim[i+1];
  const midX=x*.57,midY=y*.67-33;
  const opacity=.12+.08*Math.sin(i*9+t*.10)+.06*crack;
  polygon(c,[x,y,u,v,midX,midY],'#d2f6ff'+hex(opacity));
  polygon(c,[x,y,x*.83,y*.84-8,midX,midY],'#22668a55');
  line(c,x,y,u,v,i%2?1.7:1.1,'#cefcffdf');
  line(c,u,v,midX,midY,.85,'#d7ffff92');
 }
 for(const sign of [-1,1]){
  const x=sign*38;
  polygon(c,[x,-22,x-sign*8,-90,x+sign*7,-118,x+sign*4,-47],'#a2e8ff8a');
  line(c,x+sign*5,-50,x+sign*7,-118,1.6,silver);
 }
 // Jagged, branching stress fractures grow as the ice weakens.
 for(let i=0;i<7;i++){
  const x=(i%2?1:-1)*36,y=-23-i*18;
  let px=x,py=y;
  for(let n=0;n<3+crack*5;n++){
   const nx=px-Math.sign(x)*(3+rand(4*i+n)*5),ny=py+(rand(19*i+n)-.44)*16;
   line(c,px,py,nx,ny,.75+.66*crack,'#e7feffb5');
   if(n%3===0)line(c,nx,ny,nx-2,ny-8,1,'#d7fbff95');
   px=nx;py=ny;
  }
 }
 for(let i=0;i<13;i++){
  const x=7*i-42;
  splinter(c,x,-16-rand(i)*4,1.68+rand(i+8)*1.14,-1.47+.4*Math.sin(i));
 }
 for(let i=0;i<5;i++){
  const f=frac(.034*t+rand(i)),x=(i%2?1:-1)*(39+f*10);
  haze(c,x,-135+130*f,19,30,frost,.24*Math.sin(f*Math.PI));
 }
 mist(c,7,-24,36,t,frost,.54);
 c.restore();
 if(crack>0){
  for(let i=0;i<18;i++){
   const d=i%2?1:-1,phase=rand(i*3+1),fall=(remaining-10)**2;
   const x=d*(28+crack*(18+43*phase)),y=-147*rand(i+40)+fall*.7;
   if(y<-3)splinter(c,x,y,.26+rand(i+3)*.52,i+crack*3.1);
  }
 }
}

function burning(c,t,remaining){
 const strength=unit(remaining/15);
 c.save();c.globalAlpha*=strength;
 // Heat follows the hips and shoulders while a few loose embers drift upward.
 haze(c,0,-80,61,83,'#ff630d',.25);
 for(let i=0;i<6;i++){
  const x=i%2?19:-22,base=-22-Math.floor(i/2)*39;
  const lift=frac(t*.033+i*.36);
  haze(c,x+Math.sin(i+t*.05)*8,base-15-40*lift,18,24,'#4e392f',.28*(1-lift));
  const size=(.82+.14*Math.sin(t*.12+i*1.72))*(.52+.48*strength);
  flame(c,x+Math.sin(t*.17+i*7)*4,base,size,t+i*5);
 }
 // Uneven orange tongues with a pale, hotter core at the ignition point.
 for(let i=0;i<10;i++){
  const phase=frac(t*.048+rand(i)),x=(i%2?1:-1)*(10+rand(i+7)*20);
  const y=-18-rand(i)*81-phase*13,h=(22+18*rand(i+1))*(1.18-phase*.56);
  const wind=9*Math.sin(i+t*.23);
  const g=c.createLinearGradient(x,y,x,y-h);
  g.addColorStop(0,'#fff6bbdb');g.addColorStop(.28,'#ffbb39d1');
  g.addColorStop(.7,'#ff5b16b8');g.addColorStop(1,'#da371200');
  c.beginPath();c.moveTo(x-6,y);
  c.bezierCurveTo(x-10+wind,y-h*.39,x-3-wind,y-h*.69,x+wind,y-h);
  c.bezierCurveTo(x-wind*.14,y-h*.58,x+14+wind,y-h*.22,x+5,y);
  c.closePath();c.fillStyle=g;c.fill();
 }
 embers(c,t,-16,-91,.92,14);
 embers(c,t+21,19,-69,1.16,-11);
 c.restore();
}
export function accent(c,p,t,side){
 const {style,action}=p,f=p.age||0;
 const move=moveFor(p);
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
    const y=foot?(p.variant?-(move?.height??92):move?.type==='sweep'?-36:p.y?-41:-93):-(move?.height??108);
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
 if(alive&&p.burn>0)burning(c,t,p.burn);
 if(alive&&p.freeze>0){
  c.save();
  c.scale(1.13,1.1);
  frozen(c,t,p.freeze);
  c.restore();
 }
 if(move?.type==='slam')quake(c,dt,move.reach);
 if(active&&action==='punch'&&[0,6,7,8].includes(style)){
  const pulse=move?.hits>1&&dt>=0?dt%7:dt;
  const on=unit((pulse+3)/3)*unit((5-pulse)/4);
  if(on>0&&dt<=(move?.end??contact)-contact+4){
   const rise=move?.type==='rise'||p.chain===2||p.variant==='back';
   const center=style===7?68:style===6?54:62;
   c.save();c.globalAlpha*=on;
   sweep(c,center,-(move?.height??108),move.reach-center,pulse,rise,style===7||style===8?'#ffdda1':silver);
   c.restore();
  }
 }
 if(p.variant&&move&&hit>0){
  const h=move.height??91;
  c.save();c.globalAlpha*=hit;
  const foot=action==='kick',low=p.variant==='low',up=p.variant==='back';
  if(low&&foot)mist(c,97,-9,24,dt,dust,.4);
  if(![0,6,7,8].includes(style)||foot){
   const start=low?51:29;
   const dest=(move.reach||124)-15;
   for(let i=0;i<3;i++){
    const a=unit((dt+2+i*.55)/6),x=start+(dest-start)*a;
    const y=-h+(up?32:low?-12:0)*(1-a);
    const g=c.createLinearGradient(x-20,0,dest+7,0);
    g.addColorStop(0,'#fff7e200');g.addColorStop(1,'#fff7e295');
    c.strokeStyle=g;c.lineWidth=1.5-i*.43;c.beginPath();c.moveTo(x-20,y+i*4);
    c.quadraticCurveTo(x,y+(foot?9:-9),dest,-h+i*3);c.stroke();
   }
  }
  c.restore();
 }
 if(action==='dash'||(move?.speed&&active&&Math.abs(p.vx)>6)){
  mist(c,-37,-9,16,t,dust,.25);
 }
 c.restore();
}

// The first pass is behind the fighter. A sparse second pass brings a few
// particles forward, keeping the attack silhouette and portrait unobstructed.
const forms=[
 ['#8cbaff',storm],['#76e4c4',wings],['#f5ab63',vents],
 ['#53bfdc',tidal],['#ff5b15',inferno],['#91e5ff',winter],
 ['#a77de6',echoes],['#db9048',fault],['#ffd16a',corona]
];
export function drawAura(c,p,x,floor,t,front=false){
 const form=forms[p.style];
 if(!form||!(p.form>0)||p.action==='ko')return;
 c.save();
 c.translate(x,floor);c.scale(p.dir===-1?-1:1,1);
 c.lineCap=c.lineJoin='round';
 const [tint,paint]=form;
 const elapsed=Math.max(0,formTicks-p.form);
 const beat=t+p.style*11;
 c.globalAlpha*=unit((elapsed+3)/9)*unit(p.form/24);
 if(!front){
  const pulse=.5+.5*Math.sin(beat*.102);
  haze(c,0,-94,77+8*pulse,122,tint,.24+.09*pulse);
  haze(c,0,-3,81,12,tint,.56);
  if(elapsed<24){
   const f=elapsed/24;
   haze(c,0,-95,32+92*f,135,tint,.58*(1-f));
   scatter(c,elapsed*.72,25,11+p.style,tint,1.52,2.1);
  }
 }
 paint(c,beat,front,tint,p);
 c.restore();
}
function shine(c,x,y,size,tint){
 haze(c,x,y,size*1.6,size*1.6,tint,.47);
 line(c,x-size,y,x+size,y,.96,tint);
 line(c,x,y-size*1.4,x,y+size*1.4,1.12,silver);
}

function storm(c,t,front,tint){
 // Interpolate between jagged paths, so the lightning writhes in place
 // instead of blinking on and off as frames are skipped.
 const phase=t*.135,key=Math.floor(phase),u=frac(phase);
 for(let n=0;n<(front?1:3);n++){
  const sign=n===0?1:-1,offset=n*56;
  const amplitude=.5+.5*Math.sin(t*.23+n*3.5);
  const height=front?54:n===2?114:171;
  c.save();c.globalAlpha*=.45+.53*amplitude;
  c.beginPath();
  for(let i=0;i<15;i++){
   const k=i/14,a=i+163*key+offset;
   const noise=rand(a)*(1-u)+rand(a+163)*u;
   const x=sign*(37+14*Math.sin(k*7+t*.055+n)+26*(noise-.5));
   const y=-height*k;
   if(!i)c.moveTo(x,y);
   else c.lineTo(x,y);
   if(i%4===2){
    c.lineTo(x+sign*(4+noise*8),y-5);
    c.lineTo(x+sign*17,y-18);c.moveTo(x,y);
   }
  }
  c.strokeStyle=tint+'45';c.lineWidth=5;c.stroke();
  c.strokeStyle=tint;c.lineWidth=2;c.stroke();
  c.strokeStyle='#fffef5';c.lineWidth=.85;c.stroke();
  c.restore();
 }
 if(front)for(let i=0;i<7;i++){
  const f=frac(.036*t+rand(i));
  shine(c,(i%2?-1:1)*(41+17*f),-f*(61+rand(23*i)*95),2.7*Math.sin(Math.PI*f),tint);
 }
}
function feather(c,x,y,length,angle,tint){
 c.save();c.translate(x,y);c.rotate(angle);
 const w=length*.1;
 c.beginPath();c.moveTo(0,0);
 c.bezierCurveTo(.12*length,-w,.79*length,-1.62*w,length,0);
 c.bezierCurveTo(.88*length,.63*w,.64*length,w,0,0);
 c.fillStyle=tint+'93';c.fill();
 line(c,0,0,length*.92,-.13*w,.85,silver);
 for(let i=1;i<5;i++){
  const a=i/6;
  line(c,length*a,0,length*(a+.11),-.71*w,.62,'#dcfff49a');
 }
 c.restore();
}
function wings(c,t,front,tint){
 if(!front){
  // Two overlapping rows of primaries rotate around the shoulder.
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   c.translate(10,-119+4*Math.sin(.084*t));
   c.rotate(.1*Math.sin(t*.071));
   c.globalAlpha*=sign===1?.58:.93;
   for(let i=0;i<9;i++){
    const a=-.8+i*.153+.055*Math.sin(.113*t-i*.5);
    feather(c,i*1.5,-i*1.6,109-i*6,a,tint);
   }
   for(let i=0;i<5;i++)feather(c,1,-1,55-i*3,-.88+i*.3,silver);
   c.restore();
  }
 }
 for(let i=0;i<(front?3:6);i++){
  const f=frac(t*.009+rand(i+Number(front)*13)),sign=i%2?-1:1;
  c.save();c.globalAlpha*=.84*Math.sin(Math.PI*f);
  feather(c,sign*(49+23*f+11*Math.sin(i+f*7)),-152+149*f,13+7*rand(i),i+5*f,silver);
  c.restore();
 }
}
function vents(c,t,front,tint){
 for(const sign of [-1,1]){
  const flicker=.86+.14*Math.sin(t*.22+sign);
  if(!front){
   c.save();c.translate(sign*21,-128);c.scale(sign,1);
   for(let i=0;i<10;i++){
    const f=frac(t*.041+i/10),r=5+14*f;
    haze(c,10+38*f+3*Math.sin(f*13+i),5+87*f,r,r*1.7,f<.33?tint:'#dbd1c7',.56*(1-f),-.45);
   }
   haze(c,15,12,7,30,'#ffb664',flicker,-.4);
   haze(c,11,5,4,19,'#fffada',.92,-.4);
   c.restore();
  }else{
   for(let i=0;i<9;i++){
    const f=frac(t*.05+rand(i+2)),x=sign*(35+f*(14+rand(i)*30)),y=-124+109*f;
    line(c,x,y,x+sign*2,y+7*f,1.34,amber+hex(1-f));
   }
  }
 }
}

function tidal(c,t,front,tint){
 // Draw the same helical stream on either side of the fighter. Its depth
 // controls the split and prevents a solid band across the character.
 for(let lane=0;lane<2;lane++){
  let px,py;
  for(let i=0;i<=54;i++){
   const f=i/54,theta=f*tau*1.55-t*.062+lane*Math.PI;
   const z=Math.sin(theta),radius=63-21*f;
   const x=Math.cos(theta)*radius,y=-12-128*f+13*z+6*Math.cos(theta*2);
   if(i&&((z>0)===front)){
    const a=Math.sin(Math.PI*f)*(front?.65:.94);
    line(c,px,py,x,y,5+5*a,tint+hex(a*.3));
    line(c,px,py,x,y,1.1+1.9*a,silver+hex(a));
    if(i%4===1)haze(c,x,y,7,4,tint,a*.6);
   }
   px=x;py=y;
  }
 }
 if(!front)for(let i=0;i<19;i++){
  const f=frac(t*.018+rand(i));
  const x=(i%2?1:-1)*(45+27*f),y=-110*rand(i+11)-42*Math.sin(f*Math.PI);
  line(c,x,y,x+.38,y-2,1.8,silver+hex(Math.sin(Math.PI*f)));
 }
}

function inferno(c,t,front,tint){
 if(!front){
  haze(c,0,-94,56,123,'#ff912a',.65);
  haze(c,0,-158,45,56,'#ff5816',.59);
 }
 for(const sign of [-1,1]){
  const n=front?6:15;
  for(let i=0;i<n;i++){
   const k=i+(sign<0?27:4)+(front?61:0);
   const f=frac(t*(.012+rand(k)*.013)+rand(k+5));
   const rise=front?119:174;
   const x=sign*((front?32:22)+12*rand(k+2)+8*Math.sin(f*9+k)+5*f);
   const y=4-rise*f;
   const wind=10*Math.sin(f*11+i+sign)-sign*12*f;
   const h=(33+39*rand(k+3))*(1-.46*f);
   const width=(front?5:10)*(1.37-.58*f);
   const a=unit(f*7)*unit((1-f)*5)*(front?.68:.96);
   const g=c.createLinearGradient(x,y,x,y-h);
   g.addColorStop(0,'#ffd17400');g.addColorStop(.21,'#ffd774'+hex(a));
   g.addColorStop(.48,'#ff7b12'+hex(a));g.addColorStop(.79,'#ee3210'+hex(a*.84));g.addColorStop(1,'#e91e0000');
   c.beginPath();c.moveTo(x,y);
   c.bezierCurveTo(x-width*1.6,y-h*.26,x+wind*.81,y-h*.68,x+wind,y-h);
   c.bezierCurveTo(x+wind*.15,y-h*.61,x+width*1.78,y-h*.22,x,y);
   c.fillStyle=g;c.fill();
   if(i%3===0)haze(c,x,y-h*.34,width*1.3,h*.41,'#ff8b16',a*.7);
  }
  if(!front){
   embers(c,t+18*sign,sign*32,-128,.97,sign*8);
   embers(c,t+5*sign,sign*39,-42,.86,-sign*13);
  }
 }
}
function winter(c,t,front,tint){
 if(!front){
  for(let i=0;i<8;i++){
   const sign=i%2?1:-1,x=sign*(26+5*i);
   const pulse=2.26+Math.sin(i*3+t*.066);
   splinter(c,x,-16-pulse*2,pulse,-1.6+sign*(.16+.03*i));
  }
  for(let i=0;i<8;i++){
   const f=frac(.01*t+i/8),sign=i%2?1:-1;
   haze(c,sign*(29+49*f),-15-9*Math.cos(t*.09+i),22+32*f,26,tint,.48*Math.sin(f*Math.PI));
  }
 }
 const count=front?9:22;
 for(let i=0;i<count;i++){
  const k=i+(front?42:16),f=frac(t*(.006+rand(k)*.009)+rand(k+2));
  const spin=f*7+k*9,sign=i%2?1:-1;
  const x=sign*(39+14*Math.sin(spin)+21*rand(k+9)),y=-f*190;
  const scale=(.3+.64*rand(k+7))*Math.sin(Math.PI*f);
  c.save();c.globalAlpha*=Math.sin(Math.PI*f);
  if(i%5===0){
   haze(c,x,y,18,14,tint,.35);
   for(let j=0;j<3;j++){
    const a=spin+j*Math.PI/3,u=Math.cos(a)*7*scale,v=Math.sin(a)*7*scale;
    line(c,x-u,y-v,x+u,y+v,1.3,silver);
   }
  }else{
   splinter(c,x,y,scale,spin);
   if(Math.cos(spin)>.73)shine(c,x,y,scale*4,silver);
  }
  c.restore();
 }
}
function echoes(c,t,front,tint,p){
 if(!front){
  const rush=p.action==='dash'||p.action==='punch';
  for(let i=0;i<3;i++){
   const f=frac(t*(rush?.045:.018)+i/3);
   c.save();c.translate(-18-f*(rush?98:67),-5*f);
   c.globalAlpha*=Math.sin(f*Math.PI)*.52;
   const shade=c.createLinearGradient(0,-153,0,0);
   shade.addColorStop(0,'#161021');shade.addColorStop(.57,'#221437d4');shade.addColorStop(1,'#45256800');
   c.beginPath();c.moveTo(-44,0);
   c.bezierCurveTo(-40,-39,-12,-75,-17,-103);
   c.bezierCurveTo(-34,-100,-50,-65,-46,-57);
   c.bezierCurveTo(-43,-91,-28,-130,4,-128);
   c.bezierCurveTo(-4,-168,39,-165,25,-135);
   c.bezierCurveTo(41,-110,53,-90,59,-91);
   c.lineTo(27,-97);c.lineTo(13,-64);c.lineTo(46,-38);
   c.lineTo(38,0);c.lineTo(8,-45);c.closePath();
   c.fillStyle=shade;c.fill();
   c.beginPath();c.moveTo(-32,-102);
   c.bezierCurveTo(-18,-133,5,-122,5,-138);
   c.bezierCurveTo(8,-156,36,-151,24,-132);
   c.strokeStyle=tint;c.lineWidth=1.5;c.stroke();c.restore();
   mist(c,-37-f*47,-94,24,t,tint,.22*(1-f),i);
  }
 }else{
  for(let i=0;i<7;i++){
   const f=frac(t*.032+rand(i)),x=18-89*f,y=-28-i*14;
   line(c,x,y,x-13,y+4,1.3,tint+hex(.57*Math.sin(Math.PI*f)));
  }
 }
}
function fault(c,t,front,tint){
 if(!front)for(let i=0;i<7;i++){
  const u=frac(t*.017+i/7);
  haze(c,Math.cos(i)*72*u,-23*u,29,18+u*7,dust,.38*(1-u));
 }
 for(let i=0;i<(front?6:13);i++){
  const k=i+(front?76:38),f=frac(t*(.008+rand(k)*.007)+rand(k+7));
  const sign=i%2?1:-1,x=sign*(35+rand(k+1)*25+7*Math.cos(f*8));
  const y=-Math.sin(Math.PI*f)*(front?66:76+rand(k+5)*79);
  const s=(front?.48:1)*(.3+rand(k+2)*.69);
  c.save();c.translate(x,y);c.rotate(k+f*4);c.scale(s,s);
  c.globalAlpha*=unit(8*f)*unit((1-f)*7);
  polygon(c,[-8,-5,0,-10,9,-4,8,2,1,7,-9,4],'#463630');
  polygon(c,[-8,-5,0,-10,9,-4,-1,-1],'#bd8961');
  polygon(c,[-8,-5,-1,-1,1,7,-9,4],'#765844');
  line(c,-1,-1,4,3,.94,tint);
  c.restore();
 }
}
function corona(c,t,front,tint){
 if(!front){
  c.save();c.translate(0,-119);
  const r=67+2*Math.sin(t*.073);
  haze(c,0,0,r*1.28,r*1.28,tint,.27);
  c.rotate(t*.009);
  for(let i=0;i<40;i++){
   c.rotate(tau/40);
   const major=i%5===0;
   line(c,r-6,0,r+(major?8:1),0,major?1.8:1,tint+'c4');
   if(major)shine(c,r+9,0,5,tint);
  }
  for(const a of [r,r-9]){
   c.beginPath();c.arc(0,0,a,0,tau);
   c.strokeStyle=a===r?'#ffebacbd':'#ffe99985';c.lineWidth=a===r?1.45:.9;c.stroke();
  }
  c.restore();
 }
 for(let i=0;i<15;i++){
  const theta=i*2.39+t*.042,z=Math.sin(theta);
  if((z>0)!==front)continue;
  const x=Math.cos(theta)*64,y=-75+40*z+21*Math.cos(theta);
  const s=1.2+3.7*(.5+.5*Math.sin(i+theta*2))**3;
  shine(c,x,y,s,tint);
 }
}
