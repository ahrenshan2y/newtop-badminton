import {afterImpact} from './fight-after.mjs';
import {poseLayers} from './fight-rig.mjs';
import {lightPose} from './fight-light.mjs';
import {pole} from './fight-poles.mjs';
import {longbow} from './fight-bow.mjs';
import {blades} from './fight-steel.mjs';
import {prepareGlass} from './fight-ice.mjs';
import {prepareFire,fireHands} from './fight-fire.mjs';
import {styles,moveFor,poseAge,arenaLeft,arenaRight} from './fight-engine.mjs';
import {frames} from './fight-frames.mjs';
import {accent,energy,impact,drawAura,phasePass,awaken} from './fight-effects.mjs';

const floor=376;
let stage,loading,classic=true;
try{if(typeof window!=='undefined')classic=window.localStorage.getItem('fight-view-v36')!=='3d'}catch{}
export function prepare3D(force=false){
 if(classic&&!force)return Promise.resolve('deferred');
 if(!loading){
  const url=new URL('./fight-scene.mjs',import.meta.url);
  url.search=new URL(import.meta.url).search;
  loading=import(url.href).then(m=>stage=m.studio()).catch(error=>{
   console.warn('3D render unavailable',error);return null;
  });
 }
 return loading;
}
export function in3D(){return !!stage&&!classic}
export function switchGraphics(){
 classic=!classic;
 try{localStorage.setItem('fight-view-v36',classic?'classic':'3d')}catch{}
}
const actors=new Map();
// One row per three fighters, indexed by style. The foot stays planted
// while we switch from the original crouch to the low strike and back.
const lowFrames={
 sweep:[[14,19,527,283,298],[565,18,520,284,298],[1111,21,530,285,302],
  [9,328,523,286,610],[551,327,536,288,611],[1107,327,557,287,610],
  [9,635,536,284,915],[561,638,526,281,915],[1102,639,568,280,915]],
 jab:[[8,22,477,332,350],[511,20,464,335,351],[1008,24,462,333,353],
  [10,375,453,326,697],[530,368,445,333,697],[981,367,491,335,698],
  [11,719,474,339,1054],[532,723,443,334,1053],[982,718,494,339,1053]]
};
const lowSheets=new Map();
function prepareLow(){
 for(const name of Object.keys(lowFrames)){
  if(lowSheets.has(name))continue;
  const image=new Image(),url=new URL('./fight-'+name+'.webp',import.meta.url);
  url.search=new URL(import.meta.url).search;
  lowSheets.set(name,null);
  image.onload=()=>lowSheets.set(name,image);
  image.onerror=()=>lowSheets.delete(name);
  image.src=url.href;
 }
}
// Crown to planted heel in the atlas, after the neck correction. Long
// weapons, trailing cloth and raised hands should not set body scale.
const stature=180;
const standing=[283,286,317,289,296,291,287,296,276];
const alternate=[259,233,311,272,290,274,259,267,257];
const guardPixels=[279,251,311,271,296,276,279,291,254];
const ready=[0,5,1,0,0,0,1,0,0];
export function poseScale(id,frame){
 // Correct foreshortening in the lower guards. Keep a little vertical
 // motion as weight shifts, and leave the jumping and crouching arcs alone.
 if(frame===4)return stature/guardPixels[id];
 if(frame===1)return (frame===ready[id]?stature:174)/alternate[id];
 if(id===1){
  if(frame===5||frame===6||frame===7)return stature/[266,261,268][frame-5];
 }
 return stature/standing[id];
}

// The browser only requests the people in the selected match. A match can
// begin on a second device whose opponent hasn't visited its picker.
export function loadActor(id){
 const cached=actors.get(id);
 if(cached)return cached.promise;
 if(typeof Image==='undefined'||!frames[id])return Promise.resolve(null);
 if(id===4)prepareFire();
 if(id===5)prepareGlass();
 prepareLow();
 const sheet=new Image();
 const entry={sheet:null,promise:null};
 const url=new URL('./fighter-'+id+'.webp',import.meta.url);
 url.search=new URL(import.meta.url).search;
 entry.promise=new Promise(resolve=>{
  sheet.onload=()=>{entry.sheet=sheet;resolve(sheet)};
  let retried=false;
  sheet.onerror=()=>{
   if(!retried){
    retried=true;url.searchParams.set('retry','1');
    sheet.src=url.href;return;
   }
   entry.error=true;resolve(null);
  };
  sheet.src=url.href;
 });
 actors.set(id,entry);
 return entry.promise;
}

