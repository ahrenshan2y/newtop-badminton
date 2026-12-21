import {styles} from './fight-engine.mjs';

// Local space: Y up, X toward the opponent, Z toward the audience. All pairs
// are camera-side / far-side. Only the renderer translates and mirrors a rig.
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,n)=>[a[0]*n,a[1]*n,a[2]*n];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=a=>Math.hypot(...a);
const unit=a=>mul(a,1/(len(a)||1));
const mix=(a,b,w)=>a+(b-a)*w;
const blend=(a,b,w)=>[mix(a[0],b[0],w),mix(a[1],b[1],w),mix(a[2],b[2],w)];
const sat=n=>Math.min(1,Math.max(0,n));
function ease(x,a,b){
 const w=sat((x-a)/(b-a));
 return w*w*(3-2*w);
}
const pulse=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d));
const point=(pitch,z)=>unit([Math.cos(pitch),Math.sin(pitch),z]);

// Reach limits and a pole vector give two equal-length bones, even during
// fast changes of direction. Keep a little flex at full extension.
function limit(base,target,r){
 const v=sub(target,base),d=len(v);
 return d>r?add(base,mul(v,r/d)):target;
}
function joint(root,end,pole,length){
 const v=sub(end,root),axis=unit(v);
 const bend=unit(sub(pole,mul(axis,dot(pole,axis))));
 return add(blend(root,end,.5),mul(bend,Math.sqrt(Math.max(0,length*length-dot(v,v)*.25))));
}
function layer(q,weight,goals){
 if(weight<=0)return;
 for(const k in goals)q[k]=typeof goals[k]==='number'?mix(q[k],goals[k],weight):blend(q[k],goals[k],weight);
}

