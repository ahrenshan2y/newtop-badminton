// The fuller, cutting edges and point share one axis. Source coordinates
// are grip and tip sockets for each intact photo, in the atlas's own units.
const longsword=[
 [93,176,198,219],[486,177,608,182],[768,191,844,270],[1079,162,1204,198],
 [163,397,231,323],[489,411,610,412],[872,425,977,426],[1166,370,1239,320],
 [69,810,135,909],[345,805,414,866],[677,854,726,929],[978,721,938,778],
 [135,963,228,1005],[349,1099,299,1144],[753,1134,847,1199],[1131,1232,1240,1239]
];
const daggers=[
 [67,198,45,225,254,191,282,212],[390,180,361,190,582,185,594,215],
 [727,190,708,212,838,184,860,208],[1019,126,997,114,1197,140,1218,169],
 [197,442,231,457,217,386,201,349],[368,447,343,471,411,466,396,483],
 [668,473,648,505,927,421,969,416],[1025,489,986,486,1226,404,1241,444],
 [60,810,81,848,196,708,218,730],[366,774,352,800,495,699,532,702],
 [678,799,653,830,838,932,885,933],[987,720,976,759,1206,747,1220,774],
 [220,1092,260,1091],[392,1105,372,1130],[709,1120,704,1155,837,1035,855,1014],
 [1099,1226,1136,1224]
];
function facet(c,points,material){
 c.beginPath();c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 c.closePath();c.fillStyle=material;c.fill();
}
function forge(c,x,y,u,v,short,limit,t,active){
 c.save();c.translate(x,y);
 const dx=u-x,dy=v-y;
 c.rotate(Math.atan2(dy,dx));
 // Lowered weapons may touch the ground but must not pass through it.
 const gain=short?1.62:1.87;
 const len=Math.hypot(dx,dy)*Math.max(1,dy>0?Math.min(gain,(limit-y)/dy):gain);
 const r=short?4.7:3.65;
 const cut=len*(short?.67:.88);
 const silver=c.createLinearGradient(0,-r,0,r);
 const tone=active?(short?'#c3abed':'#cae8ff'):'#e9e9e5';
 silver.addColorStop(0,'#fff9de');silver.addColorStop(.21,tone);
 silver.addColorStop(.44,'#83909c');silver.addColorStop(.5,'#505968');
 silver.addColorStop(.53,tone);silver.addColorStop(.82,'#a8a9a9');silver.addColorStop(1,'#faf4e1');
 facet(c,[-1,-r,cut,-r*.68,len,0,cut,r*.67,-1,r],silver);
 facet(c,[0,0,cut,-.85,len,0,cut,.65],'#394049b3');
 facet(c,[1,r,cut,r*.67,len,0,cut,r*.44,2,r-1.42],'#fff9e7');
 facet(c,[0,-r,cut,-r*.68,len,0,cut,-r*.5,0,-r+1.16],'#faf4ee');
 const shine=(.5+.38*Math.sin(t*.037+x))*cut;
 const specular=c.createLinearGradient(shine-22,0,shine+22,0);
 specular.addColorStop(0,'#fffaee00');specular.addColorStop(.58,'#fffaeeb3');specular.addColorStop(1,'#ffffff00');
 facet(c,[0,-r,cut,-r*.66,len,0,cut,r*.64,0,r],specular);
 if(!short){
  facet(c,[-3,-14,2,-10,5,0,2,10,-3,14,0,0],'#795638');
  facet(c,[-3,-14,1,-9,3,0,1,9,-3,14,0,0],'#ffe4a1');
  c.fillStyle='#59452e';c.fillRect(0,-6,5.1,12);
  c.fillStyle='#d5bc8a';c.fillRect(.3,-5,2,9);
  c.fillStyle='#f9ecc4';c.fillRect(.5,-4,1.6,3);
 }
 c.restore();
 if(!short)return [x+.33*len*dx/Math.hypot(dx,dy),y+.33*len*dy/Math.hypot(dx,dy),x+len*dx/Math.hypot(dx,dy),y+len*dy/Math.hypot(dx,dy)];
}
export function blades(c,id,frame,floor,t,active){
 const points=(id===0?longsword:daggers)[frame];
 for(let i=0;i<points.length;i+=4){
  const edge=forge(c,points[i],points[i+1],points[i+2],points[i+3],id===6,floor,t,active);
  if(edge)return edge;
 }
}