// Pose numbers refer to whole, unwarped photos. The player plants a foot
// to load, snaps to the strike on the collision tick and brings the guard
// back up. The clock stops at contact, including between hits of a combo.
// Each style has its own resting beat, weight over the front leg, and
// commitment to the strike. A bow is held drawn for much less time than a
// boxer's high guard. The two photographs are held poses, never morphed.
// [period, guard fraction, second pose, forward angle, sway, wind-up]
const stance=[
 [158,.65,1,.005,.012,1.08],[202,.78,6,.007,.008,.78],
 [110,.57,0,.013,.018,1.28],[167,.56,1,-.002,.013,.94],
 [127,.48,1,.011,.019,1.14],[186,.63,1,-.005,.011,.98],
 [102,.72,0,.017,.021,.84],[193,.69,1,.002,.013,1.36],
 [218,.64,1,-.008,.009,.92]
];
const cycle=(id,t)=>(t+id*34)%stance[id][0]/stance[id][0];
const idle=(id,t)=>{
 const [,hold,other]=stance[id];
 return cycle(id,t)<hold?ready[id]:other;
};
const retract=[1,5,1,0,1,0,1,0,1];
const guard=[1,5,4,4,1,4,4,4,1];

// Wind-up, alternating contacts, and a decisive finish. The engine is
// the clock for both the pose and its impact, including pauses on hit.
const flurries=[
 [5,6,7,6], [6,7,7,7], [5,6,13,6], [5,6,13,7], [5,6,7,13],
 [5,13,7,10], [5,6,7,6], [5,6,13,7], [5,13,6,13]
];
function hitIndex(move,elapsed){
 return clamp(Math.floor(elapsed/(move?.interval||7)),0,(move?.hits||1)-1);
}
function flurryFrame(id,move,age){
 const [load,a,b,last]=flurries[id];
 const {start,interval,hits}=move;
 if(age<start-4)return move.action==='punch'?3:guard[id];
 if(age<start)return load;
 const index=hitIndex(move,age-start);
 const beat=age-start-index*interval;
 if(index===hits-1)return beat<8?last:beat<14?retract[id]:ready[id];
 if(beat<Math.min(7,interval*.46))return index%2?b:a;
 if(beat>interval-4)return load;
 return id===1?5:retract[id];
}

// Forward and backward quarter turns per fighter. Each sequence is an
// approach, wind-up and contact, optionally a reset and second contact.
// The sword travels low while running, then flicks up on the launcher.
const techniques=[
 [[1,10,3,6,7],[4,8,9]],
 [[5,6,12],[5,6,7,6,12]],
 [[3,5,6,5,13],[4,10,8]],
 [[1,5,13],[1,10,12,5,7]],
 [[3,5,13],[1,8,9]],
 [[1,5,13],[1,5,12]],
 [[1,10,12,5,6],[3,8,9,11,9]],
 [[1,5,6],[1,5,12]],
 [[0,5,7,5,13],[0,5,6]]
];
function techniqueFrame(id,skill,move,age){
 const [enter,wind,hit,reset,last]=techniques[id][skill-3];
 const {start,interval,end}=move;
 if(age<start)return age<start-4?enter:wind;
 if(interval&&age<start+interval)return age<start+interval-4?hit:reset;
 if(age<=end+3)return last??hit;
 return age<=end+8?retract[id]:ready[id];
}

