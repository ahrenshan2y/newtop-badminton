import {styles,moveFor,phaseTicks} from './fight-engine.mjs';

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
   q.twist-=.13;q.turn-=.2;q.x-=5;q.h-=2;q.lean-=.047;
   q.back=[-34,9,13];q.lead=[42,9,-16];
   q.rear=[17+4*hand,-36+out*2+16*hand,22];
   q.front=[32-13*settle,-14+14*settle+breath*2,-9];
   q.blade=-.55+.47*hand+.044*out;q.depth=-.36;
   q.nod+=.086*settle;q.yaw-=.083*settle;
   break;
  }
  case 1:{
   // A narrow profile. Raise the bow, check the line and relax the string.
   q.twist-=.29;q.turn-=.23;q.lean=.008+.03*out;
   q.back=[-22,9,11];q.lead=[27,9,-12];
   q.rear=[17+6*hand,6-8*hand+breath,16];
   q.front=[37+10*settle,-38+out*2+15*settle,-6];
   q.bow=1.27+.28*hand+.04*sway;q.tip=.12;
   q.yaw+=.13*settle;q.nod+=.07*settle;
   break;
  }
  case 2:{
   // High guard, rolling shoulders and a double bounce on the toes.
   const bob=Math.cos(phase*2+.45),slip=pulse(u,.32,.4,.44,.55);
   q.x=3*sway+2*breath-4*slip;q.h=85+2.25*bob-4*slip;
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
   q.x=-9+1.2*sway;q.h=85+breath*.86;q.lean=-.048+.025*out;
   q.back=[-17,9,12];q.lead=[14+3*hand,47+3*breath+4*settle,-9];
   q.frontToe=-1.24;q.frontOut=-.3;
   q.rear=[17,-9+out*1.5,19];
   q.front=[40+6*breath,-3+7*out-5*settle,-12+5*sway];
   q.nod+=.062;q.open=1;q.prayer=1;
   break;
  }
  case 4:{
   // Loose rear fist and an upturned hand, casually lifting a flame.
   q.back=[-21,9,11];q.lead=[29,9,-15];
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
   q.x=3*breath+4*settle;q.h=82+1.75*out;q.lean=.057+.036*sway;
   q.twist-=.16;q.turn-=.21;
   q.back=[-44,9,12];q.lead=[45,9,-15];q.backOut=1.16;
   q.rear=[18+2*sway,2-6*settle,17];
   q.front=[49-15*hand+3*out,-15+breath*2+11*hand,-7];
   q.nod+=.055+.112*settle;q.tilt-=.045;q.open=1;q.prayer=1;
   break;
  }
  case 6:{
   // Coil low over a bent front knee; the reverse dagger clears the hip.
   q.x=5+3*sway;q.h=84+1.65*breath+2*settle;q.lean=.31+.05*out-.1*settle;
   q.twist-=.21;q.turn+=.11;q.yaw+=.14;q.nod-=.065;
   q.back=[-39,11,15];q.lead=[37,9,-12];q.backToe=-.86;
   q.rear=[-35+6*out,-39-6*hand,23];
   q.front=[34+4*hand,-30+6*breath+12*hand,-6];
   q.blade=-2.95+.2*sway;q.bow=.9+.15*breath-.52*hand;
   q.depth=.16;q.tip=-.2;
   break;
  }
  case 7:{
   // The hammer hangs forward. Roll it up a little, then let its
   // weight bring the shoulders back down before the next breath.
   q.x-=4;q.h-=1;q.lean=.213+.019*breath-.09*settle;
   q.back=[-38,9,16];q.lead=[35,9,-12];
   q.twist-=.09;q.turn-=.16;
   q.rear=[-15-5*hand,3+breath+10*settle,19];q.depth=-.09;
   q.blade=-.928+.013*breath+.11*hand;q.nod+=.052;
   break;
  }
  case 8:{
   // A near vertical staff, both grips stacked. A measured turn of
   // the wrists describes an arc with the sun disc.
   q.x+=2;q.lean=-.045+.015*breath;
   q.back=[-19,9,12];q.lead=[21,9,-14];q.twist+=.24;
   q.rear=[27+3*sway,-60+3*breath,15];
   q.blade=1.19-.24*hand+.048*out;q.depth=-.04;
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
 if(id===6)layer(q,w,{h:82,lean:.31,rear:[-8,-31,21],front:[42,-15,-9],blade:-1.12,bow:.51,back:[-34,9,15],lead:[35,9,-14]});
 if(id===7)layer(q,w,{rear:[20,-29,15],blade:.28});
 layer(q,w,{open:0,prayer:0});
}
function travel(q,p,id,a,air){
 const backwards=(p.dir||1)*(p.vx||0)<0;
 if(p.action==='walk'){
  // Keep the sliding component of each planted foot locked to floor speed.
  // The lifting foot trails on the toe, then presents its heel for contact.
  const cycle=a*styles[id].stats.speed/1760,sign=backwards?-1:1;
  const phase=2*Math.PI*cycle,bob=Math.cos(phase*2-.5),swing=Math.sin(phase-.45);
  const foot=side=>{
   const u=(cycle+side*.5)%1,roll=ease(u,.5,1);
   const clear=u>.5?Math.sin(2*Math.PI*(u-.5)):0;
   const x=u<=.5?22-88*u:mix(-22,22,roll);
   const toe=-.38-clear*(backwards?.26:.48)+.22*pulse(u,.78,.9,.93,1);
   const z=side?-13:14;
   return {at:[(side?18:-18)+sign*x,9+clear*(backwards?8:13),z*(1+.25*clear)],toe};
  };
  const b=foot(0),f=foot(1),step=ease(a,-.4,3);
  layer(q,step,{back:b.at,lead:f.at,backToe:b.toe,frontToe:f.toe,
   h:82+2.4*bob,x:sign*(3+1.6*swing),
   turn:.92+sign*.26*Math.cos(phase-.28),twist:1-sign*.23*Math.cos(phase-.7),
   lean:(backwards?.045:id===6?.3:.2)+.025*bob,nod:q.nod-.035*bob,
   rear:add(q.rear,[6*swing,2*Math.sin(phase*2),0]),
   front:add(q.front,[-5*swing,-2*Math.sin(phase*2),0])});
 }
 if(p.action==='dash'){
  const d=backwards?-1:1,launch=pulse(a,-1,2,4,8),land=ease(a,5,9);
  layer(q,pulse(a,-1,1.8,7,11),{x:d*(4+9*launch),h:71-9*launch+5*land,
   lean:d*(.19+.44*launch),turn:1.04,twist:1.29-.42*land,nod:.18,
   back:[-33-14*launch,9+(backwards?4:9)*launch,16],backToe:-.39-.7*launch,
   lead:[37+9*land,9+(backwards?10:6)*launch,-10],
   rear:[-27,-29,22],front:[29,-9,-9],blade:id===6?-1.5:.31});
 }
 if(p.action==='phase'){
  // Turn into the slip, lengthen the trailing leg, then catch the weight.
  // Dash direction remains fixed when the target passes behind the fighter.
  const away=(p.dash||p.vx||p.dir)*p.dir<0;
  const t=a/phaseTicks,slip=pulse(t,-.075,.2,.63,1.08),brake=ease(t,.5,.95);
  const reach=away?[-48,9,16]:[-58,14,13],trail=away?[58,14,-13]:[35,9,-14];
  layer(q,slip,{x:away?-12:14,h:54+8*brake,lean:away?-.54:.94,
   turn:away?1.32:.58,twist:away?1.64:.59,nod:away?.14:-.17,
   back:reach,lead:trail,frontToe:away?-.76:-.38,backToe:away?-.38:-.76,
   rear:away?[27,2,17]:[-32,-32,23],front:away?[43,-4,-15]:[20,0,-13],
   blade:away?.8:id===6?-2.9:.13,bow:1.04});
  layer(q,brake,{x:away?7:-6,h:67,lean:away?.25:-.03,turn:1.12,twist:1.28,
   back:[-39,9,16],lead:[38,9,-13],rear:[13,-17,18],front:[30,0,-14]});
 }
 if(air>0){
  const descend=ease(-(p.vy||0),-6,13),tuck=Math.sin(Math.PI*descend);
  layer(q,air,{back:[-32+17*descend,40+14*tuck,15],
   lead:[36-10*descend,63-descend*40,-12],backToe:-1.18,frontToe:-1+.53*descend,
   h:80,lean:.2-descend*.21,turn:.79+.3*descend,twist:1.22-.38*descend,
   nod:.12+.08*descend,rear:add(q.rear,[-9,9-10*descend,4]),front:add(q.front,[3,10,-4])});
 }
}

