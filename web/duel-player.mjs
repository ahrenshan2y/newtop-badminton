// Coordinates in the pose rig are anatomical: right hand on +x, shoes at y=0.
// The caller supplies depth projection, elevation and court shadows.
const INK='#091631',WHITE='#fbffff',PEARL='#c4def7';
const kits=[
 {shirt:'#087afa',light:'#40baff',mid:'#124ddb',dark:'#092b88',pants:'#102865',
  trim:'#3efff1',ribbon:'#00a6c4',paper:'#eeffff',hair:'#17284d',shade:'#0a1735',
  shine:'#325790',rim:'#75c7ff',skin:'#ffba78',tan:'#cb674c',glow:'#ffe3ae'},
 {shirt:'#ff5047',light:'#ff8770',mid:'#d61e49',dark:'#872043',pants:'#451f46',
  trim:'#ffdc49',ribbon:'#ff8d2b',paper:'#fff8eb',hair:'#57213f',shade:'#2e1737',
  shine:'#883250',rim:'#ff9870',skin:'#ffc497',tan:'#d47157',glow:'#ffedbf'}
];
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(v,max));
const lerp=(a,b,t)=>a+(b-a)*t;
function ease(u){const t=clamp(u);return t*t*(3-2*t);}
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const turn=([x,y],a,dx,dy)=>[
 x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a)
];
const paths=new Map();
function shape(c,d,fill,edge=INK,width=2.2){
 let path=paths.get(d);
 if(!path){path=new Path2D(d);paths.set(d,path);}
 if(fill){c.fillStyle=fill;c.fill(path);}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(path);}
}
function oval(c,x,y,rx,ry,fill,edge,width=1.6){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
 if(fill){c.fillStyle=fill;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}
function line(c,a,b,width,color){
 c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
}
function local(c,x,y,a=0){c.save();c.translate(x,y);if(a)c.rotate(a);}

function shoe(c,k,back,lift){
 if(back&&lift>.35){
  shape(c,'M-6 7 Q-11 -7 -3 -12 Q5 -17 9 -9 L8 3 Q3 10 -6 7Z',k.paper);
  shape(c,'M-4 5 L-6 -4 L-3 -10 Q6 -14 7 -6 L5 3Z',k.dark,null);
  shape(c,'M-5 -2 L5 -4 M-2 -8 L4 -9 M-1 2 L4 1',null,k.trim,1.8);
  return;
 }
 shape(c,'M-8 7 L-9 -3 L-6 -7 L2 -5 L8 -7 Q14 -6 15 0 L15 5 L6 8Z',k.paper);
 shape(c,'M-7 2 L0 4 L14 0 L14 5 L5 8 L-7 6Z',k.trim,null);
 shape(c,'M-7 2 L2 4 L14 1',null,INK,1.45);
 shape(c,back?'M-8 -5 L-4 -1 L4 -4 L8 -2 L-2 2 L-7 1Z':
  'M-7 -4 L-2 -6 L0 -1 L9 -1 L-3 3 L-7 1Z',k.shirt,null);
 if(!back)shape(c,'M2 -4 L6 -2 M5 -6 L9 -4',null,k.dark,1.3);
}

function leg(c,k,m,dir){
 const {hip,phase,vx,vz,pace,air,lunge,reach,back}=m;
 const step=dir*Math.sin(phase),drive=Math.max(0,dir*Math.cos(phase));
 const lift=lerp(pace*drive,dir===1?.4:1,air);
 const lead=Math.max(0,dir*reach);
 const joint=[hip[0]+dir*9,hip[1]+3];
 const foot=[
  dir*(23-pace*6+lunge*lead*23+air*7)+step*vx*18,
  -8-lift*17+step*vz*9-dir*(back?1:-1)*1.7-air*3
 ];
 const knee=mix(joint,foot,.47);
 knee[0]+=dir*(4.5+5*lunge+3*lift);
 knee[1]+=back?2*lift:-3*lift;
 const cuff=mix(knee,foot,.38);
 line(c,joint,knee,18,INK);line(c,knee,foot,14,INK);
 line(c,joint,knee,13,k.skin);line(c,knee,foot,9.5,k.skin);
 line(c,joint,mix(knee,joint,.25),13,k.tan);
 line(c,[knee[0]+dir*3,knee[1]-1],[cuff[0]+dir*3,cuff[1]],2,k.glow);
 c.save();c.lineCap='butt';
 line(c,cuff,foot,10.5,k.paper);
 line(c,cuff,mix(cuff,foot,.25),10.5,k.mid);
 c.restore();
 local(c,...foot,dir*(-.15*lift+.06*lunge));
 c.scale(dir,1);shoe(c,k,back,lift);c.restore();
 local(c,...joint,Math.atan2(knee[1]-joint[1],knee[0]-joint[0])-Math.PI/2);
 c.scale(dir,1);
 shape(c,'M-10 -4 L8 -3 L11 17 L6 20 L-10 18Z',k.pants);
 shape(c,'M4 -2 L8 0 L10 16 L4 18 L-2 12 L5 14Z',k.dark,null);
 shape(c,'M5 0 L8 0 L10 16 L7 17Z',k.shirt,null);
 shape(c,'M-9 16 L5 17 L10 14 L10 17 L6 19 L-9 18Z',k.trim,null);
 c.restore();
}

function number(c,k,side){
 // Hand-cut numbers keep their outlines and proportions on mobile canvases.
 const glyph=side?
  'M1 -5 L3 -8 L9 -8 L11 -6 L11 0 L5 4 L5 5 L11 5 L11 8 L1 8 L1 2 L7 -2 L7 -5 L5 -5 L5 -3 L1 -3Z':
  'M2 -5 L6 -8 L9 -8 L9 8 L5 8 L5 -3 L2 -2Z';
 const zero='M-11 -5 L-8 -8 L-3 -8 L-1 -5 L-1 5 L-4 8 L-8 8 L-11 5Z M-7 -5 L-7 5 L-5 5 L-5 -5Z';
 shape(c,zero,k.paper,k.dark,2);shape(c,glyph,k.paper,k.dark,2);
 shape(c,zero,WHITE,null);shape(c,glyph,WHITE,null);
}
function torso(c,k,side,back){
 shape(c,'M-17 0 L17 0 L17 5 L0 10 L-17 5Z',k.pants,null);
 if(side){
  shape(c,'M-15 -4 L15 -4 L24 11 Q6 17 -24 11Z',k.mid);
  shape(c,'M-11 -3 L11 -3 L19 10 L12 12 L9 5 L9 12 L-3 13 L-2 4 L-6 12 L-16 11Z',k.shirt,null);
  shape(c,'M-21 10 Q4 15 22 10',null,k.paper,1.9);
 }
 shape(c,'M-7 -53 L7 -53 L7 -44 L13 -39 L0 -31 L-13 -39 L-7 -44Z',k.tan);
 shape(c,'M-17 -2 L-14 -14 L-21 -36 Q-19 -43 -8 -44 Q0 -38 8 -44 Q19 -43 21 -36 L14 -14 L17 -2 Q0 4 -17 -2Z',k.shirt,INK,2.7);
 shape(c,'M-16 -2 L-13 -14 L-19 -35 L-13 -31 L-10 -19 L-11 -11 L4 -13 L-6 -8 L11 -9 L14 -3 Q-3 1 -16 -2Z',k.mid,null);
 shape(c,'M-16 -3 L-13 -14 L-9 -9 L-13 -8 L-11 -3 L3 -5 L-2 -2Z M11 -10 L15 -4 L14 -2 L3 -2Z',k.dark,null);
 shape(c,'M-12 -33 Q3 -37 18 -33 L14 -18 L9 -13 L12 -20 L-5 -18 L8 -23Z',k.light,null);
 shape(c,'M-19 -36 Q-18 -41 -9 -43 Q0 -38 9 -43 L19 -38 L16 -31 L9 -33 L0 -31 L-9 -33 L-16 -30Z',k.paper,null);
 shape(c,back?'M-10 -43 Q0 -39 10 -43 L9 -39 Q0 -35 -9 -39Z':
  'M-10 -43 L0 -38 L10 -43 L8 -38 L0 -33 L-9 -39Z',k.dark,null);
 shape(c,'M-18 -32 L-12 -26 L-12 -16Z M18 -34 L15 -22 L12 -20 L13 -28Z M-14 -5 L-6 -5 L-13 -3Z',k.trim,null);
 shape(c,'M-13 -36 L-8 -34 M13 -36 L8 -34 M-14 -8 L-9 -12 M13 -12 L10 -10',null,k.dark,1.4);
 if(back){
  local(c,0,-22);number(c,k,side);c.restore();
  shape(c,'M-7 -12 L-2 -11 L7 -12',null,k.trim,1.6);
 }else{
  shape(c,'M-13 -14 L14 -30 L13 -23 L-10 -10Z',k.paper,null);
  shape(c,'M-10 -9 L10 -21 L9 -17Z M-12 -18 L1 -25 L-9 -17Z',k.trim,null);
  shape(c,'M-11 -30 L-5 -30 L-8 -25Z',k.trim,k.dark,1.2);
 }
}

function ponytail(c,k,m){
 const wave=.16*Math.sin(m.time*7.7)+m.air*.32+m.vx*.27+m.stroke*.32;
 local(c,-5,-16,wave);
 shape(c,'M2 5 Q-11 -9 -24 3 C-32 10 -31 26 -46 21 Q-41 31 -30 29 L-35 33 C-12 30 -24 5 1 11Z',k.hair);
 shape(c,'M-4 4 Q-16 -3 -23 7 L-29 17 L-22 12 L-25 16 Q-15 4 -4 4Z',k.shine,null);
 shape(c,'M-43 24 Q-34 31 -24 17 L-27 25 L-22 22 Q-28 33 -43 24Z',k.shade,null);
 shape(c,'M-36 23 Q-32 23 -29 17 M-22 4 Q-17 0 -12 2',null,k.rim,1.7);
 oval(c,-4,6,5,4.4,k.trim,INK);
 c.restore();
}
function face(c,k,m){
 const blink=(m.time+.8*m.side)%3.8<.10;
 shape(c,'M-17 -4 Q-17 -18 1 -18 Q16 -18 17 -4 L15 8 Q14 14 2 17 L-3 17 Q-16 13 -17 4Z',k.skin);
 shape(c,'M-16 -4 L-9 -1 L-12 5 L-10 10 L1 16 L-7 14 L-14 9Z',k.tan,null);
 shape(c,'M15 -4 L15 6 L8 13 L11 5 L8 -3Z',k.glow,null);
 for(const d of [-1,1]){
  local(c,0,0);c.scale(d,1);
  if(m.won||m.lost||blink)shape(c,m.won?'M3 4 Q7 -1 12 3':'M3 3 Q7 5 12 2',null,INK,2.1);
  else{
   shape(c,'M3 1 Q9 -2 12 0 L11 5 Q5 8 3 1Z',WHITE,INK,1.2);
   const eye=7.1+d*(m.vx*.8+m.reach*m.stroke*1.1);
   oval(c,eye,2.3,2.8,3.8,INK);
   oval(c,eye,3.7,1.8,1.4,m.side?'#eb8054':'#21caf9');
   oval(c,eye+d,1,1,1,WHITE);
   if(m.side)shape(c,'M11 1 L13 -1',null,INK,1.7);
  }
  shape(c,m.lost?'M3 -4 L10 -2':'M2 -1 L11 -4',null,k.shade,1.95);
  shape(c,'M9 8 L10 7 M11 9 L12 8',null,'#ec8365',1.25);
  c.restore();
 }
 if(m.won)shape(c,'M-5 9 L5 9 Q0 17 -5 9Z','#cf3454',INK,1.5);
 else shape(c,m.lost?'M-3 11 Q0 9 3 11':'M-3 10 L3 10',null,INK,1.6);
}
function head(c,k,m){
 const {back,side}=m;
 if(side&&!back)ponytail(c,k,m);
 if(!back)face(c,k,m);
 for(const d of [-1,1]){
  local(c,0,0);c.scale(d,1);
  shape(c,'M15 0 Q22 -4 20 4 Q19 8 15 8',k.skin,INK,1.6);
  shape(c,'M17 3 L18 2',null,k.tan,1.8);
  if(side)oval(c,17,7,1.8,1.8,k.trim,k.shade,1);
  c.restore();
 }
 if(back){
  shape(c,'M-17 -4 L-15 9 L-10 8 L-8 14 L-5 12 L0 16 L4 12 L8 14 L10 9 L15 10 L18 -6Z',k.hair);
  shape(c,'M-15 3 L-8 8 L-11 0 L-2 9 L-2 5 L3 9 L8 4 L8 8 L15 3 L14 9 L10 7 L8 12 L4 10 L1 14 L-7 10 L-9 12Z',k.shade,null);
  shape(c,'M-10 2 L-9 5 M-6 2 L-4 6 M10 1 L8 5',null,k.shine,1.8);
 }
 shape(c,side?'M-18 4 Q-24 -20 -6 -22 Q16 -27 20 -7 L17 4 L12 -8 L0 -10 L-13 -6Z':
  'M-17 5 L-19 -3 L-22 -2 L-19 -10 L-23 -12 L-15 -15 L-18 -21 L-7 -18 L-6 -25 L2 -20 L10 -25 L10 -21 L20 -20 L16 -15 L23 -10 L18 -8 L20 0 L16 4 L12 -6 L-14 -7Z',k.hair);
 shape(c,side?'M-18 -6 Q-15 -21 3 -20 L-7 -17 L2 -18 L-10 -12 L-8 -16Z M6 -20 Q15 -17 17 -8Z':
  'M-17 -11 L-11 -14 L-14 -17 L-6 -15 L-4 -21 L0 -17 L8 -21 L6 -16 L15 -18 L6 -11 L9 -15 L0 -11 L-6 -12Z',k.shine,null);
 shape(c,side?'M-16 -14 Q-11 -20 -5 -20 M9 -18 L14 -14':
  'M-16 -17 L-10 -16 M-4 -21 L-1 -19 M11 -19 L15 -19',null,k.rim,1.65);
 shape(c,back?'M-19 -7 Q0 -3 19 -8 L18 -1 Q0 4 -18 0Z':'M-19 -5 Q-1 -12 18 -5 L18 0 Q0 -5 -18 0Z',k.trim,INK,1.6);
 shape(c,back?'M-17 -3 L-4 -1 L-9 0 L-17 -1Z M11 -3 L18 -5 L18 -2Z':
  'M-12 -4 L-5 -7 L-1 -5 L-6 -5Z',WHITE,null);
 if(back){
  local(c,12,-2,.12*Math.sin(m.time*9)-m.vx*.21-m.air*.3);
  shape(c,'M0 -1 Q12 -6 21 3 L14 2 Q11 5 2 3 Q12 6 13 13 Q2 10 0 2Z',k.trim,INK,1.7);
  shape(c,'M1 1 L12 1 M4 5 L8 8',null,k.ribbon,1.6);
  oval(c,0,0,3.6,3.5,k.trim,INK,1.3);
  c.restore();
  if(side)ponytail(c,k,m);
 }else{
  shape(c,side?'M-12 -11 Q-10 -3 -14 5 L-8 0 L-5 -9 L-6 -2 Q0 -6 0 -13 Q2 -6 11 -3 L9 -8 L14 2 L13 -10Z':
   'M-11 -11 L-14 1 L-8 -6 L-5 -3 L-1 -10 L1 -4 L3 -9 L8 -4 L8 -8 L14 0 L11 -13Z',k.hair,k.shade,1.3);
 }
}

function arm(c,k,shoulder,hand,bend,free,open){
 const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],d=Math.max(1,Math.hypot(dx,dy));
 // Rotate the forearm in the plane of the shot, folding at the elbow.
 const amount=Math.sqrt(Math.max(0,24**2-(d/2)**2))*bend/d;
 const elbow=[shoulder[0]+dx/2-dy*amount,shoulder[1]+dy/2+dx*amount];
 line(c,shoulder,elbow,15,INK);line(c,elbow,hand,12,INK);
 line(c,shoulder,elbow,10,k.tan);line(c,elbow,hand,7.8,k.skin);
 line(c,[elbow[0],elbow[1]-2],[hand[0],hand[1]-2],2,k.glow);
 const wrist=mix(elbow,hand,.54);
 line(c,wrist,hand,10,INK);line(c,wrist,hand,6.5,free?k.paper:k.trim);
 local(c,...shoulder,Math.atan2(elbow[1]-shoulder[1],elbow[0]-shoulder[0])-Math.PI/2);
 shape(c,'M-9 4 Q-9 -8 1 -8 Q11 -8 10 5 L9 14 L-9 14Z',k.paper);
 shape(c,'M-7 0 L-2 -5 L8 0 L8 12 L-8 12Z',k.shirt,null);
 shape(c,'M-7 0 L-5 5 L3 11 L-7 11Z',k.mid,null);
 shape(c,'M-8 10 L9 9 L8 13 L-8 13Z',k.trim,null);
 shape(c,'M-5 5 L0 0 L3 0 L-2 5Z M0 6 L5 1 L6 3 L3 6Z',WHITE,null);
 c.restore();
 if(free){
  local(c,...hand);
  if(open)shape(c,'M4 3 Q-3 6 -5 1 L-6 -5 L-3 -6 L0 -3 L4 -6 L5 -3Z',k.skin,INK,1.9);
  else oval(c,0,0,5.6,6,k.skin,INK,1.9);
  c.restore();
 }
}