const launches=[
 [1,10,6,7,4],[1,5,6,7,5],[4,10,13,6,4],
 [1,10,13,7,0],[1,10,6,13,4],[4,5,10,12,1],
 [0,10,13,7,1],[1,10,13,6,4],[1,5,12,7,4]
];
export function poseFrame(p,t){
 const {style:id,action,skill}=p;
 const age=poseAge(moveFor(p),p.age);
 const rest=ready[id];
 if(p.caught)return p.caught<7?4:14;
 if(p.grip)return p.grip<6?13:p.grip<13?5:p.grip<25?7:p.grip<28?6:10;
 if(id===2&&skill===0&&p.clean)return age<24?10:4;
 if(p.variant==='launcher')return age<22?launches[id][age<3?0:age<7?1:age<10?2:age<16?3:4]:rest;
 if(p.variant==='throw')return age<4?5:age<9?7:age<16?13:rest;
 if(p.variant==='lift'||p.variant==='drive'){
  const m=moveFor(p),dt=age-m.start;
  const key=m.heavy?[6,9,8,9,9,9,6,13,6]:[7,7,13,7,6,7,13,7,13];
  if(dt<0)return dt< -3?10:id===1&&!m.heavy?6:m.action==='kick'?8:5;
  return dt<5?key[id]:dt<9?11:p.y?8:rest;
 }
 switch(action){
  case 'down':return age<3?14:15;
  case 'rise':return age<3?15:age<10?10:4;
  case 'idle':return idle(id,t);
  case 'win':return age<12?rest:0;
  case 'walk':{
   if(p.guard)return 4;
   if(p.vx*p.dir<0)return 1;
   return [2,0,1,3,1,0][Math.floor(age*(styles[id].stats.speed/100)/5)%6];
  }
  case 'recover':return age<5?11:8;
  case 'jump':return p.guard?4:p.vy>12?8:p.vy< -11?10:11;
  case 'phase':return age<1?10:age<8?3:1;
  case 'dash':return age<2?10:3;
  case 'ko':return age<7||p.y>0?14:15;
  case 'block':return 4;
  case 'crouch':return 10;
  case 'hurt':
   if(p.freeze)return ready[id];
   if(p.y)return 14;
   if(p.hitHeight<54)return age<3?10:14;
   return age>7&&p.stun<6?1:14;
 }
 const move=moveFor(p);
 const start=move?.start??9,end=move?.end??13,length=move?.length??29;
 const type=move?.type;
 if(type==='powerPunch'){
  const d=age-start,f=d-move.interval;
  if(d<0)return age<5?10:d< -4?3:5;
  if(!p.clean&&d>5)return 4;
  return d<7?13:d<20?3:f< -6?4:f<0?5:f<9?6:4;
 }
 if(move?.approach)return !p.landed&&age<end?3:age<end+5?13:4;
 if(type==='bowRush')return age<4?3:age<start?5:age<start+5?7:age<start+9?4:age<=end+4?7:5;
 if(type==='bowRise')return age<4?1:age<start?10:age<end+5?7:5;
 if(type==='fireRush'&&age<start-4)return age<5?10:3;
 if(type==='bowStrike')return age<start-2?4:age<start?5:age<end+3?7:age<end+7?5:rest;
 if(id===1&&(type==='arrow'||action==='special')){
  const interval=move.interval||(type==='echo'?end-start:0);
  const release=interval?start+clamp(Math.floor((age-start+interval-3)/interval),0,Math.round((end-start)/interval))*interval:start;
  const dt=age-release;
  return dt< -7?5:dt<0?(p.variant==='low'||type==='echo'&&release>start?12:6):dt<7?7:5;
 }
 if(skill===2&&move?.interval&&flurries[id])return flurryFrame(id,move,age);
 if((skill===3||skill===4)&&move)return techniqueFrame(id,skill,move,age);
 if(p.variant&&type!=='arrow'){
  const high=p.variant==='back',air=p.variant==='air',low=p.variant==='low';
  const foot=action==='kick';
  if(age<start){
   if(low)return 10;
   if(air)return foot?8:11;
   if(high)return age<start-4?4:foot?8:5;
   return age<start-3?3:foot?8:5;
  }
  if(age<=end+1){
   if(low)return foot?12:13;
   if(foot)return !high&&!air&&age<start+2?8:9;
   if(high)return 7;
   if(air)return 6;
   return id===0||id===7?6:13;
  }
  if(air)return age<end+5?11:8;
  if(age<end+6)return low?10:foot?8:retract[id];
  return rest;
 }
 if(action==='special'||type==='arrow'){
  // Twin shots have a second draw/release on tick 27.
  const second=type==='echo'&&age>start+5;
  const delta=age-(second?27:start);
  if(id===1){
   if(delta< -5)return 5;
   if(delta<0)return second?12:6;
   return delta<=6?7:5;
  }
  if(age<start-7)return id===4&&type==='meteor'?5:guard[id];
  if(delta<0)return type==='wave'?10:type==='meteor'||id===8?12:5;
  if(delta>12)return rest;
  if(delta>7)return retract[id];
  if(type==='wave')return id===5?10:12;
  if(type==='meteor')return 12;
  if(id===0)return 6;
  if(id===6)return 13;
  return id===5?7:13;
 }
 if(action==='kick'){
  const low=type==='sweep'||type==='slide'||type==='slam';
  if(age<start-4)return low?10:1;
  if(age<start)return type==='slam'?5:low?10:8;
  if(age<=end+1){
   if(low)return 12;
   if(type==='leap'&&age-start>=5&&age-start<=7)return 11;
   return 9;
  }
  if(age<end+6)return low?10:8;
  if(age<length-5)return retract[id];
  return rest;
 }
 if(action==='punch'){
  if(age<start){
   if(type==='armor')return 10;
   if(type==='rise')return id===0?1:5;
   if(id===0)return type==='rush'?1:4;
   if(id===3)return 1;
   if(start>=6&&age<start*.36)return 1;
   return 5;
  }
  if(age>end+1){
   if(move.flourish&&age<end+9)return [7,5,0,0,0,0,7,6,7][id];
   if(age<=end+4&&type==='rise')return id===0?4:5;
   return age<end+7?retract[id]:rest;
  }
  const since=age-start;
  if(type==='armor')return 12;
  if(type==='grab')return 13;
  if(type==='rise'||type==='counter')return 7;
  if(move.hits>1&&since%7>=5)return 5;
  const follow=move.hits>1?Math.floor(since/7)%2:p.chain===2;
  if(type==='rush'&&id===0)return 6;
  if(follow)return [7,7,13,7,7,13,7,6,7][id];
  return 6;
 }
 return rest;
}
function shadow(c,x,y,air,flat){
 const size=(flat?112:81)-Math.min(32,air*.21);
 c.save();c.translate(x,y+1);c.scale(size,flat?10:7);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,'#080603de');g.addColorStop(.63,'#0c09069f');g.addColorStop(1,'#0c090600');
 c.fillStyle=g;c.globalAlpha=1-Math.min(.74,air/170);c.fillRect(-1,-1,2,2);
 c.restore();
}

