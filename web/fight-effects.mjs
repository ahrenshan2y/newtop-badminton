import {winter,ice,cold,frozen,splinter} from './fight-ice.mjs';
import {fireRush,inferno,embers,fist,cinder,burning,ignition} from './fight-fire.mjs';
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

// Draw the swordsman's wake behind the coat. It follows actual velocity
// and stops when the fighter plants his feet, even in a corner.
function swordWake(c,p,x,y){
 const speed=unit(Math.abs(p.vx)/moveFor(p).speed);
 if(!speed)return;
 c.save();c.translate(x,y);c.scale(p.dir,1);
 c.globalCompositeOperation='lighter';c.globalAlpha*=speed;
 const length=65+speed*103;
 const trail=c.createLinearGradient(-length,0,-10,0);
 trail.addColorStop(0,'#487fe000');trail.addColorStop(.63,'#7bbaff6e');trail.addColorStop(1,'#e1fbffda');
 for(let i=0;i<13;i++){
  const u=frac(rand(i)+p.age*.106),h=10+rand(i+27)*122;
  const tail=-length*(.55+u*.45);
  line(c,tail,-h+6*u,-10-u*51,-h,.5+rand(i+8)*1.6,trail);
 }
 haze(c,-62,-8,97,9,'#689fe7',.47);
 c.restore();
}

// Alternate descending cuts with rising returns. The final thrust leaves
// a longer, almost horizontal afterimage. All coordinates are relative to
// the strike height, with the brightest point at the actual blade reach.
function swordArc(c,move,index,dt){
 const last=index===move.hits-1,life=last?11:8;
 const level=unit((dt+3)/3)*unit((life-dt)/(life-1));
 if(!level)return;
 const phase=unit((dt+3)/(life+3)),r=move.reach;
 const x=last?24:53,tip=r-24*(1-unit((dt+3)/3));
 const bend=last?7:62+index*4;
 c.save();c.translate(0,-move.height);c.scale(1,index%2?-1:1);
 c.globalCompositeOperation='lighter';c.globalAlpha*=level;
 const light=c.createLinearGradient(x,0,r,0);
 light.addColorStop(0,'#578be200');light.addColorStop(.6,'#76b8ffd4');light.addColorStop(1,'#f5fcff');
 const end=bend*(phase-.28)*.78;
 c.beginPath();c.moveTo(x,-bend);
 c.quadraticCurveTo(tip-7,-bend*.84,tip,end);
 c.quadraticCurveTo(tip-36,-bend*.44,x,-bend);
 c.fillStyle='#578eff48';c.fill();
 for(let i=0;i<3;i++){
  c.beginPath();c.moveTo(x,-bend+i*8);
  c.quadraticCurveTo(tip-7-i*9,-bend*.84+i*3,tip-i*7,end+4*i);
  c.strokeStyle=light;c.lineWidth=i?.85:last?3:2;c.stroke();
 }
 // Keep the fine electrical filament stable through hit stop.
 c.beginPath();
 for(let i=0;i<=14;i++){
  const u=i/14,jitter=(rand(index*31+i)-.5)*16*Math.sin(u*Math.PI);
  const y=-bend*(1-u)**2+end*u+jitter;
  if(i)c.lineTo(x+(tip-x)*u,y);
  else c.moveTo(x,y);
 }
 c.strokeStyle=light;c.lineWidth=1.3;c.stroke();
 haze(c,tip-6,end,last?53:12,last?9:22,'#76bcff',.81,last?0:-.34);
 c.restore();
}

