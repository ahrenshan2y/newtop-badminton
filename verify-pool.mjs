import assert from 'node:assert/strict';
import {initial,play,computer,simulate,targets,legalSpot,pockets,lineUp,guide,W,H,R} from './web/pool-engine.mjs';
let n=0;
function test(name,check){check();n++;console.log('PASS '+name)}
const up={angle:-Math.PI/2,power:48},opening={angle:0,power:94};
function setup(positions,groups=['solid','stripe']){
 const balls=Array(16).fill(null);
 for(const [id,p] of Object.entries(positions))balls[id]=p;
 return {...initial(),stroke:1,balls,groups};
}
test('八球开局球位有效，不重叠，黑八居中',()=>{
 const s=initial();assert.equal(s.balls.length,16);
 assert.equal(s.balls[8][1],H/2);assert.equal(targets(s).length,14);
 assert.equal(lineUp(s,s.balls[0]),0);
 assert.equal(guide(s.balls,s.balls[0],0).id,1);
 for(const [i,[x,y]] of s.balls.entries()){
  assert.ok(x>=R&&x<=W-R&&y>=R&&y<=H-R);
  for(const [a,b] of s.balls.slice(i+1))assert.ok(Math.hypot(a-x,b-y)>=2*R);
 }
});
test('开球回放、碰球、碰库与联网重放使用同一份结果',()=>{
 const s=initial(),copy=JSON.parse(JSON.stringify(s)),frames=[];
 const result=simulate(s,opening,frames),next=play(s,opening);
 assert.deepEqual(s,copy);assert.equal(result.first,1);assert.ok(result.rail);
 assert.ok(frames.length>45&&frames.length<=361);
 assert.deepEqual(frames[0],s.balls);
 assert.deepEqual(next,play(copy,JSON.parse(JSON.stringify(opening))));
 assert.deepEqual(next.balls,result.balls);
 assert.ok(frames.sounds.some(([,type])=>type==='hit'));
 assert.ok(frames.sounds.some(([,type])=>type==='rail'));
});
test('高速斜切沿虚球法线入袋，击球角度不受模拟步长偏移',()=>{
 const s=setup({0:[230,433],1:[480,230],8:[750,230]});
 const a={angle:Math.atan2(230+2*R-433,480-230),power:100};
 const spot=guide(s.balls,s.balls[0],a.angle);
 assert.equal(spot.id,1);
 assert.ok(Math.abs(spot.x-480)<.001);
 const frames=[];
 assert.deepEqual(simulate(s,a,frames).sunk,[1]);
 assert.ok(frames.every(frame=>!frame[1]||Math.abs(frame[1][0]-480)<.01));
});
test('六个袋口都能接收目标球，首次进球正确分组并且可以连杆',()=>{
 for(const [x,y] of pockets){
  const u=Math.sign(W/2-x),v=Math.sign(H/2-y);
  for(const id of [1,9]){
   const s=setup({0:[x+u*225,y+v*225],[id]:[x+u*86,y+v*86],8:[380,240]},[null,null]);
   const a={angle:Math.atan2(-v,-u),power:40};
   const next=play(s,a);
   assert.equal(next.balls[id],null);
   assert.deepEqual(next.groups,id===1?['solid','stripe']:['stripe','solid']);
   assert.equal(next.turn,0);assert.equal(next.run,1);
  }
 }
});
test('未碰球、母球落袋、先碰错球及碰球后未碰库均判对方自由球',()=>{
 const field={0:[480,266],1:[222,222],8:[678,240]};
 const outcomes=[
  play(setup(field),{angle:0,power:2}),
  play(setup(field),up),
  play(setup({...field,9:[480,96]}),up),
  play(setup({...field,1:[480,231]}),{...up,power:1})
 ];
 for(const s of outcomes){
  assert.equal(s.turn,1);assert.equal(s.free,true);assert.equal(s.run,0);
  assert.ok(legalSpot(s.balls,...s.balls[0]));
  assert.doesNotThrow(()=>play(s,{...opening,x:260,y:322}));
 }
 assert.match(outcomes[0].message,/未碰到/);assert.match(outcomes[1].message,/白球落袋/);
 assert.match(outcomes[2].message,/先碰错球/);assert.match(outcomes[3].message,/未碰库/);
});
test('清台后再入黑八获胜，提前入黑八及白球同落判负',()=>{
 const base={0:[480,266],8:[480,96],10:[164,120]};
 const s=setup(base),win=play(s,up);
 assert.deepEqual(targets(s),[8]);assert.equal(win.winner,0);
 assert.throws(()=>play(win,opening));
 assert.equal(play(setup({...base,2:[164,236]}),up).winner,1);
 const scratch=play(setup({0:[230,130],8:[28,21]}),{angle:-2.71,power:90});
 assert.equal(scratch.winner,1);assert.equal(scratch.balls[0],null);
 assert.equal(scratch.balls[8],null);
});
test('拒绝无效力度、无效方向、越权摆球、重叠和袋口球位',()=>{
 const s=initial();
 for(const invalid of [null,{},[],{angle:NaN},{angle:8},{power:101},{power:-1},{power:0},
  {power:'50'},{angle:Infinity},{x:120,y:220},{winner:0}])
  assert.throws(()=>play(s,invalid===null?null:!Object.keys(invalid).length?invalid:{...opening,...invalid}));
 const free={...s,free:true};
 for(const spot of [{x:300},{y:200},{x:0,y:0},{x:678,y:240},{x:15,y:17},{x:700,y:886}])
  assert.throws(()=>play(free,{...opening,...spot}));
});
test('电脑对局可完成一整盘，动作足够紧凑且不修改当前状态',()=>{
 let s=initial();
 for(let i=0;i<60&&s.winner===null;i++){
  const before=JSON.stringify(s),a=computer(s);
  assert.ok(JSON.stringify(a).length<600);
  assert.equal(JSON.stringify(s),before);
  s=play(s,a);
 }
 assert.notEqual(s.winner,null);
});
console.log('Verified '+n+' Chinese eight-ball groups.');
