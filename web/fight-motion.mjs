import {styles,moveFor,poseAge,phaseTicks} from './fight-engine.mjs';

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
  x:sway*1.4,h:81+breath*1.34,lean:.1+.018*out,turn:preview?.54:.91,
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
   q.twist-=.13+.14*settle;q.turn-=.2;q.x-=5-5*settle;q.lean+=.072*settle;
   q.back=[-40,9,13];q.lead=[44,9,-16];
   q.rear=[16+5*hand,-33+out*2+12*hand,22];
   q.front=[40-8*settle,-8+11*settle+breath*2,-9];
   q.blade=-.49+.44*hand+.044*out;q.depth=-.36;
   q.nod+=.086*settle;q.yaw-=.083*settle;
   break;
  }
  case 1:{
   // A narrow profile. Raise the bow, check the line and relax the string.
   q.twist-=.29;q.turn-=.23;q.lean=.076+.03*out+.06*settle;
   q.back=[-29,9,11];q.lead=[32,9,-12];
   q.rear=[18+5*hand,3-7*hand+breath,16];
   q.front=[43+10*settle,-30+out*2+15*settle,-6];
   q.bow=1.27+.28*hand+.04*sway;q.tip=.12;
   q.yaw+=.13*settle;q.nod+=.07*settle;
   break;
  }
  case 2:{
   // High guard, rolling shoulders and a double bounce on the toes.
   const bob=Math.cos(phase*2+.45),slip=pulse(u,.32,.4,.44,.55);
   q.x=3*sway+2*breath-4*slip;q.h=82+2*bob-3*slip;
   q.lean=.235+.047*out+.11*slip;q.twist+=.14*breath;q.turn+=.18;
   q.back=[-33,10+1.35*(1-bob),14];q.backToe=-.55;
   q.lead=[30,9,-14];q.backOut=.44;
   q.rear=[15+out*2,9+1.9*breath,14];q.front=[36+4*sway+4*hand,6-3*breath,-3];
   q.nod+=.087;q.tilt=.08*breath-.13*slip;
   break;
  }
  case 3:{
   // Crane: carry the weight over the planted heel. One palm guards
   // the sternum as the other traces a slow, outward circle.
   q.x=-9+1.2*sway;q.h=81+breath*1.34;q.lean=-.048+.025*out;
   q.back=[-17,9,12];q.lead=[14+3*hand,47+3*breath+4*settle,-9];
   q.frontToe=-1.24;q.frontOut=-.3;
   q.rear=[17,-9+out*1.5,19];
   q.front=[40+6*breath,-3+7*out-5*settle,-12+5*sway];
   q.nod+=.062;q.open=1;q.prayer=1;
   break;
  }
  case 4:{
   // Loose rear fist and an upturned hand, casually lifting a flame.
   q.back=[-34,9,11];q.lead=[36,9,-15];
   q.x-=6-6*settle;q.twist+=.06-.18*settle;q.lean=-.04+.018*sway+.17*settle;
   q.rear=[-1+14*hand,-35+3*breath+21*hand,19+2*settle];
   q.front=[42+out*3-5*hand,-12+3*breath+10*hand,-6];
   q.yaw-=.19*settle;q.nod+=.16*settle;q.tilt+=.08*settle;
   q.open=1;
   break;
  }
  case 5:{
   // Broad horse stance. The near forearm closes across the chest,
   // while the far hand pushes a crystal out over the leading knee.
   q.x=3*breath+4*settle;q.h=79+1.75*out;q.lean=.094+.036*sway;
   q.twist-=.16;q.turn-=.21;
   q.back=[-44,9,12];q.lead=[45,9,-15];q.backOut=1.16;
   q.rear=[18+2*sway,2-6*settle,17];
   q.front=[49-15*hand+3*out,-15+breath*2+11*hand,-7];
   q.nod+=.055+.112*settle;q.tilt-=.045;q.open=1;q.prayer=1;
   break;
  }
  case 6:{
   // Coil low over a bent front knee; the reverse dagger clears the hip.
   q.x=5+3*sway;q.h=82+1.65*breath+2*settle;q.lean=.31+.05*out-.1*settle;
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
   q.x-=4;q.lean=.183+.019*breath-.09*settle;
   q.back=[-38,9,16];q.lead=[35,9,-12];
   q.twist-=.09;q.turn-=.16;
   q.rear=[-5-8*hand,4+breath+10*settle,19];q.depth=-.09;
   q.blade=-.895+.013*breath+.16*hand;q.nod+=.052;
   break;
  }
  case 8:{
   // A near vertical staff, both grips stacked. A measured turn of
   // the wrists describes an arc with the sun disc.
   q.x+=2+3*settle;q.lean=.028+.015*breath;
   q.back=[-27,9,12];q.lead=[32,9,-14];q.twist+=.04;
   q.rear=[29+3*sway,-49+3*breath,15];
   q.blade=1.19-.24*hand+.048*out;q.depth=-.04;
   q.yaw-=.12*settle;q.nod-=.073*settle;
   break;
  }
 }
 // Shift over planted feet, then probe with the lead hand. The fist
 // arrives after the shoulder and draws back before the weight settles.
 // Keep two-handed weapon spacing under the control of the grip solver.
 if(id!==3){
  const load=(1-Math.cos(phase))*.5;
  const probe=(1-Math.cos(phase-.58))*.5;
  const amount=[.72,.75,1,.6,1,.96,.81,.55,.72][id];
  q.x+=amount*4*(load-.5);
  q.h-=amount*1.65*load;
  q.twist-=.13*load*amount;
  q.turn-=.05*probe;
  if(id<7){
   q.front[0]+=amount*(9*probe-3);
   q.front[1]+=amount*2.7*Math.sin(phase-.58);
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
   h:80+2.4*bob,x:sign*(3+1.6*swing),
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
 }else if(move.type==='powerPunch'){
  const d=a-start,f=a-last;
  layer(q,pulse(a,0,4,start-5,start),{h:58,lean:.82,x:15,back:[-55,19,14],lead:[38,9,-16],
   turn:.66,twist:.54,rear:[-28,-17,26],front:[45,0,-13]});
  layer(q,pulse(d,-5,0,4,13),{h:84,lean:.06,x:14,turn:1.75,twist:2.33,
   rear:[53,8+27*ease(d,0,5),10],front:[16,-16,-18],nod:-.24});
  layer(q,pulse(d,6,13,22,32),{h:73,lean:.32,front:[31,5,-12],rear:[-5,-10,21],nod:-.34,twist:1.14});
  layer(q,pulse(f,-15,-7,-4,0),{h:62,x:-10,lean:-.13,twist:.22,turn:.54,
   rear:[-28,-16,16],front:[47,1,-17],lead:[45,10,-16]});
  layer(q,pulse(f,-4,0,6,18),{x:24,h:69,lean:.58,turn:1.82,twist:2.47,
   rear:[68,-15,6],front:[-8,-21,-21],lead:[55,10,-16],back:[-46,14,12]});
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
  const near=hit*(1+side)*.5,far=hit-near;
  layer(q,hold,{x:17*hit-4,h:73+5*hit,lean:.19+.29*hit,turn:1.24+.54*(near-far),
   twist:1.2+1.04*(near-far),rear:[5+63*near,-4-17*near,24-17*near],
   front:[13+55*far,-4-20*far,-20+12*far],open:0,prayer:0});
  layer(q,pulse(a,0,4,start-5,start),{h:63,lean:.61,rear:[-31,-24,24],front:[25,8,-14],back:[-51,13,14]});
  layer(q,pulse(a,last-10,last-5,last-4,last),{x:-9,h:59,lean:-.15,twist:.31,rear:[-31,-33,24]});
  layer(q,finish,{h:76,lean:.53,x:23,twist:2.45,turn:1.79,lead:[56,9,-14],
   rear:[66,-12,6],front:[-16,-21,-21]});
 }else if(id===5){
  // Drive the ice along the floor: one palm, both palms, then a low slam.
  const second=hit*(1-side)*.5;
  layer(q,hold,{x:3+10*hit,h:77-13*hit,lean:.16+.32*hit,
   twist:1.04+.36*hit,turn:1.17,open:1,prayer:1,
   rear:[4+48*second,-7-25*second,20-10*second],
   front:[19+39*hit,-11-21*hit,-14+4*hit]});
  layer(q,finish,{x:14,h:44,lean:.89,twist:1.19,turn:1.08,
   rear:[-18,-16,26],front:[10,-62,-10],nod:.17});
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
 }else if(id===0&&move.interval){
  // Cut low, collect under the opponent's guard, then turn the edge
  // upward. The blade point crosses a different line on each contact.
  layer(q,load,{rear:[0,14,24],front:[41,-5,-9],blade:1.04});
  layer(q,reach,{h:62,lean:.53,twist:1.24,turn:1.04,rear:[9,-38,22],
   front:[23,0,-12],blade:-.47,depth:-.32});
  layer(q,follow,index===0?
   {h:62,lean:.56,twist:2.11,turn:1.62,rear:[48,-18,9],blade:-.23,depth:-.12}:
   {h:77,lean:.27,twist:1.78,turn:1.38,rear:[49,-34,11],blade:.15,depth:-.13});
  layer(q,recover,{h:83,x:8,lean:-.06,twist:1.25,rear:[34,17,18],blade:1.08,depth:-.36});
 }else if(id===0){
  // The cut, thrust and rising edge finish on different sides of the body.
  const up=type==='rise',stab=type==='rush',low=first||up;
  layer(q,load,{rear:low?[3,-38,29]:stab?[-9,-22,27]:[1,16,24],
   front:[46,-9,-9],blade:low?-.73:stab?.03:1.55,depth:.11});
  layer(q,reach,{front:[9,-20,-24],twist:2.08});
  layer(q,snap,{rear:[55,up?-13:-8,8],blade:up?.13:stab?0:-.075,depth:-.085});
  layer(q,recover,{rear:low?[40,16,13]:stab?[31,-10,21]:[39,-27,10],
   blade:low?1.06:stab?.16:-.68,depth:stab?-.1:-.61,twist:stab?1.35:2.32});
 }else if(id===8&&move.heights){
  // The sun disc tips from above the head to below the belt. The
  // second hand remains 26 units up the shaft during the transition.
  layer(q,load,{rear:[-5,4,19],blade:1.31});
  layer(q,reach,{h:74,lean:.26,twist:1.03,rear:[7,-31,17],blade:.76,depth:-.34});
  const high=move.heights[index]>100;
  layer(q,follow,{h:high?78:72,lean:high?.26:.42,twist:1.59,turn:1.37,
   rear:[28,high?-20:-24,12],blade:high?.48:-.33,depth:-.09});
 }else if(id===8&&type==='fade'){
  layer(q,load,{x:-12,lean:-.29,back:[-48,18,14],rear:[-12,-19,23],blade:1.52});
  layer(q,reach,{x:-9,h:75,lean:-.14,twist:1.58,turn:1.42,
   back:[-39,9,13],lead:[28,9,-14],rear:[26,-31,11],blade:-.08,depth:-.05});
 }else if(id===7&&type==='wave'){
  layer(q,load,{h:83,lean:-.13,rear:[4,8,17],blade:1.59});
  layer(q,reach,{x:11,h:59,lean:.67,twist:1.61,turn:1.52,
   rear:[26,-15,14],blade:-.48,depth:-.12});
  layer(q,recover,{lean:.58,rear:[14,-18,11],blade:-.21});
 }else if(id===7||id===8){
  // Offset shoulders counterbalance the head of the swinging weapon.
  const down=type==='slam',lift=type==='rise',grab=type==='grab';
  layer(q,load,{rear:lift?[7,-43,18]:[7,10,12],blade:lift?-.36:down?1.95:1.62,depth:-.17});
  layer(q,reach,{x:13,h:down?62:78,lean:down?.68:.39,twist:1.53,
   rear:[17,-13,16],blade:id===8?.84:.25});
  layer(q,follow,{rear:[34,down?-22:lift?-10:-14,10],twist:1.68,
   blade:down?-.63:lift?.12:grab?1.34:type==='crush'?-.246:id===7?-.18:.025,depth:grab?-.53:-.14});
  layer(q,recover,{blade:lift?1.18:down?-.58:grab?.36:-.38,lean:down?.68:.45,
   depth:grab?-.85:-.57,rear:[16,down?-23:-16,17],twist:2.11});
 }else if(type==='armor'||id===4&&p.skill===3){
  layer(q,reach,{x:16,h:type==='armor'?68:73,lean:.73,turn:1.57,twist:2.24,rear:[20,-9,16],front:[16,4,-18]});
  layer(q,recover,{lean:.3,twist:1.37,front:[31,6,-12]});
 }else if(type==='grab'){
  layer(q,reach,{x:15,h:66,lean:.48,turn:1.36,twist:1.5,rear:[53,-27,8],front:[56,-10,-10]});
  layer(q,recover,{rear:[13,-32,23],front:[25,-23,-10],twist:.56,x:-5});
 }else if(type==='wave'&&move.interval){
  layer(q,load,{rear:[-11,13,22],front:[29,16,-14]});
  layer(q,reach,{x:9,h:58,lean:.46,twist:1.15,turn:1.04,
   rear:[5,-18,24],front:[18,-11,-16],open:1,prayer:1});
  layer(q,follow,{h:54,lean:.68,twist:jab?.63:2.09,turn:jab?.78:1.78,
   rear:jab?[0,-13,23]:[30,-55,13],front:jab?[31,-55,-10]:[20,-6,-17]});
 }else if(type==='wave'){
  layer(q,load,{rear:[-11,13,22],front:[29,16,-14]});
  layer(q,reach,{x:10,h:54,lean:.68,twist:1.69,turn:1.17,
   rear:[41,-49,12],front:[29,-31,-16],lead:[48,9,-12],open:1,prayer:1});
  layer(q,snap,{rear:[43,-57,8],twist:1.9,lean:.78});
  if(id===5&&p.skill===4)layer(q,snap,{h:43,lean:.82,rear:[26,-57,15]});
 }else if(type==='echo'||type==='blast'||type==='bolt'||type==='fade'){
  const second=type==='echo'?pulse(a,23,27,29,39):0;
  layer(q,load,{rear:[-6,-21,18],front:[15,-24,-10],blade:1.8,bow:.15});
  layer(q,reach,{x:type==='fade'?-10:11,h:76,lean:type==='fade'?-.15:.28,
   twist:1.5,rear:[53,-32,7],front:[57,-23,-9],blade:.04,bow:.05,open:1,prayer:1});
  layer(q,recover,{lean:-.06,rear:[26,-20,12],front:[38,-9,-13],twist:1.74});
  layer(q,second,{x:9,h:79,lean:.28,twist:.8,front:[68,-26,-5],rear:[22,-9,12],open:1});
 }else if(id===6&&type==='slide'){
  // The entire head slips under the high attack lane, including the
  // recovery between the two stabs. Alternate the blade in front.
  layer(q,pulse(a,0,4,last+1,exit),{x:14,h:37,lean:.84,turn:.89,twist:1.27,
   lead:[49,9,-13],back:[-41,13,14],nod:-.16,rear:[-8,-23,18],
   front:[18,-7,-13],blade:-2.95,bow:.96});
  layer(q,follow,jab?
   {twist:.61,front:[55,-17,-8],bow:-.02,tip:.1}:
   {twist:2.3,rear:[55,-17,8],front:[16,-27,-12],bow:-.61,blade:-.02,depth:-.1});
 }else{
  const knives=id===6,monk=id===3;
  layer(q,load,{rear:jab?[14,6,16]:[-8,-15,28],front:jab?[23,2,-13]:[39,-6,-16],
   blade:-1.98,bow:1.31,twist:jab?1.39:.55});
  if(knives)layer(q,reach,{h:73,x:15,lean:.42});
  if(monk)layer(q,reach,{x:20,lean:.48,open:1,prayer:1});
  if(id===5)layer(q,reach,{h:72,lean:.25,open:p.skill===3?1:0});
  // Guard the jaw with the other hand between alternating strikes.
  const height=id===5?(p.skill===3?-29:-6):knives?(move.interval?-20:-5):move.interval?-14:jab?-12:-5;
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
  if(type!=='slide')layer(q,lunge,{back:[-46,19,14],backToe:-.96,lean:.49,h:66,x:11});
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
  pull=Math.max(pull,pulse(a,i?at-interval+3:0,at-3,at+.12,at+3));
  loose=Math.max(loose,pulse(a,at,at+1.6,at+2,at+6));
  if(fan)height=mix(height,fan[i%fan.length],ease(a,at-interval+1,at-1));
 }
 const hold=pulse(a,0,release-3,last+4,last+14);
 const low=variant==='low'||!fan&&height<=40,flying=variant==='air';
 const retreat=variant==='back'||move.type==='fade',rush=variant==='forward';
 // On the low lane drop the hips and cant the bow clear of the floor.
 const level=fan?(height-96)/62:0;
 const drop=fan&&retreat?ease(80-height,0,27):0;
 const h=fan?74+12*level-10*drop:low?34:double?49:retreat?85:78;
 const lean=fan?.19-.16*level:low?.73:retreat?-.18:rush?.25:.04;
 const y=(fan&&!retreat?Math.max(69,height):height)-h-55*Math.cos(lean);
 const grip=66-42*Math.sin(lean);
 if(low)layer(q,hold,{h:34,lean:.73,x:-6,back:[-42,14,16]});
 if(move.type==='fade')layer(q,pulse(a,0,5,8,release),
  {back:[-45,17,14],backToe:-.86,lead:[23,9,-16]});
 layer(q,hold,{x:retreat?-9:-1,h,lean,turn:.75,twist:.37,yaw:1.38,
  lead:flying?[30,63,-13]:[rush?46:36,9,-13],bow:1.57,tip:low?-2.36:Math.min(level,0)*.56-1.18*drop,
  front:[grip,y,-2],rear:[grip-mix(14,79,pull),y,8]});
 if(variant)layer(q,hold,{back:flying?[-24,41,12]:[rush?-41:-26,retreat?9:15,12],
  backToe:retreat?-.38:-.78,nod:low?-.15:.07});
 layer(q,loose,{rear:[-13,y+4,16],bow:1.42,lean:fan?lean-.065:-.024,tilt:.05});
}