function fallback(c,face,label,failed){
 c.save();c.translate(0,-95);
 c.fillStyle='#201f1e';c.beginPath();c.arc(0,0,36,0,2*Math.PI);c.fill();
 if(face){
  c.save();c.clip();c.drawImage(face,-36,-36,72,72);c.restore();
 }
 c.fillStyle='#fff5de';c.font='bold 14px sans-serif';c.textAlign='center';
 c.fillText(failed?'角色加载失败':label||'…',0,55,176);c.restore();
}

// Keep the low-power path readable too. Tint only the sprite pixels so
// the aura never paints a rectangle over the arena or the other player.
const colors=['#786bff','#39dfac','#98acbe','#298eff','#ff4b03','#36beff','#843fca','#c86b2f','#ffb115'];
let buffer;
function transformedSprite(sheet,id,x,y,w,h,t){
 if(!buffer){
  const temp=document.createElement('canvas');
  temp.width=704;temp.height=640;
  buffer=temp.getContext('2d');
 }
 const b=buffer;
 b.clearRect(0,0,w,h);b.save();
 b.drawImage(sheet,x,y,w,h,0,0,w,h);
 const element=id===4||id===5;
 if(element){
  // Subtract a shifted copy of the exact silhouette to get the rim
  // struck by reflected light, keeping eyes and clothing texture intact.
  const gap=Math.max(2,w*.016);
  b.globalCompositeOperation='destination-out';
  b.drawImage(sheet,x,y,w,h,gap,gap,w,h);
  b.globalCompositeOperation='source-in';b.fillStyle=id===4?'#ffac34':'#c3f5ff';
  b.fillRect(0,0,w,h);
  b.globalCompositeOperation='destination-over';b.drawImage(sheet,x,y,w,h,0,0,w,h);
 }
 const g=b.createLinearGradient(0,0,w*.35,h);
 g.addColorStop(0,colors[id]);
 g.addColorStop(.42+.28*Math.sin(t*.12),id===4?'#ffe046':'#f1ffff');
 g.addColorStop(1,colors[id]);
 b.globalCompositeOperation='color';
 b.globalAlpha=id===4?.52:id===5?.63:.88;b.fillStyle=colors[id];b.fillRect(0,0,w,h);
 b.globalCompositeOperation='screen';
 b.globalAlpha=element?.135+.04*Math.sin(t*.27):.22;b.fillStyle=g;b.fillRect(0,0,w,h);
 b.globalCompositeOperation='destination-in';b.globalAlpha=1;
 b.drawImage(sheet,x,y,w,h,0,0,w,h);b.restore();
 return b.canvas;
}
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
function ramp(a,b,t){
 const v=clamp((t-a)/(b-a));
 return v*v*(3-2*v);
}
// Animate the root trajectory, keeping every photograph at its native
// aspect ratio. A held contact uses exactly the same offset on both peers.
function weight(p,t,side,frame,opponent){
 const id=p.style,dir=p.dir||1;
 const beat=(t+side*27+id*11)*[.048,.037,.092,.044,.043,.039,.071,.032,.029][id];
 const a=p.age;
 let drive=0,lift=0,lean=0;
 if(p.caught)return [0,0,0];
 if(p.grip){
  const n=p.grip,lift=ramp(6,18,n),drop=ramp(21,29,n);
  return [6+14*drop,0,.13-.25*lift+.23*drop];
 }
 if(id===2&&p.skill===0&&p.clean)return [18*(1-ramp(18,26,a)),0,0];
 switch(p.action){
  case 'idle':{
   const [,hold,,angle,sway]=stance[id];
   const phase=cycle(id,t);
   // Settle into a low guard, hold it, and breathe out onto the back leg.
   // Rotate about the floor pivot to keep both feet grounded.
   const reach=ramp(hold-.14,hold+.06,phase)*(1-ramp(.86,1,phase));
   const breath=Math.sin(beat)+.26*Math.sin(2*beat+.75);
   lean=angle+sway*(breath*.72+reach-.4);
   drive=Math.cos(beat*.52)*.64;
   break;
  }
  case 'walk':{
   const f=a*styles[id].stats.speed/100;
   const step=Math.sin(f*Math.PI/7.5);
   lift=step*step*(p.guard?1.5:2.4);
   lean=p.guard?-.016+.009*step:.017+.01*step;
   break;
  }
  case 'block':case 'crouch':
   drive=p.guard?-2:0;
   lean=p.guard?-.015:.007*Math.sin(beat);
   break;
  case 'hurt':case 'ko':{
   if(p.freeze)break;
   const force=p.hitHeight<54?.6:1;
   const recoil=p.freeze?.54:1-ramp(1,10,a);
   if(frame!==15){
    drive=-6*force*recoil;
    lean=-.036*force*recoil;
   }
   break;
  }
  case 'dash':lean=.026;break;
  case 'jump':lean=clamp(p.vx*dir*.01,-.05,.05);break;
  case 'kick':case 'punch':case 'special':{
   const move=moveFor(p);
   const start=move?.start??9,end=move?.end??13;
   const count=move?.hits||1;
   const gapTicks=move?.interval||7;
   const index=hitIndex(move,a-start+(move?.interval?3:2));
   const impact=move?.type==='echo'&&!move.interval&&a>=21?27:start+index*gapTicks;
   const punch=p.action==='punch',kick=p.action==='kick';
   const pull=ramp(index?impact-3:0,impact-2,a)*(1-ramp(impact-2,impact,a));
   const load=stance[id][5]*pull;
   const last=index===count-1;
   const release=last?Math.min(end+2,impact+6):impact+2;
   const extend=ramp(impact-2,impact,a)*(1-ramp(release,last?release+8:impact+Math.min(9,gapTicks-2),a));
   const gap=(opponent?.x-p.x)*dir;
   // At clinch distance the striker plants the rear leg farther back.
   const short=opponent&&p.action!=='special'&&gap>0?clamp((105-gap)/46):0;
   const committing=kick?12:p.skill>=0?9:6;
   drive=-5.4*load+(committing-short*15)*extend;
   lean=-.038*load+extend*(punch?.024:.016);
   if(move?.type==='powerPunch'){
    const d=a-start,f=d-gapTicks;
    const rise=ramp(-4,1,d)*(1-ramp(5,13,d));
    const blast=ramp(-4,0,f)*(1-ramp(6,16,f));
    lift+=13*rise;lean+=-.18*rise+.24*blast;
    drive+=15*rise+27*blast-13*ramp(-12,-6,f)*(1-ramp(-5,0,f));
   }
   if(move?.type==='fireRush'){
    const final=impact===start+6*gapTicks;
    drive+=(final?20:11)*extend-8*load;
    lean+=(final?.23:.12)*extend-.12*load;
    lift+=final?7*extend:0;
   }
   if(move?.type==='bowRise'){
    lean+=.22*load-.37*extend;lift+=10*extend;drive+=12*extend;
   }
   if(id===1&&(move?.type==='bowStrike'||move?.type==='bowRush')){
    const swing=move.interval?(index?-.9:1)*extend:ramp(start-4,start+2,a)*(1-ramp(end,end+8,a));
    lean+=swing*(p.variant==='back'?-.42:.32)-.14*load;
    drive+=swing*17;
   }else if(id===1&&(move?.type==='arrow'||move?.action==='special')){
    const tension=ramp(impact-8,impact-3,a)*(1-ramp(impact,impact+2,a));
    lean-=.09*tension;drive-=9*tension;
    drive-=10*ramp(impact,impact+1,a)*(1-ramp(impact+1,impact+5,a));
   }
   if(p.variant==='forward')drive+=5*extend;
   if(p.variant==='back')lean-=.054*extend;
   if(p.variant==='air')lean+=.095*extend;
   if(p.variant==='launcher'){
    const rise=ramp(5,13,a)*(1-ramp(14,22,a));
    lean+=.08*load-(id===5?0:.14)*rise;
    lift+=rise*[4,3,7,3,13,0,9,2,4][id];
    drive+=rise*(id===5?0:8);
   }
   if(move?.type==='meteor')lean-=.047*extend;
   break;
  }
 }
 return [drive,lift,lean];
}

