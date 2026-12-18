import assert from 'node:assert/strict';
import {
 FLOOR,NET,freshMatch,playLocal,servePoint,flightOf,sample,timing,strike,sparring
} from './web/duel-model.mjs';

let checks=0;
function test(name,check){check();checks++;console.log('PASS '+name);}
const serve=(m,kind='clear')=>playLocal(m,{kind,at:0});
const shots=['clear','drop','smash'];
const point=(m,winner)=>{
 let next=serve(m);
 if(next.turn===winner){
  const f=flightOf(next);
  next=playLocal(next,strike(f,'drop',f.open));
 }
 return playLocal(next,{kind:'miss',at:flightOf(next).duration});
};

test('新对局、发球限制、交换回合和独立记分',()=>{
 const m=freshMatch();
 assert.deepEqual(m,{names:['蓝方','橙方'],score:[0,0],games:[0,0],turn:0,
  round:1,rally:0,phase:'serve',last:null,rev:0});
 assert.deepEqual(freshMatch(['甲','乙']).names,['甲','乙']);
 for(const kind of ['smash','miss','lob'])assert.throws(()=>serve(m,kind));
 assert.equal(flightOf(m),null);
 const r=serve(m,'drop');
 assert.deepEqual([r.phase,r.turn,r.rally,r.rev,r.last],['rally',1,1,1,{kind:'drop',at:0,side:0}]);
 const next=playLocal(r,{kind:'miss',at:flightOf(r).duration});
 assert.deepEqual([next.score,next.turn,next.rally,next.phase,next.rev],[[1,0],0,0,'serve',2]);
 assert.deepEqual(r.score,[0,0]);
 assert.deepEqual(m,freshMatch());
});

test('异常坐标、错侧击球和不完整同步记录安全回退',()=>{
 const m={...serve(freshMatch()),rally:2};
 for(const bad of [null,{},{...m,last:null},{...m,last:{kind:'clear',side:2}},
   {...m,last:{kind:'miss',side:0}}])assert.equal(flightOf(bad),null);
 for(const side of [0,1]){
  const last={kind:'clear',at:0,side};
  const normal=flightOf({...m,last});
  assert.deepEqual(sample(normal,0),servePoint(side));
  for(const coords of [servePoint(1-side),{x:600,y:450},{x:Infinity,y:250},{x:0,y:0},
    {...servePoint(side),y:NaN},{x:servePoint(side).x},{x:55,y:500},{at:NaN}]){
   assert.deepEqual(flightOf({...m,last:{...last,...coords}}),normal);
  }
  const f=flightOf({...m,rally:1,last:{...last,x:side?930:270,y:442}});
  assert.deepEqual(sample(f,0),servePoint(side));
 }
});

function checkFlight(f){
 assert.ok(f.duration>0&&f.netT>0&&f.netT<1);
 const net=sample(f,f.netT*f.duration);
 assert.ok(Math.abs(net.x-600)<1e-6&&net.y<=NET-18);
 assert.deepEqual(sample(f,-10),{x:f.x,y:f.y});
 assert.deepEqual(sample(f,f.duration+10),{x:f.target,y:FLOOR-5});
 const peak=sample(f,(.5-f.delta/(8*f.h))*f.duration);
 assert.ok(peak.y>=110&&peak.y<=f.y);
 assert.ok(f.rise>=f.netT*f.duration&&f.fall>=f.rise);
 assert.ok(f.open>=f.rise&&f.close-f.open>=145&&f.close<f.duration);
 if(f.kind==='clear')assert.ok(f.fall-f.rise>=185);
 for(const kind of ['clear','smash']){
  const [a,b]=timing(f,kind);
  assert.equal(strike(f,kind,a-1),null);
  assert.equal(strike(f,kind,b+1),null);
  if(b-a<12){assert.equal(strike(f,kind,a),null);continue;}
  for(const at of [a,b]){
   const hit=strike(f,kind,at);
   assert.ok(hit&&hit.at===at&&hit.kind===kind);
   assert.ok(f.side===0?hit.x>=643:hit.x<=557);
   assert.ok(kind==='smash'?hit.y>=220&&hit.y<=351:hit.y>=298&&hit.y<=472);
  }
 }
}