// Shift weight, chamber, drive the heel, fold the knee and step back in.
// Separating the leg and trunk curves keeps the heel from drifting into range.
function kick(q,id,a,move,air){
 const slide=move?.type==='slide',low=slide||move?.type==='sweep';
 const start=move?.start??9,second=move?.type==='leap',last=second?start+(move.interval||7):start;
 const chamber=pulse(a,0,4,last+4,last+11);
 const extend=pulse(a,start-3.3,start,start+2.1,start+7.3);
 const pressure=pulse(a,start-5.2,start-1,last+2,last+8);
 const load=pulse(a,-.3,2,2.4,6);
 const settle=pulse(a,last+6,last+10,last+11,last+17);
 layer(q,chamber,{x:-5,h:84,lean:.1,turn:1.04,twist:1.19,front:[32,3,-17],
  rear:[15,0,19],back:blend([-20,9,12],[-33,50,12],air),lead:[30,61,-13],frontToe:-1.05,
  blade:id===7?.91:id===6?-1.85:.94,bow:1.21});
 layer(q,load,{x:-8,h:71,lean:.25,front:[39,4,-12],twist:.56});
 const heel=low?[105,slide?24:35,-8]:[110-9*air,move?.type==='rise'?move.height:100-55*air,-8];
 layer(q,pressure,{h:low?(slide?34:53):80,x:low?14:22,lean:slide?-.72:low?-.36:-.48,
  twist:1.33,turn:.41,front:[44,-11,-18],rear:id===7||id===8?[28,-18,13]:[-11,-38,27],
  back:low?[slide?-45:-22,10,14]:blend([-18,9,14],[-24,45,17],air),
  backOut:1.35,blade:id===6?-1.4:.82,bow:1.2,nod:.18});
 layer(q,extend,{lead:heel,frontToe:low?-.06:-.14,frontOut:0,twist:1.67,
  lean:slide?-.72:low?-.49:-.58});
 if(second){
  const echo=pulse(a,last-4.3,last,last+2,last+8);
  layer(q,echo,{turn:2.08,twist:.64,back:[99,47,9],lead:[-18,39,-11],
   backToe:-.12,backOut:0,frontToe:-.91});
 }
 if(move?.type==='armor'){
  // Keep the shin folded underneath the driving knee.
  layer(q,extend,{h:86,x:20,lean:-.12,turn:.74,twist:1.93,lead:[44,59,-13],
   frontToe:-1.19,rear:[16,4,19],front:[20,-7,-13]});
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
 layer(q,1,{x:(low?-17:-7)-4*brace,h:low?q.h:(p.action==='walk'?80+sway:Math.min(q.h,76+sway))-4*brace,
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
  if(id===0)layer(q,launch,{blade:2.69,depth:.14});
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
   layer(q,hit,{rear:[(id===0?49:57)+(retreat?14:0),y-(id===0?121:39)*Math.sin(pitch),8],
   front:[16,-5,-16],blade:pitch,depth:-.12,bow:.59});
 }else{
  layer(q,hit,retreat?{front:[76,y,-6],rear:[16,4,15]}:
   {rear:[74,flying?y-8:y,8],front:[20,flying?-13:4,-15]});
 }
}

// Wind-up → contact → follow-through. The blade passes from below the
// hips to above the shoulder. The pillar caster plants both feet instead.
function launchPose(q,id,a,m){
 const t=m.start;
 const coil=pulse(a,-1,4,5,t),thrust=pulse(a,4,t,t+1,19),finish=pulse(a,t,t+4,t+6,25);
 const low=[53,64,55,49,47,45,43,50,62][id];
 layer(q,coil,{x:-10,h:low,lean:.48,turn:.49,twist:.54,back:[-37,9,16],lead:[39,9,-16],
  rear:[10,-42,17],front:[37,-17,-17],blade:id===7?-.3:-.7,bow:-.55});
 layer(q,thrust,{x:15,h:78,turn:1.55,twist:1.9,lean:.2,back:[-41,15,12],lead:[42,9,-15],
  rear:[53,-18,8],front:[15,-8,-18],depth:-.09,nod:-.2});
 const sweep=ease(a,t-3,t+5);
 switch(id){
  case 0:
   layer(q,thrust,{rear:[50,-34+40*sweep,8],blade:-.65+1.64*sweep});
   layer(q,finish,{x:11,h:86,lean:-.22,rear:[38,12,10],blade:1.08,front:[19,-26,-18]});break;
  case 1:
   layer(q,thrust,{front:[56,-8,-10],rear:[27,-22,13],twist:.64,bow:.64});
   layer(q,finish,{front:[49,24,-14],rear:[5,3,12],lean:-.35,bow:1.18});break;
  case 2:
   layer(q,thrust,{lean:.32,front:[19,5,-12],rear:[58,-4,9],tilt:.31});
   layer(q,finish,{rear:[31,48,8],twist:2.55,lean:-.18,front:[18,1,-17]});break;
  case 3:
   layer(q,thrust,{h:56,lean:.58,rear:[65,-19,8],front:[62,-22,-9],open:1,prayer:1});
   layer(q,finish,{h:83,lean:-.12,rear:[56,15,8],front:[52,17,-8],open:1});break;
  case 4:
   layer(q,thrust,{x:22,h:81,twist:2.32,rear:[68,-9,6],front:[14,-19,-18]});
   layer(q,finish,{x:24,h:90,lean:-.27,rear:[39,42,8],lead:[36,46,-12],front:[11,-19,-14]});break;
  case 5:
   layer(q,thrust,{x:6,h:42,lean:.88,rear:[32,-66,10],front:[46,-41,-13],open:1,back:[-48,9,12]});
   layer(q,finish,{h:53,lean:.63,rear:[51,-39,8],front:[33,3,-15],open:1});break;
  case 6:
   layer(q,thrust,{h:64,lean:.35,front:[54,-9,-9],rear:[47,-6,9],blade:.32,bow:.55});
   layer(q,finish,{front:[34,17,-32],rear:[22,24,34],twist:1.5,blade:1.2,bow:1.04});break;
  case 7:
   layer(q,thrust,{h:59,lean:.53,rear:[32,-22,9],blade:-.27+.54*sweep,twist:1.64});
   layer(q,finish,{h:83,lean:-.42,rear:[25,12,10],blade:.96,depth:-.22});break;
  case 8:
   layer(q,thrust,{x:2,h:71,lean:.13,rear:[31,-40,14],blade:-.11,front:[54,-10,-14],open:1});
   layer(q,finish,{rear:[25,6,9],blade:1.13,front:[45,16,-14],lean:-.18});break;
 }
}
// Distinct contact silhouettes: rising sword, drawn bow, short hook,
// open palm, uppercut, frost palm, crossing knives, hammer and staff.
function pursuit(q,id,a,m){
 const t=m.start,heavy=m.heavy;
 const load=pulse(a,-1,t*.52,t*.56,t+.3),drive=pulse(a,0,t-1,t+2,m.length-3);
 const snap=pulse(a,t-3,t,t+1.3,t+7);
 layer(q,load,{h:62,lean:-.28,turn:.54,twist:.5,rear:[-17,21,17],front:[23,6,-14],blade:heavy?1.8:-.93});
 layer(q,drive,{h:78,lean:.18,back:[-39,32,14],lead:[32,44,-14],turn:1.55,twist:2.08,nod:-.18});
 if(m.projectile){archery(q,a,m,'air');return}
 if(m.action==='kick'){
  directionalKick(q,id,a,m,'air');
  layer(q,snap,{lean:[0,-.55,-.13,-.39,-.62,-.25][id],twist:id===4?2.45:1.27,
   lead:id===2?[64,39,-6]:[93,34,-13],back:[-36,id===3?41:22,16],frontToe:id===5?-.01:-.64});
  return;
 }
 const contact=[
  {rear:[46,heavy?-11:-29,9],blade:heavy?-.05:.22,depth:-.07},
  {},{rear:[53,2,6],front:[15,9,-14],lean:.14},
  {rear:[72,-18,8],front:[35,-22,-12],open:1,prayer:1,lean:.46},
  {rear:[51,6,8],front:[9,-14,-13],tilt:.27,lean:-.1},
  {front:[71,-28,-8],rear:[34,-17,16],twist:.73,open:1},
  {lean:heavy?.57:.28,front:[55,-13,-10],rear:[52,-24,8],blade:heavy?.33:-.13,bow:heavy?-.35:.23},
  {rear:[29,heavy?5:-37,12],lean:heavy?.57:.04,blade:heavy?-.13:.13,depth:-.1},
  {rear:[32,heavy?-12:-31,8],twist:1.49,blade:heavy?-.04:.18,depth:-.1}
 ];
 layer(q,snap,contact[id]);
}
function action(q,p,id,a,air){
 const {action:name}=p;
 const variant=p.skill===-1?p.variant:'';
 const move=moveFor(p.style===id?p:{...p,style:id});
 a=poseAge(move,a);
 if(p.caught){
  const n=p.caught,lift=ease(n,5,20),drop=ease(n,21,30);
  layer(q,1,{x:0,h:74+12*lift-65*drop,lean:.18-2*lift+.29*drop,turn:1.55,
   twist:1.22+.53*lift,yaw:.55,back:[-23+82*lift,9+107*lift-83*drop,15],
   lead:[28+38*lift,11+55*lift-55*drop,-14],rear:[34,-31,17],front:[16,16,-24],
   blade:.45,bow:.02,tip:-.38});
 }else if(p.grip){
  const n=p.grip,lift=ease(n,5,18),drop=ease(n,21,30);
  layer(q,1,{h:54+31*lift-43*drop,lean:.54-.8*lift+1.33*drop,turn:.61+1.45*lift,
   twist:.62+1.76*lift-1.42*drop,back:[-31,10,13],lead:[39,9,-14],open:1,
   rear:[27+27*lift-18*drop,-9+44*lift-78*drop,15],
   front:[29+22*lift-8*drop,7+34*lift-80*drop,-14]});
 }else if(move?.elbow&&p.clean){
  layer(q,1-ease(a,20,29),{h:43,lean:1.04,twist:.88,turn:1.73,
   rear:[25,-44,17],front:[38,-38,-15],lead:[41,9,-12],back:[-33,11,14]});
 }else if(name==='recover'){
  layer(q,1-ease(a,5,10),{lean:.67,h:58,lead:[35,53,-12],back:[-21,35,16],rear:[22,-9,16],front:[16,3,-13]});
 }else if(name==='jump'&&p.guard){
  layer(q,1,{rear:[25,7,9],front:[31,5,-12],lean:-.22,lead:[38,49,-12]});
 }else if(move?.type==='launcher'){
  launchPose(q,id,a,move);
 }else if(move?.type==='pursuit'){
  pursuit(q,id,a,move);
 }else if(variant==='throw'){
  layer(q,pulse(a,-1,4,6,12),{lean:.69,h:55,rear:[61,-6,9],front:[56,-15,-9],open:1});
  layer(q,pulse(a,5,10,14,30),{turn:2.44,twist:2.8,h:68,lean:-.57,rear:[-32,31,9],front:[-25,33,-11]});
 }else if(name==='block'||name==='crouch'||(name==='walk'||name==='dash')&&p.guard){
  guard(q,p,id,a);
 }else if(name==='hurt'){
  hurt(q,p,a,air);
  if(p.flight)layer(q,.86,{lean:p.flight.wall?-1.03:-.63,lead:[43,48,-10],back:[4,32,10],rear:[-29,3,14]});
 }else if(name==='ko'||name==='down'||name==='rise'){
  if(name==='down')a=12+a*2;
  if(name==='rise')a=20-1.6*a;
  layer(q,pulse(a,-1,5,6,16),{x:-9,h:69,lean:-.62,twist:.94,turn:1.08,
   rear:[7,-38,30],front:[42,-26,-19]});
  const down=ease(a,5,19);
  layer(q,down,{x:-4,h:15+3*pulse(a,19,21,21,24),lean:-1.55,
   twist:1.56,turn:1.57,yaw:.18,
   back:[76,9,19],lead:[65,9,-18],backToe:.78,frontToe:.91,backOut:.75,
   rear:[39,-4,34],front:[46,-5,-32],blade:id===7?.078:.04,bow:.02,depth:.3,tip:-.38});
  if(name==='rise')layer(q,pulse(p.age,1,7,9,14),{h:38,lean:.64,lead:[41,9,-14],back:[-24,9,15],front:[32,-65,-18],rear:[12,-11,16]});
 }else if(name==='win'){
  layer(q,ease(a,0,20),{x:0,h:92,lean:-.065,turn:.62,twist:.4,yaw:.43,
   rear:[-7,35,17],front:[31,46,-7],blade:.94,bow:1.14});
 }else if(name==='kick'&&move?.type!=='slam'){
  if(move&&(variant||move.type==='retreat'))directionalKick(q,id,a,move,variant||'back');
  else kick(q,id,a,move,air);
 }else if(move&&(name==='punch'||name==='special')){
  if(move.type==='bowRise'){
   layer(q,pulse(a,0,5,6,10),{x:-5,h:45,lean:.56,twist:1.83,front:[31,-58,-13],bow:-.31});
   layer(q,pulse(a,6,10,14,30),{x:14,h:86,lean:-.16,turn:.54,twist:.48,front:[56,10,-10],rear:[-29,-22,19],bow:1.1});
  }else if(move.type==='bowRush'){
   const beat=a-move.start;
   layer(q,pulse(beat,-7,-3,13,26),{h:68,lean:.4,back:[-49,13,15],front:[15,-32,-21],bow:1.86});
   layer(q,pulse(beat,-3,0,2,6),{x:14,twist:.37,front:[61,-23,-7],rear:[-14,4,18],bow:.47});
   layer(q,pulse(beat,6,10,12,24),{x:12,twist:1.94,turn:1.76,front:[54,-9,16],rear:[8,2,31],bow:2.68});
  }else if(move.type==='bowStrike'){
   const low=variant==='low',up=variant==='back',airborne=variant==='air';
   const f=a-move.start;
   layer(q,pulse(f,-9,-3,-2,1),{turn:1.55,twist:1.84,front:[6,6,-29],rear:[-32,15,12],bow:up?-.33:2.4});
   layer(q,pulse(f,-3,0,3,14),{x:12,h:low?40:76,lean:up?-.16:low?.68:.38,
    turn:.7,twist:.24,lead:airborne?[38,48,-12]:[49,10,-16],
    front:[56,low?-36:up?2:airborne?-49:-17,-8],rear:[-15,-22,27],bow:low?.18:up?.88:airborne?-.54:.39});
  }else if(id===1)archery(q,a,move,variant);
  else{
   strike(q,p,id,a,move,air);
   if(variant)directionalPunch(q,id,a,move,variant);
  }
 }
 if(move?.flourish&&a>move.end){
  const sweep=pulse(a,move.end,move.end+5,move.end+7,move.length-move.flourish);
  if(id===0)layer(q,sweep,{h:83,lean:-.13,turn:1.55,twist:2.33,rear:[28,18,19],blade:1.01,depth:-.32});
  if(id===6)layer(q,sweep,{lean:.32,front:[31,9,-38],rear:[18,-22,35],blade:-1.3,bow:.96});
  if(id===7)layer(q,sweep,{h:69,lean:.36,twist:2.25,rear:[18,-26,20],blade:-.38,depth:-.78});
  if(id===8)layer(q,sweep,{h:82,twist:1.01,front:[34,2,-11],rear:[4,-4,23],blade:1.49,depth:.11});
  if(id===1)layer(q,sweep,{lean:-.19,front:[53,-9,-11],rear:[-22,9,23],bow:.18});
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
  // The ankle and toe sockets both sit nine units above the sole. Only
  // tip the boot once the heel lifts, keeping its length constant.
  const pitch=Math.max(i?q.frontToe:q.backToe,-Math.asin(sat((ankle[1]-9)/17)));
  const out=i?q.frontOut:q.backOut;
  return add(ankle,mul([Math.cos(pitch)*Math.cos(out),Math.sin(pitch),Math.cos(pitch)*Math.sin(out)],17));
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
 if(id===0)hands[0][1]=Math.max(hands[0][1],2-121*aim[0][1]);
 if(id===1)hands[1][1]=Math.max(hands[1][1],2+82*Math.abs(aim[1][1]));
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
  if(id===1&&p.closeBow&&(p.action==='idle'||p.action==='walk'))
   layer(q,.92,{h:71,lean:.19,front:[36,-25,-18],rear:[10,-12,14],bow:.47,twist:1.23});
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
