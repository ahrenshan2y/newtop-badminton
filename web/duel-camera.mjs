import {clamp,sign} from './duel-model.mjs';

// Pinhole camera in court centimetres. +z runs from the net to the camera,
// +h goes up. The horizontal dolly moves the eye, not the player or hit zone.
export function createCamera(width=1200,height=750){
 const portrait=clamp((height/width-.625)/.408,0,1);
 const near=height*.917,far=height*.197;
 const az=.000667-.000155*portrait;
 const nearScale=width*(.784+.018*portrait)/610;
 const focalScale=nearScale*(1-670*az);
 const farScale=focalScale/(1+670*az);
 // Solve pitch from the floor footprint instead of stretching the image to fit.
 const sin=(near-far)/(670*(nearScale+farScale)),cos=Math.sqrt(1-sin*sin);
 const bh=az*sin/cos,netY=near-670*nearScale*sin;
 const center=width*.5,sky=height*.143,margin=36;
 let eye=0;
 function track(offset){eye=clamp(offset,-65,65)}
 function project(x,z,h=0){
  const plane=1-az*z;
  const depth=plane-bh*h;
  let k=focalScale/Math.max(.18,depth);
  let y=netY+k*(z*sin-h*cos);
  // Very high clears get headroom without changing court geometry, flight
  // duration, the ground shadow or the actual hit height.
  if(y<sky){
   y=margin+(sky-margin)*Math.exp((y-sky)/(sky-margin));
   const v=y-netY;
   const visibleHeight=(z*sin*focalScale-v*plane)/(focalScale*cos-bh*v);
   k=focalScale/(plane-bh*visibleHeight);
  }
  return {x:center+eye*focalScale*.7+(x-eye)*k,y,k};
 }
 function world(point,view){
  const s=sign(view);
  return project(point.x*s,point.z*s,point.h||0);
 }
 // Linear derivative of a world-space path in camera space. Unlike a
 // screen tangent this distinguishes a shuttle coming towards us from one
 // travelling away, even if both move down the image.
 function velocity(a,b,view){
  const s=sign(view),z=(b.z-a.z)*s,h=b.h-a.h;
  return {x:(b.x-a.x)*s,y:z*sin-h*cos,z:z*cos+h*sin};
 }
 // An off-axis view of the same horizontal plane is an exact affine shear.
 // The cached court can move at 60 fps without repainting the stands.
 function planeShift(y){return eye*(focalScale*.7-(focalScale+az*(y-netY)/sin))}
 return {width,height,project,world,track,velocity,planeShift,netY,sin,cos};
}
export const project=createCamera().project;
