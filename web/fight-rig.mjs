// Neck joints on the original photographic poses. Each head remains a
// single rigid, uniformly scaled piece. Its lower edge overlaps the collar.
// Leave obstructed poses (raised guards, falls) in their original framing.
const joints=[
 [[164,79],[479,103],[790,69],[1151,95],null,[435,404],[775,418],[1064,410],
  [134,689],[398,695],[794,794],[1122,696],[143,1045],[509,1046]],
 [[154,74],[481,130],[786,65],[1157,104],[152,424],[439,403],null,[1058,406],
  [143,694],[392,701],[820,806],[1127,701],[142,1038],[452,1032]],
 [[151,78],[461,85],[772,73],[1144,95],null,[456,416],[768,410],[1074,401],
  [141,724],[353,735],[806,790],[1091,724],[235,1051],[451,1035]],
 [[150,81],[462,95],[777,71],[1146,90],[128,398],[442,402],[754,397],[1094,416],
  [114,691],[379,698],[799,786],[1123,696],[133,1024],[439,1021]],
 [[151,70],[480,76],[791,64],[1157,82],null,[485,389],[779,390],[1129,393],
  [114,688],[359,703],[826,765],[1112,686],[147,1041],[452,1047]],
 [[155,70],[484,84],[796,64],[1168,88],null,[484,397],[774,404],[1129,413],
  [132,685],[375,706],[824,783],[1110,688],[131,1088],[467,1012]],
 [[169,75],[507,99],[794,65],[1166,104],null,[538,411],[810,418],[1109,395],
  [144,690],[385,704],[825,794],[1156,692],[84,1087],[504,1037]],
 [[148,68,39],[482,99,39],[774,67,39],[1154,81,39],null,[462,379,37],[755,397,39],[1071,405,36],
  [128,691,36],[381,692,39],[807,793,39],[1113,691,38],[189,1060,36],[449,1010,38]],
 [[160,74],[475,97],[769,57],[1146,88],[157,406],[470,397],[763,431],[1063,405],
  [131,692],[402,698],[803,787],[1116,696],[144,1024],[453,1018]]
];
const proportions=[.91,.90,.925,.89,.91,.912,.91,.90,.94];

export function poseLayers(c,id,frame,rect,paint){
 const joint=joints[id]?.[frame];
 if(!joint){paint();return}
 const [x,y,r=34]=joint,ratio=proportions[id];
 // A narrow recess behind the ear avoids including the far shoulder
 // and scarf in the portrait when the fighter leans into the strike.
 function contour(extra){
  c.moveTo(x-r,y-74);c.lineTo(x+r,y-74);c.lineTo(x+r,y+extra);
  c.lineTo(x+2,y+extra);c.lineTo(x-r*.57,y-12+extra);
  c.lineTo(x-r,y-22+extra);c.closePath();
 }
 c.save();
 c.beginPath();c.rect(...rect);contour(-3);
 c.clip('evenodd');paint();c.restore();
 c.save();c.translate(x,y);c.scale(ratio,ratio);c.translate(-x,-y);
 c.beginPath();contour(2);c.clip();paint();c.restore();
}