// The finishers share their launch times with the simulation. Keep the
// weight on the lead foot between hits, but let the shoulders wind back
// for the next blow. Alternating cuts cross the centre line at contact.
function volley(q,id,a,move,last,hit){
 const {start,interval,length}=move;
 const hold=pulse(a,0,start-5,last+3,length-2);
 const beat=(a-start)/interval;
 const arc=Math.PI*Math.max(-.5,Math.min(beat,move.hits-1));
 const side=Math.cos(arc),swing=Math.sin(arc);
 const finish=pulse(a,last-interval*.5,last,last+3,length-2);
 if(id===0){
  // Reverse the edge at each end of its arc, then drive straight through.
  layer(q,hold,{x:6+9*hit,h:73+5*hit-4*swing,lean:.18+.24*hit,
   twist:1.55+.65*swing+.38*hit,turn:1.14+.3*swing,
   rear:[21+25*hit,-17-26*swing+7*side,18-10*hit],front:[23-11*hit,-11,-19],
   blade:-.87*swing-.14-.14*side,depth:.33*swing-.14});
  layer(q,finish,{x:20,h:70,lean:.56,twist:2.24,turn:1.67,
   rear:[54,-15,6],front:[0,-22,-21],blade:-.06,depth:-.05});
 }else if(id===2||id===3){
  // Boxer's short hook and monk's open palm alternate lead hands.
  const palm=id===3,near=hit*(1+side)*.5,far=hit-near;
  layer(q,hold,{x:2+13*hit,h:76-5*hit,lean:.12+.31*hit,
   twist:1.34+.87*(near-far),turn:1.04+.48*(near-far),
   rear:[14+54*near,3-26*near,16-8*near],front:[19+47*far,-27*far,-14+6*far],
   open:palm?1:0,prayer:palm?1:0});
  layer(q,finish,{x:19,h:68,lean:.52,twist:1.46,turn:1.31,
   rear:[57,-19,11],front:[57,-19,-11]});
 }else if(id===4){
  // Cast from overhead, pulling one hand down as the other gathers heat.
  const near=hit*(1+side)*.5,far=hit-near;
  layer(q,hold,{x:9*hit,h:86-14*hit,lean:-.14+.54*hit,twist:1.36+.55*(near-far),
   rear:[12+34*near,38-70*near,18],front:[19+29*far,40-71*far,-16],
   open:1,prayer:1});
  layer(q,finish,{h:60,lean:.65,x:14,rear:[30,-47,10],front:[51,-40,-17]});
 }else if(id===7){
  // The head of the maul hooks under the victim on the last upswing.
  layer(q,hold,{h:73-6*hit,x:3+12*hit,lean:.2+.32*hit,turn:1.36,
   twist:1.55+.43*swing,rear:[9+20*hit,-19-14*swing,14],
   blade:.76-.54*hit-.49*swing,depth:-.65-.36*hit});
  layer(q,pulse(a,last-interval*.55,last-5,last-4,last),
   {h:58,lean:.62,rear:[18,-29,15],blade:-.38,depth:-.75});
  layer(q,pulse(a,last,last+6,last+9,length-1),
   {h:87,x:1,lean:-.13,twist:1.92,rear:[15,-9,21],blade:1.41,depth:-.4});
 }else if(id===8){
  // Keep the sun disk level and absorb each recoil with both elbows.
  layer(q,hold,{h:79-4*hit,x:-3+12*hit,lean:.05+.28*hit,twist:1.35+.3*hit,
   rear:[7+24*hit,-22-7*hit,13],blade:.31-.37*hit,depth:-.2});
 }
}

