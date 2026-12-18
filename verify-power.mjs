import assert from 'node:assert/strict';
import {freshMatch,playLocal,sign} from './web/duel-model.mjs';
import {
 powerOf,aimFor,serveFrom,returnFrom,flight3D,shuttleAt,opportunity
} from './web/duel-movement.mjs';

let checks=0;
function test(name,check){check();checks++;console.log('PASS '+name)}
const start=side=>({...freshMatch(),turn:side});
const kinds=['clear','smash','drop'];
const middle=(a,b)=>Math.round((a+b)/2);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`);
function receiver(f,at){
 const ball=shuttleAt(f,at);
 return {side:1-f.side,x:ball.x,z:Math.min(700,Math.abs(ball.z)+28)};
}
function landing(m){
 const f=flight3D(m),p=shuttleAt(f,f.duration);
 assert.ok(f.netT>0&&f.netT<1);
 const net=shuttleAt(f,f.netT*f.duration);
 close(net.z,0);
 assert.ok(net.h>110);
 close(p.x,m.last.aim??0);
 close(p.h,0);
 assert.ok(p.z*sign(m.turn)>0&&Math.abs(p.z)<=670);
 assert.ok(f.rise>=f.netT*f.duration&&f.fall>=f.rise);
 assert.ok(f.open>=f.rise&&f.close-f.open>=12&&f.close<f.duration);
 return Math.abs(p.z);
}
function stepped(depths){
 for(let i=1;i<depths.length;i++)assert.ok(depths[i]>=depths[i-1]);
 const mid=depths[Math.floor(depths.length/2)];
 assert.ok(depths[0]<mid&&mid<depths.at(-1));
}

test('短按、持续蓄力、满力及超长按压的力度范围',()=>{
 assert.equal(powerOf(-1),0);
 assert.equal(powerOf(0),0);
 assert.ok(powerOf(200)>0&&powerOf(200)<100);
 assert.equal(powerOf(650),100);
 assert.equal(powerOf(100000),100);
 for(let ms=0;ms<700;ms+=.5){
  const n=powerOf(ms);
  assert.ok(Number.isInteger(n)&&n>=0&&n<=100&&n<=powerOf(ms+.5));
 }
});

test('双边直线瞄准随球员横坐标移动，方向键控制世界坐标左右半场',()=>{
 for(const side of [0,1])for(const x of [-285,-89.7,0,124.3,285])for(const rally of [0,1,2,11]){
  const p={side,x,z:365,dx:1};
  assert.equal(aimFor(p,rally,0),Math.max(-245,Math.min(245,Math.round(x))));
  for(const dx of [-1,1]){
   const aim=aimFor(p,rally,dx);
   assert.ok(Number.isInteger(aim)&&Math.sign(aim)===dx&&Math.abs(aim)<=255);
  }
 }
});

test('高远与吊球发球传递力度，双边网前和底线极限落点均在界内',()=>{
 for(const side of [0,1])for(const z of [35,49,57,79,97,186,365,635,700])
 for(const x of [-285,0,285])for(const aim of [-210,210])for(const kind of ['clear','drop']){
  const depths=[0,25,50,75,100].map(power=>{
   const event=serveFrom({side,x,z},kind,aim,power);
   assert.deepEqual([event.power,event.aim],[power,aim]);
   const m=playLocal(start(side),event);
   assert.equal(m.last.power,power);
   return landing(m);
  });
  stepped(depths);
 }
});

test('同一击球点连续调节力度，落点由浅入深且高远深于跳杀、跳杀深于吊球',()=>{
 for(const side of [0,1])for(const aim of [-210,210]){
  const m=playLocal(start(side),serveFrom({side,x:0,z:365},'clear',-aim,75));
  const f=flight3D(m);
  // Use one point common to all three return windows so no timing drift
  // or changes in player position can masquerade as power differences.
  assert.ok(f.fall>=f.open);
  const at=middle(f.open,f.fall),p=receiver(f,at),series=kinds.map(()=>[]);
  for(let power=0;power<=100;power++){
   const depths=kinds.map((kind,i)=>{
    const event=returnFrom(p,f,{kind,at,aim,power});
    assert.ok(event);
    assert.deepEqual([event.power,event.aim],[power,aim]);
    const next=playLocal(m,event);
    assert.equal(next.last.power,power);
    const depth=landing(next);
    series[i].push(depth);
    return depth;
   });
   assert.ok(depths[0]>depths[1]&&depths[1]>depths[2]);
  }
  series.forEach(stepped);
 }
});

test('蓄力仍受时机和距离约束，贴网接球及低点救球能过网',()=>{
 for(const side of [0,1])for(const kind of ['clear','drop'])for(const power of [0,100]){
  const m=playLocal(start(side),serveFrom({side,x:285,z:35},kind,-210,power));
  const f=flight3D(m);
  for(const at of [f.open,middle(f.open,f.close),f.close]){
   const p=receiver(f,at);
   const request={kind:'clear',at,aim:210,power};
   assert.equal(opportunity(p,f,'clear',at-78).ready,true);
   assert.equal(returnFrom({...p,x:p.x<0?285:-285},f,request),null);
   for(const miss of [f.open-1,f.close+1])assert.equal(returnFrom(p,f,{...request,at:miss}),null);
   for(const shot of ['clear','drop']){
    const hit=returnFrom(p,f,{...request,kind:shot});
    assert.ok(hit);
    landing(playLocal(m,hit));
   }
  }
 }
});

test('旧房间缺少力度时能重建轨迹并继续回球',()=>{
 for(const side of [0,1])for(const event of [
  {kind:'clear',at:0},
  {kind:'drop',at:0,x:600-sign(side)*277,y:418,lane:15,aim:210,px:42,pz:365}
 ]){
  const m=playLocal(start(side),event);
  landing(m);
  const f=flight3D(m),at=middle(f.open,f.close);
  assert.deepEqual(flight3D(JSON.parse(JSON.stringify(m))),f);
  const reply=returnFrom(receiver(f,at),f,{kind:'clear',at,aim:-210,power:100});
  assert.ok(reply);
  landing(playLocal(m,reply));
 }
});
console.log('Verified '+checks+' shot power groups.');
