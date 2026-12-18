import {clamp,sign} from './duel-model.mjs';
import {drawPlayer} from './duel-player.mjs';
import {shuttleAt,MAX_HOLD} from './duel-movement.mjs';

const palette=['#56deff','#ff875c'];
function line(c,x,y,u,v,col,w=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function oval(c,x,y,w,h,col){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
}
function poly(c,points,col,edge,width=1){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
 c.fillStyle=col;c.fill();
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function shuttle(c,p,angle,scale=1){
 c.save();c.translate(p.x,p.y);c.rotate(angle);c.scale(scale,scale);
 c.shadowColor='#d3ffff';c.shadowBlur=10;
 poly(c,[[-3,-4],[-20,-10],[-21,10],[-3,4]],'#fff','#173370',1.8);
 c.shadowBlur=0;line(c,-20,-4,-4,-1,'#8baada',1.4);line(c,-20,4,-4,1,'#8baada',1.4);
 line(c,-16,-7,-16,7,'#acf1ff',2);
 oval(c,0,0,6.6,6.6,'#0b2143');oval(c,.3,0,5.25,5.25,'#edff64');oval(c,1,-1.7,3,2,'white');
 c.restore();
}

// A single court-space projection. Net, sidelines, player feet, flight path,
// shadows and markers are anchored to the same perspective at every size.
export function project(x,z,h=0){
 const k=1/(1-z*.000602);
 const base=284+.258*k*z;
 const height=h*.765*k;
 const sky=base-24;
 const lift=height<sky*.72?height:sky*(1-.28*Math.exp(-((height/sky)-.72)/.28));
 return {x:600+.91*k*x,y:base-lift,k};
}
function fromWorld(point,view){
 const s=sign(view);
 return project(point.x*s,point.z*s,point.h||0);
}
function surface(c,coords,fill){
 poly(c,coords.map(([x,z])=>{const p=project(x,z);return [p.x,p.y]}),fill);
}
function stadium(c,img){
 const gradient=(top,bot,...colors)=>{
  const g=c.createLinearGradient(0,top,0,bot);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
 };
 c.fillStyle='#061331';c.fillRect(0,0,1200,600);
 if(img.naturalWidth){
  // Panoramic strip of spectator stands beneath the arena lights.
  c.drawImage(img,0,405,img.naturalWidth,370,0,3,1200,125);
  c.save();
  c.globalCompositeOperation='screen';
  c.globalAlpha=.9;
  c.drawImage(img,0,0,img.naturalWidth,310,0,-12,1200,104);
  c.restore();
 }
 c.fillStyle=gradient(91,126,'#112469','#07173d','#19337e');
 c.fillRect(0,96,1200,29);
 for(let i=0;i<8;i++){
  const x=i*150;
  line(c,x,97,x,124,'#4d74c7',.8);
  c.save();c.translate(x+75,117);c.transform(1,0,-.17,1,0,0);
  c.fillStyle=i%3?'#d9faff':'#dcff61';c.textAlign='center';c.font='900 16px Arial';c.fillText('NEWTOP',0,0);
  for(let n=0;n<3;n++)line(c,-63+n*5,-1,-63+n*5,-12,n===2?'#ccff55':'#5caff8',3);
  c.restore();
 }
 line(c,0,96,1200,96,'#51b7f4',2);
 c.fillStyle=gradient(125,600,'#103b84','#1755b5','#0d3a92','#072460');c.fillRect(0,125,1200,475);
 line(c,0,125,1200,125,'#70c6fb',2);
 for(let i=0;i<=8;i++){
  line(c,0,134+i*50,1200,134+i*50,'#ffffff0d');
 }
 for(const s of [-1,1]){
  for(let i=0;i<=7;i++){
   const x=s*(437+i*16);
   surface(c,[[x,-950],[x+7*s,-950],[x+7*s,790],[x,790]],'#5bc1ff0b');
  }
  for(const [x,z] of [[s*455,328],[s*583,-207]]){
   const a=project(x,z);
   c.save();c.translate(a.x,a.y);c.rotate(.82*s);c.transform(.92,0,.14,1.35,0,0);
   c.fillStyle='#92c6ff6a';c.font='italic 1000 23px Arial';c.textAlign='center';c.fillText('NEWTOP',0,0);c.restore();
  }
  const lamp=c.createRadialGradient(600+476*s,97,5,600+476*s,160,368);
  lamp.addColorStop(0,'#acf3ff54');lamp.addColorStop(1,'#44aeff00');
  c.fillStyle=lamp;c.fillRect(0,125,1200,475);
 }
 surface(c,[[-359,-752],[359,-752],[359,763],[-359,763]],gradient(137,610,'#10727f','#108c93','#057379','#005568'));
 surface(c,[[-305,-670],[305,-670],[305,670],[-305,670]],gradient(150,575,'#138b98','#12a4a0','#0b918a','#07767d'));
 for(let i=0;i<24;i+=2){
  const z=-670+i*1340/24;
  surface(c,[[-304,z],[304,z],[304,z+1340/24],[-304,z+1340/24]],'#0937600d');
 }
 for(const s of [-1,1]){
  surface(c,[[259*s,-670],[305*s,-670],[305*s,670],[259*s,670]],'#00395b25');
  for(const x of [259*s,305*s])surface(c,[[x-1.6,-671],[x+1.6,-671],[x+1.6,671],[x-1.6,671]],'#e4fff9');
  surface(c,[[-1.6,198*s],[1.6,198*s],[1.6,670*s],[-1.6,670*s]],'#e4fff9');
  for(const z of [198*s,594*s,670*s]){
   const a=project(-305,z),b=project(305,z);
   line(c,a.x,a.y,b.x,b.y,'#e4fff9',Math.max(1.7,a.k*2.35));
  }
 }
 const light=c.createRadialGradient(600,288,2,600,288,480);
 light.addColorStop(0,'#8cfff820');light.addColorStop(1,'#4bdcee00');
 c.fillStyle=light;c.fillRect(0,125,1200,480);
 const edge=c.createLinearGradient(0,0,1200,0);
 for(const [n,col] of [[0,'#00083260'],[.27,'#05145300'],[.73,'#05145300'],[1,'#00083260']])edge.addColorStop(n,col);
 c.fillStyle=edge;c.fillRect(0,0,1200,600);
 surface(c,[[-305,0],[305,0],[312,35],[-312,35]],'#00193427');
}
function mesh(c){
 const l=project(-305,0).x,r=project(305,0).x,y=project(0,0,110).y;
 // Transparent squares keep the feet of the rear player visible through the net.
 c.fillStyle='#06164338';c.fillRect(l,y,r-l,48);
 c.lineWidth=.85;c.strokeStyle='#04133367';c.beginPath();
 for(let x=l;x<=r;x+=6){c.moveTo(x,y);c.lineTo(x,y+48)}
 for(let i=1;i<=8;i++){c.moveTo(l,y+i*6);c.lineTo(r,y+i*6)}
 c.stroke();
 line(c,l,y+48,r,y+48,'#041b4bde',1.8);
 c.beginPath();c.moveTo(l,y-2);c.quadraticCurveTo(600,y+3,r,y-2);
 c.strokeStyle='#0525586b';c.lineWidth=7;c.stroke();
 c.strokeStyle='#fff';c.lineWidth=4;c.stroke();
 for(const x of [l,r]){
  oval(c,x,286,24,5,'#001a4e7a');
  line(c,x,y-5,x,282,'#071538',12);
  line(c,x-1,y-5,x-1,281,'#3371bd',7);
  line(c,x-3,y-5,x-3,281,'#8edbff',2.2);
  line(c,x,y-7,x,y+3,'#ffde47',11);
  poly(c,[[x-9,275],[x+9,275],[x+14,286],[x-14,286]],'#122a60','#08173c',2);
  line(c,x-9,276,x+8,276,'#8ddaff',2);
 }
}
function athlete(c,g,p,ms,time,hold){
 const {m,f,charge,side:view}=g;
 const side=p.side,back=side===view,dir=back?1:-1;
 const a=project(sign(view)*p.x,dir*p.z);
 const scale=1.015*a.k**.86;
 const serve=m.phase==='serve'&&side===m.turn;
 const hitter=f&&side===f.side&&ms<312;
 const preparation=f&&side===m.turn&&charge;
 let pose=serve?'serve':'idle',swing=0,shot='clear',handX=58,handY=-135,jump=0;
 if(m.phase==='over')pose=m.games[side]===2?'win':'lose';
 if(hitter||preparation){
  const first=hitter&&m.rally===1;
  if(first)pose='serve';
  const timer=hitter?ms:ms-charge.at;
  shot=hitter?f.kind:charge.kind;
  swing=clamp(.35+timer*(timer<0?.35/180:.65/310),0,1);
  const target=fromWorld(shuttleAt(f,hitter?0:charge.at),view);
  handX=(target.x-a.x)/scale;
  const height=(a.y-target.y)/scale;
  const spring=Math.max(0,Math.min(1,1-(timer/(timer<0?215:310))**2));
  jump=clamp((height-(shot==='smash'?142:184))/84,0,1)*spring;
  handY=clamp(jump*84-height,-205,-27);
 }
 else if(g.whiff?.side===side&&g.ms<g.recover){
  swing=clamp((g.ms-g.whiff.at)/255,0,1);
  shot=g.whiff.kind;
  handX=(g.whiff.dx||dir)*65;
  handY=shot==='smash'?-185:-123;
 }else if(hold?.side===side&&!serve){
  // The racket winds up from input alone, independent of the incoming path.
  swing=.132*clamp((performance.now()-hold.begin)/(MAX_HOLD*.45),0,1);
  shot=hold.kind;
  handX=(hold.dx||dir)*65;
  handY=shot==='smash'?-180:-126;
 }
 const foot=scale*(1-.18*jump);
 oval(c,a.x,a.y+2,46*foot,8*foot,'#021a383b');
 oval(c,a.x,a.y,31*foot,5*foot,'#01183455');
 c.save();c.translate(a.x,a.y-jump*84*scale);c.scale(scale,scale);
 drawPlayer(c,{role:g.roles?.[side],side,back,time,vx:p.vx*sign(view),vz:p.vz*dir,jump,swing,shot,pose,handX,handY});
 if(serve)shuttle(c,{x:back?-30:30,y:-89},back?1.08:2.14,1.02);
 c.restore();
}
function flying(c,g,ms){
 const {f,side:view}=g;
 const at=t=>fromWorld(shuttleAt(f,t),view);
 const p=at(ms),prev=at(ms-18);
 const angle=Math.atan2(p.y-prev.y,p.x-prev.x);
 const color=f.kind==='smash'?'#ffbf57':palette[f.side];
 c.save();c.lineCap='round';
 let end=p;
 for(let i=0;i<12;i++){
  const t=ms-(i+1)*(f.kind==='smash'?9:11);
  if(t<0)break;
  const a=at(t);
  c.globalAlpha=(12-i)/17;line(c,a.x,a.y,end.x,end.y,color,(12-i)*.94);
  line(c,a.x,a.y,end.x,end.y,'#ffffff',2.7);end=a;
 }
 if(ms<205){
  c.globalAlpha=1-ms/205;
  const o=at(0);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
   const r=ms*.21+6,k=r+(i%2===0?18:8);
   line(c,o.x+dx*r,o.y+dy*r,o.x+dx*k,o.y+dy*k,i%2?color:'#ecff88',3);
  }
 }
 c.restore();
 shuttle(c,p,angle,Math.max(c.canvas.clientWidth<700?1.55:.93,p.k*1.08));
}
export function createCourt(canvas){
 const scale=matchMedia('(pointer:coarse)').matches?1.25:1.55;
 const c=canvas.getContext('2d',{alpha:false}),img=new Image();
 canvas.width=1200*scale;canvas.height=600*scale;
 const layer=()=>{
  const canvas=document.createElement('canvas');
  canvas.width=1200*scale;canvas.height=600*scale;
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);return ctx;
 };
 const ground=layer(),net=layer();
 mesh(net);
 const build=()=>stadium(ground,img);
 img.onload=build;img.src=document.querySelector('#stadium').href;build();
 const blit=buf=>{c.setTransform(1,0,0,1,0,0);c.drawImage(buf.canvas,0,0);c.setTransform(scale,0,0,scale,0,0)};
 return function draw(g,ms,time,hold){
  if(!g)return;
  blit(ground);
  for(let i=1;i<=29;i++){
   const k=Math.pow(Math.max(0,Math.cos(time*(1+i%3)+i*4.3)),28);
   if(k>.07)oval(c,(i*507)%1200,41+(i*113)%48,1.8,1.8,'rgba(215,250,255,'+k*.84+')');
  }
  if(g.f){
   const ball=shuttleAt(g.f,ms),s=fromWorld({...ball,h:0},g.side);
   oval(c,s.x,s.y,12*s.k,4*s.k,'#00103296');
  }
  athlete(c,g,g.players[1-g.side],ms,time,hold);
  blit(net);
  athlete(c,g,g.players[g.side],ms,time,hold);
  if(g.f)flying(c,g,ms);
 };
}
