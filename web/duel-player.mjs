// Midpoint of the shoes is the origin. +X is the player's racket side.
const kits=[
 {shirt:'#188aff',light:'#68e4ff',dark:'#064cb6',trim:'#91f7ff'},
 {shirt:'#ff6324',light:'#ffbb5a',dark:'#b72d10',trim:'#fff1ab'}
];
const WHITE='#f5fbff',INK='#091728';
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(v,max));
const lerp=(a,b,t)=>a+(b-a)*t;
function ease(u){const t=clamp(u);return t*t*(3-2*t);}
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const turn=([x,y],a,dx,dy)=>[
 x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a)
];
const paths=new Map();
function shape(c,d,fill,edge,width=.6){
 let path=paths.get(d);
 if(!path){path=new Path2D(d);paths.set(d,path);}
 if(fill){c.fillStyle=fill;c.fill(path);}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(path);}
}
function oval(c,x,y,rx,ry,fill,edge,width=.6){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
 if(fill){c.fillStyle=fill;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}
function line(c,a,b,width,color){
 c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
}
function local(c,x,y,a=0){c.save();c.translate(x,y);if(a)c.rotate(a);}
function ramp(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v);
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
 return g;
}
// Continuous round strokes keep the silhouette connected when joints fold.
// A thin reflected edge keeps the dark limbs visible against the arena.
function limb(c,a,b,width){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
 local(c,...a,Math.atan2(b[1]-a[1],b[0]-a[0]));
 const r=width*.5;
 line(c,[0,0],[len,0],width+1.25,'#d7f0ff52');
 line(c,[0,0],[len,0],width,ramp(c,0,-r,0,r,'#203049','#0b1524','#050913','#020811'));
 c.restore();
}
function cuff(c,a,b,t,color,length=5,width=9){
 const [x,y]=mix(a,b,t);
 local(c,x,y,Math.atan2(b[1]-a[1],b[0]-a[0]));
 c.fillStyle=ramp(c,0,-width/2,0,width/2,color,WHITE,color);
 c.fillRect(-length/2,-width/2,length,width);
 c.restore();
}
function shoe(c,k,back,lift){
 if(back&&lift>.45){
  shape(c,'M-4 5 C-9 -4 -6 -15 1 -16 C9 -17 8 -6 5 4 Q3 8 -4 5Z',WHITE,INK);
  shape(c,'M-3 4 L-5 -3 L-5 -10 Q-2 -18 4 -14 Q8 -10 4 3Z',ramp(c,-5,0,5,0,'#2c4056','#687887',INK));
  shape(c,'M-4 -5 L4 -8 M-1 -12 L3 -13 M-3 0 L3 -2',null,k.trim,1.35);
  return;
 }
 c.scale(back?.76:.85,1);
 shape(c,'M-6 5 L-6 -4 Q-4 -6 1 -4 L5 -5 Q6 -2 12 -1 Q16 0 15 3 Q12 6 4 6Z',
  ramp(c,-5,-3,10,5,'#99aec4',WHITE,'#abc3dc',WHITE),INK);
 shape(c,'M-6 2 L3 4 L15 1 L15 4 Q11 7 -6 6Z',WHITE);
 shape(c,'M-5 5 L3 6 L13 5',null,k.dark,1);
 shape(c,back?'M-6 -3 L-2 -2 L4 -4 L7 -1 L-3 2 L-5 2Z':'M-6 -3 L-2 -4 L1 0 L10 -1 L1 3 L-5 1Z',k.shirt);
 shape(c,'M-4 0 L3 -1 M3 -3 L6 -2 M5 -4 L8 -2',null,k.trim,.75);
}
function leg(c,k,m,dir){
 const {hip,phase,vx,vz,pace,air,lunge,reach,back}=m;
 const step=dir*Math.sin(phase),drive=Math.max(0,dir*Math.cos(phase));
 const lift=lerp(pace*drive,dir===reach?.41:1,air);
 const lead=dir===reach?1:0;
 const joint=hip;
 const foot=[dir*(23-pace*9+lunge*(lead?34:4)+air*6)+step*vx*19,
  -6-lift*23+step*vz*11-dir*(back?1:-1)*2.3-air*4];
 const knee=mix(joint,foot,.48);
 knee[0]+=dir*(9+8*lunge*lead+4*lift)+vx*9*drive;
 knee[1]+=back?2*lift:-5*lift;
 limb(c,joint,knee,9.3);
 limb(c,knee,foot,8.5);
 cuff(c,knee,foot,.72,k.shirt,6,9.3);
 cuff(c,knee,foot,.86,k.trim,1.8,9.1);
 local(c,...foot,dir*((back?-.21:.12)-.26*lift+.15*lunge));c.scale(dir,1);
 shoe(c,k,back,lift);c.restore();
}
function body(c,k,hip,collar){
 limb(c,hip,collar,12.5);
 const d=Math.hypot(collar[0]-hip[0],collar[1]-hip[1]);
 local(c,...hip,Math.atan2(collar[0]-hip[0],hip[1]-collar[1]));
 // Two diagonal team stripes roll around the torso.
 c.scale(1,d/48);
 shape(c,'M-6 -28 L6 -34 L6 -25 L-6 -19Z',ramp(c,-6,0,6,0,k.dark,k.shirt,k.light,k.shirt));
 shape(c,'M-6 -17 L6 -23 L6 -21 L-6 -15Z',k.trim);
 c.restore();
}
function portrait(c,k,role,side){
 const r=26,photo=role?.face;
 oval(c,0,1.6,r+.9,r+.9,'#04112791');
 oval(c,0,0,r,r,ramp(c,-15,-24,14,24,k.light,k.shirt,k.shirt),INK,.7);
 oval(c,0,0,r-2.5,r-2.5,WHITE);
 const s=r-3.8;
 oval(c,0,0,s,s,ramp(c,-8,-24,10,24,k.shirt,k.dark,INK));
 c.clip();
 if(photo?.width&&photo.height){
  c.imageSmoothingEnabled=true;
  c.drawImage(photo,-s,-s,2*s,2*s);
 }else{
  const [initial]=String(role?.name||'').trim();
  c.fillStyle=WHITE;
  c.font='700 25px Arial, sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(initial?.toUpperCase()||String(side+1),0,1,32);
 }
}
function arm(c,k,shoulder,hand,bend,free){
 const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],d=Math.max(1,Math.hypot(dx,dy));
 const amount=Math.sqrt(Math.max(0,28**2-(d/2)**2))*bend/d;
 const elbow=[shoulder[0]+dx*.51-dy*amount,shoulder[1]+dy*.51+dx*amount];

 limb(c,shoulder,elbow,8.1);
 limb(c,elbow,hand,7.4);
 cuff(c,elbow,hand,.73,k.shirt,free?4:6,8.5);
 if(free)oval(c,...hand,4.6,4.6,INK);
}
function racket(c,k,[x,y,angle,length]){
 local(c,x,y,angle);
 line(c,[-8,0],[length-11,0],2.1,INK);
 line(c,[6,0],[length-11,0],1.16,WHITE);
 line(c,[-8,0],[8,0],3.7,INK);line(c,[-7,0],[7,0],2.6,k.shirt);
 line(c,[-8,-1.7],[-8,1.7],1.4,k.trim);
 oval(c,0,0,4.7,4.4,INK);
 shape(c,'M-2 -2 L-1.6 1 M.3 -2 L.8 1',null,'#314361',.85);
 local(c,length,0);
 oval(c,0,0,13,9.3,'rgba(200,254,255,.13)',INK,2.7);
 c.save();c.clip();c.lineWidth=.48;c.strokeStyle='#edfcffc9';c.beginPath();
 for(let i=-5;i<=5;i++){
  c.moveTo(i*2.7,-10);c.lineTo(i*2.7,10);c.moveTo(-14,i*2.7);c.lineTo(14,i*2.7);
 }
 c.stroke();c.restore();
 oval(c,0,0,13,9.3,null,k.trim,1.44);
 shape(c,'M-4 -9 Q7 -11 12 -4 M-11 5 L-9 7',null,WHITE,1);
 c.restore();c.restore();
}
// Grip poses store the hand, shaft angle and its projected length. At contact,
// solve the shoulder/hand/string-bed triangle to reach the given screen point.
function swingPath(m,shoulder,rest){
 const {target,reach,shot,serve}=m;
 const dx=target[0]-shoulder[0],dy=target[1]-shoulder[1];
 const d=Math.hypot(dx,dy),length=clamp(28+d*.32,31,58);
 const bent=clamp(24+d*.35,29,53);
 const under=target[1]>-103||serve;
 const aim=Math.atan2(dy,dx);
 const raw=aim+(under?1:-1)*reach*Math.acos(clamp(
  (d*d+length*length-bent*bent)/(2*length*Math.max(d,.01)),-1,1
 ));
 const outward=reach>0?Math.PI:0;
 const angle=outward+Math.atan2(Math.sin(raw-outward),Math.cos(raw-outward))*ease(d/18);
 const hit=serve?[14,-80,Math.atan2(target[1]+80,target[0]-14),Math.hypot(target[0]-14,target[1]+80)]:
  [target[0]-Math.cos(angle)*length,target[1]-Math.sin(angle)*length,angle,length];
 const start=under?[40,-72,1.08,42]:[35,-145,-1.89,49];
 const follow=under?[reach*29,-125,reach<0?-2.4:-.72,47]:
  shot==='drop'?[reach*30,-81,reach<0?-3.12:.02,40]:
  [reach*20,-69,reach<0?2.16:.98,shot==='smash'?49:42];
 function tween(a,b,t){
  const pose=mix(a,b,t);
  const delta=b[2]-a[2];
  pose[2]=a[2]+t*Math.atan2(Math.sin(delta),Math.cos(delta));
  return pose;
 }
 return t=>{
  if(t<.14)return tween(rest,start,ease(t/.14));
  if(t<=.35)return tween(start,hit,((t-.14)/.21)**2);
  if(t<.63)return tween(hit,follow,1-((.63-t)/.28)**2);
  return tween(follow,rest,ease((t-.63)/.37));
 };
}
function motionTrail(c,k,path,t){
 if(t<.2||t>.66)return;
 const opacity=c.globalAlpha*Math.sin(Math.PI*(t-.2)/.46);
 c.save();
 for(let i=0;i<3;i++){
  c.beginPath();
  for(let n=0;n<10;n++){
   const [x,y,a,l]=path(t-.015*n);
   const px=x+(l+i*6)*Math.cos(a),py=y+(l+i*6)*Math.sin(a);
   if(n===0)c.moveTo(px,py);else c.lineTo(px,py);
  }
  c.globalAlpha=opacity*[.16,.66,.42][i];
  c.lineWidth=[8,1.6,.9][i];c.strokeStyle=i===1?WHITE:k.trim;c.stroke();
 }
 c.restore();
}