// The rest pose is also the starting pose of a strike. Both displays
// use the same balance, with the torso opened slightly for the portrait.
const rhythms=[151,128,64,207,168,192,116,174,223];
function stance(id,t,preview){
 const phase=t*Math.PI*2/rhythms[id]+id*1.76;
 const breath=Math.sin(phase),out=Math.cos(phase-.48),sway=Math.sin(phase*.56+.3);
 // One deliberate gesture per long breath cycle. Joints use different
 // time offsets, so the wrist follows the shoulder on the return stroke.
 const period=[354,277,189,365,301,357,272,415,331][id];
 const u=(t+id*57)%period/period;
 const settle=pulse(u,.25,.41,.5,.75),hand=pulse(u,.29,.45,.52,.78);
 const q={
  x:sway*1.4,h:85+breath*1.34,lean:.1+.018*out,turn:preview?.54:.91,
  twist:(preview?.52:.94)+.049*sway,yaw:(preview?.42:1.26)+.035*sway,
  back:[-30,9,15],lead:[32,9,-14],
  rear:[12,-24,24],front:[37,-4,-12],
  blade:.2,bow:.35,depth:-.22,tip:-.2,
  backToe:-.39,frontToe:-.4,backOut:.74,frontOut:-.04,
  nod:.03+.018*out,tilt:.017*sway,open:0,prayer:0
 };
 switch(id){
  case 0:{
   // Sword held near the hip, testing the blade angle with a slow draw.
   q.twist-=.13;q.turn-=.2;q.x-=5;q.h-=5;q.lean-=.047;
   q.back=[-34,9,13];q.lead=[42,9,-16];
   q.rear=[17+4*hand,-36+out*2+16*hand,22];
   q.front=[32-13*settle,-14+14*settle+breath*2,-9];
   q.blade=-.55+.47*hand+.044*out;q.depth=-.31;
   q.nod+=.086*settle;q.yaw-=.083*settle;
   break;
  }
  case 1:{
   // A narrow profile. Raise the bow, check the line and relax the string.
   q.twist-=.29;q.turn-=.23;q.h+=5;q.lean=.008+.03*out;
   q.back=[-22,9,11];q.lead=[27,9,-12];
   q.rear=[17+6*hand,6-8*hand+breath,16];
   q.front=[37+10*settle,-34+out*2+22*settle,-6];
   q.bow=1.27+.28*hand+.04*sway;q.tip=.12;
   q.yaw+=.13*settle;q.nod+=.07*settle;
   break;
  }
  case 2:{
   // High guard, rolling shoulders and a double bounce on the toes.
   const bob=Math.cos(phase*2+.45),slip=pulse(u,.32,.4,.44,.55);
   q.x=3*sway+2*breath-4*slip;q.h=79+2.25*bob-5*slip;
   q.lean=.255+.047*out+.11*slip;q.twist+=.109*breath;q.turn+=.18;
   q.back=[-28,10+1.35*(1-bob),14];q.backToe=-.55;
   q.lead=[25,9,-14];q.backOut=.44;
   q.rear=[18+out*3,9+1.9*breath,14];q.front=[28+6*sway,8-3*breath,-3];
   q.nod+=.087;q.tilt=.08*breath-.13*slip;
   break;
  }
  case 3:{
   // Crane: carry the weight over the planted heel. One palm guards
   // the sternum as the other traces a slow, outward circle.
   q.x=-9+1.2*sway;q.h=94+breath*.86;q.lean=-.048+.025*out;
   q.back=[-17,9,12];q.lead=[14+3*hand,47+3*breath+4*settle,-9];
   q.frontToe=-1.24;q.frontOut=-.3;
   q.rear=[17,-9+out*1.5,19];
   q.front=[40+6*breath,-3+7*out-5*settle,-12+5*sway];
   q.nod+=.062;q.open=1;q.prayer=1;
   break;
  }
  case 4:{
   // Loose rear fist and an upturned hand, casually lifting a flame.
   q.back=[-21,9,11];q.lead=[29,9,-15];q.h+=4;
   q.x-=5;q.twist+=.19;q.lean=-.11+.018*sway;
   q.rear=[-5-3*sway,-53+3*breath,13+2*settle];
   q.front=[37+out*3-5*hand,-12+3*breath+10*hand,-6];
   q.yaw-=.19*settle;q.nod+=.16*settle;q.tilt+=.08*settle;
   q.open=1;
   break;
  }
  case 5:{
   // Broad horse stance. The near forearm closes across the chest,
   // while the far hand pushes a crystal out over the leading knee.
   q.x=3*breath+4*settle;q.h=71+1.75*out;q.lean=.057+.036*sway;
   q.twist-=.16;q.turn-=.21;
   q.back=[-44,9,12];q.lead=[45,9,-15];q.backOut=1.16;
   q.rear=[18+2*sway,2-6*settle,17];
   q.front=[49-15*hand+3*out,-15+breath*2+11*hand,-7];
   q.nod+=.055+.112*settle;q.tilt-=.045;q.open=1;q.prayer=1;
   break;
  }
  case 6:{
   // Coil low over a bent front knee; the reverse dagger clears the hip.
   q.x=6+3*sway;q.h=59+2*breath+4*settle;q.lean=.59+.05*out-.12*settle;
   q.twist-=.21;q.turn+=.11;q.yaw+=.14;q.nod-=.065;
   q.back=[-48,11,15];q.lead=[39,9,-12];q.backToe=-.86;
   q.rear=[-35+6*out,-39-6*hand,23];
   q.front=[34+4*hand,-30+6*breath+12*hand,-6];
   q.blade=-2.95+.2*sway;q.bow=.9+.15*breath-.52*hand;
   q.depth=.16;q.tip=-.2;
   break;
  }
  case 7:{
   // The hammer hangs forward. Roll it up a little, then let its
   // weight bring the shoulders back down before the next breath.
   q.x-=4;q.h-=7;q.lean=.213+.019*breath-.09*settle;
   q.back=[-38,9,16];q.lead=[35,9,-12];
   q.twist-=.09;q.turn-=.16;
   q.rear=[12,-26+breath+10*settle,20];q.depth=-.09;
   q.blade=-.71+.013*breath+.18*hand;q.nod+=.052;
   break;
  }
  case 8:{
   // A near vertical staff, both grips stacked. A measured turn of
   // the wrists describes an arc with the sun disc.
   q.h+=5;q.x+=2;q.lean=-.045+.015*breath;
   q.back=[-19,9,12];q.lead=[21,9,-14];q.twist+=.24;
   q.rear=[33+3*sway,-41+3*breath,15];
   q.blade=1.48-.24*hand+.048*out;q.depth=-.04;
   q.yaw-=.12*settle;q.nod-=.073*settle;
   break;
  }
 }
 return q;
}
// Move from each resting pose to a mobile guard before kicking, taking
// a step or jumping. The bones are solved after blending the targets.
function ready(q,id,w){
 if(id===3)layer(q,w,{h:84,x:-1,lean:.108,back:[-30,9,15],lead:[32,9,-14],frontToe:-.39});
 if(id===4)layer(q,w,{h:85,lean:.08,rear:[13,-17,20],front:[37,-4,-12]});
 if(id===5)layer(q,w,{h:81,lean:.12,rear:[18,-6,20],front:[44,-17,-8],back:[-31,9,15],lead:[34,9,-14]});
 if(id===6)layer(q,w,{h:73,lean:.33,rear:[-8,-31,21],front:[42,-15,-9],blade:-1.12,bow:.51,back:[-34,9,15],lead:[35,9,-14]});
 if(id===7)layer(q,w,{rear:[20,-29,15],blade:.28});
 layer(q,w,{open:0,prayer:0});
}
function travel(q,p,id,a,air){
 const backwards=(p.dir||1)*(p.vx||0)<0;
 if(p.action==='walk'){
  // Move a planted foot backwards by exactly the simulated floor speed.
  // The other foot swings forward and rolls onto its heel.
  const cycle=a*styles[id].stats.speed/1760,sign=backwards?-1:1;
  const foot=(side)=>{
   const u=(cycle+side*.5)%1,up=u>.5?Math.sin((u-.5)*Math.PI*2):0;
   const x=u<=.5?22-88*u:mix(-22,22,ease(u,.5,1));
   return [(side?14:-14)+sign*x,9+12*up*up,side?-13:14];
  };
  layer(q,ease(a,-.5,4),{back:foot(0),lead:foot(1),h:84+2.6*Math.cos(4*Math.PI*cycle),
   turn:.92+sign*.26*Math.sin(2*Math.PI*cycle),twist:.95-sign*.22*Math.sin(2*Math.PI*cycle),
   lean:backwards?.045:.21});
 }
 if(p.action==='dash'){
  const d=backwards?-1:1;
  layer(q,pulse(a,-1,2,6,10),{x:d*10,h:67,lean:d*.55,turn:1.1,twist:1.22,
   back:[-45,12,16],lead:[45,10,-10],rear:[-22,-27,22],front:[29,-9,-9]});
 }
 if(air>0){
  const descend=ease(-(p.vy||0),-6,13);
  layer(q,air,{back:[-32,49,15],lead:[30,55-descend*34,-12],backToe:-.92,frontToe:-.66,
   h:80,lean:.18-descend*.15,turn:.79,twist:1.13});
 }
}

