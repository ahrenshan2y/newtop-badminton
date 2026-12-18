// All geometry faces right, with the origin on the floor between the shoes.
// The game supplies world position, elevation and the phase of each stroke.
const INK='#09162f', WHITE='#fcffff', COOL='#9cb6dd';
const kits=[
 {shirt:'#0875fb',deep:'#1139b2',night:'#101f52',trim:'#52f8ff',paper:'#edfaff',light:'#b4e6ff',
  hair:'#132345',dark:'#08152b',shine:'#365892',stripe:'#65baff',skin:'#ffba78',shade:'#cb6447',glow:'#ffe1a4'},
 {shirt:'#ff5047',deep:'#bc254f',night:'#461e46',trim:'#ffdd58',paper:'#fffcf1',light:'#ffd0ad',
  hair:'#562044',dark:'#271835',shine:'#8d385e',stripe:'#ff8a71',skin:'#ffc497',shade:'#d27053',glow:'#ffedbe'}
];
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const lerp=(a,b,t)=>a+(b-a)*t;
function smooth(t){t=clamp(t);return t*t*(3-2*t);}
const paths=new Map();
function shape(c,d,fill,edge=INK,width=2.2){
 let p=paths.get(d);
 if(!p){p=new Path2D(d);paths.set(d,p);}
 if(fill){c.fillStyle=fill;c.fill(p);}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
}
function oval(c,x,y,rx,ry,color,edge,width=1.6){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);
 if(color){c.fillStyle=color;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}