function arrow(c,fast){
 c.save();c.scale(1.28,1.19);
 // Steel point, wrapped carbon shaft, and split fletching. Keep the point
 // centered over the physics sample so the shaft visibly trails it.
 const blur=c.createLinearGradient(-112,0,-12,0);
 blur.addColorStop(0,'#e1ece800');blur.addColorStop(1,'#e1ece86b');
 line(c,-112,0,-21,0,fast?5:3,blur);
 line(c,-86,.3,-5,.3,3.8,'#201e1a');
 line(c,-86,-.5,-5,-.5,1.3,'#c9b894');
 polygon(c,[-12,-5,4,0,-12,5,-9,0],'#39484b');
 polygon(c,[-12,-5,4,0,-9,0],silver);
 for(const dir of [-1,1]){
  polygon(c,[-86,dir,-94,dir*5.5,-78,dir*5.5,-68,dir],dir<0?'#eadabd':'#a4754a');
  line(c,-89,dir*4,-82,dir,1,'#48372c');
 }
 haze(c,-2,0,9,3,'#fffada',.68);c.restore();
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
 if(style===1||type==='arrow'){
  if(shot.variant==='air')c.rotate(Math.atan2(26,18));
  if(shot.pierced){
   haze(c,-36,0,66,8,'#ffb741',.85);
   line(c,-101,0,0,0,2,'#ffdb85');
  }
  arrow(c,shot.skill>=0);
 }
 else if(style===4||type==='meteor')cinder(c,t,type==='meteor');
 else if(style===5)ice(c,t,type==='wave');
 else if(style===3)spray(c,t,type==='wave');
 else if(style===6){
  // Thrown steel knife, with a blurred trailing edge.
  c.rotate(.1*Math.sin(t*.57));
  haze(c,-30,0,36,7,'#c7ccd1',.33);
  line(c,-50,0,-31,0,4,'#352926');line(c,-36,-5,-36,5,2,'#ac9867');
  polygon(c,[-34,-4,10,0,-34,4],'#839098');
  polygon(c,[-34,-4,10,0,-34,0],silver);
 }else if(style===7){
  // A travelling ridge of rock, with the highest shard at the hit point.
  for(let i=0;i<9;i++){
   const u=frac(t*.09+rand(i)),x=-74*u,h=6+(1-u)*(18+rand(i+9)*28);
   polygon(c,[x-13,28,x-3,24-h,x+6,30],'#503626');
   polygon(c,[x-3,24-h,x+3,19-h*.72,x+6,30],'#c9945d');
   line(c,x-7,35-h,x-3,24-h,1.3,'#ffdea0');
  }
  mist(c,-33,19,32,t,dust,.65);
  scatter(c,1+t%7,9,38,amber,.8);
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
// Lock the launch trail to its point of contact even after the attacker jumps.
function rising(c,id,t){
 const a=1-(1-unit((t+1)/10))**2,h=132*a;
 if(id===5){
  haze(c,0,-13,72,24,'#78dfff',.78);
  for(const d of [-1,1,0]){
   const x=d*18,y=-h*(d?.62:1),u=x+d*14+4;
   polygon(c,[x-16,0,x-11,y*.71,u,y,x+12,y*.61,x+15,0],'#3177b6dc');
   polygon(c,[x-16,0,u,y,x+3,y*.49,x+5,0],'#95ecffdf');
   polygon(c,[x-11,y*.71,u,y,x+3,y*.49],'#f0ffff');
   line(c,u,y,x+12,y*.61,1.8,'#ceffff');
   line(c,x+3,y*.49,x-7,y*.31,1,'#eaffff');
  }
  cold(c,0,-h*.7,t,10,1);
  for(let i=0;i<8;i++)splinter(c,(i%2?-1:1)*(9+i*5)*a,-h*(.4+i*.1)+t*t*.14,5+i%4,i+t*.2);
 }else if(id===4){
  const x=-52+54*a,y=-48-h;
  fist(c,t,x,y,1,true,true);embers(c,t,x,y,29,1,18);
 }else if(id===1){
  for(const i of [-1,0,1]){
   c.save();c.translate(i*24*a,-68-h+Math.abs(i)*26);
   c.rotate(-1.32+i*.26);c.scale(.75,.75);arrow(c,true);c.restore();
  }
 }else if(id===2||id===7){
  const hammer=id===7;
  haze(c,-5,-h-24,hammer?55:33,22,'#ffb553',.8);
  for(let i=-6;i<=6;i++){
   const x=i*(hammer?10:6)*a,y=-h*(1.34-Math.abs(i)*.12)+t*t*.17;
   line(c,x,y,x*.6,y+34,1.6,'#ffd299');
   if(hammer)polygon(c,[x-5,y,x,y-6,x+6,y-3,x+3,y+5],'#806351');
  }
 }else{
  const tint=id===0?'#d2f3ff':id===6?'#d9b4ff':id===3?'#5cdfff':'#ffe587';
  sweep(c,-102,-82,131,5-t,true,tint);
  if(id===6){c.scale(-1,1);sweep(c,-91,-84,109,6-t,true,tint)}
  if(id===3||id===8)for(let i=0;i<12;i++){
   const x=35*Math.sin(i*2.7+a*5),y=-h*(.36+i*.1);
   haze(c,x,y,5,9,tint,.86);
   if(id===8)line(c,x-5,y,x+5,y,1.4,'#fff9ce');
  }
 }
}
export function impact(c,e){
 const t=e.age||0;
 if(t>=18)return;
 const seed=13*(e.style??e.side??0)+Math.floor(e.x),age=t/18;
 const ground=e.kind==='jump'||e.kind==='dash',burst=e.kind==='burst';
 const block=e.kind==='guard',fire=e.style===4,ice=e.style===5;
 c.save();c.translate(e.x,floor-e.y);c.lineCap='round';
 c.globalAlpha*=1-age*age;
 if(e.kind==='shield'){
  haze(c,0,0,34,56,'#9bfcff',1-age);
  scatter(c,t,16,seed,'#81deff',1.25,1.1);
  for(let i=0;i<6;i++)splinter(c,t*3*Math.cos(i),t*3*Math.sin(i),10*(1-age),i+t*.17);
  c.restore();return;
 }
 if(e.kind==='pierce'){
  haze(c,0,0,27+t,13+t,'#ffc053',1-age);
  scatter(c,t,21,seed,'#ffdb85',1.45,.35);
  line(c,-28,-2,28,2,2*(1-age),'#fff9cf');
  c.restore();return;
 }
 if(e.kind==='launch'){
  c.scale(e.dir||1,1);rising(c,e.style,t);c.restore();return;
 }
 if(e.kind==='wall'||e.kind==='floor'){
  const wall=e.kind==='wall';
  if(wall&&e.x>480)c.scale(-1,1);
  const r=t+1;
  haze(c,wall?r:0,0,wall?20:52,wall?52:10,'#ffe5af',unit(1-t/9)*.78);
  for(let i=0;i<17;i++){
   const x=(wall?1:i%2?1:-1)*r*(1+rand(seed+i)*4);
   const y=(wall?rand(i+8)-.5:-rand(i+8))*r*(wall?9:2);
   if(i%3)line(c,x,y,x*.6,y*.6,1.3,wall?amber:silver);
   else mist(c,x,y,10+r,t,dust,.4);
  }
 }else if(e.kind==='phase'){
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
  const finish=!block&&e.skill===2&&e.stop>=11;
  if(fire){
   c.save();
   if(finish){
    const r=14+119*(1-(1-age)**3);
    c.save();c.globalCompositeOperation='lighter';
    c.globalAlpha*=(1-age)**2;
    for(const dir of [-1,1]){
     c.beginPath();c.ellipse(0,0,r*(dir<0?.42:.72),r,dir*.41,0,tau);
     c.strokeStyle=dir<0?'#ff7614':'#ffdd83';c.lineWidth=2+5*(1-age);c.stroke();
    }
    scatter(c,t,31,seed,'#ff912a',2.24,.62);c.restore();
    c.scale(1.18,1.18);
   }
   ignition(c,t,e,seed);
   c.restore();
  }
  else contactFlash(c,t,e,seed,block,color);
  haze(c,0,0,24,17,ice?silver:'#fff1d4',unit(1-t*.23)*.86);
  mist(c,0,0,10+t*1.1,t,ice?frost:dust,.37);
  scatter(c,t+1,block?10:finish?25:17,seed,color,block?.68:finish?1.48:1.04,finish?1.45:.93);
  if(ice)for(let i=0;i<(finish?11:7);i++){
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

function iceGuard(c,p,t){
 const left=p.shield;
 const grow=unit((181-left)/8),scale=.78+.22*grow;
 c.save();c.globalAlpha*=unit(left/19);
 c.translate(0,p.crouch?-57:-91);c.scale(scale,scale*(p.crouch?.65:1));
 const points=[0,-104,45,-84,65,-32,61,42,38,86,0,103,-38,86,-61,42,-65,-32,-45,-84];
 const g=c.createLinearGradient(-61,-82,65,56);
 g.addColorStop(0,'#defdff9c');g.addColorStop(.33,'#389aff25');
 g.addColorStop(.63,'#7cdaff0c');g.addColorStop(1,'#83ecff80');
 polygon(c,points,g);c.strokeStyle='#c2fbffe3';c.lineWidth=1.6;c.stroke();
 for(let i=0;i<20;i+=2){
  const j=(i+2)%20,x=points[i],y=points[i+1],u=points[j],v=points[j+1];
  const pulse=.5+.5*Math.cos(t*.11+i);
  polygon(c,[x,y,u,v,(x+u)*.36,(y+v)*.37],i%4?'#51beff3c':'#dfffff49');
  line(c,x,y,u,v,1+pulse*2,'#deffff'+hex(.25+.68*pulse));
  line(c,x*.88,y*.88,u*.88,v*.88,.8,'#99ecff99');
 }
 for(let i=0;i<6;i++)splinter(c,65*Math.cos(t*.039+i),98*Math.sin(t*.039+i),7,i-t*.025);
 c.restore();
}
export function accent(c,p,t,side,anchored=false){
 const {style,action}=p,f=p.age||0;
 const move=moveFor(p);
 const contact=move?.start??(action==='kick'?9:5);
 const elapsed=f-contact;
 // Start winding up three ticks before each new strike. Clamp to the
 // actual number of swings so recovery never produces a phantom slash.
 const index=move?.interval?Math.max(0,Math.min(move.hits-1,Math.floor((elapsed+3)/move.interval))):0;
 const dt=elapsed-index*(move?.interval||0),hit=unit((dt+4)/4)*unit((7-dt)/6);
 const alive=action!=='ko',active=action==='punch'||action==='kick';
 t=(t||0)+(side===1?17:0);
 c.save();c.translate(p.x,floor-p.y);c.scale(p.dir||1,1);c.lineCap='round';
 if(alive&&(style===4||style===5)){
  const fire=style===4;
  if(action==='punch'||action==='special'||action==='kick'){
   const casting=action==='special',foot=action==='kick';
   const level=casting&&!move?.interval?unit(f/11)*unit((19-f)/5):hit;
   if(level>0){
    const x=39+(casting?25:foot?64:55)*level;
    const y=foot?(p.variant?-(move?.height??92):move?.type==='sweep'?-36:p.y?-41:-93):-(move?.height??108);
    c.save();c.globalAlpha*=level;
    if(fire){
     if(!anchored)fist(c,t,x,y,level,p.form>0,!casting);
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
 if(alive&&p.shield>0)iceGuard(c,p,t);
 if(move?.type==='powerPunch'){
  const d=f-move.start,last=d-move.interval;
  if(d<0&&f>4||p.clean&&d>7&&d<21){
   const wind=unit(Math.abs(p.vx)/16);
   for(let i=0;i<11;i++){
    const u=(i*.47+t*.12)%1,y=-24-i*10;
    line(c,-21-u*31,y,-31-u*83-65*wind,y+4,1+i%3,'#ffdea1'+hex(.6*wind));
   }
   mist(c,-37,-11,32,f,dust,.72);
  }
  if(hit>0&&(!index||p.clean)){
   c.save();c.globalAlpha*=hit;
   if(!index)sweep(c,0,-92,117,dt,true,'#ffdc90');
   const x=44+hit*65;
   haze(c,x,-99,index?81:44,32,'#ffbe56',.87);
   if(index)for(let i=-3;i<=3;i++)line(c,-15,-99+i*8,x,-99+i*4,2,'#ffe9b6');
   c.restore();
  }
  if(p.clean&&last>=0&&last<14){
   c.save();c.globalAlpha*=1-last/14;
   c.beginPath();c.ellipse(111+last*4,-101,10+last*2,36+last*6,-.21,0,tau);
   c.strokeStyle='#ffecb6';c.lineWidth=5-last*.3;c.stroke();c.restore();
  }
 }
 if(move?.type==='fireRush')fireRush(c,t,f,move,index,dt,hit);
 if(alive&&p.chill>0&&!p.freeze){
  c.save();c.globalAlpha*=unit(p.chill/15);
  haze(c,0,-12,56,16,'#57d6ff',.47);
  for(let i=0;i<7;i++){
   const a=i*2.4+t*.074;
   splinter(c,Math.sin(a)*39,-13+Math.cos(a)*7,4+i%3,a);
  }
  c.restore();
 }
 if(style===5&&hit>0&&p.skill===3){
  c.save();c.globalAlpha*=hit;
  sweep(c,20,-90,99,dt,false,'#97eeff');
  for(let i=0;i<5;i++)splinter(c,94+i*11+dt*2,-80-i*9,6+i,.92+i*.12);
  c.restore();
 }
 if(alive&&p.burn>0&&!p.freeze)burning(c,t,p);
 if(alive&&p.freeze>0){
  c.save();
  c.scale(1.13,1.1);
  frozen(c,t,p.freeze,p);
  c.restore();
 }
 if((move?.type==='bowRush'||move?.type==='bowRise')&&hit>0){
  const rise=move.type==='bowRise';
  c.save();c.globalAlpha*=hit;
  sweep(c,22,rise?-87:index?-114:-96,move.reach-17,dt,rise||index===1,'#ffd989');
  if(rise)sweep(c,25,-95,112,dt-1,true,'#fff4d8');
  c.restore();
 }
 if(move?.type==='bowStrike'&&hit>0){
  c.save();c.globalAlpha*=hit;sweep(c,22,-move.height,move.reach-22,dt,p.variant==='back','#ffd687');c.restore();
 }
 if(move?.type==='slam')quake(c,dt,move.reach);
 if(style===0&&p.skill===2&&action==='punch')swordArc(c,move,index,dt);
 else if(action==='punch'&&[0,6,7,8].includes(style)){
  const pulse=!move?.interval&&move?.hits>1&&dt>=0?dt%7:dt;
  const on=unit((pulse+3)/3)*unit((5-pulse)/4);
  if(on>0&&dt<=(move?.end??contact)-contact+4){
   const last=move?.interval&&index===move.hits-1;
   const rise=move?.interval?(last?style===7||!!move.finish?.launch:index%2===1):
    move?.type==='rise'||p.chain===2||p.variant==='back';
   const center=style===7?68:style===6?54:62;
   c.save();c.globalAlpha*=on;
   const height=last?move.finish?.height??move.height:move.height;
   sweep(c,center,-(height??108),move.reach-center,pulse,rise,style===7||style===8?'#ffdda1':silver);
   c.restore();
  }
 }
 if((p.variant==='lift'||p.variant==='drive')&&hit>0){
  const down=p.variant==='drive',x=move.reach*.67,y=-move.height;
  c.save();c.globalAlpha*=hit;
  if(style===4)fist(c,t,x,y,1,!!p.form,true);
  else if(style===5)cold(c,x,y,t,14,2);
  else if(style!==1||down)sweep(c,10,y,x,dt,!down,
   ['#dcf7ff','#f2ca83','#fbe6c7','#62dfff','','','#dbbaff','#ffa15b','#ffea89'][style]);
  c.restore();
 }
 if(p.variant&&p.variant!=='launcher'&&move&&hit>0){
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
// Entry is a single pulse. The continuing aura below has its own rhythm.
// Each half is drawn behind the fighter, leaving the face and weapon clear.
function releaseForm(c,id,t,tint){
 const travel=1-(1-unit(t/47))**3;
 const x=38+travel*84;
 if(id===0){
  // Forked discharge from the sky to the fighter's planted foot.
  const seed=Math.floor(t/3)*17;
  c.globalAlpha*=unit(1-t/35)*(.65+.35*rand(seed));
  c.beginPath();c.moveTo(52,0);
  for(let i=1;i<=16;i++){
   const y=-18*i,u=45+13*Math.sin(.63*i)+rand(seed+i)*36+travel*31;
   c.lineTo(u,y);
   if(i%4===2){c.lineTo(u+29,y+17);c.lineTo(u+22,y+20);c.lineTo(u+44,y+41);c.moveTo(u,y)}
  }
  c.lineWidth=10;c.strokeStyle='#6b9eff40';c.stroke();
  c.lineWidth=3.6;c.strokeStyle=tint;c.stroke();
  c.lineWidth=1.5;c.strokeStyle=silver;c.stroke();
 }else if(id===1){
  for(let i=0;i<9;i++){
   const a=-1.05+i*.21;
   const r=22+(76+rand(i)*74)*travel;
   feather(c,r*Math.cos(a),r*Math.sin(a)-118+.024*t*t,44-rand(i)*23,a+t*.065,tint);
  }
 }else if(id===2){
  mist(c,x,-109+t,18+travel*33,t,silver,.64);
  c.translate(25,-108);c.rotate(.92);
  scatter(c,t*.43,39,41,amber,1.8,4.2,.14);
 }else if(id===3){
  c.translate(x,-17-138*travel+travel*travel*54);c.rotate(-1.3+2.2*travel);
  spray(c,t,false);
  sweep(c,-71,0,85+42*travel,t*.29,false,tint);
 }else if(id===4){
  c.translate(33+travel*53,-19-travel*80);
  if(t<33)ignition(c,t*.54,{skill:1},21);
  embers(c,t,x*.1,27,1.6,-21,25);
 }else if(id===5){
  // The tall centre crystals grow first. Narrower spires fan out later.
  for(let i=0;i<6;i++){
   const h=unit((t-i*1.7)/8)*(158-i*19+17*rand(i));
   if(!h)continue;
   const u=27+i*16,v=u+h*(.12+i*.1);
   polygon(c,[u-14,0,v,-h,u+13,0],'#8cddff68');
   polygon(c,[u-14,0,v,-h,u-4,-h*.21],'#e9ffffbc');
   line(c,u+13,0,v,-h,1.5,silver);
   splinter(c,v+t*.45,-h-t*.8,.7+rand(i),i+t*.12);
  }
  cold(c,x,-10,t,14,-51);
 }else if(id===6){
  mist(c,x,-84-54*travel,51,t,'#221134',.89);
  c.translate(-12,-99);c.rotate(-.8+travel*1.3);
  sweep(c,0,0,x+40,t*.23,true,tint);
  sweep(c,0,-34,x+25,t*.35,true,silver);
 }else if(id===7){
  quake(c,t*.42,165);
  mist(c,x,-9,24+travel*35,t,dust,.72);
  for(let i=0;i<11;i++){
   const h=t*(2.5+rand(i)*6-.18*t);
   if(h>0){
    const u=30+travel*(42+rand(i+9)*85),w=4+rand(i+4)*7;
    polygon(c,[u-w,-h,u,-h-w,u+w,-h-2,u+2,-h+w],'#694735');
    line(c,u-w,-h,u,-h-w,1.8,tint);
   }
  }
 }else{
  c.translate(0,-115);c.rotate(-1.55+t*.011);
  for(let i=0;i<16;i++){
   const r=68+travel*(54+rand(i)*71);
   polygon(c,[38,-4,r,0,38,4],i%3?'#ffc2785c':'#fff4c18c');
   if(i%3===0)shine(c,r,0,7,tint);
   c.rotate(Math.PI/16);
  }
 }
}
export function awaken(c,p,age,front=false){
 if(!(age>=0&&age<60)||!forms[p.style]||p.action==='ko')return;
 const tint=forms[p.style][0],t=age-13,charge=unit(age/13);
 const flash=unit(1-Math.abs(t)/8),h=p.crouch?62:99;
 c.save();c.translate(p.x,floor-p.y);c.lineCap=c.lineJoin='round';
 c.globalAlpha*=unit(age/4)*unit((60-age)/26);
 if(!front){
  if(t<0)for(let i=0;i<36;i++){
   const a=i*2.4+charge*.38,r=10+(1-charge*charge)*(72+rand(i)*83);
   const dx=Math.cos(a),dy=Math.sin(a)*.75;
   line(c,dx*r,dy*r-h,dx*(r+18),dy*(r+18)-h,.8+rand(i),tint);
  }
  haze(c,0,-h,44+66*charge,110+55*charge,tint,.35+flash*.65);
  if(t>=0)for(const side of [-1,1]){
   c.save();c.scale(side,1);releaseForm(c,p.style,t,tint);c.restore();
  }
 }else{
  c.globalCompositeOperation='lighter';
  haze(c,0,-h,183,6,silver,flash*.8);
  haze(c,0,-h,42,27,tint,flash*.86);
  // Two ripples skim the roof. Never attach a ground plane to a jump.
  if(t>=0&&p.y<45){
   c.translate(0,p.y);c.globalAlpha*=1-p.y/45;
   for(const delay of [0,7]){
    const u=unit((t-delay)/36),r=15+166*u*(2-u);
    if(u<=0||u>=1)continue;
    c.beginPath();c.ellipse(0,0,r,r*.122,0,0,tau);
    c.lineWidth=4-3*u;c.strokeStyle=tint+hex((1-u)*.74);c.stroke();
    c.lineWidth=1;c.strokeStyle=silver+hex(1-u);c.stroke();
   }
  }
 }
 c.restore();
}
export function drawAura(c,p,x,floor,t,front=false){
 if(!front&&p.style===0&&p.skill===2&&p.action==='punch')swordWake(c,p,x,floor);
 const form=forms[p.style];
 if(!form||!(p.form>0)||p.action==='ko')return;
 c.save();
 c.translate(x,floor);c.scale(p.dir===-1?-1:1,1);
 c.lineCap=c.lineJoin='round';
 const [tint,paint]=form;
 const elapsed=Math.max(0,formTicks-p.form);
 const beat=t+p.style*11;
 c.globalAlpha*=unit((elapsed+3)/9)*unit(p.form/24);
 if(p.style===4&&p.freeze>0)c.globalAlpha*=1-.91*unit(p.freeze/9);
 if(!front){
  const pulse=.5+.5*Math.sin(beat*.102);
  if(p.style!==4&&p.style!==5){
   haze(c,0,-94,77+8*pulse,122,tint,.24+.09*pulse);
   if(!p.y)haze(c,0,-3,81,12,tint,.56);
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
