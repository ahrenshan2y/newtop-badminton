// Table coordinates are fixed. A shot is solved identically on the server
// and on a phone, regardless of the display rate or table orientation.
export const W=960,H=480,R=14.5,POCKET=27;
export const pockets=[[0,0],[W/2,0],[W,0],[0,H],[W/2,H],[W,H]];
const D=R*2,DT=1/240,STOP=8,DRAG=1-.85*DT,ROLL=128*DT;
const sq=(x,y)=>x*x+y*y;
const length=(x,y)=>Math.sqrt(sq(x,y));
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const round=x=>Math.round(x*1000)/1000;

export function initial(){
 const balls=[[240,H/2]],rack=[1,10,3,7,8,12,15,2,14,5,4,13,6,9,11];
 let k=0;
 for(let row=0;row<5;row++)for(let j=0;j<=row;j++)
  balls[rack[k++]]=[round(678+row*Math.sqrt(.75)*(D+.075)),round(H/2+(j-row/2)*(D+.075))];
 return {turn:0,winner:null,message:'',stroke:0,run:0,free:false,
  groups:[null,null],balls};
}
export function group(id){
 return id===8?'black':id<8?'solid':'stripe';
}
export function targets(state){
 const own=state.groups[state.turn],ids=[];
 for(let i=1;i<=15;i++)if(i!==8&&state.balls[i]&&(!own||group(i)===own))ids.push(i);
 return ids.length?ids:[8];
}
export function legalSpot(balls,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<R||x>W-R||y<R||y>H-R)return false;
 if(pockets.some(([a,b])=>sq(x-a,y-b)<(POCKET+3)**2))return false;
 for(let i=1;i<16;i++){
  const p=balls[i];
  if(p&&sq(x-p[0],y-p[1])<(D-.002)**2)return false;
 }
 return true;
}
function replaceCue(balls){
 // Try the head spot first, then scan open placements on either side.
 for(let dx=0;dx<720;dx+=D+1)for(let dy=0;dy<230;dy+=D+1){
  for(const x of [240+dx,240-dx])for(const y of [H/2-dy,H/2+dy])
   if(legalSpot(balls,x,y))return [x,y];
 }
 throw Error('没有可用球位');
}
function validate(state,action){
 if(state.winner!==null)throw Error('本局已结束');
 if(!action||Array.isArray(action)||typeof action!=='object'||
   Object.keys(action).some(k=>!['angle','power','x','y','spinX','spinY'].includes(k))||
   !Number.isFinite(action.angle)||Math.abs(action.angle)>Math.PI*2||
   !Number.isFinite(action.power)||action.power<1||action.power>100)
  throw Error('请确认方向和力度');
 if(('spinX' in action||'spinY' in action)&&
   (!Number.isFinite(action.spinX)||!Number.isFinite(action.spinY)||sq(action.spinX,action.spinY)>1))
  throw Error('请在白球内选择击点');
 if('x' in action||'y' in action){
  if(!state.free||!legalSpot(state.balls,action.x,action.y))throw Error('请将白球放在空位');
 }else if(state.free&&!legalSpot(state.balls,...state.balls[0]))throw Error('请移动白球');
}
// A centre can fall into any of the six mouths.
function mouth(p){
 const dy=Math.min(p.y,H-p.y),dx=Math.min(p.x,W-p.x);
 if(dy>POCKET)return false;
 const d=Math.min(dx,Math.abs(p.x-W/2));
 return d*d+dy*dy<=POCKET*POCKET;
}
function cushion(p,spin){
 const u=p.u,v=p.v;
 let rail=false;
 if(p.x<R&&p.u<0){p.x=D-p.x;p.u*=-.805;rail=true}
 if(p.x>W-R&&p.u>0){p.x=2*W-D-p.x;p.u*=-.805;rail=true}
 if(p.y<R&&p.v<0){p.y=D-p.y;p.v*=-.805;rail=true}
 if(p.y>H-R&&p.v>0){p.y=2*H-D-p.y;p.v*=-.805;rail=true}
 if(rail&&spin){
  // The tangent (-ny,nx) points to the shooter's right for a square hit.
  // Limit running English by the energy lost in the normal rebound. At a
  // grazing angle, a tiny impact cannot create a large sideways kick.
  const nx=p.u!==u?Math.sign(u):0,ny=p.v!==v?Math.sign(v):0;
  const normal=u*nx+v*ny,tangent=v*nx-u*ny;
  const limit=Math.sqrt(tangent*tangent+.24*normal*normal);
  const kick=clamp(tangent+.31*spin.side*normal,-limit,limit)-tangent;
  p.u-=ny*kick;p.v+=nx*kick;
  spin.side*=.55;
  // A bank changes the direction of travel under the existing roll.
  spin.roll*=.48*(u*p.u+v*p.v)/(length(u,v)*length(p.u,p.v));
  spin.drive=0;
 }
 return rail;
}
function frame(bodies){
 return bodies.map(p=>p&&[p.x,p.y]);
}
// The optional sample array belongs only to the client. Never send a frame
// over the network. The sender and receiver replay the same compact stroke.
export function simulate(state,action,samples){
 validate(state,action);
 const bodies=state.balls.map(p=>p&&{x:p[0],y:p[1],u:0,v:0});
 const cue=bodies[0],speed=100+action.power*24;
 // Spin belongs to this stroke, not the next player's stationary cue ball.
 let spin=(action.spinX||action.spinY)?{side:action.spinX,roll:action.spinY,drive:0}:null;
 if('x' in action){cue.x=action.x;cue.y=action.y}
 cue.u=round(Math.cos(action.angle)*speed);
 cue.v=round(Math.sin(action.angle)*speed);
 if(samples){samples.push(frame(bodies));samples.sounds=[]}
 const sunk=[];
 let first=0,rail=false,moving=true;
 for(let tick=1;moving&&tick<=1440;tick++){
  moving=false;
  for(let i=0;i<16;i++){
   const p=bodies[i];
   if(!p||(!p.u&&!p.v))continue;
   p.x+=p.u*DT;p.y+=p.v*DT;
   if(mouth(p)){
    if(samples)samples.sounds.push([tick/4,'pocket']);
    sunk.push(i);bodies[i]=null;continue;
   }
   if(cushion(p,i===0?spin:null)){
    if(samples&&(!samples.sounds.length||tick/4-samples.sounds.at(-1)[0]>5))
     samples.sounds.push([tick/4,'rail']);
    if(first)rail=true;
   }
  }
  for(let i=0;i<15;i++){
   const a=bodies[i];if(!a)continue;
   for(let j=i+1;j<16;j++){
    const b=bodies[j];if(!b)continue;
    const dx=b.x-a.x;if(dx>=D||dx<=-D)continue;
    const dy=b.y-a.y,d2=dx*dx+dy*dy;
    if(d2>=D*D||d2===0)continue;
    // The true contact normal of a cut is not the normal at the end of
    // this step. Solve backwards for the contact, then advance both centres
    // through the residual time using the post-impact velocities.
    const du=a.u-b.u,dv=a.v-b.v,dot=dx*du+dy*dv,v2=du*du+dv*dv;
    let back=dot>0?(D*D-d2)/(dot+Math.sqrt(dot*dot+v2*(D*D-d2))):0;
    let nx,ny;
    if(back>0&&back<=DT){
     nx=(dx+du*back)/D;ny=(dy+dv*back)/D;
    }else{
     // A resting cluster or a second contact in the same step.
     back=0;
     const d=Math.sqrt(d2),penetration=(D-d)/2;
     nx=dx/d;ny=dy/d;
     a.x-=penetration*nx;a.y-=penetration*ny;
     b.x+=penetration*nx;b.y+=penetration*ny;
    }
    const vn=du*nx+dv*ny;
    if(vn<=0)continue;
    if(i===0&&!first){
     if(samples)samples.sounds.push([tick/4,'hit']);
     first=j;
    }
    const impulse=.986*vn;
    let ix=impulse*nx,iy=impulse*ny;
    if(i===0&&spin){
     // A small equal and opposite tangential impulse throws the object
     // away from the spin side. Cap the relative speed on steep cuts.
     const tangent=dv*nx-du*ny,side=spin.side*vn;
     const limit=Math.sqrt(tangent*tangent+.048*vn*vn+.16*side*side);
     const throwSpeed=(clamp(tangent+.064*side,-limit,limit)-tangent)/2;
     ix+=ny*throwSpeed;iy-=nx*throwSpeed;
     spin.side*=.82;
     if(spin.roll){
      // A solid sphere converts 2/7 of its rim speed to translation
      // when sliding ends. Release the blocked normal component on the
      // cloth over the following steps instead of reversing instantly.
      spin.drive=spin.roll*vn*(2/7);
      spin.nx=nx;spin.ny=ny;spin.roll=0;
     }else spin.drive*=.5;
    }
    a.u-=ix;a.v-=iy;
    b.u+=ix;b.v+=iy;
    a.x-=ix*back;a.y-=iy*back;
    b.x+=ix*back;b.y+=iy*back;
   }
  }
  for(let i=0;i<16;i++){
   const p=bodies[i];if(!p)continue;
   if(i===0&&spin?.drive){
    const kick=clamp(spin.drive,-2400*DT,2400*DT);
    p.u+=spin.nx*kick;p.v+=spin.ny*kick;
    spin.drive-=kick;
    if(spin.drive)moving=true;
   }
   const v=length(p.u,p.v);
   if(i===0&&spin){
    // Time and distance both dissipate tip spin. Draw wears off faster.
    spin.side*=1-DT*(.32+.00031*v);
    spin.roll*=1-DT*((spin.roll<0?1.04:.55)+.00045*v);
    if(v<=STOP&&!spin.drive)spin=null;
   }
   if(v<=STOP){p.u=0;p.v=0;continue}
   const factor=DRAG-ROLL/v;
   p.u*=factor;p.v*=factor;
   moving=true;
  }
  if(samples&&(tick%4===0||!moving))samples.push(frame(bodies));
 }
 const balls=bodies.map(p=>p&&[round(clamp(p.x,R,W-R)),round(clamp(p.y,R,H-R))]);
 return {balls,sunk,first,rail};
}