function racket(c,k,[x,y,angle,length]){
 local(c,x,y,angle);
 line(c,[-8,0],[length-14,0],4.7,INK);
 line(c,[5,0],[length-13,0],2.35,WHITE);
 line(c,[-8,0],[9,0],7,INK);line(c,[-7,0],[8,0],4.5,k.mid);
 line(c,[-8,-2],[-8,2],2.4,k.trim);
 oval(c,0,0,5.8,6,k.skin,INK,1.9);
 shape(c,'M-2 -3 Q-1 -5 3 -3 L3 0 M-1 1 L-3 1',null,k.tan,1.5);
 local(c,length,0);
 shape(c,'M-20 0 L-15 -4 L-15 4Z',k.trim,INK,1.3);
 oval(c,0,0,17,12.5,'rgba(200,254,255,.2)',INK,5.8);
 c.save();c.clip();c.lineWidth=.85;c.strokeStyle='#edfcffe0';c.beginPath();
 for(let i=-4;i<=4;i++){
  c.moveTo(i*4,-13);c.lineTo(i*4,13);c.moveTo(-17,i*4);c.lineTo(17,i*4);
 }
 c.stroke();c.restore();
 oval(c,0,0,17,12.5,null,k.trim,2.9);
 shape(c,'M-6 -12 Q9 -15 15 -5 M-11 9 L-14 6',null,WHITE,1.9);
 c.restore();c.restore();
}