test('两侧近网、后场和极限接球均不过顶、不穿网',()=>{
 for(const side of [0,1])for(const kind of shots)for(const depth of [43,54,73,340,484]){
  for(const y of [220,298,351,418,472])for(let at=0;at<67;at++){
   const x=600+(side?depth:-depth);
   const f=flightOf({phase:'rally',rally:15,last:{kind,side,x,y,at}});
   assert.deepEqual(sample(f,0),{x,y});
   checkFlight(f);
  }
 }
});

test('连续高远、吊球、跳杀切换，回球从上一拍的实际接触位置出发',()=>{
 for(const first of ['clear','drop']){
  let m=serve(freshMatch(),first);
  let f=flightOf(m);
  for(const bad of ['miss','lob',null])assert.equal(strike(f,bad,f.open),null);
  for(const bad of [NaN,Infinity,'1000'])assert.equal(strike(f,'clear',bad),null);
  const sequence=['clear','smash','drop','drop','clear','clear','smash','clear'];
  for(let i=0;i<512;i++){
   checkFlight(f);
   const kind=sequence[i%sequence.length];
   const [a,b]=timing(f,kind);
   const ms=[a,b,(a+b)/2][i%3];
   const hit=strike(f,kind,ms);
   const p=sample(f,Math.round(ms));
   assert.deepEqual(hit,{kind,at:Math.round(ms),x:Math.round(p.x),y:Math.round(p.y)});
   m=playLocal(m,hit);
   f=flightOf(m);
   assert.deepEqual([f.x,f.y,m.turn,m.rally],[hit.x,hit.y,i%2,i+2]);
  }
 }
});

test('陪练发球、回击、跳杀和失误，所有选中的回球都能击中',()=>{
 assert.equal(sparring(null,0,()=>0).kind,'drop');
 assert.equal(sparring(null,0,()=>.9).kind,'clear');
 const clear=flightOf(serve(freshMatch()));
 assert.equal(sparring(clear,1,()=>0),null);
 const draws=[.9,.2,.6];
 assert.equal(sparring(clear,1,()=>draws.shift()).kind,'smash');
 let seed=812;
 const random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
 const played=new Set();
 let m=freshMatch();
 for(let i=0;i<800;i++){
  if(m.phase==='over')m=freshMatch();
  if(m.phase==='serve')m=serve(m,sparring(null,0,random).kind);
  const f=flightOf(m),choice=sparring(f,m.rally,random);
  const event=choice?strike(f,choice.kind,choice.at):{kind:'miss',at:f.duration};
  assert.ok(event);
  played.add(event.kind);
  m=playLocal(m,event);
 }
 assert.deepEqual(played,new Set([...shots,'miss']));
});

test('7 分、6 平后净胜两分、12 分封顶、三局两胜和完赛锁定',()=>{
 let m=freshMatch();
 for(let i=0;i<7;i++)m=point(m,0);
 assert.deepEqual([m.games,m.round,m.score,m.turn],[[1,0],2,[0,0],0]);
 for(let i=0;i<6;i++)m=point(point(m,0),1);
 m=point(m,1);
 assert.deepEqual(m.score,[6,7]);
 m=point(m,1);
 assert.deepEqual([m.games,m.round,m.score,m.turn],[[1,1],3,[0,0],1]);
 for(let i=0;i<11;i++)m=point(point(m,1),0);
 assert.deepEqual(m.score,[11,11]);
 m=point(m,0);
 assert.deepEqual([m.games,m.score,m.phase],[[2,1],[12,11],'over']);
 assert.throws(()=>serve(m));
 let straight=freshMatch();
 for(let i=0;i<14;i++)straight=point(straight,1);
 assert.deepEqual([straight.games,straight.round,straight.phase],[[0,2],2,'over']);
});
console.log('Verified '+checks+' duel model groups.');
