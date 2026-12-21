import {styles} from './fight-engine.mjs';
// The rig faces right in local space. Poses are evaluated from the simulation
// tick so a remote player, a replay and a local player see the same animation.
const floor=376,ink='#101120',pearl='#fff6ed',tau=Math.PI*2;
const colors=[
 {hot:'#ff5939',mid:'#d92730',dark:'#761c32',rim:'#ffb561',glint:'#ffefac'},
 {hot:'#15cce3',mid:'#097aba',dark:'#173669',rim:'#70f3ff',glint:'#cfffff'}
];

// Technical trims identify each athlete's style, while head and boot colors
// keep the two seats readable even when both choose the same style.
const trims=[
 ['#c2fb39','#84bc12','#263c16','#efff82','#fcffd7'],
 ['#47f6b6','#00ae9c','#114741','#a3ffe2','#ecfff9'],
 ['#cad9f4','#8290ae','#292b42','#eff3ff','#fffaf6'],
 ['#289aff','#2154c6','#172d6c','#72e6ff','#c6ffff'],
 ['#ff6026','#d23219','#7f1e28','#ffb544','#fff2ab'],
 ['#89ecff','#3090d6','#183d82','#ddfaff','#ffffff'],
 ['#b677ff','#833cdc','#371463','#ebaaff','#f8e9ff'],
 ['#ea994c','#b35328','#472636','#ffc080','#ffeaba'],
 ['#ffd453','#ee8a18','#873a1b','#fff5a9','#ffffff']
].map(([hot,mid,dark,rim,glint])=>({hot,mid,dark,rim,glint}));
const gear=(p,side)=>trims[p.style]||colors[side];
const skill=p=>styles[p.style]?.moves?.[p.skill];
function mantle(c,p,m,k,t){
 const style=p.style;
 if(!trims[style])return;
 const speed=sat(Math.abs(p.vx)/10),beat=Math.sin(t*.16+style)*.1;
 const fabric=grad(c,-50,0,0,0,k.dark,k.mid,k.hot,k.rim);
 at(c,add(m.neck,-9,4),tilt(m.hip,m.neck)+Math.PI/2);
 if(style===0){
  // Conductors on the back of the jacket.
  shape(c,'M-7 -5 L-22 -13 L-18 1 L-30 -2 L-9 24 L-12 11 L-1 16Z',fabric,ink,1.4);
  shape(c,'M-18 -9 L-14 3 L-26 1 L-12 17 L-18 5 L-10 7Z',k.glint);
 }else if(style===1||style===4){
  c.rotate(beat+speed*.28);
  shape(c,'M5 0 C-34 10 -32 -11 -76 6 Q-55 6 -47 16 Q-15 24 5 5Z',fabric,ink,1.5);
  shape(c,'M-12 9 Q-32 6 -66 5 Q-32 1 -12 9Z',k.glint);
  c.rotate(beat-.35);
  shape(c,style===1?'M5 0 Q-16 21 -61 11 Q-20 33 4 5Z':
   'M0 0 L-29 12 L-22 5 L-52 15 L-35 16 L-48 24 L-16 17 L-24 23 L2 10Z',fabric,ink,1);
 }else if(style===2||style===7){
  shape(c,'M-8 -7 L-23 -4 L-25 16 L-18 31 L-3 25 L-2 -3Z',fabric,ink,2);
  shape(c,'M-23 3 L-14 -1 L-13 16 L-20 20Z',k.dark,ink);
  for(let i=0;i<3;i++)stripe(c,[-19,5+i*4],[-16,4+i*4],1.7,k.hot);
 }else if(style===3){
  c.rotate(.17+beat+speed*.24);
  shape(c,'M-6 2 Q-25 36 -56 32 Q-47 34 -43 40 Q-54 42 -71 38 Q-31 63 -1 20Z',fabric,ink,1.4);
  shape(c,'M-39 44 Q-25 37 -9 16 Q-18 37 -39 44Z',k.rim);
 }else if(style===5){
  shape(c,'M-3 -2 L-26 -21 L-21 2 L-34 -8 L-24 12 L-32 9 L-9 33Z',fabric,ink,1.4);
  shape(c,'M-23 -14 L-9 8 L-20 -2Z M-28 -2 L-13 18 L-25 8Z M-27 13 L-13 24 L-20 16Z',k.glint);
 }else if(style===6){
  c.rotate(beat+speed*.42);
  shape(c,'M4 -7 Q-26 -11 -28 26 Q-34 49 -68 65 L-43 64 L-58 79 Q-5 72 -4 24Z',
   grad(c,-58,28,-6,39,k.dark,ink,k.dark,k.mid),ink,1.5);
  shape(c,'M-61 63 Q-32 58 -18 33 Q-28 60 -49 63Z M-54 77 L-29 57 L-38 69Z',k.hot);
 }else{
  c.rotate(beat*.4+speed*.23);
  shape(c,'M0 -7 Q-24 2 -35 40 L-55 54 L-26 52 L-30 65 L-8 43 L5 17Z',pearl,ink,1.6);
  shape(c,'M-10 13 L-35 44 L-12 33Z M-46 51 L-30 44 L-33 50Z M-24 56 L-17 42 L-10 40Z',k.hot);
  arc(c,-18,8,19,-2.3,.99,k.glint,1.8);
 }
 c.restore();
}
function shoulderTrim(c,style,k){
 if(style===2||style===7){
  shape(c,'M-12 9 L-16 -5 L-9 -13 L7 -13 L15 -4 L13 3 L-1 6Z',
   grad(c,0,-13,0,5,k.glint,k.hot,k.mid,k.dark),ink,2);
  shape(c,'M-10 5 L-12 -4 L-5 -9 L6 -9 L8 -5 L-4 -5Z',k.dark);
  shape(c,style===7?'M-8 -4 L-1 -8 L-6 0Z':'M-9 -4 L-5 -7 L5 -7 L-3 -5Z',k.glint);
 }else if(style===8||style===3){
  oval(c,0,-2,7,7,k.dark,k.glint,1);
  if(style===8)oval(c,0,-2,4,4,k.hot);
  else shape(c,'M-5 -2 Q-1 -7 5 -3 Q-2 -5 -5 1Z M-4 3 Q1 -2 5 -1 C1 4 -2 4 -4 3Z',k.rim);
 }else if(style===6){
  shape(c,'M-9 -2 L-1 -7 L5 -4 L-6 1 L-9 5Z',k.dark);
  stripe(c,[-8,2],[-1,-1],1.6,k.glint);
 }
}