// Grip poses store the hand, shaft angle and its projected length. At contact,
// solve the shoulder/hand/string-bed triangle to reach the given screen point.
function swingPath(m,shoulder,rest){
 const {target,reach,shot,serve}=m;
 const dx=target[0]-shoulder[0],dy=target[1]-shoulder[1];
 const d=Math.hypot(dx,dy),length=clamp(28+d*.3,31,56);
 const bent=clamp(19+d*.32,26,48);
 const under=target[1]>-90||serve;
 const aim=Math.atan2(dy,dx);
 const raw=aim+(under?1:-1)*reach*Math.acos(clamp(
  (d*d+length*length-bent*bent)/(2*length*Math.max(d,.01)),-1,1
 ));
 const outward=reach>0?Math.PI:0;
 const angle=outward+Math.atan2(Math.sin(raw-outward),Math.cos(raw-outward))*ease(d/18);
 const hit=serve?[11,-66,Math.atan2(target[1]+66,target[0]-11),Math.hypot(target[0]-11,target[1]+66)]:
  [target[0]-Math.cos(angle)*length,target[1]-Math.sin(angle)*length,angle,length];
 const start=under?[34,-63,1.08,42]:[36,-121,-1.7,51];
 const follow=under?[reach*29,-104,reach<0?-2.4:-.72,47]:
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
  c.globalAlpha=opacity*[.28,.88,.6][i];
  c.lineWidth=[12,2.4,1.25][i];c.strokeStyle=i===1?WHITE:k.trim;c.stroke();
 }
 c.restore();
}

