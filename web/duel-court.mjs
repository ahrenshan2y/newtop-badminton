import {drawAthlete} from './athlete.mjs';
import {FLOOR,NET,HOME,clamp,sign,sample,servePoint} from './duel-model.mjs';

const palette=['#56deff','#ff875c'];
const mix=(a,b,t)=>a+(b-a)*t;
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
function backdrop(c,img){
 const gradient=(y,h,...colors)=>{
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
 };
 c.fillStyle='#061331';c.fillRect(0,0,1200,600);
 if(img.naturalWidth)c.drawImage(img,0,0,1200,451);
 c.fillStyle=gradient(421,32,'#071a4f','#113789');c.fillRect(0,421,1200,32);
 for(let i=0;i<8;i++){
  const x=i*150;
  line(c,x,422,x,450,'#4d74c7',.8);
  c.save();c.translate(x+75,443);c.transform(1,0,-.17,1,0,0);
  c.fillStyle='#b9eaff';c.textAlign='center';c.font='900 17px Arial';c.fillText('NEWTOP',0,0);
  for(let n=0;n<3;n++)line(c,-63+n*5,-1,-63+n*5,-12,n===2?'#ccff55':'#5caff8',3);
  c.restore();
 }
 line(c,0,421,1200,421,'#77caff',2);
 c.fillStyle=gradient(451,149,'#0c4186','#10377b','#09205b');c.fillRect(0,451,1200,149);
 line(c,0,451,1200,451,'#69ccff',2);
 const edge='#afffff';
 poly(c,[[143,462],[1057,462],[1178,570],[22,570]],gradient(462,110,'#047783','#0ba7ae','#087282'),edge,3);
 for(let i=0;i<10;i++){
  c.fillStyle=i%2?'#9dfbff05':'#00536d08';c.fillRect(0,462+i*11,1200,11);
 }
 for(const s of [-1,1]){
  for(const d of [135,406])line(c,600+s*d,462,600+s*d*1.26,570,edge,2.4);
  line(c,600+s*144,511,600+s*512,511,edge,2);
  poly(c,[[600+s*485,580],[600+s*556,580],[600+s*590,600],[600+s*506,600]],'#60b9ff24');
 }
 for(const n of [10,98])line(c,143-n*1.12,462+n,1057+n*1.12,462+n,edge,2.5);
 line(c,600,462,600,570,'#d7ffff',3);
 const glow=c.createRadialGradient(600,524,1,600,524,538);
 glow.addColorStop(0,'#83ffff28');glow.addColorStop(1,'#83ffff00');c.fillStyle=glow;c.fillRect(0,454,1200,146);
 // Side-on perspective, with a far post just visible through the net.
 oval(c,603,538,32,5,'#00143988');
 c.fillStyle='#102553';c.fillRect(588,NET-5,6,90);
 poly(c,[[591,NET-3],[609,NET],[609,482],[591,448]],'#0c1a47ab');
 for(let i=1;i<6;i++)line(c,590+3*i,NET,590+3*i,447+6*i,'#accaff67');
 for(let i=1;i<18;i++)line(c,591,NET+i*3.4,610,NET+i*5.25,'#d4ecff80');
 line(c,591,NET-2,610,NET,'#fff',5);
 line(c,609,NET,609,533,'#04143a',12);line(c,608,NET,608,533,'#6282b3',6);
 line(c,606,NET,606,533,'#e1faff',2);line(c,609,NET-5,609,NET+6,'#ffd144',11);
 poly(c,[[596,524],[618,524],[624,538],[591,538]],'#122a60','#08173c',2);
 line(c,596,526,618,526,'#7dbaff',2);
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
export function createCourt(canvas){
 const scale=matchMedia('(pointer:coarse)').matches?1.25:1.6;
 const c=canvas.getContext('2d',{alpha:false});
 const bg=document.createElement('canvas'),img=new Image();
 bg.width=canvas.width=1200*scale;bg.height=canvas.height=600*scale;
 const bc=bg.getContext('2d');bc.scale(scale,scale);
 img.onload=()=>backdrop(bc,img);img.src=document.querySelector('link[as=image]').href;backdrop(bc,img);
 const pos=HOME.slice(),running=[0,0];
 let previous=0;
 return function draw(m,f,ms,time,cue,charge){
  const dt=clamp(time-previous,0,.05);previous=time;
  const menu=!m||m.phase==='waiting';
  c.setTransform(1,0,0,1,0,0);c.drawImage(bg,0,0);
  c.setTransform(scale,0,0,scale,0,0);
  for(let i=1;i<=29;i++){
   const k=Math.pow(Math.max(0,Math.cos(time*(1+i%3)+i*4.3)),28);
   if(k>.07)oval(c,(i*507)%1200,348+(i*113)%68,1.8,1.8,'rgba(215,250,255,'+k*.84+')');
  }
  if(f){
   const glow=.5+.4*Math.sin(time*10);
   oval(c,f.target,FLOOR,31,6,'#011e436f');
   c.lineWidth=2.2;c.strokeStyle=cue?'#ebff72':palette[m.turn];c.beginPath();
   c.ellipse(f.target,FLOOR,19+glow*9,4+glow*2,0,0,2*Math.PI);c.stroke();
  }
  for(const side of [0,1]){
   const receiver=f&&m.turn===side,hitter=f&&f.side===side;
   const serve=!menu&&m.phase==='serve'&&m.turn===side;
   let pose=serve?'serve':'idle',swing=0,lift=0,shot='clear',contact=128;
   let target=HOME[side],size=menu?1.54:1;
   if(menu)target=side===0?213:987;
   if(m?.phase==='over')pose=m.games[side]===2?'win':'lose';
   if(hitter&&ms<320){
    const fromServe=m.rally===1;
    shot=f.kind;
    if(fromServe)pose='serve';
    target=fromServe?HOME[side]:f.x-sign(side)*65;
    swing=.35+.65*clamp(ms/288,0,1);
    contact=clamp(FLOOR-f.y,45,165);
    lift=clamp(FLOOR-f.y-165,0,132)*(1-(ms/320)**2);
   }
   if(receiver){
    const predict=charge?charge.at:Math.max(f.rise,ms);
    const p=sample(f,predict);
    target=clamp(p.x-sign(side)*65,side===0?59:671,side===0?529:1141);
    if(charge){
     shot=charge.kind;
     const wind=clamp(1-(charge.at-ms)/185,0,1);
     swing=.35*wind;
     contact=clamp(FLOOR-p.y,45,165);
     lift=clamp(FLOOR-p.y-160,0,132)*Math.sin(wind*Math.PI/2);
    }
   }
   const delta=target-pos[side],motion=clamp(delta,-720*dt,720*dt);
   if(menu||serve||hitter&&ms<55){pos[side]=target;running[side]=0}
   else{
    pos[side]+=motion;
    running[side]=mix(running[side],clamp(motion/Math.max(.001,dt*450),-1,1),Math.min(1,dt*15));
   }
   const x=pos[side],y=FLOOR-lift;
   oval(c,x,FLOOR+4,(57-lift*.16)*size,9*size,'#00173555');
   oval(c,x,FLOOR+2,36*size,5*size,'#00183d66');
   if(receiver&&cue){
    c.strokeStyle='#e7ff63';c.lineWidth=3.5;
    c.beginPath();c.ellipse(x,FLOOR,54,10,0,0,2*Math.PI);c.stroke();
   }
   c.save();c.translate(x,y);c.scale(size,size);
   drawAthlete(c,{x:0,y:0,side,time,pose,run:running[side],swing:clamp(swing,0,1),jump:lift/132,shot,contact});c.restore();
   if(serve)shuttle(c,servePoint(side),1.85+side*.64,1.08);
  }
  if(menu){
   shuttle(c,{x:600+6*Math.cos(time*2),y:356+3*Math.sin(time*2.7)},2.3,1.38);
  }
  if(f){
   const p=sample(f,ms),prev=sample(f,ms-14);
   const angle=Math.atan2(p.y-prev.y,p.x-prev.x);
   const color=f.kind==='smash'?'#ffbf57':palette[f.side];
   c.save();c.lineCap='round';
   for(let i=13;i>=1;i--){
    const t=ms-i*(f.kind==='smash'?10:7);
    if(t<0)continue;
    const a=sample(f,t),b=sample(f,t+10);
    c.globalAlpha=(14-i)/20;line(c,a.x,a.y,b.x,b.y,color,(14-i)*.94);
    line(c,a.x,a.y,b.x,b.y,'#ffffff',3);
   }
   if(ms<205){
    c.globalAlpha=1-ms/205;
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
     const r=ms*.21+6,k=r+(i%2===0?18:8);
     line(c,f.x+dx*r,f.y+dy*r,f.x+dx*k,f.y+dy*k,i%2?color:'#ecff88',3);
    }
   }
   c.restore();
   if(cue){oval(c,p.x,p.y,25,25,'#ddff4a24');c.lineWidth=2.3;c.strokeStyle='#efff8d';c.stroke()}
   shuttle(c,p,angle,canvas.clientWidth<700?1.62:1.16);
  }
 };
}