export function play(state,action){
 const {balls,sunk,first,rail}=simulate(state,action);
 const valid=targets(state),side=state.turn,other=1-side;
 const next={...state,balls,stroke:state.stroke+1,groups:[...state.groups],run:0,free:false};
 const foul=sunk.includes(0)?'白球落袋':!first?'未碰到目标球':
  !valid.includes(first)?'先碰错球':!sunk.length&&!rail?'未碰库':'';
 if(sunk.includes(8)){
  next.winner=valid.includes(8)&&!foul?side:other;
  next.message=next.winner===side?'清台，黑八入袋':foul==='白球落袋'?'黑八与白球同落':'黑八违规入袋';
  return next;
 }
 if(foul){
  next.turn=other;next.free=true;next.message=foul+'，对方自由球';
  if(!balls[0]||!legalSpot(balls,...balls[0]))balls[0]=replaceCue(balls);
  return next;
 }
 const assigned=sunk.length&&!state.groups[side];
 if(assigned){
  next.groups[side]=group(sunk[0]);
  next.groups[other]=next.groups[side]==='solid'?'stripe':'solid';
 }
 const count=sunk.filter(id=>group(id)===next.groups[side]).length;
 if(count){
  next.run=state.run+1;
  next.message=assigned?(next.groups[side]==='solid'?'全色球，继续击球':'花色球，继续击球'):
   '打进 '+count+' 球，继续击球';
 }else{
  next.turn=other;
  next.message=sunk.length?'打进对方球，换手':'换手';
 }
 return next;
}