export function drawPlayer(c,{
 side=0,back=true,time=0,vx=0,vz=0,jump=0,swing=0,shot='clear',pose='idle',handX,handY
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
 const phase=time*15+side*Math.PI;
 vx=clamp(vx*mirror,-1,1);vz=clamp(vz,-1,1);
 const pace=clamp(Math.hypot(vx,vz))*(1-air);
 const pump=.5+.5*Math.sin(time*10);
 const breathe=Math.sin(time*3.5+side*2);
 const bob=breathe*1.35*(1-pace)+pace*(3+1.6*Math.cos(2*phase));
 const hip=[vx*6*(1-stroke)+reach*(stroke*(2+wide*14)-dodge*12),
  -62+bob+stroke*(low*15-high*7)+vz*mirror*2+(lost?6:won?-3*pump:0)];
 const lean=.15*vx*(1-stroke)+reach*(stroke*(.025+wide*.26+low*.13)-dodge*.32);
 const bend=1-.09*pace-.16*low*stroke-.16*Number(lost)+.05*high*stroke;
 const pivot=reach<0&&!serve?stroke:0;
 const at=(x,y)=>turn(hip,lean,x,y*bend);
 const right=at(19-32*pivot,-37-high*stroke*7);
 const left=at(-19+32*pivot,-37+3*stroke);
 const freeStart=serve?[-30,-89]:[-40+pace*Math.sin(phase)*5,-85+pace*Math.sin(phase)*14+bob];
 const free=won?[-33,-124-pump*10]:lost?[-28,-55]:
  mix(freeStart,at(serve?-46:-reach*48,-30+14*high),stroke);
 const m={back,side,time,vx,vz,pace,phase,hip,air,stroke,reach,lunge,won,lost,target,shot,serve};
 const rest=won?[35,-125-10*pump,-1.34,48]:lost?[32,-57,1.08,36]:
  serve?[34,-74,1.03,44]:[42,-89-pace*Math.sin(phase)*10+bob,-1.12+breathe*.04,51];
 const path=t>0?swingPath(m,right,rest):null;
 const grip=path?path(t):rest;
 local(c,0,0);c.scale(mirror,1);
 c.lineCap=c.lineJoin='round';
 if(path)motionTrail(c,k,path,t);
 const farLeg=vz*Math.sin(phase)>0?-1:1;
 leg(c,k,m,farLeg);leg(c,k,m,-farLeg);
 const hidden=back||pivot>.15&&pivot<.85;
 if(hidden)arm(c,k,left,free,-.87+1.74*pivot,true,serve||stroke>.17);
 if(back)arm(c,k,right,grip,.87-1.74*pivot,false,false);
 local(c,...hip,lean);c.scale(1-pivot*.16,bend);
 torso(c,k,side,back);c.restore();
 if(!hidden)arm(c,k,left,free,-.87+1.74*pivot,true,serve||stroke>.17);
 if(!back)arm(c,k,right,grip,.87-1.74*pivot,false,false);
 local(c,...at(0,-63),lean*.58+.035*breathe+(lost?.29:0));
 head(c,k,m);c.restore();
 racket(c,k,grip);
 c.restore();
}
