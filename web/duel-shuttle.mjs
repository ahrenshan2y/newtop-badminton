// The cork is the origin. Distances run backwards along the flight axis.
const COUNT=16,STEP=2*Math.PI/COUNT;
const INK='#0b2241';
const pearl=['#a2bad5','#b4cbe0','#c7d9ec','#d7e5f5','#e3eefa','#edf6ff','#f8fbff'];
const lining=['#7b94b3','#869eba','#96adc9','#a8c1da','#b8cfe6','#cedff1','#deeefa'];

// A slightly swept vane, its shaft and the splits in its upper edge. Store the
// two radial coordinates once so only the spin of each quill changes per frame.
const vane=[
 [12,7.1,0], [15,7.8,-.72], [30.5,11.5,-.5], [33.7,12.1,-.48],
 [34.1,12.2,.16], [33.8,12.15,.52], [31,11.6,.6], [22,9.5,.61],
 [15,7.8,.61], [4,5.25,0], [23,9.45,.03], [33.1,11.9,.11],
 [24,9.7,-.46], [22,9.25,.04], [26,10.1,.52],
 [29,10.9,-.42], [27,10.4,.07], [30,11.2,.55]
].map(([d,r,a])=>[d,r*Math.cos(a*STEP),r*Math.sin(a*STEP)]);

function feather(c,p){
 c.moveTo(...p[0]);
 c.quadraticCurveTo(...p[1],...p[2]);
 c.quadraticCurveTo(...p[3],...p[4]);
 c.quadraticCurveTo(...p[5],...p[6]);
 c.bezierCurveTo(...p[7],...p[8],...p[0]);
 c.closePath();
}
function stroke(c,width,color){
 c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function hemisphere(c,cos,sin){
 // Keep the arena light at upper left even during a tumbling serve.
 const lx=-2.3*cos-3*sin,ly=2.3*sin-3*cos;
 const cork=c.createRadialGradient(lx,ly,.2,0,0,7);
 cork.addColorStop(0,'#fff');cork.addColorStop(.38,'#ffffea');
 cork.addColorStop(.65,'#fbff70');cork.addColorStop(.85,'#e1fc3c');
 cork.addColorStop(1,'#a8c31a');
 c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fillStyle=cork;
 stroke(c,1.55,INK);c.fill();
}

/**
 * Draw just the shuttle. Camera coordinates are right, down, toward viewer.
 * The skirt is a projected cone with open spaces between the feather shafts.
 */
export function drawShuttle(c,p,velocity,size=1,spin=0){
 let {x=0,y=0,z=0}=velocity||{};
 const speed=Math.hypot(x,y,z);
 if(!Number.isFinite(speed)||speed===0){x=0;y=1;z=0;}
 else{x/=speed;y/=speed;z/=speed;}
 const side=Math.hypot(x,y),angle=Math.atan2(y,x);
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const lightY=.46*sin-.69*cos,lightZ=z*(.46*cos+.69*sin)+.56*side;
 // Near an axial view the projected direction becomes arbitrary. Compensate
 // for its rotation so it doesn't spin the feathers faster than the cork.
 const phase=(Number.isFinite(spin)?spin:0)-z*angle;
 const blades=[];
 for(let i=0;i<COUNT;i++){
  const a=phase+i*STEP,u=Math.cos(a),v=Math.sin(a);
  const points=vane.map(([d,b,h])=>{
   const k=1/(1+d*z/430);
   return [(-side*d-z*(b*v+h*u))*k,(b*u-h*v)*k];
  });
  const outside=side*v+.22*z>=0;
  const light=(outside?1:-1)*(lightY*u+lightZ*v);
  const tone=Math.max(0,Math.min(6,Math.round((outside?3.5:3)+light*3.1)));
  blades.push({v,points,outside,tone});
 }
 blades.sort((a,b)=>a.v-b.v);
 c.save();
 c.translate(p.x,p.y);c.rotate(angle);c.scale(size,size);
 c.lineCap=c.lineJoin='round';
 // Outlining the entire skirt first avoids thick, dark joins at phone scale.
 c.beginPath();
 for(const b of blades)feather(c,b.points);
 stroke(c,1.35,INK);

 // Parametric arcs also work exactly edge-on, where an ellipse collapses.
 function arc(d,r,start,end){
  const k=1/(1+d*z/430);
  c.beginPath();
  for(let i=0;i<=16;i++){
   const a=start+(end-start)*i/16;
   c.lineTo((-side*d-z*r*Math.sin(a))*k,r*Math.cos(a)*k);
  }
 }
 function layer(near){
  c.beginPath();
  for(const {points:q,v} of blades)if((v>=0)===near){
   c.moveTo(...q[9]);c.lineTo(...q[0]);
  }
  stroke(c,1.7,'#102949b0');stroke(c,.85,near?'#f2fcff':'#a2bbd4');
  for(const d of [8,10.5]){
   arc(d,5.25+(d-4)*.227,near?0:Math.PI,near?Math.PI:2*Math.PI);
   stroke(c,1.28,'#274463');stroke(c,.72,near?'#ecfbff':'#a1c0d8');
  }
  for(const {points:q,v,outside,tone} of blades)if((v>=0)===near){
   const colors=outside?pearl:lining;
   const fill=c.createLinearGradient(...q[0],...q[4]);
   fill.addColorStop(0,lining[Math.max(0,tone-2)]);
   fill.addColorStop(.35,colors[tone]);
   fill.addColorStop(1,outside?'#ffffff':pearl[tone]);
   c.beginPath();feather(c,q);c.fillStyle=fill;c.fill();
   stroke(c,.35,'#405e8464');
   c.beginPath();c.moveTo(...q[0]);c.quadraticCurveTo(...q[10],...q[11]);
   stroke(c,.68,'#47689a56');
   c.moveTo(...q[12]);c.lineTo(...q[13]);c.lineTo(...q[14]);
   c.moveTo(...q[15]);c.lineTo(...q[16]);c.lineTo(...q[17]);
   stroke(c,.32,'#ffffffb5');
  }
 }
 layer(false);
 if(z<0)hemisphere(c,cos,sin);
 layer(true);
 if(z>=0)hemisphere(c,cos,sin);
 // Only the visible part of the collar wraps in front of the round cork.
 const cutoff=z*3.8/(6*Math.max(1e-6,side));
 if(cutoff<1){
  const start=Math.asin(Math.max(-1,cutoff));
  arc(3.8,6,start,Math.PI-start);stroke(c,1.65,INK);stroke(c,.42,'#68abc9');
 }
 c.restore();
}
