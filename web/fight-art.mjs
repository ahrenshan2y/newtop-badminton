import {styles} from './fight-engine.mjs';
import {frames} from './fight-frames.mjs';
import {accent,energy,impact,drawAura} from './fight-effects.mjs';

const floor=376;
let stage,loading,classic=false;
try{classic=localStorage.getItem('fight-view')==='classic'}catch{}
export function prepare3D(){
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
 try{localStorage.setItem('fight-view',classic?'classic':'3d')}catch{}
}
const actors=new Map();
const height=[186,183,191,185,186,189,181,187,190];
const ready=[0,5,1,0,1,0,1,0,0];
const guard=[1,6,4,4,4,4,4,4,1];

// The browser only requests the people in the selected match. A match can
// begin on a second device whose opponent hasn't visited its picker.
export function loadActor(id){
 const cached=actors.get(id);
 if(cached)return cached.promise;
 if(typeof Image==='undefined'||!frames[id])return Promise.resolve(null);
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

const idle=(id,t)=>{
 // Let the player settle, then change guard occasionally without flickering.
 const time=(t+id*13)%244;
 return time>169&&time<206?(id===2||id===4?0:id===1?0:1):ready[id];
};

// One complete sprite pose at a time. Both the local and network paths
// key off the actual move's start, hit window and recovery in 60Hz ticks.
export function poseFrame(p,t){
 const {style:id,action,age,skill}=p;
 const rest=ready[id];
 switch(action){
  case 'idle':return idle(id,t);
  case 'win':return age<12?rest:0;
  case 'walk':return [2,1,3,0][Math.floor(age/6)%4];
  case 'jump':return p.vy>12?8:p.vy< -11?10:11;
  case 'dash':return age<2?10:3;
  case 'ko':return age<7||p.y>0?14:15;
  case 'block':return 4;
  case 'hurt':return (age>8&&p.stun<6&&!p.y)?10:14;
 }
 const model=styles[id],move=model.moves[skill]||(action==='punch'?model.basic:null);
 const start=move?.start??9,end=move?.end??13,length=move?.length??29;
 const type=move?.type;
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
  if(type==='wave')return id===5?10:12;
  if(type==='meteor')return 12;
  if(id===0)return 6;
  if(id===6)return 13;
  return id===5?7:13;
 }
 if(action==='kick'){
  if(age<start-4)return type==='sweep'||type==='slide'?10:1;
  if(age<start)return type==='slam'?5:8;
  if(age<=end+1){
   if(type==='sweep'||type==='slide'||type==='slam')return 12;
   if(type==='leap'&&age-start>=5&&age-start<=7)return 11;
   return 9;
  }
  if(age<end+6)return type==='sweep'||type==='slide'||type==='slam'?10:8;
  return rest;
 }
 if(action==='punch'){
  if(age<start)return type==='armor'?10:id===0&&type==='rise'?1:5;
  if(age>end+1)return age<end+6?guard[id]:rest;
  const since=age-start;
  if(type==='armor')return 12;
  if(type==='grab')return 13;
  if(type==='rise')return 7;
  if(type==='counter')return 7;
  if(move.hits>1&&since%7>=5)return 5;
  const high=move.hits>1?Math.floor(since/7)%2:p.chain===2;
  return high?7:6;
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
function transformedSprite(c,sheet,id,x,y,w,h,t){
 if(!buffer){
  const temp=document.createElement('canvas');
  temp.width=temp.height=512;
  buffer=temp.getContext('2d');
 }
 const b=buffer;
 b.clearRect(0,0,w,h);b.save();
 b.drawImage(sheet,x,y,w,h,0,0,w,h);
 b.globalCompositeOperation='source-atop';
 const g=b.createLinearGradient(0,0,w*.35,h);
 g.addColorStop(0,colors[id]);
 g.addColorStop(.42+.28*Math.sin(t*.12),id===4?'#ffe046':'#f1ffff');
 g.addColorStop(1,colors[id]);
 b.globalAlpha=.5;b.fillStyle=g;b.fillRect(0,0,w,h);
 b.globalAlpha=.42;b.fillStyle=colors[id];b.fillRect(0,0,w,h);b.restore();
 c.drawImage(b.canvas,0,0,w,h,x,y,w,h);
}
function sprite(c,p,t,side,face,label,preview=false){
 const id=p.style,entry=actors.get(id);
 c.save();c.translate(p.x,floor-p.y);
 if(!entry?.sheet){
  if(!entry)loadActor(id);
  fallback(c,face,label,entry?.error);c.restore();return;
 }
 const row=frames[id],frame=preview?ready[id]:poseFrame(p,t);
 const [x,y,w,h,footX,footY]=row[frame];
 const stature=height[id],standing=row[0][5]-row[0][1];
 const scale=stature/standing;
 const phase=(t+side*27+id*11)*.064;
 const dir=p.dir||1;
 const lean=p.action==='idle'?Math.sin(phase)*.011:p.action==='walk'?p.vx*dir*.012:0;
 const move=styles[id].moves[p.skill]||(p.action==='punch'?styles[id].basic:null);
 const shift=p.age-(move?.start??9);
 // A short weight transfer brings the hand or shoe to its contact point.
 let drive=0;
 if(p.action==='punch'||p.action==='kick'||p.action==='special'){
  const speed=p.action==='kick'?13:7;
  drive=shift<0?-3:Math.max(0,1-shift/13)*speed;
 }
 c.scale(dir,1);
 if(lean)c.rotate(lean);
 c.translate(drive,0);c.scale(scale,scale);c.translate(-footX,-footY);
 // At full reach the tip of the sword enters the adjoining cell above
 // the other pose's trailing foot. Cut along the clear gap between them.
 if(id===0&&(frame===6||frame===7)){
  c.beginPath();
  const edge=frame===6?[[615,365],[980,365],[980,459],[950,459],[950,623],[615,623]]:
   [[985,317],[1242,317],[1242,621],[956,621],[956,459],[985,459]];
  for(const [a,b] of edge)c.lineTo(a,b);
  c.closePath();c.clip();
 }
 if(p.form>0)transformedSprite(c,entry.sheet,id,x,y,w,h,t);
 else c.drawImage(entry.sheet,x,y,w,h,x,y,w,h);
 c.restore();
 if(!preview)accent(c,p,t,side);
}

export function drawFighters(c,s,faces=[],labels=[],subtick=0){
 c.save();c.lineCap='round';c.lineJoin='round';
 for(const p of s.players)shadow(c,p.x,floor,p.y,p.action==='ko');
 for(const p of s.players)drawAura(c,p,p.x,floor-p.y,s.tick+subtick);
 const lead=['punch','kick','special'].includes(s.players[0].action);
 if(in3D()&&stage.play(c,s,faces,subtick)){
  for(const [side,p] of s.players.entries())accent(c,p,s.tick,side);
 }else{
  for(const side of lead?[1,0]:[0,1])sprite(c,s.players[side],s.tick,side,faces[side],labels[side]);
 }
 for(const p of s.players)drawAura(c,p,p.x,floor-p.y,s.tick+subtick,true);
 for(const ball of s.shots)energy(c,ball);
 for(const e of s.effects)impact(c,e);
 c.restore();
}

export function drawPreview(c,style,face,label,t=0,side=0,active=false,spin=0){
 const p={style,skill:-1,action:'idle',age:t,x:0,y:0,dir:side?-1:1,form:active?180:0};
 c.save();
 const center=style>=7&&in3D()?-11*p.dir:0;
 shadow(c,center,0,0,false);
 drawAura(c,p,center,0,t);
 if(!in3D()||!stage.preview(c,style,face,t,side,p.form,spin)){
  c.save();
  const scale=202/height[style];
  c.scale(scale,scale);c.translate(0,-floor);
  sprite(c,p,t,side,face,label,true);
  c.restore();
 }
 drawAura(c,p,center,0,t,true);
 c.restore();
}