function line(c,a,b,width,color){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
}
function local(c,x,y,r=0){c.save();c.translate(x,y);if(r)c.rotate(r);}
function endpoint([x,y],r,l){return [x+l*Math.cos(r),y+l*Math.sin(r)];}
function rotatePoint([x,y],a,dx,dy){return [x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a)];}
// Two-bone inverse kinematics keep the feet planted and the wrist on the handle.
function hinge([x,y],[u,v],a,b,bend){
 const dx=u-x,dy=v-y,len=Math.max(1,Math.hypot(dx,dy));
 const along=(len*len+a*a-b*b)/(2*len),cross=bend*Math.sqrt(Math.max(0,a*a-along*along));
 return [x+(dx*along-dy*cross)/len,y+(dy*along+dx*cross)/len];
}
function shoe(c,k,near){
 shape(c,'M-7 -4 L3 -5 Q6 0 15 1 Q19 2 17 8 L-7 8 Q-10 5 -7 -4Z',near?k.paper:COOL);
 shape(c,'M-7 -3 L-1 -2 L-2 2 L9 0 L1 5 L-7 4Z',k.shirt,null);
 shape(c,'M-7 5 L17 4 L16 8 L-7 8Z',near?k.trim:k.deep,null);
 shape(c,'M-7 5 L16 5 M4 -1 L2 2 M8 0 L6 2',null,INK,1.3);
}
function leg(c,k,hip,front,phase,pace,dir,air,stroke,win){
 const z=front?1:-1;
 const step=z*Math.sin(phase),lift=Math.max(0,z*dir*Math.cos(phase));
 const angle=lerp(pace*(.53*lift-.15*step*dir),front?.22:.78,air);
 const ankle=[lerp(lerp(z*(win?14:21),z*5+step*30,pace),front?18+stroke*10:-29,air),
  -8*Math.cos(angle)-Math.max(17*Math.sin(angle),-7*Math.sin(angle))-lerp(pace*22*lift,front?19:13,air)];
 const knee=hinge(hip,ankle,30,28,-1),skin=front?k.shade:k.skin;
 const sock=ankle.map((v,i)=>lerp(knee[i],v,.43));
 line(c,hip,knee,17,INK);line(c,knee,ankle,14,INK);
 line(c,hip,knee,12,skin);line(c,knee,ankle,9.3,skin);
 if(!front)line(c,[knee[0]+3,knee[1]-1],[sock[0]+3,sock[1]],2.2,k.glow);
 c.save();c.lineCap='butt';
 line(c,sock,ankle,10,front?COOL:k.paper);
 line(c,sock,ankle.map((v,i)=>lerp(sock[i],v,.26)),10.4,k.shirt);
 c.restore();
 local(c,...ankle,angle);shoe(c,k,!front);c.restore();
 local(c,...hip,Math.atan2(knee[1]-hip[1],knee[0]-hip[0])-Math.PI/2);
 shape(c,'M-10 -3 Q-12 8 -11 19 L10 20 L11 -1Z',k.night);
 shape(c,'M-9 -2 L-1 -1 L-9 17Z',k.deep,null);
 shape(c,'M-10 15 L9 18 L9 20 L-10 19Z',front?k.shirt:k.trim,null);
 if(!front)shape(c,'M-8 0 L-4 0 L-8 13Z',k.paper,null);
 c.restore();
}
function body(c,k,side){
 shape(c,'M-14 -7 L12 -8 L15 6 Q1 12 -14 5Z',k.night,null);
 shape(c,'M-5 -54 L7 -53 L7 -41 L12 -36 L2 -29 L-10 -38 L-6 -42Z',k.shade);
 shape(c,'M-13 0 L-12 -14 L-18 -32 Q-15 -41 -5 -42 L4 -36 L8 -41 Q16 -40 16 -28 L12 -10 L15 -1 L0 3Z',k.shirt,INK,2.7);
 shape(c,'M-13 0 L-11 -15 L-15 -25 L-6 -21 L-4 -9 L10 -14 L2 -8 L12 -7 L13 -2 L0 1Z',k.deep,null);
 shape(c,'M-14 -34 L-7 -41 L4 -35 L9 -40 L14 -34 L8 -26 L-3 -28Z',k.paper,null);
 shape(c,'M-6 -42 L4 -36 L8 -41 L10 -39 L5 -31 L-9 -40Z',k.night,null);
 shape(c,'M-11 -6 L15 -26 L14 -18 L-11 -2Z',side?k.paper:k.trim,null);
 shape(c,'M-13 -10 L8 -24 L2 -17Z',side?k.trim:k.paper,null);
 shape(c,'M-12 -2 L-1 0 L10 -3 M-11 -17 L-7 -14',null,k.night,1.4);
 shape(c,'M13 -29 L15 -28 L11 -10Z',k.trim,null);
}
function head(c,k,side,time,pace,won,lost,wind){
 if(side){
  local(c,-10,-18,.13*Math.sin(10*time)+pace*.36+wind*.27);
  shape(c,'M2 5 Q-12 -9 -24 7 Q-36 25 -47 16 Q-42 27 -26 22 L-31 26 Q-17 24 -14 14 Q-11 5 2 8Z',k.hair);
  shape(c,'M-3 3 Q-13 -4 -24 11 L-19 9 L-25 16 Q-12 4 -3 3Z',k.shine,null);
  shape(c,'M-41 20 Q-32 21 -24 9',null,k.stripe,1.7);
  oval(c,-4,4,4.5,4.5,k.trim,INK);
  c.restore();
 }
 local(c,-13,-4,.14*Math.sin(time*8)+.3*pace);
 shape(c,'M2 -1 Q-10 -4 -16 3 L-23 2 Q-15 9 -9 5 L-2 4 L-12 11 Q-3 11 2 2Z',k.trim,INK,1.6);
 c.restore();
 // Three-quarter profile, with a bright edge light on the court-facing side.
 shape(c,'M-12 -5 Q-9 -19 6 -16 Q17 -14 16 -1 L18 4 L15 6 Q15 14 7 17 L-6 13 L-12 5Z',k.skin);
 shape(c,'M-10 -4 L0 -1 L-4 3 Q-3 12 9 15 L7 16 L-7 12 L-12 2Z',k.shade,null);
 shape(c,'M11 -9 L15 -4 L15 -1 L17 4 L13 3 L12 10 L9 13 L11 4 L8 -1Z',k.glow,null);
 const blink=(time+side*.83)%3.6<.105;
 if(blink||won||lost){
  shape(c,won?'M3 4 Q7 -3 11 3':'M3 3 Q7 5 11 2',null,INK,2.2);
 }else{
  shape(c,'M2 -1 Q8 -1 11 1 L11 5 Q5 8 2 -1Z',WHITE,INK,1.1);
  oval(c,8,2.1,2.8,3.8,INK);
  oval(c,8.2,3.6,1.8,1.35,side?'#f68e33':'#1bcdf9');
  oval(c,9,.6,1.15,1.15,WHITE);
 }
 shape(c,lost?'M2 -3 L10 -6':'M1 -5 L11 -2',null,k.dark,2.1);
 if(won)shape(c,'M4 9 L12 8 Q9 16 4 9Z','#d13653',INK,1.35);
 else shape(c,lost?'M6 11 Q9 8 12 11':'M7 10 L11 9',null,INK,1.55);
 shape(c,'M-4 4 L-1 3 M-3 6 L1 5',null,'#e6815e',1.25);
 // Hair, headband and loose fringe remain distinct at phone scale.
 shape(c,side?
  'M-10 10 Q-20 1 -18 -12 Q-15 -25 0 -23 Q17 -24 19 -8 L14 -4 L1 -7 L-5 5Z':
  'M-13 12 L-17 3 L-21 4 L-18 -7 L-23 -9 L-14 -13 L-18 -19 L-6 -17 L-7 -24 L1 -20 L10 -25 L9 -21 L19 -20 L15 -15 L22 -9 L12 -5 L-6 -2 L-7 5Z',k.hair);
 shape(c,side?'M-16 -9 Q-13 -23 5 -21 L-5 -18 L3 -18 Q-10 -16 -16 -9Z':
  'M-16 -9 L-10 -13 L-13 -16 L-4 -15 L1 -20 L1 -17 L12 -20 L3 -13 L6 -16 L-3 -12Z',k.shine,null);
 shape(c,side?'M-14 -15 Q-10 -20 -6 -20':'M-16 -15 L-10 -14 M-3 -19 L0 -18',null,k.stripe,1.8);
 shape(c,'M-18 -5 Q-3 -13 17 -10 L18 -5 Q1 -7 -16 1Z',k.trim,INK,1.35);
 shape(c,'M0 -9 L8 -10 L4 -7 L-3 -7Z',WHITE,null);
 shape(c,side?'M-5 -13 Q-4 -6 -10 4 L-4 2 L-4 9 Q1 2 -1 -9 Q0 -3 5 -2 L3 -8 L12 -4 L7 -11Z':
  'M-8 -10 L-11 0 L-5 -2 L-4 6 L1 -6 L4 -3 L5 -9 L13 -5 L9 -14Z',k.hair,k.dark,1.3);
 shape(c,'M-7 2 C-16 -6 -16 8 -8 8 L-6 7',k.skin,INK,1.4);
 shape(c,'M-11 3 L-9 5',null,k.shade,1.8);
 if(side)oval(c,-9,8,1.8,1.8,k.trim,k.dark,1);
}
function arm(c,k,shoulder,hand,near,open,bend=1){
 const elbow=hinge(shoulder,hand,22,21,bend);
 const skin=near?k.skin:k.shade;
 line(c,shoulder,elbow,14,INK);line(c,elbow,hand,12,INK);
 line(c,shoulder,elbow,9,skin);line(c,elbow,hand,7.6,skin);
 if(near)line(c,elbow.map((v,i)=>i?v-2:v),hand.map((v,i)=>i?v-2:v),2,k.glow);
 const wrist=hand.map((v,i)=>lerp(v,elbow[i],.42));
 line(c,wrist,hand,10,INK);line(c,wrist,hand,7,near?k.trim:k.paper);
 local(c,...shoulder,Math.atan2(elbow[1]-shoulder[1],elbow[0]-shoulder[0])-Math.PI/2);
 shape(c,'M-9 2 Q-7 -10 2 -8 Q11 -8 9 6 L8 13 L-8 14Z',near?k.paper:k.shirt);
 shape(c,'M-7 0 L-1 -6 L8 1 L7 10 L-7 12Z',near?k.shirt:k.deep,null);
 shape(c,'M-8 10 L8 8 L8 12 L-8 13Z',k.trim,null);
 if(near)shape(c,'M-5 6 L-1 0 L1 0 L-3 6Z M-1 6 L3 0 L5 0 L1 6Z',k.paper,null);
 c.restore();
 if(!near){
  local(c,...hand);
  if(open)shape(c,'M-4 2 L-4 -5 L-2 -7 L0 -3 L6 -4 L4 1 L-1 5Z',skin,INK,1.7);
  else oval(c,0,0,5.6,5.9,skin,INK,2);
  c.restore();
 }
}
function racket(c,k,hand,angle){
 local(c,...hand,angle);
 line(c,[-8,0],[34,0],4.6,INK);line(c,[4,0],[35,0],2.35,WHITE);
 line(c,[-8,0],[9,0],7,INK);line(c,[-7,0],[8,0],4.3,k.shirt);
 line(c,[-8,-2],[-8,2],2.3,k.trim);
 shape(c,'M30 0 L35 -5 L35 5Z',k.trim,INK,1.3);
 oval(c,49,0,16.9,12.2,'rgba(215,250,255,.21)',INK,5.7);
 c.save();c.clip();c.lineWidth=.85;c.strokeStyle='#e3f6ffd4';c.beginPath();
 for(let i=-4;i<=4;i++){
  c.moveTo(49+4*i,-12);c.lineTo(49+4*i,12);
  c.moveTo(32,4*i);c.lineTo(66,4*i);
 }
 c.stroke();c.restore();
 oval(c,49,0,16.9,12.2,null,k.trim,2.8);
 shape(c,'M44 -11 Q58 -15 65 -4',null,WHITE,1.9);
 oval(c,0,0,5.8,6.3,k.skin,INK,1.8);
 shape(c,'M-2 -3 Q-1 -6 3 -3 L3 0 M-1 1 L-3 1',null,k.shade,1.5);
 c.restore();
}
// Interpolate the wind-up, contact and recovery in racket angle and hand position.
function strike(c,k,shoulder,swing,shot,contact,rest,serve){
 const high=shot==='smash'&&!serve,soft=shot==='drop';
 const height=high?157:clamp(contact,45,165),under=height<91;
 const offset=serve?45:65;
 const dx=offset-shoulder[0],dy=-height-shoulder[1],d=Math.hypot(dx,dy);
 const reach=clamp(d-47,36,43);
 const arc=Math.atan2(dy,dx),direction=under?-1:1;
 const face=arc-direction*Math.acos(clamp((d*d+49*49-reach*reach)/(98*d),-1,1));
 const hit=[offset-49*Math.cos(face),-height-49*Math.sin(face),face];
 const start=under?[-7,-61,2.25]:soft?[13,-111,-1.7]:[-22,-124,-2.14];
 const finish=under?[34,-91,-.77]:soft?[34,-80,.16]:high?[18,-62,.86]:[29,-69,.32];
 const t=swing;
 let a,b,f;
 if(t<.14){a=rest;b=start;f=t/.14;}
 else if(t<.35){a=start;b=hit;f=(t-.14)/.21;}
 else if(t<.65){a=hit;b=finish;f=(t-.35)/.30;}
 else{a=finish;b=rest;f=(t-.65)/.35;}
 if(t>.18&&t<.67){
  const alpha=c.globalAlpha*Math.sin((t-.18)*Math.PI/.49);
  const end=arc+direction*((t-.35)*(soft?2.1:4.7));
  local(c,...shoulder);
  for(let i=0;i<3;i++){
   c.beginPath();c.arc(0,0,d+i*7,end-direction*(1.15-i*.22),end,under);
   c.globalAlpha=alpha*(i===0?.37:.89);c.lineWidth=[12,2.5,1.3][i];
   c.strokeStyle=i===1?WHITE:k.trim;c.stroke();
  }
  c.restore();
 }
 return a.map((v,i)=>lerp(v,b[i],smooth(f)));
}