// The rear foot starts the drive, followed by the pelvis, shoulders and
// finally the striking hand. Contact and return are pinned to engine ticks.
function strike(q,p,id,a,move,air){
 const {type,start,length,hits=1}=move;
 const interval=move.interval||7,half=interval*.5;
 const last=start+interval*(hits-1),first=p.chain===2?1:0;
 const index=Math.max(0,Math.min(hits-1,Math.floor((a-start+half)/interval)));
 const mark=start+index*interval,jab=(first+index)%2===0;
 const heavy=id===7||type==='armor'||type==='blast';
 const exit=Math.min(length,last+(heavy?19:12));
 const load=pulse(a,-.32,start*.42,start-2.8,start+.2);
 const coil=pulse(a,-.25,start*.38,start*.46,start-.4);
 const reach=pulse(a,Math.max(0,start-4.4),start-.44,last+2,exit);
 const snap=pulse(a,start-(heavy?3.9:2.8),start,last+1.25,Math.min(exit,last+7));
 const follow=hits===1?snap:pulse(a,mark-half,mark,mark+.8,mark+half);
 const recover=pulse(a,last+.45,last+(heavy?4:2.9),last+(heavy?6:3.3),exit);
 const drive=pulse(a,start-4.7,start-1,last+1.6,exit);
 const heel=(1-air)*drive;
 const plant=(1-air)*pulse(a,-.4,start*.5,start*.53,start-.2);
 const plantedX=id===3?54:id===5?50:44;
 layer(q,coil,{x:-8,h:id===6?65:74,lean:.008,turn:.72,twist:.54,tilt:.1,nod:.13});
 const pivot=id===0||id===7||id===8||!!first||type==='armor';
 layer(q,reach,{x:air?5:13,h:81,lean:.38,nod:.11,tilt:.05,twist:1.28});
 // Roll the rear heel without lifting its toes off the ground.
 layer(q,heel,{back:[-28,15,14],backToe:-.78,backOut:pivot?.21:.7,frontToe:-.38});
 layer(q,(1-air)*pulse(a,0,start-.4,last+4,exit),
  {lead:[plantedX,9,-14],frontOut:pivot?-.32:-.1});
 q.lead[1]+=6*plant;
 q.frontToe-=.27*plant;
 layer(q,drive,{turn:pivot?1.52:.6});
 q.h-=4*plant;
 const sink=pulse(a,last+.2,last+2.25,last+2.5,last+6.6);
 q.h-=sink*(heavy?6:3);
 q.nod+=.086*sink;

 if(p.skill===2&&move.interval&&id!==6){
  volley(q,id,a,move,last,follow);
 }else if(id===0){
  // The cut, thrust and rising edge finish on different sides of the body.
  const up=type==='rise',stab=type==='rush',low=first||up;
  layer(q,load,{rear:low?[3,-38,29]:stab?[-9,-22,27]:[1,16,24],
   front:[46,-9,-9],blade:low?-.73:stab?.03:1.55,depth:.11});
  layer(q,reach,{front:[9,-20,-24],twist:2.08});
  layer(q,snap,{rear:[55,up?-13:-8,8],blade:up?.13:stab?0:-.075,depth:-.085});
  layer(q,recover,{rear:low?[40,16,13]:stab?[31,-10,21]:[39,-27,10],
   blade:low?1.06:stab?.16:-.68,depth:stab?-.1:-.61,twist:stab?1.35:2.32});
 }else if(id===7||id===8){
  // Offset shoulders counterbalance the head of the swinging weapon.
  const down=type==='slam',lift=type==='rise',grab=type==='grab';
  layer(q,load,{rear:lift?[7,-43,18]:[7,10,12],blade:lift?-.36:down?1.95:1.62,depth:-.17});
  layer(q,reach,{x:13,h:down?62:78,lean:down?.68:.39,twist:1.53,
   rear:[17,-13,16],blade:id===8?.84:.25});
  layer(q,follow,{rear:[34,down?-22:lift?-10:-14,10],twist:1.68,
   blade:down?-.63:lift?.12:grab?1.34:id===7?-.18:.025,depth:grab?-.53:-.14});
  layer(q,recover,{blade:lift?1.18:down?-.58:grab?.36:-.38,lean:down?.68:.45,
   depth:grab?-.85:-.57,rear:[16,down?-23:-16,17],twist:2.11});
 }else if(type==='armor'){
  layer(q,reach,{x:16,h:68,lean:.73,turn:1.57,twist:2.24,rear:[20,-9,16],front:[16,4,-18]});
  layer(q,recover,{lean:.3,twist:1.37,front:[31,6,-12]});
 }else if(type==='grab'){
  layer(q,reach,{x:15,h:66,lean:.48,turn:1.36,twist:1.5,rear:[53,-19,8],front:[56,-10,-10]});
  layer(q,recover,{rear:[13,-32,23],front:[25,-23,-10],twist:.56,x:-5});
 }else if(type==='wave'){
  layer(q,load,{rear:[-11,13,22],front:[29,16,-14]});
  layer(q,reach,{x:10,h:54,lean:.68,twist:1.69,turn:1.17,
   rear:[41,-49,12],front:[29,-31,-16],lead:[48,9,-12],open:1,prayer:1});
  layer(q,snap,{rear:[43,-57,8],twist:1.9,lean:.78});
 }else if(type==='echo'||type==='blast'||type==='bolt'||type==='fade'){
  const second=type==='echo'?pulse(a,23,27,29,39):0;
  layer(q,load,{rear:[-6,-21,18],front:[15,-24,-10],blade:1.8,bow:.15});
  layer(q,reach,{x:type==='fade'?-10:11,h:76,lean:type==='fade'?-.15:.28,
   twist:1.5,rear:[53,-32,7],front:[57,-23,-9],blade:.04,bow:.05,open:1,prayer:1});
  layer(q,recover,{lean:-.06,rear:[26,-20,12],front:[38,-9,-13],twist:1.74});
  layer(q,second,{x:9,h:79,lean:.28,twist:.8,front:[68,-26,-5],rear:[22,-9,12],open:1});
 }else{
  const knives=id===6,monk=id===3;
  layer(q,load,{rear:jab?[14,6,16]:[-8,-15,28],front:jab?[23,2,-13]:[39,-6,-16],
   blade:-1.98,bow:1.31,twist:jab?1.39:.55});
  if(knives)layer(q,reach,{h:73,x:15,lean:.42});
  if(monk)layer(q,reach,{x:20,lean:.48,open:1,prayer:1});
  if(id===5)layer(q,reach,{h:72,lean:.25});
  // Guard the jaw with the other hand between alternating strikes.
  const height=id===5?-6:knives?(move.interval?-20:-5):jab?-12:-5;
  const hand=jab?{front:[knives?56:75,height,-4],rear:[15,5,20],bow:-.04,tip:.12}:
   {rear:[knives?56:74,height,7],front:[19,2,-17],blade:.02,depth:-.15};
  layer(q,follow,{...hand,twist:jab?.63:2.34,turn:jab?.7:1.68});
  if(knives&&(p.chain===3||hits>1&&index===hits-1)){
   layer(q,follow,{x:17,h:68,lean:.53,turn:1.33,twist:1.64,
    rear:[53,move.interval?-14:-3,9],front:[52,move.interval?-8:-1,-10],
    blade:.28,bow:-.05,depth:-.32,tip:.26});
  }
  layer(q,recover,{lean:monk?.45:.31,twist:jab?.82:1.89,
   rear:jab?[17,3,18]:[39,-12,16],front:jab?[36,-7,-13]:[19,5,-12],
   blade:knives?-.85:.1,bow:knives?-.72:.14});
 }
 if(move.interval&&move.action==='punch'){
  // Push off the rear leg for the opening rush, then gather that foot
  // between blows. Both feet are braced again on each contact frame.
  const lunge=pulse(a,0,start*.39,start*.67,start);
  const gather=a<start||a>=last?0:Math.sin(Math.PI*(a-start)/interval)**2;
  layer(q,lunge,{back:[-46,19,14],backToe:-.96,lean:.49,h:66,x:11});
  layer(q,gather,{back:[-20,20,16],backToe:-.92});
 }
}