// Put a short weight transfer before contact, then let the hips recover
// slightly later than the hand. Multi-hit techniques space contacts by 7 ticks.
function strike(q,p,id,a,move,air){
 const {type,start,length,hits=1}=move;
 const last=start+7*(hits-1),index=Math.max(0,Math.min(hits-1,Math.floor((a-start+3.5)/7)));
 const mark=start+index*7;
 const prep=start<7?0:start*.33;
 const load=pulse(a,0,start*.4,start*.42,start);
 const reach=pulse(a,prep,start,last+2,Math.min(length,last+12));
 const snap=pulse(a,index?mark-4:prep,mark,mark+1.35,Math.min(length,mark+9));
 const recover=pulse(a,last,last+3,last+4,Math.min(length,last+13));
 const first=p.chain===2?1:0;
 const follow=hits===1?snap:pulse(a,mark-3.5,mark,mark+.65,mark+3.5);
 const jab=(first+index)%2===0;
 const coil=start<7?.48*load:pulse(a,0,prep,start*.75,start);
 layer(q,coil,{x:-4,h:79,lean:.02,turn:.78,twist:.71,back:[-32,9,13]});
 if(![7,8].includes(id)&&!['armor','grab','meteor','wave'].includes(type))layer(q,reach,{
  x:air?5:13,h:81,lean:.38,turn:1.04,twist:1.28,
  back:blend([-24,11,14],q.back,air),lead:blend([45,9,-14],q.lead,air),backToe:-.61
 });

 if(id===0){
  // Saber: three separate paths for a rising cut, a thrust and a draw cut.
  const up=type==='rise',stab=type==='rush',low=first||up;
  if(type==='bolt')layer(q,load,{lean:-.14,twist:.44,rear:[-8,20,19],blade:1.75});
  layer(q,load,{rear:low?[3,-38,29]:stab?[-9,-22,27]:[1,16,24],
   front:[46,-9,-9],blade:low?-.73:stab?.03:1.33,depth:.11});
  layer(q,reach,{front:[9,-20,-24],turn:1.42,twist:1.95});
  layer(q,snap,{rear:[55,up?1:-8,8],blade:up?.13:stab?0:-.075,depth:-.085});
  layer(q,recover,{rear:low?[40,16,13]:stab?[31,-10,21]:[39,-27,10],
   blade:low?.9:stab?.16:-.64,depth:stab?-.1:-.61,twist:1.48});
 }else if(id===7||id===8){
  // Long weapons: wind up the shaft and roll it through both palms.
  const down=type==='slam',lift=type==='rise',grab=type==='grab';
  layer(q,coil,{rear:lift?[7,-43,18]:[7,10,12],blade:lift?-.36:down?1.95:1.62,depth:-.17});
  layer(q,reach,{x:13,h:down?63:78,lean:down?.68:.39,turn:1.29,twist:1.53,
   back:[-24,11,14],lead:[45,9,-14]});
  layer(q,follow,{rear:[31,down?-22:lift?-5:-14,10],
   blade:down?-.73:lift?.12:grab?1.34:-.14,depth:grab?-.53:-.14});
  layer(q,recover,{blade:lift?1.18:down?-.5:grab?.36:-.23,
   depth:grab?-.85:-.57,rear:[16,down?-27:-14,17]});
 }else if(type==='armor'){
  layer(q,reach,{x:16,h:68,lean:.73,turn:1.57,twist:2.24,rear:[20,-9,16],front:[16,4,-18]});
 }else if(type==='grab'){
  layer(q,reach,{x:15,h:66,lean:.48,turn:1.36,twist:1.5,rear:[53,-19,8],front:[56,-10,-10]});
  layer(q,recover,{rear:[13,-32,23],front:[25,-23,-10],twist:.56,x:-5});
 }else if(type==='meteor'){
  layer(q,load,{rear:[6,31,16],front:[12,23,-23]});
  const lift=pulse(a,3,10,11,16);
  layer(q,lift,{h:92,lean:-.13,twist:.82,rear:[12,56,14],front:[24,55,-16]});
  layer(q,snap,{h:65,lean:.59,rear:[41,-40,14],front:[54,-31,-10]});
 }else if(type==='wave'){
  layer(q,load,{rear:[-11,13,22],front:[29,16,-14]});
  layer(q,reach,{x:10,h:54,lean:.68,twist:1.69,turn:1.17,
   rear:[41,-49,12],front:[29,-31,-16],lead:[48,9,-12]});
 }else if(type==='echo'||type==='blast'||type==='bolt'||type==='fade'){
  const second=type==='echo'?pulse(a,21,27,29,39):0;
  layer(q,load,{rear:[-6,-21,18],front:[15,-24,-10],blade:1.8,bow:.15});
  layer(q,reach,{x:type==='fade'?-10:11,h:76,lean:type==='fade'?-.15:.28,
   twist:1.5,rear:[53,-32,7],front:[57,-23,-9],blade:.04,bow:.05});
  layer(q,second,{x:9,h:79,lean:.28,twist:.8,front:[68,-26,-5],rear:[22,-9,12]});
 }else{
  const knives=id===6;
  layer(q,coil,{rear:[-4,-20,22],front:[26,2,-13],blade:-1.03,bow:.82});
  if(knives)layer(q,reach,{h:73,x:15,lean:.42});
  // The monk drives the hips forward behind the palm. The assassin
  // needs less extension because contact is with the blade, not the wrist.
  if(id===3)layer(q,reach,{x:20,lean:.48,lead:[54,9,-14]});
  if(id===5)layer(q,reach,{h:72,lean:.25,back:[-32,9,16]});
  const hand=jab?{front:[knives?56:73,id===5?1:-12,-4],rear:[15,-4,20],bow:-.04,tip:.12}:
   {rear:[knives?56:70,-12,7],front:[19,2,-17],blade:.02,depth:-.15};
  layer(q,follow,{...hand,twist:jab?.63:2.14,turn:jab?.85:1.48});
 }
}