export function drawAthlete(ctx,{x,y,side=0,time=0,run=0,jump=0,swing=0,shot='clear',pose='idle',contact=128}){
 const c=ctx,k=kits[side],dir=side?-1:1;
 const won=pose==='win',lost=pose==='lose',serve=pose==='serve';
 const speed=clamp(run*dir,-1,1),pace=Math.abs(speed),air=clamp(jump);
 const phase=time*15+side*Math.PI,breathe=Math.sin(time*3.4+side*2);
 const t=clamp(swing),stroke=t>0?smooth(t/.35)*smooth((1-t)/.65):0;
 const low=shot!=='smash'?clamp((105-contact)/50)*stroke:0;
 const pump=(1+Math.sin(time*10))*.5;
 const bob=1.35*breathe*(1-pace)+pace*(Math.cos(2*phase)*1.6+3);
 const hip=[speed*3+stroke*3,-58+bob+low*8+(lost?4:won?-3*pump:0)];
 const lean=lost?.49:won?-.16:.115+.13*speed+.08*stroke+low*.17-.08*air;
 const at=(u,v)=>rotatePoint(hip,lean,u,v);
 const shoulder=at(-6,-36),far=at(8,-36);
 const free=won?endpoint(far,-1.16+.2*pump,34+7*pump):lost?at(14,3):
  [lerp(serve?43:35-pace*Math.sin(phase)*15,-27,stroke),
   lerp(serve?-82:-99+pace*16,-73,stroke)+17*Math.sin(Math.PI*stroke)];
 local(c,x,y);c.scale(dir,1);
 c.lineCap=c.lineJoin='round';
 leg(c,k,at(6,0),true,phase,pace,Math.sign(speed),air,stroke,won);
 leg(c,k,at(-6,0),false,phase,pace,Math.sign(speed),air,stroke,won);
 arm(c,k,far,free,false,serve||stroke>.1,1-2*smooth((stroke-.2)/.4));
 local(c,...hip,lean);body(c,k,side);c.restore();
 local(c,...at(3,-60),lost?.58:won?-.25:low*.21-.06-.1*air);
 head(c,k,side,time,pace,won,lost,stroke);c.restore();
 let grip=won?[-36,-119-8*pump,-1.99]:lost?[21,-64,1.09]:serve?[12,-66,.38]:
  [28+speed*3,-83+bob+pace*Math.sin(phase)*4,-.92+.1*pace*Math.sin(phase)];
 if(t>0&&!won&&!lost)grip=strike(c,k,shoulder,t,shot,serve?84:contact,grip,serve);
 const hand=grip.slice(0,2);
 arm(c,k,shoulder,hand,true,false,won?-1:1);
 racket(c,k,hand,grip[2]);
 c.restore();
}
