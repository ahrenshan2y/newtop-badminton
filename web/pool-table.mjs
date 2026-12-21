import {W,H,R,pockets,guide,targets} from './pool-engine.mjs';
export const border=49,TW=W+2*border,TH=H+2*border;
export const colors=['#fffef2','#ffc61d','#1b59df','#ed302e','#8b49cb','#ff7913','#008c59','#ae2134','#11151e'];
const tau=Math.PI*2;
function linear(c,x,y,u,v,...stops){
 const g=c.createLinearGradient(x,y,u,v);
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
}
function glow(c,x,y,r,...stops){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
}
function disk(c,x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function path(c,pts,color,width){
 c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
 if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 else{c.closePath();c.fillStyle=color;c.fill()}
}
function rect(c,x,y,w,h,r,fill){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
}
function diamond(c,x,y){
 path(c,[[x-4,y],[x,y-4],[x+4,y],[x,y+4]],'#d6c6a9');
 path(c,[[x-4,y],[x,y],[x,y+4]],'#78644e');
}
function cushion(c,span,near,far){
 const a=near?30:34,b=span-(far?30:34);
 const pts=[[a-10,-20],[b+10,-20],[b,0],[a,0]];
 c.save();c.shadowColor='#002828bb';c.shadowBlur=14;c.shadowOffsetY=6;
 path(c,pts,linear(c,0,-20,0,0,'#006252','#09816b','#0c8972','#057665','#005247'));
 c.restore();
 path(c,[[a-9,-18],[b+9,-18]],'#9ae8cc62',1);
 path(c,[[a+1,-1],[b-1,-1]],'#002d2bd9',2);
 path(c,[[a-10,-20],[a+3,-2],[a,0]],'#183a32');
 path(c,[[b+10,-20],[b-3,-2],[b,0]],'#91dbc462');
 for(let i=1;i<=3;i++)diamond(c,span*i/4,-31);
}
function holes(c){
 for(const [x,y] of pockets){
  const u=x===W/2?0:x===0?-1:1,v=y===0?-1:1;
  c.save();
  c.translate(x+u*5,y+v*5);
  disk(c,0,0,36,linear(c,-28,-31,20,37,'#968876','#fff6da','#67513d','#261e17','#b4a089','#5c5547'));
  disk(c,0,0,33,'#171815');
  disk(c,0,0,30,linear(c,0,-29,0,29,'#121315','#000101','#3c332a'));
  disk(c,0,-2,25,glow(c,0,2,28,'#010205','#000205','#020808','#131e1e'));
  c.beginPath();c.arc(0,0,34,Math.PI*1.08,Math.PI*1.7);
  c.strokeStyle='#fffae977';c.lineWidth=1.2;c.stroke();c.restore();
 }
}
function table(c){
 const w=TW,h=TH,B=border;
 c.save();
 const rim=(k,r,col)=>rect(c,k-B,k-B,w-k*2,h-k*2,r,col);
 rim(0,36,'#030507');
 rim(2,34,linear(c,0,-B,0,H+B,'#d4c8ad','#544e40','#262a25','#998570','#110d09'));
 rim(5,31,'#15171a');
 rim(8,29,linear(c,-B,0,W+B,80,'#3f291f','#392218','#623e2e','#37231b','#523629','#2a1c17'));
 c.save();c.clip();
 // Fine walnut grain, fixed between frames.
 let seed=708;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<600;i++){
  const y=random()*h-B;
  c.strokeStyle=i%3?'#1e060f24':'#f8be791a';c.lineWidth=random()*1.1;
  c.beginPath();c.moveTo(-B,y);
  c.bezierCurveTo(340,y+random()*11,510,y-random()*14,W+B,y+random()*5);c.stroke();
 }
 c.fillStyle=linear(c,0,-B,0,H+B,'#fce5cd28','#0002','#0004','#ac72452b');
 c.fillRect(-B,-B,w,h);c.restore();
 rim(24,16,'#080e10');rim(27,13,'#9b7955');rim(28,12,'#10100f');
 rim(30,8,linear(c,0,0,W,0,'#065449','#0e8d75','#0c846d','#065247'));
 // The lit cloth gets subtle woven noise and a soft falloff by the rails.
 c.fillStyle=glow(c,W*.46,H*.3,605,'#21ab8e','#118f79','#0a806b','#005b4d');
 c.fillRect(-13,-12,W+26,H+24);
 const tile=document.createElement('canvas');tile.width=tile.height=160;
 const tc=tile.getContext('2d'),noise=tc.createImageData(160,160);
 for(let i=0;i<noise.data.length;i+=4){
  const l=random()>.5?255:0;
  noise.data[i]=noise.data[i+1]=noise.data[i+2]=l;noise.data[i+3]=random()*13;
 }
 tc.putImageData(noise,0,0);
 c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,0,W,H);
 c.strokeStyle='#00433522';c.lineWidth=1;
 for(let i=0;i<18;i++)c.strokeRect(i*.8,i*.8,W-1.6*i,H-1.6*i);
 path(c,[[240,0],[240,H]],'#b2ebd342',1.25);
 for(const x of [240,678]){
  disk(c,x,H/2,4,'#0e4237');disk(c,x,H/2,2.4,'#d2f6d79e');
 }
 for(let i=0;i<4;i++){
  c.save();c.translate(i===1||i===2?W:0,i>1?H:0);c.rotate(i*Math.PI/2);
  if(i%2)cushion(c,H,false,false);
  else{
   cushion(c,W/2,false,true);c.translate(W/2,0);cushion(c,W/2,true,false);
  }
  c.restore();
 }
 holes(c);
 c.save();c.translate(W*.5,H*.33);c.globalAlpha=.125;c.scale(1.13,1);
 c.fillStyle='#d3ffe6';c.textAlign='center';c.font='italic 900 29px Arial, sans-serif';
 c.fillText('NEWTOP',0,0);c.restore();
 c.restore();
}
export const ballColor=id=>colors[id>8?id-8:id];
function ball(c,id){
 const base=ballColor(id),r=R;
 c.save();
 disk(c,0,0,r,id>8?'#fffdf4':base);
 c.clip();
 if(id>8){
  c.save();c.rotate((id%3-1)*.52);c.fillStyle=base;
  c.fillRect(-r,-r*.6,2*r,1.2*r*.98);c.restore();
 }
 if(id){
  disk(c,0,0,id<10?8.3:9.6,'#fffef6');
  c.fillStyle='#171822';c.font='900 '+(id<10?15:13.6)+'px Arial, sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillText(String(id),0,.76);
 }
 disk(c,0,0,r,glow(c,-2.8,-3.8,19,'#ffffff0d','#ffffff00','#00061505','#0613214d','#000616af'));
 c.fillStyle='#fff9';c.beginPath();c.ellipse(-5,-9,4.7,1.8,-.4,0,tau);c.fill();
 c.fillStyle='#fff6';c.beginPath();c.ellipse(6,-8,2.7,.9,.45,0,tau);c.fill();
 c.restore();
}
// Only the visual guide is range-limited. Collision and AI queries still use
// the full table, so shortening this line cannot change the path of a shot.
export function shortGuide(balls,origin,angle){
 const d=guide(balls,origin,angle);
 const distance=Math.min(d.distance,9*R);
 const id=distance===d.distance?d.id:null;
 const end=[origin[0]+Math.cos(angle)*distance,origin[1]+Math.sin(angle)*distance];
 let exit=null;
 if(id!==null){
  const o=balls[id],a=Math.atan2(o[1]-d.y,o[0]-d.x);
  const reach=Math.min(guide(balls,o,a,id).distance,4.5*R);
  exit=[o[0]+Math.cos(a)*reach,o[1]+Math.sin(a)*reach];
 }
 return {id,end,exit};
}
function aim(c,state,origin,{angle,power,impact,spinX=0,spinY=0}){
 const [x,y]=origin;
 c.save();c.lineCap='round';
 if(!impact){
  const {id,end,exit}=shortGuide(state.balls,origin,angle);
  const ok=id===null||targets(state).includes(id);
  const color=ok?'#fffdf3e6':'#ff967a';
  path(c,[origin,end],'#001a2144',4);
  path(c,[origin,end],color,2);
  if(id!==null){
   c.beginPath();c.arc(...end,R,0,tau);
   c.fillStyle='#ffffff1c';c.fill();c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
   c.setLineDash([6,5]);
   path(c,[state.balls[id],exit],ok?'#f4fc93':color,2.5);
   c.setLineDash([]);
  }
 }
 c.translate(x,y);c.rotate(angle);
 const offset=spinX*R*.65;
 const contact=Math.sqrt(R*R-offset*offset-(spinY*R*.65)**2);
 c.translate(-contact-6-(impact?impact:power*.7),offset);
 c.shadowColor='#0007';c.shadowBlur=8;c.shadowOffsetY=7;
 path(c,[[-600,-10],[-1,-3.9],[-1,3.9],[-600,10]],linear(c,0,-7,0,7,'#905435','#fff0bc','#d49c57','#884f25'));
 c.shadowColor='transparent';
 rect(c,-13,-4,12,8,.6,'#e3e1d3');rect(c,-3,-4,4,8,.8,'#569aba');
 rect(c,-235,-6.8,75,13.6,1,linear(c,0,-7,0,7,'#03090f','#344757','#101012'));
 for(let k=0;k<4;k++)rect(c,-170-k*6,-6.5,2,13,.4,'#dca95e');
 c.restore();
}
export function makeTable(canvas){
 const c=canvas.getContext('2d'),background=document.createElement('canvas');
 const cache=new Map();
 let portrait,ratio=2;
 function resize(vertical){
  if(vertical===portrait)return;
  portrait=vertical;
  background.width=canvas.width=ratio*(portrait?TH:TW);
  background.height=canvas.height=ratio*(portrait?TW:TH);
  const bg=background.getContext('2d');
  bg.scale(ratio,ratio);
  if(portrait){bg.translate(0,TW);bg.rotate(-Math.PI/2)}
  bg.translate(border,border);table(bg);
 }
 function draw(state,balls,options={}){
  c.setTransform(1,0,0,1,0,0);
  c.drawImage(background,0,0);
  c.save();c.scale(ratio,ratio);
  if(portrait){c.translate(0,TW);c.rotate(-Math.PI/2)}
  c.translate(border,border);
  if(options.aim)aim(c,state,balls[0],options);
  for(const p of balls)if(p){
   c.save();c.translate(...p);
   if(portrait)c.rotate(Math.PI/2);
   disk(c,1,5,21,glow(c,1,5,21,'#001c1bd9','#021b1abd','#02181800'));
   c.restore();
  }
  balls.forEach((p,id)=>{
   if(!p)return;
   c.save();c.translate(...p);if(portrait)c.rotate(Math.PI/2);
   if(!cache.has(id)){
    const sprite=document.createElement('canvas');sprite.width=sprite.height=66;
    const sc=sprite.getContext('2d');sc.translate(33,33);sc.scale(2,2);ball(sc,id);
    cache.set(id,sprite);
   }
   c.drawImage(cache.get(id),-16.5,-16.5,33,33);
   c.restore();
  });
  if(options.aim&&(options.spinX||options.spinY)){
   c.save();c.translate(...balls[0]);c.rotate(options.angle);
   const x=options.spinY*R*.65,y=options.spinX*R*.65;
   disk(c,x,y,4.6,'#fff');disk(c,x,y,3.3,'#e13624');
   c.restore();
  }
  if(options.place){
   const [x,y]=balls[0];
   c.beginPath();c.arc(x,y,R+8,0,tau);
   c.strokeStyle=options.invalid?'#ff8b67':'#eaff68';c.lineWidth=3.8;c.stroke();
  }
  c.restore();
 }
 function coords(event){
  const box=canvas.getBoundingClientRect(),u=(event.clientX-box.left)/box.width,v=(event.clientY-box.top)/box.height;
  return [(portrait?1-v:u)*TW-border,(portrait?u:v)*TH-border];
 }
 return {resize,draw,coords};
}