const cameras=new WeakMap();
// Keep the close-up through melee range. Ease out with the fighters,
// retaining at least 85% of their grounded size at the far wall.
export function followPair(players,previous,dt){
 const [a,b]=players,mid=(a.x+b.x)*.5;
 const air=Math.max(a.y,b.y),base=419+19*ramp(5,150,air);
 const blend=previous?1-Math.pow(.84,clamp(dt,0,30)):1;
 const lifted=previous?previous.base+(base-previous.base)*blend:base;
 // Keep headroom on high jumps, then ease back onto the ground.
 const ceiling=(lifted-82)/(192+air);
 const target=1-.15*ramp(230,1010,Math.abs(a.x-b.x));
 const lens=previous?previous.lens+(target-previous.lens)*blend:target;
 const scale=Math.min(ceiling,previous?previous.scale+(1.34*target-previous.scale)*blend:1.34*target);
 const half=480/scale;
 const aim=clamp(mid,arenaLeft-117+half,arenaRight+117-half);
 const x=previous?previous.x+(aim-previous.x)*blend:aim;
 return {x,base:lifted,scale,lens};
}

// Keep both bodies and the first 60 world units around each hand at
// full scale. At long range only the empty stretch between them is
// shortened. Projectiles traverse it at the same simulation ticks.
export function stageX(view,x){
 if(!view.trim)return x;
 return x-clamp((x-view.mid)/(view.distance*.5-60),-1,1)*view.trim;
}
export function composeView(pair,players,moment,screen){
 const [a,b]=players,mid=(a.x+b.x)*.5,distance=Math.abs(a.x-b.x);
 const width=screen?Math.min(960,486*screen.ratio):960;
 let {x,base,scale,lens}=pair;
 let span=width;
 if(screen){
  span=screen.duo?width:clamp((screen.gap??width*.68)+142,width*.8,width);
  if(screen.duo)base=clamp(screen.base??356,302,372);
  scale=Math.min(scale,(screen.duo?1.19:1.28)*lens,(base-105)/(190+Math.max(a.y,b.y)));
  x=mid+(screen.duo?0:clamp(screen.shift||0,-48,48)/scale);
 }
 // Hold the minimum span in screen units. As the lens widens, the
 // gap on screen must keep growing too, even on a narrow phone.
 const limit=Math.min(width/scale-196,Math.max(254/lens,span/scale-196));
 const start=Math.min(340/lens,limit*.68);
 const extra=Math.max(0,distance-start);
 const trim=extra*extra/(2*(extra+limit-start));
 const visible=distance-2*trim;
 const margin=Math.max(0,(width/scale-visible)*.5-98);
 x=clamp(x,mid-margin,mid+margin);
 const view={x,base,scale,lens,mid,distance,trim};
 if(!moment?.zoom)return view;
 const hero=players[moment.side],mix=moment.zoom;
 const focus=moment.both?Math.max(scale,Math.min(1.7,width/(visible+205))):2.58;
 const goal=moment.both?mid:stageX(view,hero.x)+hero.dir*Math.min(212,486*(screen?.ratio||2)*.225)/focus;
 const anchor=moment.both?418:243+(hero.y+116)*focus;
 return {...view,x:x+(goal-x)*mix,base:base+(anchor-base)*mix,scale:scale+(focus-scale)*mix};
}
function frameStage(c,s,time,moment,screen){
 const last=cameras.get(c);
 const prev=last&&time>=last.time&&last.round===s.round?last:null;
 const pair=followPair(s.players,prev,prev?time-prev.time:0);
 pair.time=time;pair.round=s.round;cameras.set(c,pair);
 const camera=composeView(pair,s.players,moment,screen);
 const roof=c.canvas?.parentElement;
 if(roof){
  // Far skyline travels more slowly than the fighters. The full roof
  // photograph is wider than the viewport, with extra overscan on zoom.
  const z=1.012+.175*ramp(.68,1.38,camera.scale)+.22*(moment?.zoom||0);
  // The background is 112.5% wide before scaling, so each side has
  // 5.55% of a layer to spare, even at the widest zoom.
  const panLimit=(z-1)*50+5;
  const x=clamp((480-camera.x)*.03,-panLimit,panLimit);
  const view='translate3d('+x.toFixed(2)+'%,0,0) scale('+z.toFixed(4)+')';
  if(view!==prev?.view)roof.style.setProperty('--roof-view',view);
  pair.view=view;
 }
 c.translate(480,camera.base);
 c.scale(camera.scale,camera.scale);
 c.translate(-camera.x,-floor);
 return camera;
}
function paintPose(c,id,frame,sheet,rect,main,slack){
 const [x,y,w,h]=rect;
 // At full reach the tip of the sword enters the adjoining cell above
 // the other pose's trailing foot. Cut along the clear gap between them.
 if(main&&id===0&&(frame===6||frame===7)){
  c.beginPath();
  const edge=frame===6?[[615,365],[980,365],[980,459],[950,459],[950,623],[615,623]]:
   [[985,317],[1242,317],[1242,621],[956,621],[956,459],[985,459]];
  for(const [a,b] of edge)c.lineTo(a,b);
  c.closePath();c.clip();
 }
 const paint=()=>c.drawImage(sheet,x,y,w,h,x,y,w,h);
 const body=()=>poseLayers(c,id,frame,rect,paint);
 if(!main)paint();
 else if(id===7||id===8)pole(c,sheet,id,frame,rect,body);
 else if(id===1)longbow(c,sheet,id,frame,rect,body,slack);
 else body();
}
function sprite(c,p,t,side,face,label,preview=false,opponent){
 const id=p.style,entry=actors.get(id);
 c.save();c.translate(p.x,floor-p.y);
 if(!entry?.sheet){
  if(!entry)loadActor(id);
  fallback(c,face,label,entry?.error);c.restore();return;
 }
 const row=frames[id],frame=poseFrame(p,t);
 let [x,y,w,h,footX,footY]=row[frame];
 let sheet=entry.sheet;
 let scale=poseScale(id,frame);
 if(!preview&&p.variant==='low'){
  const move=moveFor(p),kick=p.action==='kick';
  const name=kick?'sweep':'jab',photo=lowSheets.get(name);
  if(photo&&move&&move.type!=='arrow'&&p.age>=move.start&&p.age<move.end+2){
   sheet=photo;
   [x,y,w,h,footY]=lowFrames[name][id];
   footX=x+w*(kick?.33:.36);
   scale=Math.min((kick?210:171)/w,stature*(kick?.61:.69)/h);
  }
 }
 const dir=p.dir||1;
 const [drive,lift,lean]=weight(p,t,side,frame,opponent);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(p.caught){
  const n=p.caught,arc=ramp(6,20,n),drop=ramp(21,30,n);
  c.translate(0,-85+drop*29);
  c.rotate(-dir*(arc*1.52-drop*.26));
  c.translate(0,85);
 }
 c.scale(dir,1);
 if(lean)c.rotate(lean);
 c.translate(drive,-lift);c.scale(scale,scale);c.translate(-footX,-footY);
 const main=sheet===entry.sheet,rect=[x,y,w,h];
 let slack=0;
 if(id===1&&frame===6&&main&&!preview){
  const m=moveFor(p);
  if(m&&(m.type==='arrow'||m.action==='special'||m.projectile)){
   const remaining=m.start-p.age;
   const until=remaining<0&&m.interval?remaining+Math.ceil(-remaining/m.interval)*m.interval:remaining;
   slack=clamp(Math.floor(until-3),0,4);
  }
 }
 const lit=lightPose(id,frame,rect,main,ctx=>paintPose(ctx,id,frame,sheet,rect,main,slack),slack);
 const image=p.form>0?transformedSprite(lit.image,id,0,0,lit.w,lit.h,t):lit.image;
 c.drawImage(image,0,0,lit.w,lit.h,lit.x,lit.y,lit.w,lit.h);
 if(main&&(id===0||id===6)){
  const edge=blades(c,id,frame,footY,t,p.form>0);
  if(edge&&!preview&&p.action==='punch'){
   const point=(u,v)=>{
    const x=drive+(u-footX)*scale,y=(v-footY)*scale-lift;
    return [p.x+dir*(x*Math.cos(lean)-y*Math.sin(lean)),floor-p.y+x*Math.sin(lean)+y*Math.cos(lean)];
   };
   p.edge=[...point(edge[0],edge[1]),...point(edge[2],edge[3])];
  }
 }
 if(id===4){
  const move=moveFor(p);
  const elapsed=p.age-(move?.start??0);
  const moment=elapsed-hitIndex(move,elapsed)*(move?.interval||7);
  const force=move&&p.age<=(move.end??move.start)+5?clamp((moment+4)/4)*clamp((6-moment)/5):0;
  fireHands(c,p,t,frame,scale,sheet!==entry.sheet,[x,y,w,h],force);
 }
 c.restore();
 if(!preview)accent(c,p,t,side,true);
}