const sat=n=>Math.min(1,Math.max(0,n)),smooth=n=>sat(n)**2*(3-2*sat(n));
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const add=([x,y],dx,dy)=>[x+dx,y+dy];
const tilt=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function at(c,[x,y],angle=0){c.save();c.translate(x,y);if(angle)c.rotate(angle)}
function dye(c,fill,edge,w=1){
 if(fill){c.fillStyle=fill;c.fill()}
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function oval(c,x,y,rx,ry,...style){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);dye(c,...style);
}
function stripe(c,a,b,width,color){
 c.beginPath();c.moveTo(...a);c.lineTo(...b);dye(c,null,color,width);
}
const paths=new Map();
function shape(c,d,fill,edge,w=1){
 let path=paths.get(d);
 if(!path){path=new Path2D(d);paths.set(d,path)}
 if(fill){c.fillStyle=fill;c.fill(path)}
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(path)}
}
function grad(c,x0,y0,x1,y1,...stops){
 const g=c.createLinearGradient(x0,y0,x1,y1);
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
 return g;
}
function glow(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function joint(a,b,len,bend){
 const d=distance(a,b)||1;
 const h=bend*Math.sqrt(Math.max(0,len*len-d*d/4))/d;
 return add(mix(a,b,.5),(b[1]-a[1])*h,(a[0]-b[0])*h);
}

// Return the ankle, shoulder, and glove targets; solve elbows and knees below.
function pose(p,t){
 const a=p.action,f=p.age,air=sat(p.y/22);
 const moving=a==='walk',beat=t*.105;
 const stride=moving?Math.sin(f*.31)*Math.sign(p.vx*p.dir||1):0;
 const step=moving?Math.cos(f*.31):0;
 const bob=2*Math.sin(beat)+(moving?4*Math.abs(stride):0);
 const sway=2*Math.cos(beat);
 let hip=[sway,-75+bob],neck=[6+sway,-121+bob],lean=0;
 let rear=[-44+stride*16,-10-12*Math.max(0,step)];
 let front=[37-stride*16,-10-12*Math.max(0,-step)];
 let near=add(neck,22,1+sway),far=add(neck,46,-7-sway);
 let foot=0,extension=0;
 if(air>0){
  hip=mix(hip,[0,-73],air);
  neck=mix(neck,[0,-119],air);
  front=mix(front,[28,-36],air);
  rear=mix(rear,[-52,-33],air);
  near=mix(near,[18,-114],air);far=mix(far,[46,-136],air);
  foot=air*.4;
 }
 if(a==='punch'){
  const prep=ramp(f,0,2)*(1-ramp(f,2,5));
  extension=ramp(f,2,5)*(1-ramp(f,8,18));
  hip=add(hip,8*extension-4*prep,3*extension);
  neck=mix(add(neck,-8*prep,5*prep),[26,-116],extension);
  if(p.chain===2){
   // A second jab turns the other shoulder forward into a cross.
   far=mix(far,[35,-101],extension);
   near=mix(add(near,-8*prep,8*prep),[83,-118],extension);
  }else{
   far=mix(add(far,-16*prep,8*prep),[86,-118],extension);
   near=mix(near,[26,-99],extension);
  }
 }else if(a==='kick'){
  const wind=ramp(f,0,5)*(1-ramp(f,5,10)),load=ramp(f,0,5)*(1-ramp(f,17,28));
  extension=ramp(f,5,9)*(1-ramp(f,13,22));
  hip=mix(hip,[10,-84],load);
  neck=mix(neck,[-14,-124],load);
  rear=mix(rear,[-15,-10],load*(1-air));
  front=mix(mix(front,[30,-56],wind),[106,-95+52*air],extension);
  near=mix(near,[-49,-103],load);
  far=mix(far,[20,-112],load);
  foot+=load*.4+extension*(.85-.65*air);
 }else if(a==='block'){
  hip=add(hip,-5,9);neck=add(neck,-8,11);
  near=[30,-116+bob];far=[41,-133+bob];lean=.1;
 }else if(a==='special'){
  const wind=ramp(f,0,9)*(1-ramp(f,10,15));
  extension=ramp(f,10,15)*(1-ramp(f,24,38));
  hip=add(hip,7*extension-10*wind,8*(wind+extension));
  neck=mix(mix(neck,[-9,-111],wind),[21,-107],extension);
  near=mix(mix(near,[-15,-80],wind),[62,-88],extension);
  far=mix(mix(far,[2,-98],wind),[70,-103],extension);
 }else if(a==='hurt'){
  const h=1-ramp(f,3,13);
  hip=add(hip,-7*h,3*h);neck=add(neck,-31*h,12*h);lean=-.48*h;
  far=add(far,-20*h,34*h);near=add(near,-46*h,35*h);
 }else if(a==='ko'){
  const fall=ramp(f,1,24);
  hip=mix(hip,[-9,-40],fall);neck=mix(neck,[17,-70],fall);
  front=mix(front,[35,-10],fall);rear=mix(rear,[-44,-10],fall);
  near=mix(near,[41,-13],fall);far=mix(far,[52,-16],fall);
  lean=.95*fall;
 }else if(a==='win'){
  const rise=ramp(f,4,29);
  hip=add(hip,0,-6*rise);neck=add(neck,-8*rise,-6*rise);
  near=mix(near,[-28,-183+sway],rise);
  far=mix(far,[35,-171-sway],rise);
 }
 return {hip,neck,near,far,rear,front,foot,extension,lean};
}


function technique(p,m){
 const move=skill(p),t=p.age;
 if(p.action==='dash'){
  const forwards=p.vx*p.dir>=0;
  return {...m,hip:[1,-58],neck:forwards?[32,-94]:[-18,-105],
   rear:forwards?[-59,-11]:[-31,-11],front:forwards?[38,-10]:[57,-15],
   near:forwards?[-29,-83]:[8,-102],far:forwards?[60,-83]:[42,-112],
   lean:forwards?.45:-.32};
 }
 if(!move||!['kick','punch','special','block'].includes(p.action))return m;
 const {type,start=5,end=start+6,length=end+10}=move;
 const hit=ramp(t,Math.max(0,start-4),start)*(1-ramp(t,end,length-1));
 const load=ramp(t,0,start)*(1-ramp(t,Math.max(start,end),length-1));
 const wind=ramp(t,0,start*.62)*(1-ramp(t,start*.62,start));
 const ready=ramp(t,0,3)*(1-ramp(t,length-6,length));
 const adjust=(amount,pose)=>{
  for(const key in pose){
   const value=pose[key];
   m[key]=Array.isArray(value)?mix(m[key],value,amount):m[key]+(value-m[key])*amount;
  }
 };
 if(type==='slide'||type==='sweep'){
  const slide=type==='slide';
  adjust(ready,{hip:[0,slide?-31:-49],neck:[-21,slide?-69:-91],lean:-.24,
   front:[39,-10],rear:[-27,-10],near:[-59,slide?-29:-56],far:[12,-78],foot:0});
  adjust(hit,{front:[97,slide?-25:-37],rear:[-47,-10],foot:slide?.38:.63,extension:1});
 }else if(type==='slam'){
  adjust(wind,{hip:[-5,-82],neck:[-20,-124],rear:[-16,-10],front:[47,-91],
   far:[22,-116],near:[-48,-97],foot:-.22});
  adjust(load,{hip:[5,-58],neck:[30,-97],front:[53,-10],rear:[-48,-10],
   near:[-36,-102],far:[76,-61],foot:0,lean:.34});
 }else if(type==='leap'){
  const follow=move.hits===2?Math.sin((t-start)*Math.PI/7)**2:0;
  adjust(load,{hip:[4,-73],neck:[-24,-111],lean:-.26,near:[-69,-108],
   far:[19,-123],rear:[-44,p.y>5?-49:-10],front:[101-32*follow,-49-19*follow],foot:.45});
 }else if(type==='grab'){
  const pull=ramp(t,start+1,end+4);
  adjust(load,{hip:[8,-63],neck:[35-27*pull,-100],near:[75-47*pull,-81],
   far:[86-44*pull,-106-21*pull],lean:.17-.4*pull});
 }else if(type==='rise'){
  adjust(wind,{hip:[-10,-50],neck:[-3,-86],far:[18,-60],near:[21,-87]});
  const reach=ramp(t,start,start+6);
  adjust(load,{hip:[10,-78],neck:[21,-124],far:[91-37*reach,-123-61*reach],
   rear:[-33,p.y>5?-30:-10],near:[14,-91],lean:-.12});
 }else if(type==='flurry'){
  const beat=Math.cos((t-start)*Math.PI/7),off=Math.sin(t*.75)*10;
  adjust(ready,{near:[56-beat*30,-110+off],far:[58+beat*31,-120-off],
   neck:[28,-112+off*.27],hip:[8,-70],extension:1});
 }else if(type==='rush'||type==='armor'){
  const shield=type==='armor';
  adjust(load,{hip:[8,-59],neck:[36,-100],rear:[-55,-10],front:[44,-10],lean:.29,
   near:shield?[60,-89]:move.hits>1?[55-36*Math.cos((t-start)*Math.PI/7),-108]:[-28,-89],
   far:shield?[69,-114]:move.hits>1?[73+25*Math.cos((t-start)*Math.PI/7),-113]:[98,-113]});
 }else if(type==='counter'){
  if(p.action==='punch')adjust(load,{near:[78,-110],far:[88,-114],neck:[25,-108]});
  else adjust(ready,{near:[28,-94],far:[47,-128],neck:[-6,-109]});
 }else if(type==='wave'){
  adjust(load,{hip:[-6,-48],neck:[20,-83],near:[42,-38],far:[56,-35],lean:.37});
 }else if(type==='meteor'){
  adjust(load,{neck:[-6,-119],near:[-32,-177],far:[38,-143],lean:-.24});
 }else if(type==='fan'){
  adjust(load,{near:[48,-59],far:[68,-142],neck:[19,-110]});
 }else if(type==='pierce'){
  adjust(load,{near:[56,-97],far:[87,-97],neck:[25,-107],hip:[6,-66]});
 }else if(type==='echo'){
  adjust(load,{near:[20,-88],far:[89-27*Math.sin((t-start)*Math.PI/12)**2,-100],neck:[20,-115]});
 }else if(type==='fade'){
  adjust(ready,{rear:[-20,-10],front:[24,-10],near:[0,-90],far:[15,-101],neck:[-12,-113]});
 }
 return m;
}
function limb(c,a,b,width,k,back,lower){
 const length=Math.max(1,distance(a,b));
 at(c,a,tilt(a,b));
 c.scale(length/40,width/20);
 const base=grad(c,0,-10,0,10,...(back?['#505264','#27283f','#161525',ink]:['#83839a','#484961','#252538',ink,'#393349']));
 shape(c,'M-6 -5 Q-2 -12 12 -11 Q24 -11 37 -7 Q47 -6 46 0 C46 7 42 8 37 8 Q19 12 4 9 Q-11 8 -6 -5Z',base,ink,1.8);
 shape(c,'M-3 -8 Q11 -14 30 -8 L15 -7 L19 -5 L8 -7Z',back?'#d9b8cb3d':'#fff0f574');
 shape(c,'M10 3 Q21 6 33 2 L30 5 L39 4 L36 7 L14 9Z','#090e22a8');
 if(lower){
  shape(c,'M12 -10 L30 -8 L34 -1 L30 8 L14 10 L9 1Z',grad(c,0,-10,0,9,k.rim,k.hot,k.mid,k.dark),ink);
  shape(c,'M17 -8 L30 -7 L26 -4 L13 -5Z M20 -3 L25 -3 L23 -1 L18 -1Z',pearl);
  shape(c,'M6 -9 L8 -10 L5 1 L9 10 L7 10 L3 1Z',k.rim);
  shape(c,'M33 -6 L37 -6 L38 5 L33 6Z',back?'#bdbacf':'#f8e6e5');
 }else{
  shape(c,'M6 -10 L17 -11 L20 -10 L15 -4 L22 -6 L13 1 L7 1 L14 -7 L5 -5Z',k.hot);
  shape(c,'M23 -8 L28 -8 L24 -5 L19 -5Z',pearl);
 }
 c.restore();
}
function boot(c,k,ankle,angle,back){
 at(c,ankle,angle);
 shape(c,'M-9 -9 L6 -9 L8 -2 Q10 0 18 2 Q23 3 22 8 Q11 11 -9 9 Q-12 5 -9 -9Z',
  grad(c,-5,-9,-3,8,back?'#31354e':'#636985','#1d1d35',ink),ink,1.7);
 shape(c,'M-8 -7 L-5 -2 L-5 4 L-9 4Z M-4 -1 L4 -3 L12 1 L3 1 L-3 5Z',k.hot);
 shape(c,'M-10 5 L-4 5 L-1 7 L10 7 L21 5 L21 8 L13 10 L-9 9Z',back?'#aa99af':pearl);
 shape(c,'M4 -7 L7 -6 M4 -4 L8 -4 M11 2 L16 3',null,k.glint,1.4);
 c.restore();
}
function leg(c,m,k,back,p){
 const hip=add(m.hip,back?-6:6,0),ankle=back?m.rear:m.front;
 let knee=joint(hip,ankle,45,back?.49:1);
 if(p.action==='ko')knee=mix(knee,back?[0,-10]:[38,-48],ramp(p.age,1,24));
 const angle=back?(p.y>4?.76:0):m.foot;
 knee[1]=Math.min(-10,knee[1]);
 limb(c,hip,knee,24,k,back,false);
 limb(c,knee,ankle,17,k,back,true);
 at(c,knee,tilt(knee,ankle)-Math.PI/2);
 shape(c,'M-8 -6 Q-5 -10 6 -9 L10 -6 L10 3 L4 8 L-6 7 L-9 1Z',
  grad(c,-8,-8,7,5,'#747187','#38364d',ink),ink,1.5);
 shape(c,'M-7 -4 L2 -8 L7 -7 L-2 -4 L-5 2Z',k.rim);
 c.restore();
 boot(c,k,ankle,angle,back);
}
function jacket(c,k,m){
 const {hip,neck}=m;
 at(c,hip,tilt(hip,neck)+Math.PI/2);
 c.scale(1,Math.max(28,distance(hip,neck))/46);
 shape(c,'M-11 -38 L-9 -57 L5 -57 L13 -44Z',ink);
 // Sleeveless technical jacket and the layered compression shirt.
 shape(c,'M-13 9 L-19 4 L-14 -14 Q-24 -31 -21 -44 Q-12 -53 -4 -49 L10 -48 Q21 -46 23 -37 Q21 -27 16 -18 L16 -7 L20 4 L8 9Z',
  grad(c,-15,-40,15,-9,k.rim,k.hot,k.mid,k.dark),ink,2.4);
 shape(c,'M-7 -48 L10 -46 L17 -40 L14 -20 L9 -4 L-3 -4 L-3 -27Z',
  grad(c,-5,-43,10,-10,'#60637d','#34344a',ink));
 shape(c,'M-17 -46 L-7 -51 L-2 -44 L8 -28 L1 -23 L-5 -18 L-11 -25 L-6 -33Z',k.hot,ink,1.4);
 shape(c,'M-7 -47 L4 -29 L-6 -23 L-2 -29 L-5 -29 L0 -31Z',pearl);
 shape(c,'M16 -43 L19 -39 L16 -27 L15 -29Z',k.rim);
 shape(c,'M-17 -19 L-6 -15 L-5 -9 L-14 -12Z M-14 -8 L-4 -6 L-9 -2Z',k.dark);
 shape(c,'M-17 -6 Q3 -3 16 -7 L17 -1 L-16 1Z',ink);
 shape(c,'M-3 -5 L7 -6 L7 -1 L-3 0Z',pearl,ink);
 shape(c,'M0 -3 L4 -4 L4 -2 L0 -2Z',k.mid);
 shape(c,'M-14 3 L-4 2 L-8 7 L-18 7Z M9 2 L16 1 L17 4 L12 6Z',k.hot);
 c.restore();
}
function glove(c,k,hand,angle){
 at(c,hand,angle);
 const leather=grad(c,-6,-10,3,10,k.glint,k.hot,k.mid,k.dark);
 shape(c,'M-9 -7 Q-5 -12 6 -11 Q13 -10 12 -2 L11 4 Q10 10 -2 9 L-9 7Z',leather,ink,1.9);
 shape(c,'M-7 -6 Q-3 -10 5 -9 L8 -7 L-2 -6Z M9 -5 L11 -4 L10 0Z',pearl);
 shape(c,'M-7 1 Q0 -2 5 4 Q5 8 -5 9Z',k.mid,ink);
 shape(c,'M-13 -8 L-7 -8 L-6 7 L-13 8Z',grad(c,0,-8,0,8,'#ddd7e3','#77778c',ink),ink);
 shape(c,'M-12 -6 L-9 -6 L-9 -3 L-12 -3Z',k.glint);
 c.restore();
}
function arm(c,m,k,back,style){
 const shoulder=add(m.neck,back?11:-11,3);
 const hand=back?m.far:m.near;
 const elbow=joint(shoulder,hand,32,(.65-1.57*ramp(hand[0]-shoulder[0],-12,9)));
 limb(c,shoulder,elbow,19,k,back,false);
 limb(c,elbow,hand,15,k,back,true);
 at(c,shoulder,tilt(shoulder,elbow)-Math.PI/2);
 shape(c,'M-11 8 Q-14 -7 -6 -10 Q6 -15 12 -3 L10 4 L1 5 L-4 9Z',
  grad(c,-7,-8,2,7,k.rim,k.hot,k.mid,k.dark),ink,1.4);
 shape(c,'M-9 0 Q-8 -9 -1 -9 L6 -7 L-4 -6Z',k.glint);
 if(!back)shoulderTrim(c,style,k);
 c.restore();
 glove(c,k,hand,tilt(elbow,hand));
}
function head(c,m,k,p,photo,label){
 const pos=add(m.neck,6+12*Math.sin(m.lean),-23+14*(1-Math.cos(m.lean)));
 at(c,pos,m.lean);
 // Undo the parent's reflection for photos and initials.
 c.scale(p.dir,1);
 oval(c,0,1.6,22,22,ink);
 oval(c,0,0,21,21,grad(c,0,-21,0,21,k.glint,k.hot,k.mid),ink,1.3);
 const r=18.6;
 oval(c,0,0,r,r,grad(c,0,-r,0,r,k.mid,k.dark,ink),ink,.9);
 c.clip();
 const w=photo?.naturalWidth||photo?.width,h=photo?.naturalHeight||photo?.height;
 if(w&&h){
  const d=Math.min(w,h);
  c.imageSmoothingEnabled=true;
  c.drawImage(photo,(w-d)/2,(h-d)/2,d,d,-r,-r,r*2,r*2);
 }else{
  c.fillStyle=pearl;c.textAlign='center';c.textBaseline='middle';
  c.font='900 20px SC, sans-serif';
  c.fillText(Array.from(String(label||'?').trim())[0]?.toUpperCase()||'?',0,1,29);
 }
 c.restore();
}

function shadow(c,p,k){
 const h=sat(p.y/150);
 at(c,[p.x,floor]);
 c.scale(1-h*.36,.16);
 glow(c,0,2,91,'#050419ce');
 c.globalAlpha*=1-h*.7;
 oval(c,0,-2,58,22,'#0e06185c');
 if(p.energy===100)glow(c,0,0,86,k.hot+'b5');
 c.restore();
}
function arc(c,x,y,r,start,end,color,width){
 c.beginPath();c.arc(x,y,r,start,end);dye(c,null,color,width);
}
function trail(c,p,m,k,t){
 if(p.energy===100&&p.action!=='ko'){
  const pulse=.6+.25*Math.sin(t*.2);
  c.save();
  c.globalAlpha*=pulse;
  glow(c,...m.neck,66,k.hot+'85');
  for(let i=0;i<8;i++){
   const life=((t+i*7)%46)/46;
   const x=(i%2?1:-1)*(26+11*Math.cos(i*25+t*.07));
   const y=-15-life*130;
   stripe(c,[x,y],[x+1,y-4],1.7,k.glint);
  }
  c.restore();
 }
 if(p.action==='special'&&p.age<15){
  const pos=mix(m.near,m.far,.5),charge=ramp(p.age,0,12);
  at(c,pos,p.age*.4);
  glow(c,0,0,22+charge*32,k.hot);
  arc(c,0,0,36-16*charge,0,4.7,k.rim,2.4);
  arc(c,0,0,38-16*charge,3.8,7.6,k.glint,1);
  oval(c,0,0,8+charge*7,8+charge*7,pearl);
  c.restore();
 }
 if(!skill(p)&&m.extension>.05&&(p.action==='punch'||p.action==='kick')){
  const kick=p.action==='kick',pos=kick?m.front:p.chain===2?m.near:m.far;
  at(c,pos);
  c.globalAlpha*=m.extension;
  if(kick){
   const shade=grad(c,3,-10,-20,60,k.hot+'db',k.hot+'00');
   shape(c,'M13 -8 Q16 44 -42 76 Q-9 37 -9 -6Z',shade);
   shape(c,'M16 -6 Q14 39 -33 65 Q8 38 16 -6Z',k.glint);
   shape(c,'M20 5 Q15 37 -12 54 Q12 34 20 5Z',k.rim);
  }else{
   shape(c,'M-79 -6 L5 -13 L15 -1 L6 11 L-64 4 L-28 -1Z',grad(c,-80,0,8,0,k.hot+'00',k.hot+'bf'));
   stripe(c,[-49,-10],[2,-13],1.3,k.glint);
   stripe(c,[-27,10],[4,9],1.5,k.rim);
  }
  glow(c,0,0,31,k.hot+'9f');
  c.restore();
 }
}
function actor(c,p,t,side,face,label){
 const team=colors[side],k=gear(p,side),m=technique(p,pose(p,t+side*25));
 at(c,[p.x,floor-p.y]);c.scale(p.dir,1);
 trail(c,p,m,k,t);
 motion(c,p,m,k,t);
 mantle(c,p,m,k,t);
 leg(c,m,team,true,p);
 arm(c,m,k,true,p.style);
 leg(c,m,team,false,p);
 jacket(c,k,m);
 head(c,m,team,p,face,label);
 arm(c,m,k,false,p.style);
 if(p.action==='block'){
  const pulse=.6+.18*Math.cos(t*.23);
  at(c,[8,-99]);c.scale(.65,1);
  c.globalAlpha*=pulse;
  arc(c,0,0,64,-1.02,1.02,k.hot+'60',10);
  arc(c,0,0,64,-.91,.91,k.glint,3);
  arc(c,0,0,71,-.5,.44,k.rim,1);
  c.restore();
 }
 if(p.action==='hurt'&&p.stun+p.age>26){
  c.globalAlpha*=sat(p.stun/7);
  for(let i=0;i<5;i++){
   at(c,[(i-2)*14,-3],(i-2)*.11);
   const length=i%2?54:39;
   c.scale(1,length/45);
   shape(c,'M-10 2 L-9 -28 L0 -45 L7 -29 L11 0Z',
    grad(c,-5,-40,4,0,'#e6fffff2','#45bfe4bd','#1274c1aa'),'#adf7ff');
   shape(c,'M-8 -27 L-1 -40 L-2 -18 L-7 -4Z','#e7ffffbd');
   c.restore();
  }
 }
 if(p.action==='hurt'&&p.age<6){
  c.globalAlpha*=1-p.age/6;
  glow(c,...m.neck,49,'#ffb88dad');
 }
 c.restore();
}

// Arcs and speed lines follow the actual strike frames. They never imply an
// extra collision, even for the alternating punches in a flurry.
function motion(c,p,m,k,t){
 const move=skill(p),type=move?.type;
 if(p.action==='dash'||type==='fade'||type==='rush'||type==='slide'){
  const vanish=type==='fade';
  at(c,m.hip);
  c.scale(p.vx*p.dir<0?-1:1,1);
  c.globalAlpha*=vanish?.75:.51;
  const wash=grad(c,-126,0,9,0,k.hot+'00',k.hot);
  for(let i=0;i<8;i++){
   const shift=(i*17+t*7)%41,y=i*15-84;
   stripe(c,[-126+shift,y+10],[0,y],i%2?2:5,wash);
  }
  if(vanish){
   arc(c,0,-29,56,t*.2,t*.2+4,k.hot,3);
   arc(c,0,-29,61,-t*.2,-t*.2+2,k.rim,2);
  }
  c.restore();
 }
 if(!move||p.action==='special')return;
 const f=p.age;
 const alpha=ramp(f,0,move.start)*(1-ramp(f,move.end??move.start+6,move.length-1));
 if(alpha<=0)return;
 c.save();
 c.globalAlpha*=alpha;
 const flash=grad(c,-68,0,46,0,k.hot+'00',k.hot+'8a',k.rim);
 if(type==='rise'||type==='leap'){
  const rise=type==='rise';
  at(c,rise?m.far:m.front,rise?.3:1.28);
  shape(c,'M13 0 Q14 80 -85 105 Q-3 72 -8 3Z',flash);
  shape(c,'M16 0 Q17 82 -72 103 Q7 75 16 0Z',k.glint);
  shape(c,'M19 11 Q25 46 -20 81 Q30 47 19 11Z',k.rim);
  glow(c,0,0,31,k.hot+'cc');c.restore();
 }else if(type==='sweep'||type==='slide'){
  at(c,m.front);
  shape(c,'M16 -6 Q16 43 -116 20 L-35 15 L-70 4 Q3 10 16 -6Z',flash);
  shape(c,'M22 -3 Q12 34 -81 26 Q13 39 22 -3Z',k.glint);
  for(let i=0;i<5;i++){
   const x=-i*19+3*Math.sin(i+f);
   stripe(c,[x,19],[x-8,3-i*2],1.7,k.glint);
  }
  c.restore();
 }else if(type==='slam'&&f>=move.start){
  at(c,m.front);
  const reach=117,pulse=Math.sin(t*.8)*.16+1;
  c.translate(88,0);
  oval(c,0,8,reach,reach*.115,k.hot+'42',k.glint,2.4);
  for(let i=0;i<10;i++){
   const x=(i/4.5-1)*reach,h=(1.1+Math.sin(i*8)*.54)*32*pulse;
   stripe(c,[x,7],[x*1.10,-h],7,k.hot);
   stripe(c,[x*1.14,-h-3],[x*1.19,-h-10],1.6,k.glint);
  }
  c.restore();
 }else if(type==='armor'||type==='counter'){
  at(c,[17,-96]);c.scale(.7,1);
  if(type==='counter'&&p.action==='punch'){
   c.scale(2.85,.73);
   shape(c,'M13 18 Q59 9 66 -32 L78 6 L60 -7 Q35 27 13 18Z',flash);
  }
  const n=type==='counter'?6:4;
  for(let i=0;i<n;i++){
   const angle=-1.24+i*2.48/n,shine=(i+t)%4===0;
   arc(c,0,0,78,angle,angle+2.32/n,shine?k.rim:k.hot+'aa',10);
   arc(c,0,0,84,angle,angle+2.32/n,k.glint,1.4);
  }
  c.restore();
 }else if(type==='flurry'||type==='rush'){
  for(let i=0;i<5;i++){
   const y=-140+i*12,x=87+14*Math.sin(i*14+f*.9);
   stripe(c,[22,y+5],[x,y],4,k.hot+'95');
   stripe(c,[x-20,y],[x,y],1.3,k.glint);
  }
 }else if(type==='grab'){
  const [x,y]=mix(m.near,m.far,.5);
  for(let i=0;i<4;i++){
   const a=f*.27+i*tau/4;
   arc(c,x,y,33,a,a+1,k.hot,4);
   arc(c,x,y,35,a,a+1,k.glint,1.2);
  }
 }
 c.restore();
}
function styledShot(c,shot,k){
 const {type,age:f,style}=shot;
 const heavy=shot.skill===2;
 if(type==='meteor')c.rotate(1.13);
 else if(type==='wave')c.scale(1,.7);
 const radius=heavy&&type!=='fan'?29:17;
 const smear=grad(c,-112,0,20,0,k.hot+'00',k.hot+'bd',k.glint);
 glow(c,0,0,radius*2.65,k.hot+'d9');
 if(type==='pierce'){
  shape(c,'M33 0 L-11 -15 L-4 -7 L-151 -14 L-123 0 L-151 14 L-4 7 L-11 15Z',smear);
  shape(c,'M31 0 L-8 -10 L-3 -3 L-119 0 L-3 3 L-8 10Z',pearl);
  for(let i=0;i<3;i++){
   const x=-(f*6+i*30)%90;
   oval(c,x,0,7,23,null,k.glint,1.3);
  }
 }else if(type==='fan'){
  shape(c,'M-79 -6 Q-9 -5 5 -19 L19 0 L4 17 Q-15 2 -79 8Z',smear);
  at(c,[0,0],f*.33);
  for(let i=0;i<3;i++){
   c.rotate(tau/3);
   shape(c,'M-5 0 Q-8 -18 13 -24 Q4 -16 6 -1Z',k.rim,pearl,1.2);
  }
  oval(c,0,0,7,7,pearl);c.restore();
 }else if(type==='wave'){
  if(style===5){
   shape(c,'M18 37 L25 -21 L10 -15 L0 -49 L-13 -6 L-36 -27 L-32 31 L-72 0 L-55 40Z',smear);
   shape(c,'M21 -18 L8 17 L14 4Z M-1 -39 L-8 -1 L-3 12Z M-32 -19 L-20 21 L-27 4Z',pearl);
  }else{
   shape(c,'M-121 36 Q-34 25 -15 -15 Q16 -48 25 -1 Q12 -13 9 3 Q-2 28 24 31Z',smear);
   shape(c,'M19 -12 Q2 -19 -14 11 Q-24 27 -74 31 Q-24 20 -17 -1 Q2 -31 19 -12Z',pearl);
  }
  stripe(c,[-74,34],[15,34],2.7,k.glint);
 }else if(type==='echo'||type==='blast'){
  const metal=type==='blast';
  at(c,[0,0],f*.18);
  for(let i=0;i<(metal?8:3);i++){
   c.rotate(tau/(metal?8:3));
   shape(c,metal?'M-10 -26 L-6 -36 L6 -36 L10 -26 L3 -16Z':
    'M-13 9 C-37 -9 -20 -41 18 -34 C-6 -27 13 -14 2 0Z',
    grad(c,-5,-34,3,-4,k.glint,k.hot,k.mid),k.rim,1.2);
  }
  oval(c,0,0,18,18,k.dark,k.glint,2);
  arc(c,0,0,12,0,4.5,k.hot,5);oval(c,0,0,6,6,k.glint);c.restore();
 }else if(type==='meteor'||style===4){
  if(!heavy)c.scale(.65,.65);
  shape(c,'M15 -22 L-68 -41 L-49 -21 L-119 -33 L-82 -9 L-143 -8 L-51 26 L-63 7 L-4 29Z',smear);
  shape(c,'M19 5 L-3 -21 L-68 -15 L-37 -4 L-97 -10 L-3 21Z',k.rim);
  oval(c,0,0,22,22,k.glint,pearl,2);
  for(let i=0;i<6;i++){
   const x=-(f*9+i*19)%120,y=30*Math.cos(i*2);
   stripe(c,[x,y],[x-10,y+3],2,k.rim);
  }
 }else if(type==='fade'){
  at(c,[0,0],f*.14);
  oval(c,0,0,15,15,ink,k.glint,1.9);
  for(let i=0;i<4;i++){
   c.rotate(tau/4);
   shape(c,'M-8 -8 L-5 -23 L7 -29 L-1 -18 L8 -8Z',k.hot,k.glint);
  }
  oval(c,0,0,7,7,k.mid,k.glint,1);c.restore();
 }else if(style===5){
  shape(c,'M22 0 L-34 -21 L-22 -8 L-89 2 L-13 10 L-23 23Z',smear);
  shape(c,'M21 0 L-16 -5 L-5 0 L-15 8Z',k.glint);
 }else{
  shape(c,'M26 0 L-31 -26 L-21 -9 L-86 -19 L-55 1 L-132 5 L-29 12 L-40 23Z',smear);
  for(let i=0;i<3;i++){
   at(c,[0,(i-1)*11],.19*Math.sin(f+i));
   shape(c,'M15 0 L-32 -6 L-19 1 L-89 7 L-12 5 L-17 0Z',pearl);
   c.restore();
  }
 }
}

function energy(c,shot){
 const k=gear(shot,shot.side);
 at(c,[shot.x,floor-shot.y]);
 c.scale(shot.dir,1);
 if(shot.type){styledShot(c,shot,k);c.restore();return}
 const pulse=1+.09*Math.sin(shot.age*1.3);
 c.scale(pulse,pulse);
 glow(c,0,0,66,k.hot);
 shape(c,'M11 -16 L-97 -24 L-49 -10 L-116 5 L-55 5 L-86 19 L6 18Z',
  grad(c,-102,0,4,0,k.hot+'00',k.hot));
 shape(c,'M-81 -14 Q25 -37 18 2 Q12 26 -90 14 L-36 6 L-68 -2 L-22 -8Z',
  grad(c,-81,0,20,0,k.rim+'00',k.rim,pearl));
 arc(c,0,0,23,-1.95,1.62,k.glint,3);
 arc(c,0,0,27,-1.12,1.1,k.rim,1.5);
 oval(c,0,0,16,14,pearl);
 for(let i=0;i<6;i++){
  const x=-((shot.age*6+i*31)%89),y=(i%2?-1:1)*(18+7*Math.cos(i*4));
  stripe(c,[x,y],[x-11,y],1.7,k.rim);
 }
 c.restore();
}
function impact(c,e){
 const k=gear(e,e.side),life=sat(e.age/18),spread=1-(1-life)**2;
 at(c,[e.x,floor-e.y]);
 c.globalAlpha*=1-life;
 if(e.kind==='jump'||e.kind==='dash'){
  if(e.kind==='dash'){c.scale(1.42,.84);oval(c,0,0,20+spread*54,spread*9,null,k.hot,2.4)}
  oval(c,0,0,10+spread*54,spread*8,null,'#ffdbcfa0',1.8);
  for(let i=0;i<8;i++){
   const x=(i%2?1:-1)*(8+spread*(33+14*Math.cos(i)));
   oval(c,x,-spread*(10+7*Math.sin(i*7)),7,2.3,'#ffdfc768');
  }
 }else{
  const blocked=e.kind==='guard',burst=e.kind==='burst';
  const base=blocked?'#a1eeff':burst||e.skill>=0?k.hot:'#ff9528';
  const radius=burst?77:blocked?44:57;
  if(blocked)c.scale(.53,1.14);
  if(burst)c.globalAlpha*=e.skill===2?.77:.45;
  glow(c,0,0,radius,base+'d5');
  oval(c,0,0,6+spread*radius,6+spread*radius,null,base,3*(1-life)+.3);
  oval(c,0,0,3+spread*radius*.75,3+spread*radius*.75,null,'#fff1c2a0',1);
  for(let i=0;i<14;i++){
   const a=i/14*tau+Math.sin(7*i)*.13;
   const d=radius*(.6+.5*Math.cos(i*7)**2);
   const r0=spread*d,r1=r0+(1-life)*d*.72,w=1+3*(1-life);
   at(c,[0,0],a);
   c.beginPath();c.moveTo(r0,-w*.46);c.lineTo(r1,0);c.lineTo(r0,w*.46);c.closePath();
   dye(c,i%3?pearl:base);
   c.restore();
  }
  if(e.age<6){
   const flash=1-e.age/6;
   oval(c,0,0,16*flash,16*flash,pearl);
  }
 }
 c.restore();
}

export function drawFighters(c,s,faces=[],labels=[]){
 c.save();c.lineCap='round';c.lineJoin='round';
 for(const side of [0,1])shadow(c,s.players[side],gear(s.players[side],side));
 // Let the striking arm or leg overlap the rival's guard at close range.
 const lead=s.players[0].action==='kick'||s.players[0].action==='punch';
 for(const side of lead?[1,0]:[0,1])actor(c,s.players[side],s.tick,side,faces[side],labels[side]);
 for(const ball of s.shots)energy(c,ball);
 for(const e of s.effects)impact(c,e);
 c.restore();
}