function archery(q,a,move,variant){
 const release=move.start,double=move.type==='echo',fan=move.heights;
 const count=double?2:move.hits||1,interval=move.interval||(move.end-release);
 const last=release+(count-1)*interval;
 let pull=0,loose=0,height=move.height??96;
 for(let i=0;i<count;i++){
  const at=release+i*interval;
  pull=Math.max(pull,pulse(a,i?at-interval+4:1,at-1,at+.35,at+5));
  loose=Math.max(loose,pulse(a,at,at+1.6,at+2,at+6));
  if(fan)height=mix(height,fan[i%fan.length],ease(a,at-interval+1,at-1));
 }
 const hold=pulse(a,0,release-2,last+4,last+14);
 const low=variant==='low',flying=variant==='air',retreat=variant==='back',rush=variant==='forward';
 // On the low lane drop the hips and cant the bow clear of the floor.
 const level=fan?(height-96)/62:0;
 const h=fan?74+12*level:low?34:double?49:retreat?85:78;
 const lean=fan?.19-.16*level:low?.73:retreat?-.18:rush?.25:.04;
 const y=(fan?Math.max(69,height):height)-h-55*Math.cos(lean);
 const grip=66-42*Math.sin(lean);
 if(low)layer(q,1-ease(a,release,release+10),{h:34,lean:.73,x:-6,back:[-42,14,16]});
 layer(q,hold,{x:-1,h,lean,turn:.75,twist:.37,yaw:1.38,
  lead:flying?[30,63,-13]:[rush?46:36,9,-13],bow:1.57,tip:Math.min(level,0)*.56,
  front:[grip,y,-2],rear:[grip-mix(22,65,pull),y,8]});
 if(variant)layer(q,hold,{back:flying?[-24,41,12]:[rush?-41:-26,retreat?9:15,12],
  backToe:retreat?-.38:-.78,nod:low?-.15:.07});
 layer(q,loose,{rear:[-13,y+4,16],bow:1.42,lean:fan?lean-.065:-.024,tilt:.05});
}