// Both renderers supply the projected inner blade and tip. Use combat
// age, not render count, so hit stop holds the ribbon on fast screens.
const wakes=[[],[]];
function swordLight(c,p,side,opacity){
 const history=wakes[side],age=p.age,m=moveFor(p);
 if(!p.edge||!m||p.variant==='throw'||age<m.start-5||age>m.end+11||!opacity){
  history.length=0;return;
 }
 const last=history.at(-1);
 if(last&&(last.dir!==p.dir||last.m!==m||age<last.age||age-last.age>6))history.length=0;
 while(history.length&&age-history[0].age>9)history.shift();
 if(!history.length||age-history.at(-1).age>=.45)history.push({age,m,dir:p.dir,e:p.edge});
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
 for(let i=1;i<history.length;i++){
  const [a,b,x,y]=history[i-1].e,[d,e,u,v]=history[i].e;
  if(Math.hypot(x-u,y-v)<.4)continue;
  const k=opacity*(1-(age-history[i].age)/9)**2;
  const g=c.createLinearGradient(d,e,u,v);
  g.addColorStop(0,'#308eff00');g.addColorStop(.63,'#338bff58');
  g.addColorStop(1,p.form?'#ffe79d':'#96eaff');
  c.globalAlpha=k*.64;c.fillStyle=g;
  c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.lineTo(u,v);c.lineTo(d,e);c.fill();
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
  for(const [width,alpha,color] of [[11,.11,'#319aff'],[5,.34,'#57c6ff'],[1.65,.96,'#eaffff']]){
   c.lineWidth=width;c.globalAlpha=k*alpha;c.strokeStyle=color;c.stroke();
  }
 }
 c.restore();
}
export function drawFighters(c,s,faces=[],labels=[],subtick=0,moment=null,screen=null,forms=null){
 c.save();c.lineCap='round';c.lineJoin='round';
 const held=s.hitstop>0;
 if(held)subtick=0;
 const stopAge=held?Math.max(0,...s.effects.filter(e=>e.stop>e.age).map(e=>e.age)):0;
 const time=s.tick-(s.pausedTicks||0)+(moment?0:subtick)-stopAge;
 const camera=frameStage(c,s,s.tick+subtick,moment,screen);
 const slam=s.effects.find(e=>e.kind==='slam');
 if(slam&&slam.age<10&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  c.translate(0,5.4*Math.cos(slam.age*1.93)*(1-slam.age/10)**2);
 }
 // The photograph includes a wide, lunging stance. Adjust its foot pivot
 // near the opponent, without changing collision or projectile positions.
 const [a,b]=s.players;
 const d=Math.abs(a.x-b.x);
 const space=in3D()||a.grip||b.grip||a.action==='down'||b.action==='down'||a.action==='phase'||b.action==='phase'?0:(1-ramp(60,130,d))*(1-ramp(25,92,Math.abs(a.y-b.y)))*19;
 const focus=moment&&!moment.both?moment.side:-1;
 const fade=focus<0?1:1-moment.zoom;
 const players=s.players.map((p,i)=>{
  const sign=(i?b.x-a.x:a.x-b.x)>0?1:-1;
  return {...p,x:stageX(camera,clamp(p.x+sign*space,arenaLeft-7,arenaRight+7)),age:p.age+(moment?0:subtick)};
 });
 for(const p of players){
  shadow(c,p.x,floor,p.y,p.action==='ko'||p.action==='down');
  if(!actors.has(p.style))loadActor(p.style);
 }
 const effects=front=>{
  for(const [side,p] of players.entries()){
   const dim=side!==focus&&fade<1;
   if(dim&&fade<.01)continue;
   if(dim){c.save();c.globalAlpha*=fade}
   drawAura(c,p,p.x,floor-p.y,s.tick+subtick,front);
   const flash=forms?.[side];
   if(flash&&!flash.still)awaken(c,p,flash.age,front);
   if(p.finisherTicks>0){
    c.save();c.translate(p.x,floor-p.y);afterImpact(c,p,s.tick+subtick,front);c.restore();
   }
   if(dim)c.restore();
  }
 };
 effects(false);
 const lead=moment?moment.side===0:['punch','kick','special'].includes(s.players[0].action);
 if(in3D()&&stage.play(c,{players},faces,0,actors,time,camera,focus,fade)){
  for(const [side,p] of players.entries())if(focus<0||side===focus||fade>.55)accent(c,p,time,side);
 }else{
  for(const side of lead?[1,0]:[0,1]){
   const shown=players[side];
   const draw=()=>sprite(c,shown,time,side,faces[side],labels[side],false,players[1-side]);
   c.save();
   if(focus!==side)c.globalAlpha*=fade;
   if(shown.action==='phase')phasePass(c,shown,draw);
   else draw();
   c.restore();
  }
 }
 for(const [side,p] of players.entries())swordLight(c,p,side,focus===side?1:fade);
 effects(true);
 c.save();c.globalAlpha*=fade;
 for(const ball of s.shots)energy(c,camera.trim?{...ball,x:stageX(camera,ball.x)}:ball);
 for(const e of s.effects){
  // Contacts use the victim's foot adjustment. Other particles stay
  // attached to the event's original position as the camera moves.
  const shift=e.kind==='hit'||e.kind==='guard'?players[1-e.side].x-stageX(camera,s.players[1-e.side].x):0;
  const x=stageX(camera,e.x)+shift;
  impact(c,x===e.x?e:{...e,x});
 }
 c.restore();c.restore();
}

export function drawPreview(c,style,face,label,t=0,side=0,active=false,spin=0){
 const p={style,skill:-1,action:'idle',age:t,x:0,y:0,dir:side?-1:1,form:active?180:0};
 c.save();
 const center=style>=7&&in3D()?-11*p.dir:0;
 shadow(c,center,0,0,false);
 drawAura(c,p,center,0,t);
 if(!in3D()||!stage.preview(c,style,face,t,side,p.form,spin)){
  c.save();
  const scale=169/stature; // Leave room for the bow and staff on every card.
  c.scale(scale,scale);c.translate(0,-floor);
  sprite(c,p,t,side,face,label,true);
  c.restore();
 }
 drawAura(c,p,center,0,t,true);
 c.restore();
}