function archery(q,a,move){
 const release=move.start,double=move.type==='echo';
 const draw=pulse(a,0,release-1,release+3,release+14);
 const redraw=double?pulse(a,release+3,26,29,39):0;
 const hold=double?pulse(a,0,release,29,39):draw;
 const pull=Math.max(draw,redraw);
 const y=move.type==='fan'?-28:double?-34:move.height-132;
 layer(q,hold,{x:-1,h:double?49:78,lean:.04,turn:.75,twist:.37,yaw:1.38,
  lead:[36,9,-13],bow:1.57,tip:0,front:[66,y,-2]});
 layer(q,hold,{rear:[mix(37,1,pull),y,8]});
 const loose=Math.max(pulse(a,release,release+2,release+2,release+7),double?pulse(a,27,29,29,34):0);
 layer(q,loose,{rear:[-12,-11,16],bow:1.43});
}

function kick(q,a,move,air){
 const low=move?.type==='sweep'||move?.type==='slide',second=move?.type==='leap';
 const slide=move?.type==='slide',last=second?16:9;
 const chamber=pulse(a,0,4,last+4,last+12);
 const extend=pulse(a,3,9,11,17);
 const echo=second?pulse(a,9,16,18,28):0;
 const pressure=second?pulse(a,3,9,18,26):extend;
 layer(q,chamber,{x:0,h:84,lean:.09,turn:.85,twist:1.18,front:[32,3,-17],
  rear:[15,0,19],back:blend([-13,9,12],[-33,50,12],air),lead:[30,61,-13],frontToe:-.92});
 const heel=low?[102,slide?18:32,-8]:[110-9*air,100-55*air,-8];
 layer(q,pressure,{h:low?(slide?34:53):80,x:low?14:22,lean:slide?-.72:low?-.36:-.43,
  twist:.75,turn:.41,front:[44,-11,-18],rear:[-11,-38,27],
  back:low?[slide?-45:-22,10,14]:blend([-6,9,14],[-24,45,17],air),
  lead:heel,frontToe:-.12,backOut:.98,blade:.83,bow:1.2});
 if(second){
  q.lead[1]-=pulse(a,9,13,13,17)*21;
  layer(q,echo,{turn:2.08,back:[99,47,9],lead:[-18,39,-11],backToe:-.12,backOut:0,frontToe:-.91});
 }
}