// Shift weight, chamber, drive the heel, fold the knee and step back in.
// Separating the leg and trunk curves keeps the heel from drifting into range.
function kick(q,id,a,move,air){
 const slide=move?.type==='slide',low=slide||move?.type==='sweep';
 const second=move?.type==='leap',last=second?16:9;
 const chamber=pulse(a,0,4,last+4,last+11);
 const extend=pulse(a,5.7,9,11.1,16.3);
 const pressure=pulse(a,3.8,8,last+2,last+8);
 const load=pulse(a,-.3,2,2.4,6);
 const settle=pulse(a,last+6,last+10,last+11,last+17);
 layer(q,chamber,{x:-5,h:84,lean:.1,turn:1.04,twist:1.19,front:[32,3,-17],
  rear:[15,0,19],back:blend([-20,9,12],[-33,50,12],air),lead:[30,61,-13],frontToe:-1.05,
  blade:id===7?.91:id===6?-1.85:.94,bow:1.21});
 layer(q,load,{x:-8,h:71,lean:.25,front:[39,4,-12],twist:.56});
 const heel=low?[105,slide?24:35,-8]:[110-9*air,100-55*air,-8];
 layer(q,pressure,{h:low?(slide?34:53):80,x:low?14:22,lean:slide?-.72:low?-.36:-.48,
  twist:1.33,turn:.41,front:[44,-11,-18],rear:id===7||id===8?[28,-18,13]:[-11,-38,27],
  back:low?[slide?-45:-22,10,14]:blend([-18,9,14],[-24,45,17],air),
  backOut:1.35,blade:id===6?-1.4:.82,bow:1.2,nod:.18});
 layer(q,extend,{lead:heel,frontToe:low?-.06:-.14,frontOut:0,twist:1.67,
  lean:slide?-.72:low?-.49:-.58});
 if(second){
  const echo=pulse(a,11.7,16,18,24);
  layer(q,echo,{turn:2.08,twist:.64,back:[99,47,9],lead:[-18,39,-11],
   backToe:-.12,backOut:0,frontToe:-.91});
 }
 layer(q,settle,{x:6,h:73,lean:.23,nod:.15,lead:[38,9,-14],frontToe:-.39});
}