export function guide(balls,[x,y],angle,from=0){
 const u=Math.cos(angle),v=Math.sin(angle);
 let distance=Math.min(Math.abs(u)<1e-9?Infinity:((u>0?W-R:R)-x)/u,
  Math.abs(v)<1e-9?Infinity:((v>0?H-R:R)-y)/v),id=null;
 for(let i=1;i<=15;i++){
  const p=balls[i];if(!p||i===from)continue;
  const dx=p[0]-x,dy=p[1]-y,d=dx*u+dy*v,cross=dx*v-dy*u;
  if(d<=0||Math.abs(cross)>=D)continue;
  const at=Math.max(0,d-Math.sqrt(D*D-cross*cross));
  if(at<distance){distance=at;id=i}
 }
 return {id,x:x+u*distance,y:y+v*distance,distance};
}
export function lineUp(state,origin){
 const ids=targets(state),[x,y]=origin;
 let best=0,cost=Infinity;
 for(const id of ids){
  const [a,b]=state.balls[id],angle=Math.atan2(b-y,a-x);
  const c=length(a-x,b-y)+(guide(state.balls,origin,angle).id===id?0:2000);
  if(c<cost){best=angle;cost=c}
 }
 return best;
}
// Rank unobstructed ghost-ball cuts first, then test a few alternatives
// on the same physics solver. A blocked layout may require a safety.
export function computer(state){
 if(!state.stroke)return {angle:.008,power:96};
 const {balls,turn,free}=state;
 const ids=targets(state),options=[];
 for(const id of ids){
  const [a,b]=balls[id];
  const add=(angle,power,spot,value)=>options.push({
   value,shot:{angle,power,...(free?{x:spot[0],y:spot[1]}:{})}
  });
  const origin=balls[0],dir=Math.atan2(b-origin[1],a-origin[0]);
  const direct=guide(balls,origin,dir).id===id;
  add(dir,60+(state.stroke%4)*6,origin,direct?5:-60);
  for(const [px,py] of pockets){
   const s=length(px-a,py-b),nx=(px-a)/s,ny=(py-b)/s;
   const gx=a-D*nx,gy=b-D*ny;
   if(gx<R||gx>W-R||gy<R||gy>H-R)continue;
   if(guide(balls,[a,b],Math.atan2(ny,nx),id).id!==null)continue;
   let spot=origin;
   if(free)for(const step of [120,68,34,8]){
    const x=round(gx-step*nx),y=round(gy-step*ny);
    if(legalSpot(balls,x,y)){spot=[x,y];break}
   }
   const dx=gx-spot[0],dy=gy-spot[1],d=length(dx,dy);
   if(d<.1)continue;
   const cut=(dx*nx+dy*ny)/d,angle=Math.atan2(dy,dx);
   if(cut<.24||guide(balls,spot,angle).id!==id)continue;
   const power=clamp(Math.round(12+(d+s/cut)*.055),23,95);
   add(angle,power,spot,140*cut-(d+s*1.3)*.035+35);
  }
 }
 options.sort((a,b)=>b.value-a.value);
 const base=options[0].shot;
 for(let i=0;i<5;i++){
  options.push({value:-90-i,shot:{...base,angle:base.angle+(.22+i*.68)*(state.stroke%2?-1:1),power:75}});
 }
 let top=base,max=-Infinity;
 for(const {shot,value} of options.slice(0,12)){
  const next=play(state,shot);
  if(next.winner===turn)return shot;
  const score=value+(next.winner!==null?-9000:next.free?-900:next.turn===turn?500:0);
  if(score>max){max=score;top=shot}
 }
 return top;
}
