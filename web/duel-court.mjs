import {clamp,sign} from './duel-model.mjs';
import {drawPlayer} from './duel-player.mjs';
import {shuttleAt,MAX_HOLD} from './duel-movement.mjs';
import {createCamera} from './duel-camera.mjs';
import {arena,net} from './duel-stadium.mjs';
import {createRadar} from './duel-radar.mjs';
import {drawShuttle} from './duel-shuttle.mjs';
export {project} from './duel-camera.mjs';

const palette=['#56deff','#ff875c'];
function line(c,x,y,u,v,col,w=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function oval(c,x,y,w,h,col){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
}
function athlete(c,g,p,ms,time,hold,cam){
 const {m,f,charge,side:view}=g;
 const side=p.side,back=side===view,dir=back?1:-1;
 const x=sign(view)*p.x,z=dir*p.z;
 const a=cam.project(x,z),head=cam.project(x,z,143);
 const scale=a.k**.9*(cam.width<1000?1.13:1);
 const lean=(head.x-a.x)/(143*scale);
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
  const target=cam.world(shuttleAt(f,hitter?0:charge.at),view);
  const height=(a.y-target.y)/scale;
  const spring=Math.max(0,Math.min(1,1-(timer/(timer<0?215:310))**2));
  jump=clamp((height-(shot==='smash'?142:184))/84,0,1)*spring;
  handY=clamp(jump*84-height,-205,-27);
  handX=(target.x-a.x)/scale-lean*height;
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
 c.save();c.translate(a.x,a.y);
 c.transform(scale,0,-lean*scale,scale,0,0);c.translate(0,-jump*84);
 drawPlayer(c,{role:g.roles?.[side],side,back,time,vx:p.vx*sign(view),vz:p.vz*dir,jump,swing,shot,pose,handX,handY});
 if(serve)drawShuttle(c,{x:back?-30:30,y:-89},{x:dir*.52,y:1,z:0},1.06,0);
 c.restore();
}

// These cues use only the current physical centre and its vertical projection
// onto the floor. Neither uses the end of the arc, an aim or a return window.
function plumb(c,cam,ball,view,small){
 const top=cam.world(ball,view),foot=cam.world({...ball,h:0},view);
 const {x,y,k}=foot,high=clamp(ball.h/245,0,1);
 const size=Math.max(small?1.25:.84,k),rx=size*(12+4*high),ry=rx*cam.sin;
 c.save();
 const shadow=c.createRadialGradient(x,y,0,x,y,rx*2.15);
 shadow.addColorStop(0,'#000d33ca');shadow.addColorStop(.42,'#001d48a6');shadow.addColorStop(1,'#00103000');
 c.translate(x,y);c.scale(1,cam.sin);
 // The shadow stays on the playing surface, including during jump smashes.
 c.translate(-x,-y);
 oval(c,x,y,rx*2.15,rx*2.15,shadow);
 c.restore();
 oval(c,x,y,rx,ry,'#071933d9');
 oval(c,x,y,rx*.47,ry*.55,'#eeff72');
 if(y-top.y<24)return;
 c.save();c.lineCap='round';
 const lg=c.createLinearGradient(x,y,top.x,top.y);
 lg.addColorStop(0,'#edff92e5');lg.addColorStop(.55,'#f1ffbd85');lg.addColorStop(1,'#edffaf40');
 const weight=small?3:2.2;
 c.setLineDash([weight*1.65,weight*3.1]);
 line(c,x,y,top.x,top.y,'#04183566',weight+1.6);
 line(c,x,y,top.x,top.y,lg,weight);
 c.restore();
}
function flying(c,g,ms,cam,ball,small){
 const {f,side:view}=g;
 const at=t=>cam.world(shuttleAt(f,t),view);
 const p=cam.world(ball,view);
 if(ms>=f.duration){
  drawShuttle(c,p,{x:sign(view)*sign(f.side),y:.27,z:.35},(small?.75:.32)+p.k*.94,0);
  return;
 }
 const delta=ms<2?cam.velocity(ball,shuttleAt(f,ms+2),view):
  cam.velocity(shuttleAt(f,ms-2),ball,view);
 const color=f.kind==='smash'?'#ffbf57':palette[f.side];
 const size=(small?.75:.32)+p.k*(small?1.04:.94);
 c.save();c.lineCap='round';
 let end=p;
 for(let i=0;i<10;i++){
  const t=ms-(i+1)*(f.kind==='smash'?8:10);
  if(t<0)break;
  const a=at(t);
  c.globalAlpha=(10-i)/15;line(c,a.x,a.y,end.x,end.y,color,(10-i)*size*.75);
  line(c,a.x,a.y,end.x,end.y,'#ffffff',size*1.65);end=a;
 }
 if(ms<168){
  c.globalAlpha=1-ms/168;
  const o=at(0);
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5,dx=Math.cos(a),dy=Math.sin(a);
   const r=ms*.21+6,k=r+(i%2===0?18:8);
   line(c,o.x+dx*r,o.y+dy*r,o.x+dx*k,o.y+dy*k,i%2?color:'#ecff88',3);
  }
 }
 c.restore();
 drawShuttle(c,p,delta,size,ms*.012);
}
export function createCourt(canvas){
 const c=canvas.getContext('2d',{alpha:false}),img=new Image();
 const radar=createRadar(canvas.parentElement);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const ground=document.createElement('canvas'),floor=ground.getContext('2d',{alpha:false});
 let cam,scale,offset=0,stamp=0,previous=null,resized=true,small;
 function texture(){
  if(!cam)return;
  cam.track(0);
  floor.setTransform(scale,0,0,scale,112*scale,0);
  arena(floor,cam,img);
 }
 function fit(){
  const {clientWidth:w,clientHeight:h}=canvas;
  if(!w||!h)return false;
  // A portrait phone gets a taller camera frustum, never a stretched court.
  const aspect=clamp(w/h,.965,1.60);
  const height=Math.round(750+200*(1.60-aspect)/.635);
  const width=Math.round(aspect*height);
  cam=createCamera(width,height);
  small=w<680;
  scale=clamp(w*(window.devicePixelRatio||1)/width,1,1.6);
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  ground.width=Math.round((width+224)*scale);ground.height=canvas.height;
  texture();resized=false;
  return true;
 }
 new ResizeObserver(()=>{resized=true}).observe(canvas);
 img.onload=texture;img.src=document.querySelector('#stadium').href;
 return function draw(g,ms,time,hold,badge){
  if(!g){if(previous)radar(null,null);previous=null;return}
  if((!cam||resized)&&!fit())return;
  const {width,height}=cam;
  const eye=g.players[g.side];
  // A small, damped dolly follows footwork only. Both same-screen players
  // share a stable centred camera. No camera movement anticipates the shot.
  const target=reduced.matches||g.mode==='local'?0:eye.x*sign(g.side)*.225;
  const dt=clamp(time-stamp,0,.065);
  offset=previous===g?offset+(target-offset)*(1-Math.exp(-dt*6.8)):target;
  previous=g;stamp=time;
  cam.track(offset);
  c.setTransform(scale,0,0,scale,0,0);
  c.save();
  const pan=cam.planeShift(0),shear=(cam.planeShift(height)-pan)/height;
  c.transform(1,0,shear,1,pan,0);
  c.drawImage(ground,-112,0,width+224,height);c.restore();
  const ball=g.f?shuttleAt(g.f,ms):null;
  radar(g,ball);
  if(ball)plumb(c,cam,ball,g.side,small);
  athlete(c,g,g.players[1-g.side],ms,time,hold,cam);
  net(c,cam);
  athlete(c,g,eye,ms,time,hold,cam);
  // Keep the cork readable on body shots that cross a player silhouette.
  if(ball)flying(c,g,ms,cam,ball,small);
  if(badge){
   const p=g.players[g.m.turn];
   const foot=cam.project(sign(g.side)*p.x,(p.side===g.side?1:-1)*p.z);
   badge.style.left=(100*foot.x/width).toFixed(2)+'%';
   badge.style.top='min(calc('+(100*foot.y/height).toFixed(2)+'% + 1.4em), 100% - 1.3em)';
  }
 };
}