function guard(q,p,id,a){
 const low=p.action==='crouch'||p.crouch;
 const covered=p.guard||p.action==='block',counter=id===3&&p.skill===0;
 const sway=Math.sin(a*.107),brace=ease(Math.abs(p.push||0),0,3);
 if(low){
  layer(q,1,{x:-14,h:36+sway,lean:.81,turn:.71,twist:1.18,yaw:1.32,
   rear:[21,1,16],front:[36,-16,-9],blade:.32,bow:id===1?1.38:.79,
   back:[-48,14,18],lead:[27,9,-15],backToe:-.74,frontToe:-.4,
   nod:-.13,tilt:.1});
 }
 if(!covered)return;
 // A walk back retains the stride beneath a raised forearm guard.
 layer(q,1,{x:(low?-17:-7)-4*brace,h:low?q.h:(p.action==='walk'?83+sway:Math.min(q.h,76+sway))-4*brace,
  lean:(low?.79:.19)-.18*brace,twist:1.34+.09*brace,nod:low?-.16:.18,
  rear:[21-5*brace,3,12],front:counter?[48,-5,-11]:[29-7*brace,9,-9],
  blade:1.42,bow:1.24,open:counter?1:0,prayer:counter?1:0});
}

function hurt(q,p,a,air){
 const height=p.hitHeight??100,low=height<=60,high=height>=110;
 const stun=p.stun>0?Math.max(7,p.age+p.stun):15;
 // The silhouette must read on the first frame of hit stop. The feet lag
 // behind the impact and step back under the body after the head recoils.
 const weight=(.8+.2*ease(a,0,2))*(1-ease(a,Math.min(4,stun*.43),stun));
 const stagger=pulse(a,1,4,5,stun);
 layer(q,weight,{x:low?-14:-10,h:low?48:high?79:68,
  lean:low?.43:high?-.54:.46,twist:low?1.59:high?.55:1.97,
  turn:.89,yaw:high?.76:1.09,nod:high?-.2:.29,tilt:high?.22:-.13,
  rear:high?[-14,-21,28]:[17,-33,17],front:high?[47,-31,-12]:[28,-24,-14],
  blade:.44,bow:1.03});
 layer(q,stagger*(1-air),{back:[-45,10,17],lead:low?[39,34,-13]:[17,12,-15],frontToe:-.69});
 layer(q,weight*air,{lean:-.65,back:[-9,43,13],lead:[60,47,-13]});
 q.nod+=.15*stagger;
}

