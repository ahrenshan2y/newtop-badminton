import assert from 'node:assert/strict';
import {freshMatch,playLocal,sign} from './web/duel-model.mjs';
import {flight3D,mark,opportunity,returnFrom,serveFrom,shuttleAt} from './web/duel-movement.mjs';
import {receiveCue,pointBreak,breakNotice} from './web/duel-assist.mjs';

let count=0;
function test(name,check){check();count++;console.log('PASS '+name)}
function incoming(side,kind='clear',power=100,aim=210){
 const shot=serveFrom({side:1-side,x:0,z:365},kind,aim,power);
 return flight3D(playLocal({...freshMatch(),turn:1-side},shot));
}
function receiver(f,at){
 const ball=shuttleAt(f,at);
 return {side:1-f.side,x:ball.x,z:Math.abs(ball.z)+28};
}

test('辅助提前量 230 毫秒，默认保留 115 毫秒，均不能延后击球',()=>{
 const f=incoming(0),p=receiver(f,f.open);
 for(const [lead,assisted] of [[115,undefined],[115,false],[230,true]]){
  const check=ms=>opportunity(p,f,'clear',ms,assisted);
  assert.equal(check(f.open-lead-1).ready,false);
  assert.equal(check(f.open-lead).ready,true);
  assert.equal(check(f.close+1).ready,false);
 }
 assert.equal(receiveCue(p,f,f.open-230,0).ready.clear,true);
 assert.equal(receiveCue(p,f,f.close+1,0),null);
 assert.equal(receiveCue(p,f,f.duration,0),null);
 assert.equal(receiveCue(p,null,0,0),null);
});

test('主客视角左右镜像，同屏远端前后翻转',()=>{
 for(const side of [0,1])for(const viewer of [0,1])for(const dir of [-1,1]){
  const f=incoming(side,dir===1?'clear':'drop',dir===1?100:0,210*dir);
  const p={side,...mark(f)};
  const across=receiveCue({...p,x:-260*dir},f,0,viewer);
  const depth=receiveCue({...p,z:365},f,0,viewer);
  const diagonal=receiveCue({side,x:-260*dir,z:365},f,0,viewer);
  assert.equal(across.dx,dir*sign(viewer));
  assert.equal(depth.dy,dir*(viewer===side?1:-1));
  assert.deepEqual([diagonal.dx,diagonal.dy],[across.dx,depth.dy]);
  assert.equal(across.hit,false);
 }
});

test('低球不能扣杀，蓄力只提示当前球种，未按键时任一可击即可',()=>{
 const low=incoming(1,'drop',0),p=receiver(low,low.open);
 assert.ok(low.fall-low.rise<12);
 const cue=held=>receiveCue(p,low,low.open,1,held);
 assert.deepEqual(cue().ready,{clear:true,drop:true,smash:false});
 assert.equal(cue().hit,true);
 assert.equal(cue('smash').hit,false);
 assert.match(cue('smash').label,/高远|吊球/);
 assert.equal(cue('drop').hit,true);
 assert.match(cue('drop').label,/松开|出拍/);
 const high=incoming(0),q=receiver(high,high.rise),ms=high.rise-100;
 assert.equal(receiveCue(q,high,ms,0,'smash').hit,true);
 assert.equal(receiveCue(q,high,ms,0,'clear').hit,false);
});

test('辅助提示与实际回击的高度、距离、时机一致',()=>{
 for(const side of [0,1])for(const kind of ['clear','drop'])for(const power of [0,50,100]){
  const f=incoming(side,kind,power);
  for(const ms of [f.open-215,f.open,f.close]){
   for(const p of [receiver(f,Math.max(f.open,ms)),{side,x:-280,z:365}]){
    const cue=receiveCue(p,f,ms,side);
    for(const shot of ['clear','drop','smash']){
     const {at,ready}=opportunity(p,f,shot,ms,true);
     assert.equal(cue.ready[shot],ready);
     if(ready)assert.ok(returnFrom(p,f,{kind:shot,at,aim:0,power:50}));
    }
    assert.equal(cue.hit,Object.values(cue.ready).some(Boolean));
   }
  }
 }
});
test('得分后停 1.5 秒，每半秒倒数，换局停 5 秒，比赛结束不再发球',()=>{
 const rally=playLocal(freshMatch(),serveFrom({side:0,x:0,z:365},'drop',0,50));
 const miss={kind:'miss',at:1400};
 const rest=pointBreak(rally,playLocal(rally,miss));
 assert.equal(rest.duration,1500);
 assert.equal(breakNotice(rest.next,rest.duration,'陪练').tip,'下一球 · 1.5 秒后由陪练发球');
 assert.deepEqual([1500,1001,1000,501,500,1].map(ms=>breakNotice(rest.next,ms,'你').seconds),
  ['1.5 秒','1.5 秒','1 秒','1 秒','0.5 秒','0.5 秒']);
 const gamePoint={...rally,score:[6,2]};
 const next=playLocal(gamePoint,miss);
 const interval=pointBreak(gamePoint,next);
 assert.equal(interval.duration,5000);
 assert.equal(breakNotice(interval.next,interval.duration,'蓝方').tip,'第 2 局 · 5 秒后由蓝方发球');
 assert.equal(pointBreak(next,next),null);
 const matchPoint={...gamePoint,games:[1,0]};
 assert.equal(pointBreak(matchPoint,playLocal(matchPoint,miss)),null);
});
console.log('Verified '+count+' receive assist groups.');
