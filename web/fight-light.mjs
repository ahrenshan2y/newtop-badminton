// Back light, reflected light. Both follow the actor when the sides swap.
// The warm key above the face is shared by the whole rooftop.
const gels=[
 ['#b2caff','#baa38d'],['#bde9cd','#8db2a2'],['#ffdeaf','#b2b8c5'],
 ['#8ddaf4','#88a9d2'],['#ff9955','#fa6734'],['#a8eeff','#59befa'],
 ['#c7abf4','#937bb4'],['#ffbe80','#bb835a'],['#ffe390','#e3b764']
];

// Keep two complete sets of poses, including the low attacks. Each plate
// is made at its native resolution once, never read back from the GPU.
const poses=new Map();
let source,mask;
function layer(w,h){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 return canvas.getContext('2d');
}
export function lightPose(id,frame,rect,main,paint,slack=0){
 const key=slack*200+id*18+(main?frame:frame===12?16:17);
 const found=poses.get(key);
 if(found){
  poses.delete(key);poses.set(key,found);
  return found;
 }
 // Permit the extended ends of the bow, staff and hammer to protrude.
 const pad=main&&id===1?92:main&&id>=7?62:4;
 const [x,y,width,height]=rect,w=width+2*pad,h=height+2*pad;
 source??=layer(704,640);mask??=layer(704,640);
 const lit=layer(w,h);
 source.clearRect(0,0,w,h);
 source.save();source.translate(pad-x,pad-y);
 paint(source);source.restore();
 const stamp=(ctx,u=0,v=0)=>ctx.drawImage(source.canvas,0,0,w,h,u,v,w,h);
 const [back,bounce]=gels[id];
 // Tone the middle values, leaving skin highlights and dark hair intact.
 stamp(lit);
 lit.globalCompositeOperation='overlay';
 lit.globalAlpha=.31;stamp(lit);
 const keyLight=lit.createLinearGradient(w*.65,pad,w*.36,h-pad);
 keyLight.addColorStop(0,'#ffecd3');
 keyLight.addColorStop(.33,'#f1d3b6');
 keyLight.addColorStop(.76,'#485571');
 keyLight.addColorStop(1,bounce);
 lit.globalCompositeOperation='soft-light';
 lit.globalAlpha=.5;lit.fillStyle=keyLight;lit.fillRect(0,0,w,h);
 lit.globalCompositeOperation='destination-in';lit.globalAlpha=1;
 stamp(lit);
 // A narrow inner bevel follows the real edge of each sleeve, strand and
 // weapon. The outer dark keyline keeps pale costumes readable against sky.
 function edge(dx,dy,colour,alpha){
  mask.clearRect(0,0,704,640);
  mask.save();stamp(mask);
  mask.globalCompositeOperation='destination-out';stamp(mask,dx,dy);
  mask.globalCompositeOperation='source-in';mask.fillStyle=colour;mask.fillRect(0,0,w,h);
  mask.restore();
  lit.globalCompositeOperation='source-atop';lit.globalAlpha=alpha;
  lit.drawImage(mask.canvas,0,0,w,h,0,0,w,h);
 }
 edge(4,4,back,.39);
 edge(1.7,2.2,'#ffefd2',.52);
 edge(-2,-.4,bounce,.3);
 mask.clearRect(0,0,704,640);mask.save();
 for(const [u,v] of [[-1.6,0],[1.6,0],[0,2],[0,-1]])stamp(mask,u,v);
 mask.globalCompositeOperation='source-in';mask.fillStyle='#100e19';mask.fillRect(0,0,w,h);
 mask.restore();
 lit.globalCompositeOperation='destination-over';lit.globalAlpha=.81;
 lit.drawImage(mask.canvas,0,0,w,h,0,0,w,h);
 const plate={image:lit.canvas,x:x-pad,y:y-pad,w,h};
 poses.set(key,plate);
 if(poses.size>36)poses.delete(poses.keys().next().value);
 return plate;
}