// Directional techniques keep their own weight transfer and attack line.
// Timing comes from moveFor, so impact still lands on the simulation tick.
function directionalKick(q,id,a,move,variant){
 const {start,end,length,height}=move;
 const low=variant==='low',flying=variant==='air',retreat=variant==='back';
 const launch=pulse(a,-.2,start*.55,end,length-2);
 const coil=pulse(a,-.2,start*.48,start*.57,start+.6);
 const fire=pulse(a,start-3.1,start,start+1.6,end+4.4);
 const follow=pulse(a,start+1,start+4,end+2,length-3);
 const long=id===7||id===8;
 // Chamber the knee under the chest. Withdraw the elbows to clear its arc.
 if(low)layer(q,1-ease(a,end,length),{h:34,lean:.73,x:-6,back:[-42,14,16]});
 layer(q,launch,{h:low?31:80,x:low?13:retreat?5:21,turn:.54,twist:1.04,
  lean:low?-.32:retreat?-.49:flying?-.33:.025,frontToe:-1,backOut:1.21,
  lead:[36,low?21:55,-14],back:flying?[-21,52,15]:[low?-35:-16,10,16],
  rear:long?[18,-18,17]:[-5,-23,18],front:[21,4,-18],
  blade:id===6?-1.42:.91,bow:1.14});
 layer(q,coil,{lean:low?.69:.14,x:retreat?-10:0,h:low?31:77,twist:.61,
  lead:[24,low?19:56,-9],rear:[16,-5,18],front:[33,3,-7]});
 if(low){
  // Hook the heel through a low arc from far to near in depth.
  layer(q,fire,{h:32,x:20,lean:-.65,turn:.87,twist:1.84,
   lead:[106,height,-9],frontToe:-.07,frontOut:0,back:[-27,10,16],
   rear:long?[22,-16,13]:[-18,-38,22],front:[41,-5,-19]});
  layer(q,follow,{x:16,h:36,lean:-.4,lead:[82,18,17],frontToe:-.14,twist:2.17});
 }else if(flying){
  layer(q,fire,{h:78,x:22,lean:-.66,twist:1.61,turn:.35,
   back:[-13,55,18],backToe:-1.22,lead:[104,height,-8],frontToe:-.29,
   rear:long?[19,-11,15]:[-18,-32,23],front:[33,-6,-16],tilt:.1});
  layer(q,follow,{h:77,lean:-.17,twist:1.16,lead:[49,34,-13],back:[-25,46,16]});
 }else if(retreat){
  layer(q,fire,{x:15,h:86,lean:-.68,twist:.73,turn:.38,
   back:[-18,9,16],lead:[91,height,-8],frontToe:.13,frontOut:.05,
   rear:long?[17,-24,18]:[-19,-35,17],front:[39,4,-15]});
  layer(q,follow,{x:-8,lean:-.31,lead:[43,42,-10],twist:.67});
 }else{
  // Drive the knee first, unfolding the shin only in the follow-through.
  layer(q,fire,{x:28,h:87,lean:-.11,turn:.46,twist:1.72,
   lead:[55,height-34,-8],frontToe:-1.19,back:[-16,15,12],backToe:-.85,
   rear:[21,6,17],front:[14,-14,-13],nod:.17});
  layer(q,follow,{h:78,x:19,lean:-.33,twist:1.44,
   lead:[93,height-17,-14],frontToe:-.2,frontOut:0});
 }
}