function action(q,p,id,a,air){
 const {action:name}=p;
 const move=styles[id].moves[p.skill]||(name==='punch'?styles[id].basic:name==='special'?styles[id].moves[2]:null);
 if(name==='block'){
  const counter=move?.type==='counter';
  layer(q,ease(a,-.75,3),{x:-7,h:74,lean:.19,turn:1.04,twist:1.34,
   rear:[21,2,12],front:counter?[48,-5,-11]:[29,7,-9],blade:1.52,bow:1.24});
 }else if(name==='hurt'){
  const stun=p.stun>0?Math.max(7,p.age+p.stun):15;
  const weight=pulse(a,-1,2.4,Math.min(5,stun*.55),stun);
  layer(q,weight,{x:-11,h:76,lean:-.41,turn:.89,twist:.61,yaw:.78,
   back:[-40,9,15],rear:[-5,-31,28],front:[52,-29,-12],blade:.28,bow:1.06});
 }else if(name==='ko'){
  layer(q,pulse(a,-1,5,6,16),{x:-9,h:69,lean:-.62,twist:.94,turn:1.08,
   rear:[7,-38,30],front:[42,-26,-19]});
  const down=ease(a,5,19);
  layer(q,down,{x:-4,h:15+3*pulse(a,19,21,21,24),lean:-1.55,
   twist:1.56,turn:1.57,yaw:.18,
   back:[76,9,19],lead:[65,9,-18],backToe:.78,frontToe:.91,backOut:.75,
   rear:[39,-4,34],front:[46,-5,-32],blade:.04,bow:.02,depth:.3,tip:-.38});
 }else if(name==='win'){
  layer(q,ease(a,0,20),{x:0,h:92,lean:-.065,turn:.62,twist:.4,yaw:.43,
   rear:[-7,35,17],front:[31,46,-7],blade:.94,bow:1.14});
 }else if(name==='kick'&&move?.type!=='slam'){
  kick(q,a,move,air);
 }else if(move){
  if(id===1)archery(q,a,move);
  else strike(q,p,id,a,move,air);
 }
}

