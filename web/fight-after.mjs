import {embers,fist} from './fight-fire.mjs';
import {cold,splinter} from './fight-ice.mjs';

// Secondary effects follow the struck fighter, even after the attacker
// changes form. Reconstruct the particles from the match clock on reconnect.
const clamp=x=>Math.min(1,Math.max(0,x));
const frac=x=>x-Math.floor(x);
const seeds=Float32Array.from({length:256},(_,i)=>frac(Math.sin(41.123*i+3.74)*21411.759));
const seed=i=>seeds[i&255];
const life=f=>clamp(7*f)*clamp(4*(1-f));

function streak(c,x,y,u,v,w,color){
 c.strokeStyle=color;c.lineWidth=w;
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function soft(c,x,y,w,h,tint,opacity,angle=0){
 if(opacity<=0)return;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,tint);g.addColorStop(.38,tint+'80');g.addColorStop(1,tint+'00');
 c.globalAlpha*=clamp(opacity);c.fillStyle=g;c.fillRect(-1,-1,2,2);
 c.restore();
}

// Branches move smoothly between two noise samples, then extinguish.
function thunder(c,t,front){
 const a=c.globalAlpha;
 c.globalCompositeOperation='lighter';
 for(let i=front?0:2;i<(front?2:5);i++){
  const wave=t/(24+i*3)+i*.39,f=frac(wave),side=i%2?1:-1;
  const pulse=life(f)*(.57+.43*Math.cos(f*8.6)**2);
  const x=side*(front?11:34)+Math.sin(i+t*.1)*8;
  const y=-117+10*i-9*Math.cos(t*.063+i);
  c.globalAlpha=a*pulse;
  soft(c,x,y+29,25,57,'#528ce6',.81);
  const u=t*.23+i*28,k=Math.floor(u),w=frac(u);
  c.beginPath();c.moveTo(x,y);
  for(let n=1;n<14;n++){
   const j=k+n*17,bend=seed(j)*(1-w)+seed(j+1)*w;
   const px=x+side*(21*(bend-.5)+n*.73),py=y+n*5;
   c.lineTo(px,py);
   if(n===4||n===9){
    c.lineTo(px+side*7,py+1);c.lineTo(px+side*5,py+5);
    c.lineTo(px+side*15,py+11);c.moveTo(px,py);
   }
  }
  c.strokeStyle='#4b77cf82';c.lineWidth=3.7;c.stroke();
  c.strokeStyle='#deedff';c.lineWidth=1.1;c.stroke();
 }
}

// Torn white and olive fletching tumbles down in the arrow wake.
function feathers(c,t,front,wind){
 const a=c.globalAlpha;
 for(let i=front?0:5;i<(front?5:13);i++){
  const f=frac(t/(47+seed(i)*27)+seed(i+42));
  const spin=i*7+f*7,sign=i%2?1:-1;
  const x=sign*((front?8:27)+f*28+14*Math.sin(spin))+wind*f;
  const y=-115+59*seed(i+7)+66*f*f-21*f;
  const s=.54+.62*seed(i+33);
  c.save();c.translate(x,y);c.rotate(spin*.63+sign*.77);
  c.scale(s,s*Math.cos(spin));c.globalAlpha=a*life(f);
  c.fillStyle=i%3?'#e1decbdf':'#8ba08ddd';c.beginPath();c.moveTo(-9,0);
  c.quadraticCurveTo(-3,-6,9,0);c.quadraticCurveTo(-3,6,-9,0);c.fill();
  streak(c,-12,.2,8,0,.7,'#fffdf3');
  for(let v=-4;v<4;v+=3)streak(c,v,0,v+2.6,-2.1,.55,'#495648b0');
  c.restore();
 }
}

