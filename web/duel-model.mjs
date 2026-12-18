import {validGame} from './engine.mjs';

// Court coordinates are shared by the canvas and both clients. Times are milliseconds
// along a flight, independent of the frame rate and of the other player's clock.
export const FLOOR=502, NET=387, HOME=[266,934];
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const sign=side=>side===0?1:-1;
export const servePoint=side=>({x:HOME[side]+sign(side)*45,y:FLOOR-84});
export const shotName={clear:'高远',drop:'吊球',smash:'扣杀'};
export const freshMatch=(names=['蓝方','橙方'])=>({
 names,score:[0,0],games:[0,0],turn:0,round:1,rally:0,phase:'serve',last:null,rev:0
});

export function playLocal(m,event) {
 const side=m.turn,receiver=1-side;
 if(!['serve','rally'].includes(m.phase))throw Error('比赛尚未开始');
 if(!['clear','smash','drop','miss'].includes(event?.kind) ||
   m.phase==='serve'&&!['clear','drop'].includes(event.kind))throw Error('请选择高远或吊球发球');
 const next={...m,last:{...event,side},rev:m.rev+1,turn:receiver};
 if(event.kind!=='miss')return {...next,phase:'rally',rally:m.rally+1};
 next.rally=0;
 next.phase='serve';
 next.score=m.score.slice();
 next.score[receiver]++;
 if(validGame(...next.score)){
  next.games=m.games.slice();
  if(++next.games[receiver]===2)next.phase='over';
  else {next.score=[0,0];next.round++;}
 }
 return next;
}

// Drag slows the shuttle horizontally while gravity steepens the final descent.
// Pick a landing zone and solve a minimum arc through the net clearance point.
export function flightOf(m) {
 if(m?.phase!=='rally'||!m.last)return null;
 const {kind,side}=m.last;
 if((side!==0&&side!==1)||!['clear','drop','smash'].includes(kind))return null;
 const at=Number.isInteger(m.last.at)&&m.last.at>=0&&m.last.at<=5000?m.last.at:0;
 const rally=Number.isSafeInteger(m.rally)&&m.rally>0?m.rally:1;
 // Ignore incomplete or impossible contact points on reconnect. A serve always
 // originates at the player's hand, and a return must start on the hitter's side.
 const point=m.last;
 const depth=Number.isFinite(point.x)?(600-point.x)*sign(side):0;
 const valid=Number.isFinite(point.y)&&
  depth>=43&&depth<=484&&point.y>=220&&point.y<=472;
 const fromPlayer=rally===1&&Number.isInteger(point.pz)&&point.y===418&&depth>=43&&depth<=532;
 const {x,y}=((valid&&rally>1)||fromPlayer)?point:servePoint(side);
 const spread=((rally%67*47+at)%67)-33;
 // Snapshot power once at release. Old rooms that lack it keep their original arcs.
 const powered=Number.isInteger(point.power)&&point.power>=0&&point.power<=100;
 const strength=powered?point.power/100:.5;
 const [short,long]=({clear:[335,635],drop:[110,310],smash:[205,505]})[kind];
 const landing=powered?600-Math.round(.76*(short+(long-short)*strength))
   :({clear:149,drop:459,smash:291})[kind]+spread;
 const target=side===0?1200-landing:landing;
 const pace=1-Math.min(.20,(rally-1)*.018);
 const distance=Math.abs(target-x);
 const drive=powered&&kind==='smash'?1.035-.12*strength:1;
 const duration=Math.round(({clear:1890,drop:1470,smash:1030})[kind]*pace*drive*clamp(.81+distance/3500,.93,1.08));
 // Reduce horizontal drag on a low net pickup. The shuttle needs time to
 // climb those first few pixels without launching above the scoreboard.
 const drag=1+.43*clamp((Math.abs(600-x)-43)/30,0,1);
 const timeAt=px=>1-(1-(px-x)/(target-x))**(1/drag);
 const netT=timeAt(600);
 const delta=FLOOR-5-y;
 const arc=kind==='clear'?Math.min(306,y-126+delta*.42):kind==='drop'?132:25;
 const h=Math.max(arc,(y+delta*netT-NET+23)/(4*netT*(1-netT)));
 const path={x,y,kind,side,target,duration,netT,h,delta,drag};
 // Solve the descending branch exactly. Flat, low shots can stay below
 // smash height for the entire return; those have no smash window.
 const peak=.5-delta/(8*h),top=y-4*h*peak*peak;
 const descend=threshold=>threshold<=top?0:(peak+Math.sqrt((threshold-top)/(4*h)))*duration;
 // Players always face inwards, including when a drop is very close to the net.
 const ready=Math.max(330,peak*duration,timeAt(600+sign(side)*43)*duration);
 path.open=Math.ceil(Math.max(ready,descend(298)));
 path.close=Math.floor(descend(472));
 path.rise=Math.ceil(Math.max(ready,descend(220)));
 path.fall=Math.max(path.rise,Math.floor(descend(351)));
 return path;
}
export function sample(f,ms) {
 const t=clamp(ms/f.duration,0,1);
 return {x:f.x+(f.target-f.x)*(1-(1-t)**f.drag),y:f.y+f.delta*t-4*f.h*t*(1-t)};
}
export function timing(f,kind) {
 return kind==='smash'?[f.rise,f.fall]:[f.open,f.close];
}
export function strike(f,kind,ms){
 if(!f||!['clear','drop','smash'].includes(kind)||!Number.isFinite(ms))return null;
 const [a,b]=timing(f,kind);
 if(ms<a||ms>b||b-a<12)return null;
 const at=Math.round(ms),p=sample(f,at);
 return {kind,at,x:Math.round(p.x),y:Math.round(p.y)};
}
export function sparring(f,rally,random=Math.random) {
 if(!f)return {at:1070,kind:random()<.28?'drop':'clear'};
 const chance=f.kind==='smash'?.25:f.kind==='drop'?.12:.07;
 if(random()<chance+Math.min(.4,rally*.027))return null;
 const kind=f.fall-f.rise>84&&random()<.33?'smash':random()<.42?'drop':'clear';
 const [a,b]=timing(f,kind);
 return {kind,at:Math.round(a+(b-a)*(.30+.47*random()))};
}