function solve(q,id){
 const {lean,twist,turn,x}=q;
 const sin=Math.sin(lean),cos=Math.cos(lean);
 const feet=[q.back,q.lead];
 const belt=[-9.5*Math.cos(turn),0,9.5*Math.sin(turn)];
 // Lower the pelvis rather than stretching a planted leg during lunges.
 let h=q.h;
 for(let i=0;i<2;i++){
  const side=i?-1:1,dx=feet[i][0]-x-side*belt[0],dz=feet[i][2]-side*belt[2];
  const lift=Math.sqrt(Math.max(0,87.7**2-dx*dx-dz*dz));
  h=Math.min(h,feet[i][1]+lift);
 }
 const hip=[x,h,0],hips=[add(hip,belt),sub(hip,belt)];
 const ankles=feet.map((f,i)=>limit(hips[i],f,87.7));
 const toes=ankles.map((ankle,i)=>{
  const pitch=i?q.frontToe:q.backToe,out=i?q.frontOut:q.backOut;
  const v=add(ankle,mul([Math.cos(pitch)*Math.cos(out),Math.sin(pitch),Math.cos(pitch)*Math.sin(out)],17));
  v[1]=Math.max(3,v[1]);
  return v;
 });
 const knees=hips.map((root,i)=>{
  const dx=ankles[i][0]-root[0];
  return joint(root,ankles[i],[1,Math.max(0,dx/68),i?-.32:.82],44);
 });
 const spine=[sin,cos,0],shoulder=add(hip,mul(spine,55));
 const axis=[-Math.cos(twist)*cos,Math.cos(twist)*sin,Math.sin(twist)];
 const shoulders=[add(shoulder,mul(axis,20)),sub(shoulder,mul(axis,20))];
 const chest=add(hip,mul(spine,44)),neck=add(hip,mul(spine,64));
 const head=add(neck,mul([Math.sin(lean*.53+.08),Math.cos(lean*.53+.08),0],16));
 const aim=[point(q.blade,q.depth),point(q.bow,q.tip)];
 const hands=[add(shoulder,q.rear),add(shoulder,q.front)];
 if(id===7||id===8){
  // Project the common shaft into the reach of both arms. Preserving the
  // distance between the two grips matters more than exact wrist targets.
  const gap=mul(aim[0],26),second=sub(shoulders[1],gap);
  for(let n=0;n<3;n++)hands[0]=limit(second,limit(shoulders[0],hands[0],63.6),63.6);
  hands[1]=add(hands[0],gap);
  aim[1]=aim[0].slice();
 }else for(let i=0;i<2;i++)hands[i]=limit(shoulders[i],hands[i],63.6);
 const elbows=shoulders.map((root,i)=>{
  const lying=1-ease(root[1],19,55);
  const pole=blend([-.52,-1,i?(id>=7?-.18:-.68):.84],[-.32,.1,i?-1:1],lying);
  return joint(root,hands[i],pole,32);
 });
 return {hip,chest,neck,head,shoulders,elbows,hands,hips,knees,ankles,toes,aim,yaw:q.yaw,nod:q.nod,tilt:q.tilt,open:q.open,prayer:q.prayer};
}

export function skeleton(p,t,preview=false,memory){
 const id=styles[p.style]?p.style:0,age=p.age||0;
 const frozen=p.freeze>0,q=stance(id,frozen?0:(t??age),preview);
 if(frozen){
  layer(q,1,{x:-5,h:80,lean:-.14,twist:1.04,rear:[14,-14,24],front:[34,-15,-24]});
 }else{
  const air=ease(p.y||0,0,50);
  if(p.action!=='idle')ready(q,id,1);
  travel(q,p,id,age,air);
  action(q,p,id,age,air);
 }
 // Only the renderer retains a short history. Snapshots and contact
 // timing remain independent of preview rate, rendering and network delay.
 if(memory){
  const key=p.action+':'+p.skill+':'+(p.freeze>0);
  const gap=(t-memory.tick);
  if(preview||frozen||gap<0||gap>8||!memory.last||memory.preview)memory.from=null;
  else if(memory.key!==key||age<memory.age){
   memory.from=memory.last;
   memory.at=t-gap;
   memory.length=p.action==='idle'?10:p.action==='walk'?5:p.action==='hurt'?1.5:3.5;
  }
  if(memory.from){
   const f=ease(t-memory.at,0,memory.length);
   if(f<1)layer(q,1-f,memory.from);
   else memory.from=null;
  }
  Object.assign(memory,{last:q,key,tick:t,age,preview});
 }
 return solve(q,id);
}