export function drawPlayer(c,{
 side=0,back=true,time=0,vx=0,vz=0,jump=0,swing=0,shot='clear',pose='idle',handX,handY,role
}={}){
 const k=kits[side],mirror=back?1:-1;
 const won=pose==='win',lost=pose==='lose',serve=pose==='serve';
 const t=won||lost?0:clamp(swing),air=clamp(jump);
 const stroke=ease(t/.35)*ease((1-t)/.65);
 const target=[Number.isFinite(handX)?mirror*handX:serve?-30:65,
  Number.isFinite(handY)?handY:serve?-89:shot==='smash'?-185:-130];
 const reach=target[0]<-16?-1:1;
 // On a body shot, sway out of the shuttle's line to clear the racket path.
 const dodge=stroke*clamp((36-Math.abs(target[0]))/36);
 const wide=clamp((Math.abs(target[0])-34)/78);
 const low=clamp((target[1]+106)/74),high=clamp((-target[1]-126)/72);
 const lunge=stroke*(1-air)*Math.max(low,wide*.65);
 const phase=time*13.4+side*Math.PI;
 vx=clamp(vx*mirror,-1,1);vz=clamp(vz,-1,1);
 const pace=clamp(Math.hypot(vx,vz))*(1-air);
 const pump=.5+.5*Math.sin(time*10);
 const breathe=Math.sin(time*3.5+side*2);
 const bob=breathe*1.35*(1-pace)+pace*(4+2.6*Math.cos(2*phase));
 const hip=[vx*6*(1-stroke)+reach*(stroke*(2+wide*19)-dodge*16),
  -71+bob+stroke*(low*21-high*4)+vz*mirror*2+(lost?6:won?-3*pump:0)];
 const lean=(.2*vx-.045+.017*breathe)*(1-stroke)+reach*(stroke*(.025+wide*.29+low*.25)-dodge*.32);
 const bend=1-.14*pace-.24*low*stroke-.24*Number(lost)+.05*high*stroke;
 const pivot=reach<0&&!serve?stroke:0;
 const at=(x,y)=>turn(hip,lean,x,y*bend);
 const shoulder=at(0,-37);
 const extension=4+stroke*(wide*9+high*4);
 const right=at(extension*(1-2*pivot),-37-high*stroke*9+Math.sin(phase)*pace*3);
 const left=at(-4+8*pivot,-37+3*stroke-Math.sin(phase)*pace*3);
 const freeStart=serve?[-30,-89]:[-44+pace*Math.sin(phase)*9,-92+pace*Math.sin(phase)*16+bob+2*breathe];
 const free=won?[-40,-158-pump*10]:lost?[-25,-67]:
  mix(freeStart,at(serve?-49:-reach*56,-35+16*high),stroke);
 const m={back,vx,vz,pace,phase,hip,air,reach,lunge,target,shot,serve};
 const rest=won?[38,-159-10*pump,-1.34,48]:lost?[31,-69,1.08,36]:
  serve?[29,-85,1.03,49]:[43+pace*Math.cos(phase)*6,-103-pace*Math.sin(phase)*15+bob,-1.05+breathe*.055+pace*.24,50];
 const path=t>0?swingPath(m,right,rest):null;
 const grip=path?path(t):rest;
 local(c,0,0);c.scale(mirror,1);
 c.lineCap=c.lineJoin='round';
 if(path)motionTrail(c,k,path,t);
 const farLeg=vz*Math.sin(phase)>0?-1:1;
 leg(c,k,m,farLeg);leg(c,k,m,-farLeg);

 limb(c,left,shoulder,8.5);
 limb(c,right,shoulder,8.5);
 const fold=serve?lerp(.42,.8,stroke):.8-1.6*pivot;
 arm(c,k,left,free,-fold,true);
 body(c,k,hip,at(0,-50));
 arm(c,k,right,grip,fold,false);
 racket(c,k,grip);

 // Keep photographs and initials facing the viewer on both sides of the net.
 // Draw last to avoid passing the racket across a face during the follow-through.
 const head=at(-2*reach*stroke,-47-20/Math.max(.7,bend));
 local(c,...head,lean*.2+.016*breathe+(lost?.14:0));
 c.scale(mirror,1);
 portrait(c,k,role,side);
 c.restore();
 c.restore();
}