// A heavy impact throws filings. Bright hot flecks cool during their fall.
function forge(c,t,front,wind){
 const a=c.globalAlpha;
 if(!front)for(let i=0;i<5;i++){
  const f=frac(t/46+i*.2);
  soft(c,(i%2?1:-1)*(29+f*14)+wind*f,-65-f*41,23+f*20,42,'#92918b',.48*life(f),f-i);
 }
 c.globalCompositeOperation='lighter';
 if(front)soft(c,4,-83,24,16,'#ff912a',.58+.29*Math.cos(t*.18));
 for(let i=front?0:12;i<(front?12:28);i++){
  const f=frac(t/(17+seed(i)*24)+seed(i+9));
  const vx=(i%2?1:-1)*(34+seed(i+47)*49)+wind,vy=36+seed(i+24)*31;
  const x=(front?2:Math.sign(vx)*23)+vx*f,y=-91-vy*f+(vy+93)*f*f;
  c.globalAlpha=a*life(f);
  streak(c,x,y,x-.059*vx,y-.056*(2*f*(93+vy)-vy),.59+seed(i),
   f<.27?'#fffbd9':f<.61?'#ff9b37':'#a54c20');
 }
}

function undertow(c,t,front,wind){
 const a=c.globalAlpha;
 for(let i=front?0:14;i<(front?14:35);i++){
  const f=frac(t/(21+seed(i)*26)+seed(i+76));
  const side=i%2?1:-1,d=seed(i+28);
  const vx=side*(13+34*d)+wind;
  const x=side*(front?8:28)+vx*f,y=-104+45*d-59*f+115*f*f;
  c.globalAlpha=a*life(f);
  if(!front&&i%4===0)soft(c,x,y,17+12*f,36,'#91d5e0',.47,side*.4);
  const length=.019+.04*d;
  streak(c,x,y,x+vx*length,y+(230*f-59)*length,1.3+1.67*d,'#50879cbf');
  streak(c,x-.34,y,x+vx*length-.34,y+(230*f-59)*length,.85,'#d7fafd');
  c.fillStyle='#f9ffff';c.fillRect(x-1,y-.7,1.32,1.32);
 }
}

function smoulder(c,t,front,wind,p){
 if(p.freeze)return;
 if(front){
  // The damage-status renderer already supplies fire on the chest.
  // Leave the last scattered embers visible as the fire dies out.
  embers(c,t+21,13,-40,.77,-wind,13);
  if(!p.burn){
   c.globalAlpha*=.71;
   fist(c,t*.84,-21,-56,0,false,false);
  }
 }else{
  c.globalAlpha*=.88;
  fist(c,t,-36+wind*.31,-73,.68,false,false);
  fist(c,t+29,33+wind*.21,-40,.49,false,false);
  embers(c,t+6,-26,-68,.87,-wind,18);
 }
}

function rime(c,t,front,wind,p){
 if(!front){
  cold(c,-35,-82,t,9,16-wind);
  cold(c,31,-39,t+23,9,-11-wind);
 }else{
  // Once the shell cracks, leave only frost and loose ice, so that
  // releasing the movement lock remains unambiguous.
  if(p.freeze)c.globalAlpha*=.39;
  const a=c.globalAlpha;
  for(let i=0;i<14;i++){
   const f=frac(t/(34+seed(i)*24)+seed(i+31));
   const x=(i%2?1:-1)*(14+28*seed(i+22)+12*f)+wind*f;
   const y=-119+45*seed(i+8)+72*f*f;
   c.globalAlpha=a*life(f)*(.92-.32*f);
   splinter(c,x,y,.23+.49*seed(i+15),i+f*(2+i%4));
  }
 }
}

