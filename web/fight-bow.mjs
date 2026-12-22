// Source-pixel cuts for the four poses with an unslung bow. Keep the
// grip and drawing hand fixed, giving each free limb a longer working arc.
// Each strip is [left, top, right, bottom, added length, stretch upward].
const bows={
 5:{limbs:[[471,306,549,376,51,true],[491,430,549,504,52,false]]},
 6:{limbs:[[825,310,885,395,51,true],[831,433,886,514,52,false]],
    // Include the old string in the cut without taking the cheek or sleeve.
    masks:[[763,310,885,310,885,395,870,395,870,387,763,387],
           [778,445,832,445,865,433,886,433,886,514,810,514,778,451]],
    string:[827,269,750,400,834,553],
    arrow:[888,394,893,909,403,75,0]},
 7:{limbs:[[1129,303,1201,401,54,true],[1137,429,1201,527,54,false]],
    string:[1148,262,1166,568]},
 12:{limbs:[[222,1019,259,1111,48,true]],
     masks:[[164,1019,259,1019,259,1111,222,1111,222,1062,170,1062]],
     string:[248,986,135,1074],
     arrow:[237,1121,251,268,1149,58,32]}
};
function path(c,points){
 c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
}
function cord(c,points){
 c.beginPath();path(c,points);
 c.lineWidth=1.5;c.strokeStyle='#3623199e';c.stroke();
 c.lineWidth=.65;c.strokeStyle='#d5c3a9bc';c.stroke();
}
function shaft(c,sheet,[x,y,head,right,bottom,dx,dy]){
 // Stretch just the exposed shaft along its own axis. Moving the original
 // steel point intact keeps its bevel crisp even in the diagonal low draw.
 const h=bottom-y,w=head-x;
 c.save();
 c.translate(x,y);
 c.transform(1+dx/w,dy/w,0,1,0,0);
 c.drawImage(sheet,x,y,w,h,0,0,w,h);
 c.restore();
 c.drawImage(sheet,head,y,right-head,h,head+dx,y+dy,right-head,h);
}
export function longbow(c,sheet,id,frame,rect,drawActor,slack=0){
 const pose=id===1&&bows[frame];
 if(!pose||pose.limbs[0][0]<rect[0]){drawActor();return}
 const [x,y,w,h]=rect;
 c.save();
 if(pose.string){
  const points=pose.string.slice();
  if(frame===6)points[2]+=slack*11;
  cord(c,points);
 }
 c.save();
 c.beginPath();c.rect(x-1,y-1,w+2,h+2);
 if(pose.masks){
  for(const mask of pose.masks){path(c,mask);c.closePath()}
 }else for(const [a,b,r,d] of pose.limbs)c.rect(a,b,r-a,d-b);
 if(pose.arrow){
  const [a,b,,r,d]=pose.arrow;
  c.rect(a,b,r-a,d-b);
 }
 c.clip('evenodd');drawActor();
 c.restore();
 for(const [a,b,r,d,extra,up] of pose.limbs){
  c.save();
  const joint=up?d:b;
  c.translate(0,joint);c.scale(1,1+extra/(d-b));c.translate(0,-joint);
  if(frame===12){
   c.beginPath();path(c,[238,1019,259,1019,259,1111,222,1111,222,1055,237,1034]);
   c.closePath();c.clip();
  }
  // A one-pixel overlap at the join covers antialiasing at fractional zoom.
  c.drawImage(sheet,a,up?b:b-1,r-a,d-b+1,a,up?b:b-1,r-a,d-b+1);
  c.restore();
 }
 if(pose.arrow){
  const arrow=pose.arrow.slice();
  if(frame===6)arrow[5]+=slack*11;
  shaft(c,sheet,arrow);
  if(frame===6){
   const x=750+slack*11;
   c.beginPath();c.moveTo(x,400);c.lineTo(888,399);
   c.strokeStyle='#37251c';c.lineWidth=2.8;c.stroke();
   c.strokeStyle='#ffecc2';c.lineWidth=1;c.stroke();
   c.beginPath();c.moveTo(x,400);c.lineTo(x+18,395);c.lineTo(x+25,400);c.lineTo(x+18,404);c.fillStyle='#cc9954';c.fill();
   if(!slack){
    c.globalCompositeOperation='lighter';
    const light=c.createRadialGradient(972,399,0,972,399,17);
    light.addColorStop(0,'#fffada');light.addColorStop(1,'#ffb34700');
    c.fillStyle=light;c.fillRect(955,382,34,34);
   }
  }
 }
 if(frame===12){
  // The lower limb passes behind his raised knee. Only its recurved
  // wooden tip and the strand returning to the drawing hand are visible.
  cord(c,[87,1173,135,1075]);
  c.lineCap='round';
  c.beginPath();c.moveTo(117,1167);c.bezierCurveTo(104,1170,98,1180,85,1172);
  c.strokeStyle='#331e19';c.lineWidth=4;c.stroke();
  c.strokeStyle='#88654a';c.lineWidth=2.6;c.stroke();
  c.translate(0,-1);c.strokeStyle='#d6b788';c.lineWidth=.7;c.stroke();
 }
 c.restore();
}
