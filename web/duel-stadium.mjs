// The arena floor is a plane in centimetres. Its texture is drawn once with
// extra space at the edges for the camera's lateral motion.
function line(c,a,b,col,w=1){
 c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function poly(c,points,fill){
 c.beginPath();points.forEach(({x,y},i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
 c.fillStyle=fill;c.fill();
}
function shade(c,from,to,...colors){
 const g=c.createLinearGradient(0,from,0,to);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
 return g;
}
export function arena(c,cam,img){
 const {width:w,height:h,project:p}=cam;
 const cy=p(0,-920).y,left=-112,right=w+112;
 const ground=(x,z,u,v,fill)=>poly(c,[p(x,z),p(u,z),p(u,v),p(x,v)],fill);
 const horizon=(y,col,weight)=>line(c,{x:left,y},{x:right,y},col,weight);
 c.fillStyle='#061331';c.fillRect(left,0,right-left,h);
 if(img.naturalWidth){
  c.drawImage(img,0,405,img.naturalWidth,370,left,0,right-left,cy);
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.82;
  c.drawImage(img,0,0,img.naturalWidth,310,left,-9,right-left,cy*.93);
  c.restore();
 }
 const panel=cy-27;
 c.fillStyle=shade(c,panel,cy,'#0c2964','#07173d','#19337e');c.fillRect(left,panel,right-left,27);
 horizon(panel,'#51b7f4',2);
 for(let i=-6;i<=6;i++){
  const x=w/2+i*148;
  c.save();c.translate(x,cy-7);c.transform(1,0,-.17,1,0,0);
  c.fillStyle=i%3?'#d9faff':'#dcff61';c.textAlign='center';c.font='900 16px Arial';c.fillText('NEWTOP',0,0);
  for(let n=0;n<3;n++)line(c,{x:-58+n*5,y:0},{x:-58+n*5,y:-11},n===2?'#ccff55':'#5caff8',3);
  c.restore();
 }
 c.fillStyle=shade(c,cy,h,'#103b84','#1755b5','#0d3a92','#061c55');c.fillRect(left,cy,right-left,h);
 horizon(cy,'#70c6fb',2);
 for(let z=-850;z<760;z+=110)horizon(p(0,z).y,'#d7f0ff16',1);
 for(const s of [-1,1]){
  for(let i=0;i<10;i++){
   const x=s*(437+i*16);
   ground(x,-915,x+s*7,780,'#6ac9ff12');
  }
  for(const z of [-320,308]){
   const pos=p(s*431,z);
   c.save();c.translate(pos.x,pos.y);c.scale(pos.k,pos.k);
   c.rotate(Math.atan2(cam.sin,Math.abs((p(431,z+20).x-p(431,z).x)/20/pos.k**2))*s);
   c.transform(.91,0,.2,1.15,0,0);
   c.fillStyle='#aedaff71';c.font='italic 1000 26px Arial';c.textAlign='center';c.fillText('NEWTOP',0,0);c.restore();
  }
  const lamp=c.createRadialGradient(w/2+452*s,cy,6,w/2+452*s,cy,355);
  lamp.addColorStop(0,'#acf3ff54');lamp.addColorStop(1,'#44aeff00');
  c.fillStyle=lamp;c.fillRect(left,cy,right-left,h);
 }
 ground(-371,-808,371,778,'#021e6077');
 ground(-363,-800,363,775,shade(c,cy,h,'#0e626f','#0a7d88','#015169'));
 ground(-305,-670,305,670,shade(c,cy,h,'#0b808d','#0da2a0','#078a82','#07666a'));
 // Alternating one-metre mat sections and the regulation service lines
 // provide a stable scale even as the camera drifts with the receiver.
 for(let z=-600;z<670;z+=200)ground(-304,z,304,Math.min(z+100,670),'#03365915');
 for(const s of [-1,1]){
  const edge=305*s;
  ground(259*s,-670,edge,670,'#00365429');
  for(const x of [259*s,edge])ground(x-1.8,-672,x+1.8,672,'#e5fff7');
  ground(-1.8,198*s,1.8,670*s,'#e5fff7');
  for(const z of [198*s,594*s,670*s]){
   const a=p(-305,z),b=p(305,z);
   line(c,a,b,'#efffff',Math.max(1.7,a.k*2.7));
  }
  for(let j=-13;j<=13;j++){
   const z=j*50,major=j%2===0;
   line(c,p(s*329,z),p(s*(major?346:337),z),major?'#94dfd2b0':'#70dbce5e',major?2.1:1.2);
  }
  for(const z of [-670,-198,198,670]){
   const a=p(s*309,z),b=p(s*359,z);
   line(c,a,b,'#dbfff9b8',1.8*a.k);
  }
 }
 const light=c.createRadialGradient(w/2,cam.netY,2,w/2,cam.netY,h*.68);
 light.addColorStop(0,'#8cfff820');light.addColorStop(1,'#4bdcee00');
 c.fillStyle=light;c.fillRect(left,cy,right-left,h);
 const edge=c.createLinearGradient(0,0,w,0);
 for(const [n,col] of [[0,'#00083260'],[.27,'#05145300'],[.73,'#05145300'],[1,'#00083260']])edge.addColorStop(n,col);
 c.fillStyle=edge;c.fillRect(left,0,right-left,h);
 ground(-305,5,305,56,'#00183523');
 for(let z=8;z<=56;z+=8)line(c,p(-305,z),p(305,z),'#032c4838',1);
 line(c,p(-305,57),p(305,57),'#01304455',3);
 for(let x=-305;x<=305;x+=10)line(c,p(x,8),p(x,56),'#04294838',1);
}
export function net(c,cam){
 const p=cam.project,top=x=>p(x,0,110+2*(x/305)**2),bottom=x=>p(x,0,43);
 poly(c,[top(-305),top(305),bottom(305),bottom(-305)],'#07183c32');
 c.strokeStyle='#06112c8c';c.lineWidth=.9;c.beginPath();
 for(let i=0;i<=86;i++){
  const x=i*610/86-305,a=top(x),b=bottom(x);
  c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
 }
 for(let i=1;i<10;i++){
  const a=p(-305,0,43+i*6.8),b=p(305,0,43+i*6.8);
  c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
 }
 c.stroke();
 line(c,bottom(-305),bottom(305),'#041b4bde',1.8);
 const l=top(-305),r=top(305),mid=top(0);
 c.beginPath();c.moveTo(l.x,l.y);c.quadraticCurveTo(mid.x,mid.y+2,r.x,r.y);
 c.strokeStyle='#052558a8';c.lineWidth=7;c.stroke();
 c.strokeStyle='#fff';c.lineWidth=4;c.stroke();
 for(const s of [-1,1]){
  const x=s*305,a=top(x),b=p(x,0);
  c.fillStyle='#001a4e7a';c.beginPath();c.ellipse(b.x,b.y,23,6,0,0,Math.PI*2);c.fill();
  const post=(offset,col,width)=>line(c,{x:a.x+offset,y:a.y-4},{x:b.x+offset,y:b.y},col,width);
  post(0,'#071538',13);post(-1,'#336ecc',8);post(-3,'#8eeeff',1.8);
  line(c,{x:a.x,y:a.y-7},{x:a.x,y:a.y+3},'#ffdf48',11);
  poly(c,[p(x-14,-12),p(x+14,-12),p(x+14,12),p(x-14,12)],'#071531');
  poly(c,[p(x-14,12),p(x+14,12),p(x+10,7,10),p(x-10,7,10)],'#174797');
  line(c,p(x-10,7,10),p(x+10,7,10),'#8edbff',2);
 }
}
