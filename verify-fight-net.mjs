import assert from 'node:assert/strict';
import {initial,step} from './web/fight-engine.mjs';
import {fightLink,horizon} from './web/fight-net.mjs';
const seed=()=>{const s=initial([0,5]);while(s.wait)step(s);return s};
const packet=(cursor,latency)=>({cursor,latency,taps:[0,0],inputs:[0,0]});
for(const ms of [40,120,240,360,540])for(const side of [0,1]){
 const link=fightLink(side),s=seed(),snapshot=structuredClone(s);
 link.sample(ms);
 const ack=link.cursor(),dir=side?1:2;
 link.input(dir,dir,ms*.5);
 link.input(dir,16,ms*.75);
 const snap=packet(ack,ms/2);
 const a=link.restore(s,snap,ms);
 assert.deepEqual(s,snapshot);
 assert.deepEqual(a,link.restore(s,snap,ms));
 assert.ok(a.state.tick-s.tick<=horizon);
 assert.ok(a.state.players[side].action==='punch'||(a.edges[side]&16));
 const confirmed=packet(link.cursor(),ms/2);
 confirmed.taps[side]=16;
 const b=link.restore(s,confirmed,ms+30);
 assert.equal(b.edges[side],0);
 assert.equal(b.state.players[side].age,b.state.tick-s.tick-1);
 assert.equal(b.state.players[side].action,'punch');
 assert.equal(link.quality().weak,ms>180);
}
console.log('PASS 双方 40–540 ms 输入回放和确认去重，校正不修改服务器状态');
{
 const link=fightLink(0),s=seed();
 link.input(2,2,100);link.input(0,0,180);
 const a=link.restore(s,packet(0,120),240);
 assert.ok(a.state.players[0].x>s.players[0].x);
 assert.equal(a.state.players[0].keys,0);
 link.input(0,128,250);link.clear();
 const restored=link.restore(s,packet(0,120),300);
 assert.equal(restored.state.players[0].skill,-1);
 link.input(0,128,400);
 const late=link.restore(s,packet(0,4000),4400);
 assert.equal(late.state.tick-s.tick,18);
 assert.equal(late.state.players[0].skill,-1);
 link.sample(55);link.sample(450);link.sample(0);
 assert.ok(link.quality().weak&&link.quality().failed===1);
 for(let i=0;i<20;i++)link.sample(40);
 assert.equal(link.quality().failed,0);assert.equal(link.quality().weak,false);
}
console.log('PASS 网络抖动、松键、失焦、断线过期与恢复');