// Three diagonal glints travel over dark lingering cuts and drifting soot.
function shade(c,t,front,wind){
 const a=c.globalAlpha;
 if(front)for(let i=0;i<3;i++){
  const f=frac(t*.023-i*.18),x=-27+i*5,y=-58-i*13;
  c.globalAlpha=a*(.42+.5*Math.sin(Math.PI*f));
  streak(c,x,y,x+46,y-29,3.8,'#130f1dcb');
  streak(c,x,y-1,x+46,y-30,1.12,'#ba9fcad8');
  soft(c,x+46*f,y-29*f,15,3,'#f3edff',life(f),-.56);
 }
 for(let i=0;i<(front?5:10);i++){
  const f=frac(t/(34+i*2)+seed(i+89)),side=i%2?1:-1;
  const x=side*(front?14:30)+wind*f+side*f*18,y=-39-seed(i)*46-f*39;
  c.globalAlpha=a*life(f);
  soft(c,x,y,9+12*f,20+15*f,'#1f162a',front?.51:.83,side*f-.42);
  streak(c,x,y,x+3,y-2,1.42,'#bba2c6c7');
 }
}

function rubble(c,t,front,wind){
 const a=c.globalAlpha;
 for(let i=front?0:8;i<(front?8:22);i++){
  const f=frac(t/(28+seed(i+1)*17)+seed(i+12)),side=i%2?1:-1;
  const x=side*((front?5:24)+16*seed(i+9)+33*f)+wind*f;
  const y=-80+22*seed(i)-54*f+112*f*f;
  c.globalAlpha=a*life(f);
  if(i%3===0)soft(c,x,y,14+23*f,13+f*17,'#bf956d',.61);
  const r=.4+seed(i+54)*.6;
  c.save();c.translate(x,y);c.rotate(i+7*f);c.scale(r,r);
  c.fillStyle='#513830';c.beginPath();c.moveTo(-4,-2);c.lineTo(-1,-5);
  c.lineTo(5,-2);c.lineTo(4,3);c.lineTo(1,5);c.lineTo(-4,2);c.fill();
  streak(c,-3,-2,-1,-4,1.72,'#e1c4a0');streak(c,-1,-4,4,-2,2,'#b28b60');
  streak(c,-3,1,1,-1,1.3,'#897157');c.restore();
 }
}

function sunDust(c,t,front,wind){
 const a=c.globalAlpha;
 c.globalCompositeOperation='lighter';
 if(!front)soft(c,0,-88,81,73,'#ffd57b',.28+.09*Math.sin(t*.12));
 for(let i=front?0:16;i<(front?16:37);i++){
  const f=frac(t/(48+seed(i)*25)+seed(i+9)),theta=i*3.2+f*4;
  const x=(front?27:51)*Math.cos(theta)+wind*f;
  const y=-17-96*f-12*Math.sin(theta);
  const shine=(.5+.5*Math.cos(t*.17+i*3.67))**8;
  c.globalAlpha=a*life(f)*(.49+.51*shine);
  if(shine>.31){
   soft(c,x,y,21,2.1,'#ffd878',shine);
   soft(c,x,y,7,9,'#ffca56',shine);
  }
  streak(c,x,y,x+1.15,y-1,1.26+shine,'#ffeeb1');
 }
}

const residue=[thunder,feathers,forge,undertow,smoulder,rime,shade,rubble,sunDust];
export function afterImpact(c,p,t,front){
 const paint=residue[p.finisherBy],left=p.finisherTicks;
 if(!paint||!(left>0)||p.action==='ko')return;
 const low=p.crouch||p.variant==='low'||(p.action==='hurt'&&p.hitHeight<54&&p.age<3&&!p.freeze);
 const wind=Math.max(-27,Math.min(27,-1.7*((p.vx||0)+(p.push||0))));
 c.save();
 c.lineCap=c.lineJoin='round';
 c.globalAlpha*=clamp(left/35)*(.72+.28*clamp((left-119)/49))*(p.action==='phase'?.33:1);
 c.scale(1,low?.63:p.action==='dash'?.81:1);
 // The near pass is confined to the torso and legs. The far pass
 // silhouettes the shoulders without crossing the top of the player.
 paint(c,t,front,wind,p);
 c.restore();
}
