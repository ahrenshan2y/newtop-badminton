import {clamp,sign,sample,flightOf,timing,strike,FLOOR} from './duel-model.mjs';

// Positions are in centimetres. X always goes to the host's right, while each
// player measures Z from the net into their own half. Only the camera flips.
const axialScale=.76;
export const START=365, SPEED=515;
export const makePlayers=()=>[0,1].map(side=>({
 side,x:sign(side)*78,z:START,vx:0,vz:0,dx:0,dz:0,remote:null,stamp:0
}));
export const position=p=>({x:Math.round(p.x),z:Math.round(p.z)});
export function move(p,dx,dz,dt){
 const n=Math.max(1,Math.hypot(dx,dz)),v=clamp(dt,0,90)*SPEED/1000;
 p.dx=dx/n;p.dz=dz/n;
 const x=clamp(p.x+v*p.dx,-285,285),z=clamp(p.z+v*p.dz,35,700);
 const blend=1-Math.exp(-dt/47);
 p.vx+=(Math.sign(x-p.x)*Math.abs(p.dx)-p.vx)*blend;
 p.vz+=(Math.sign(z-p.z)*Math.abs(p.dz)-p.vz)*blend;
 p.x=x;p.z=z;
}
export function approach(p,goal,dt,speed=1){
 const x=goal.x-p.x,z=goal.z-p.z;
 const n=Math.max(1,Math.hypot(x,z),dt*SPEED/1000*speed);
 move(p,x/n*speed,z/n*speed,dt);
}
export function walk(p,dx,dy,dt,viewer){
 // The far player in shared-screen mode follows the screen arrows, too.
 move(p,dx*sign(viewer),dy*(p.side===viewer?1:-1),dt);
}
export function flight3D(m){
 const f=flightOf(m);
 if(!f)return null;
 const {lane,aim}=m.last;
 f.lane=Number.isFinite(lane)?clamp(lane,-285,285):0;
 f.aim=Number.isFinite(aim)?clamp(aim,-255,255):0;
 return f;
}
export function shuttleAt(f,ms){
 const p=sample(f,ms),t=(p.x-f.x)/(f.target-f.x);
 return {x:f.lane+(f.aim-f.lane)*t,z:(600-p.x)/axialScale,h:FLOOR-5-p.y};
}
// Internal footwork target for the computer opponent only.
export function mark(f){
 const p=shuttleAt(f,(f.open+f.close)*.5);
 return {x:p.x,z:clamp(Math.abs(p.z)+29,55,668)};
}
export function distanceTo(p,q){
 const x=q.x-p.x,z=Math.abs(q.z)-p.z+28;
 return Math.hypot(x/127,z/146);
}
export function opportunity(p,f,kind,ms,assisted=false){
 const [a,b]=timing(f,kind);
 const at=Math.round(clamp(ms+78,a,b));
 const reach=distanceTo(p,shuttleAt(f,at))<=1;
 return {at,reach,ready:reach&&b-a>=12&&ms>=a-(assisted?230:115)&&ms<=b};
}
export const MAX_HOLD=650;
export const powerOf=heldMs=>Math.round(clamp(heldMs,0,MAX_HOLD)*100/MAX_HOLD);
export function aimFor(p,rally,dx=p.dx){
 if(Math.abs(dx)>.28)return Math.sign(dx)*213;
 return clamp(Math.round(p.x),-245,245);
}
export function serveFrom(p,kind,aim,power){
 const lane=clamp(Math.round(p.x)-sign(p.side)*27,-285,285);
 return {kind,at:0,x:Math.round(600-sign(p.side)*Math.max(43,p.z*axialScale)),
  y:418,lane,aim,px:Math.round(p.x),pz:Math.round(p.z),
  ...(power===undefined?{}:{power})};
}
export function returnFrom(p,f,{kind,at,aim,power}){
 const event=strike(f,kind,at);
 if(!event)return null;
 const point=shuttleAt(f,at);
 if(distanceTo(p,point)>1)return null;
 return {...event,lane:Math.round(point.x),aim,px:Math.round(p.x),pz:Math.round(p.z),
  ...(power===undefined?{}:{power})};
}
