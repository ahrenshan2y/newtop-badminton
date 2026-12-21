// Source-space registration for the two long weapons. Each cut starts in
// the exposed handle, beyond the knuckles. Only the metal head and its
// collar move. Paths follow the empty margins between weapon and armour.
const hammer=[
 [209,167,47,0,10,[209,157,216,129,264,129,264,199,220,199,209,176]],
 [528,207,47,2,10,[528,196,535,170,580,170,580,241,548,241,535,228,528,218]],
 [838,151,38,-13,10,[832,142,837,112,887,112,887,172,848,172,842,160]],
 [1178,134,42,-10,10,[1175,124,1176,93,1230,93,1230,163,1186,163,1180,144]],
 // Guard and high kick have the mallet tucked against the fighter.
 null,
 [406,370,-28,-23,10,[399,376,391,388,356,375,356,322,421,322,421,346,413,363]],
 [870,414,49,-4,11,[869,402,881,372,936,372,936,439,883,439,871,425]],
 [1164,357,30,-29,10,[1156,351,1150,335,1150,311,1211,311,1211,372,1171,365]],
 [193,720,36,-21,10,[188,712,187,676,243,676,243,736,211,736,198,728]],
 null,
 [842,896,39,-3,11,[842,887,850,886,851,856,898,856,898,924,865,924,854,916,852,905,842,905]],
 [1156,716,40,-7,10,[1154,707,1155,678,1208,678,1208,741,1171,741,1157,726]],
 // A hammer already planted on the roof grows from the pommel instead.
 null,
 [353,1139,-19,23,10,[346,1135,322,1134,303,1169,340,1201,360,1180,365,1168,363,1146]],
 [684,1169,-8,14,10,[677,1165,634,1165,634,1235,685,1235,697,1200,691,1173]],
 null
];
const staff=[
 [104,64,4,-43,7.6,[81,64,80,11,132,11,132,64]],
 [540,109,58,-31,6,[529,103,549,68,589,68,589,114,544,118]],
 [814,81,7,-46,6,[797,74,800,37,840,37,840,85,820,85]],
 [1158,131,41,-42,6,[1152,125,1171,81,1208,80,1208,123,1164,137]],
 [115,380,4,-44,7,[90,379,92,326,138,326,136,369,124,381]],
 [381,375,-40,-10,6,[379,383,334,390,334,348,386,348,384,367]],
 [876,432,47,-7,5.6,[875,424,883,403,926,401,926,449,878,441]],
 [1161,344,43,-30,6,[1156,338,1176,309,1205,309,1205,355,1166,351]],
 [83,696,1,-43,6,[58,695,58,637,107,637,107,676,100,696]],
 [354,694,-1,-43,6,[332,695,332,639,371,639,369,677,363,695]],
 [708,733,-2,-44,7,[678,733,678,675,729,675,729,733]],
 [1038,675,21,-40,6,[1030,672,1028,625,1070,625,1070,668,1045,680]],
 [124,955,33,-7,5,[122,947,134,932,174,932,174,968,126,963]],
 [367,1023,-8,-57,7,[339,1028,339,967,385,967,385,1015,374,1025]],
 [677,1030,-24,-53,7,[644,1037,644,979,686,979,687,1009,684,1027]],
 // When down, the staff is lying across the torso. Leave the grip and
 // ornament together and lengthen only the free end.
 null
];
// Exposed ends of two-handed weapons with room below the rear grip.
const grips={
 7:{0:[96,167,-13,0,9],1:[410,203,-13,-1,9],4:[218,441,5,29,9],
  9:[351,781,-28,13,9],12:[187,1158,-22,-20,9],15:[1054,1218,-20,-2,8]},
 8:{0:[88,254,-3,36,5],4:[96,592,-1,13,5],8:[77,871,-1,29,5],
  9:[357,863,0,28,5],15:[1137,1220,37,2,5]}
};

function outline(c,points){
 c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 c.closePath();
}
function handle(c,metal,[x,y,dx,dy,w],butt){
 const length=Math.hypot(dx,dy),radius=w/2;
 c.save();
 c.translate(x,y);c.rotate(Math.atan2(dy,dx));
 // Narrow longitudinal highlights follow the cylinder. Keep the key
 // light above the shaft when the character lifts it across the shoulder.
 const side=dx<0?-1:1;
 const paint=c.createLinearGradient(0,-side*radius,0,side*radius);
 const colors=metal?['#402822','#bd9260','#885d39','#553126','#2f1e1b']:
  ['#39221e','#c38e69','#906146','#64432f','#321e1c'];
 for(let i=0;i<5;i++)paint.addColorStop([0,.19,.38,.77,1][i],colors[i]);
 c.fillStyle=paint;c.fillRect(-2,-radius,length+4,w);
 c.fillStyle='#ffecbf35';c.fillRect(0,-side*radius*.55,length,.64);
 c.fillStyle='#290e1038';
 for(let i=2;i<length;i+=6.3)c.fillRect(i,-radius,.64,w);
 if(butt){
  c.fillStyle='#422f24';c.fillRect(length-2,-radius-.4,4,w+.8);
  c.fillStyle='#c2a26e';c.fillRect(length-1,-radius,.88,w);
 }
 c.restore();
}

export function pole(c,sheet,id,frame,rect,drawActor){
 if(id!==7&&id!==8){drawActor();return}
 const part=(id===7?hammer:staff)[frame],grip=grips[id]?.[frame];
 if(!part)drawActor();
 else{
  const [x,y,w,h]=rect,[,,dx,dy,,mask]=part;
  // Restrict both passes to this pose. In particular the lifted staff
  // can extend beyond the atlas without sampling any neighbouring frame.
  c.save();
  c.beginPath();c.rect(x,y,w,h);c.clip();
  c.beginPath();c.rect(x,y,w,h);outline(c,mask);c.clip('evenodd');
  drawActor();c.restore();
  handle(c,id===8,part,false);
  c.save();c.translate(dx,dy);
  c.beginPath();outline(c,mask);c.clip();
  c.drawImage(sheet,x,y,w,h,x,y,w,h);
  c.restore();
 }
 if(grip)handle(c,id===8,grip,true);
}