function directionalPunch(q,id,a,move,variant){
 const {start,end,length,height}=move;
 const low=variant==='low',flying=variant==='air',retreat=variant==='back';
 const zone=pulse(a,0,start-1,start+2,Math.min(length,end+8));
 const hit=pulse(a,start-2.7,start,start+1.3,Math.min(length,end+4.4));
 const heavy=id===7||id===8,blade=id===0||id===6;
 const turns=heavy?1.64:blade||!retreat?2.16:.62;
 const h=low?34:flying?66:retreat?83:73;
 const lean=low?.73:flying?.8:retreat?.19:.51;
 const x=low?1:flying?12:retreat?11:19;
 const y=height-h-55*Math.cos(lean);
 if(low){
  layer(q,1-ease(a,end,length),{h:39,lean:.72,x:-9,twist:1.04,
   lead:[34,9,-14],back:[-42,14,16],backToe:-.79,nod:-.13});
 }else if(retreat){
  layer(q,pulse(a,-.2,start*.55,start*.67,start),{x:-15,h:77,lean:-.29,
   twist:1.42,lead:[23,14,-13],back:[-34,9,16],rear:[7,7,18],front:[19,5,-12]});
 }
 layer(q,zone,{x,h,lean,turn:retreat?.73:1.52,nod:flying?.25:low?-.19:.1,
  twist:turns,tilt:retreat?-.08:.12,
  lead:flying?[23,55,-14]:[retreat?25:low?40:54,9,-14],
  back:flying?[-42,49,16]:[retreat?-26:low?-47:-32,retreat?9:15,15],
  backToe:retreat?-.38:-.78});
 if(heavy){
  const pitch=flying?-.33:low?-.095:retreat?.13:-.05;
   layer(q,hit,{rear:[33,y-(id===7?128:103)*Math.sin(pitch),10],blade:pitch,depth:-.14});
 }else if(blade){
  const pitch=flying?-.5:low?-.18:retreat?.19:-.07;
   layer(q,hit,{rear:[(id===0?49:57)+(retreat?14:0),y-(id===0?94:39)*Math.sin(pitch),8],
   front:[16,-5,-16],blade:pitch,depth:-.12,bow:.59});
 }else{
  layer(q,hit,retreat?{front:[76,y,-6],rear:[16,4,15]}:
   {rear:[74,flying?y-8:y,8],front:[20,flying?-13:4,-15]});
 }
}

function action(q,p,id,a,air){
 const {action:name}=p;
 const variant=p.skill===-1?p.variant:'';
 const move=moveFor(p.style===id?p:{...p,style:id});
 if(name==='block'||name==='crouch'||(name==='walk'||name==='dash')&&p.guard){
  guard(q,p,id,a);
 }else if(name==='hurt'){
  hurt(q,p,a,air);
 }else if(name==='ko'){
  layer(q,pulse(a,-1,5,6,16),{x:-9,h:69,lean:-.62,twist:.94,turn:1.08,
   rear:[7,-38,30],front:[42,-26,-19]});
  const down=ease(a,5,19);
  layer(q,down,{x:-4,h:15+3*pulse(a,19,21,21,24),lean:-1.55,
   twist:1.56,turn:1.57,yaw:.18,
   back:[76,9,19],lead:[65,9,-18],backToe:.78,frontToe:.91,backOut:.75,
   rear:[39,-4,34],front:[46,-5,-32],blade:id===7?.078:.04,bow:.02,depth:.3,tip:-.38});
 }else if(name==='win'){
  layer(q,ease(a,0,20),{x:0,h:92,lean:-.065,turn:.62,twist:.4,yaw:.43,
   rear:[-7,35,17],front:[31,46,-7],blade:.94,bow:1.14});
 }else if(name==='kick'&&move?.type!=='slam'){
  if(variant&&move)directionalKick(q,id,a,move,variant);
  else kick(q,id,a,move,air);
 }else if(move&&(name==='punch'||name==='special')){
  if(id===1)archery(q,a,move,variant);
  else{
   strike(q,p,id,a,move,air);
   if(variant)directionalPunch(q,id,a,move,variant);
  }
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
 // Brace long weapons above the floor during low attacks. Raise the
 // intended grip before solving the elbows so the hands never detach.
 if(id===0)hands[0][1]=Math.max(hands[0][1],2-94*aim[0][1]);
 if(id===1)hands[1][1]=Math.max(hands[1][1],2+67*Math.abs(aim[1][1]));
 if(id===6)for(let i=0;i<2;i++)hands[i][1]=Math.max(hands[i][1],2-39*aim[i][1]);
 if(id===8)hands[0][1]=Math.max(hands[0][1],4+50*aim[0][1]);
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
 // Impact frames use the simulation clock, which pauses during hit stop.
 // Breathing in the lobby and idle gestures still run on presentation time.
 const frozen=p.freeze>0,clock=preview||p.action==='idle'?(t??age):age;
 const q=stance(id,frozen?0:clock,preview);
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
  const key=p.action+':'+p.skill+':'+(p.variant||'')+':'+(p.freeze>0)+':'+!!p.guard;
  const gap=(t-memory.tick);
  if(preview||frozen||p.action==='hurt'||gap<0||gap>8||!memory.last||memory.preview)memory.from=null;
  else if(memory.key!==key||age<memory.age){
   memory.from=memory.last;
   memory.at=t-gap;
   memory.length=p.action==='idle'?10:p.action==='walk'?5:p.action==='crouch'?3:(p.action==='punch'||p.action==='phase')?2:3.5;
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
