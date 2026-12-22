import assert from 'node:assert/strict';
import {initial,step,bot,styles,fighterIndex,barCount,roundSeconds,formTicks,formNames,cutinTicks,
 moveFor,commandNames,phaseTicks,recoveryCooldown,arenaLeft,arenaRight,finisherDuration} from './web/fight-engine.mjs';
import {readFileSync} from 'node:fs';
import {frames} from './web/fight-frames.mjs';
import {poseFrame} from './web/fight-art.mjs';
import {bindStick} from './web/fight-stick.mjs';
let n=0;
function test(name,check){check();n++;console.log('PASS '+name)}
function run(s,frames,masks=[0,0]){
 for(let i=0;i<frames;i++)step(s,masks);
 return s;
}
function ready(distance=80,ids=[0,0]){
 const s=initial(ids);
 run(s,s.wait);
 s.players[0].x=320;s.players[1].x=320+distance;
 return s;
}
test('倒数时锁定双方，每局计时 150 秒',()=>{
 const s=initial(),start=s.players[0].x;
 run(s,s.wait,[18,33]);
 assert.equal(roundSeconds,150);
 assert.equal(s.phase,'fight');assert.equal(s.players[0].x,start);assert.equal(s.clock,9000);
 run(s,60);assert.equal(s.clock,8940);
});
test('单条血量增加两成并独立取整，三条共用一套伤害判定',()=>{
 assert.equal(barCount,3);
 const old=[100,96,108,104,101,105,92,112,92];
 for(const [i,hp] of old.entries()){
  const bar=Math.round(hp*1.2);
  assert.equal(styles[i].stats.hp,bar);
  assert.equal(initial([i,0]).players[0].hp,bar*3);
 }
 const [ice]=initial([fighterIndex('p-4'),0]).players;
 assert.equal(ice.maxHp,378);
 const s=ready(),[a,b]=s.players;
 b.hp=241;
 run(s,7,[16,0]);
 assert.equal(b.hp,235);assert.equal(a.combo,1);
 b.hp=122;
 assert.equal(s.hitstop,5);
 run(s,10);step(s,[16,0]);run(s,10);
 assert.equal(b.hp,116);assert.equal(a.combo,2);
 assert.equal(s.phase,'fight');
});
test('行走不会穿过对方或越界，跳过对手后自动转向',()=>{
 const s=ready(100),[a,b]=s.players;
 run(s,90,[2,1]);assert.equal(b.x-a.x,62);
 run(s,40,[6,0]);assert.ok(a.x>b.x);assert.equal(a.dir,-1);assert.equal(b.dir,1);
 assert.equal(a.y,0);
 run(s,200,[2,1]);assert.equal(a.x,arenaRight);assert.equal(b.x,arenaLeft);
});
test('手机摇杆区分双方与触点，支持死区、斜跳、蹲防、越界拖动和中断复位',()=>{
 const held=new Map();
 const set=(id,side,mask)=>mask?held.set(id,[side,mask]):held.delete(id);
 let blocked=false;
 function stick(side){
  const events=new Map(),captured=new Set();
  const el={
   dataset:{side:String(side)},style:{setProperty(){},removeProperty(){}},
   classList:{add(){},remove(){},toggle(){}},
   getBoundingClientRect:()=>({left:0,top:0,right:120,bottom:120,width:120,height:120}),
   setPointerCapture:id=>captured.add(id),releasePointerCapture:id=>captured.delete(id),
   hasPointerCapture:id=>captured.has(id)
  };
  const listen=(target,type,fn)=>{assert.equal(target,el);events.set(type,fn)};
  const reset=bindStick(el,listen,()=>blocked,set);
  function fire(type,pointerId,clientX=60,clientY=60){
   events.get(type)({pointerId,clientX,clientY,pointerType:'touch',isPrimary:!side&&pointerId!==11,button:0,
    buttons:type==='pointerdown'||type==='pointermove'?1:0,preventDefault(){}});
  }
  return {fire,reset,captured};
 }
 const red=stick(0),blue=stick(1);
 red.fire('pointerdown',10);
 assert.equal(held.size,0);
 for(const [x,y,mask] of [[62,57,0],[10,60,1],[110,60,2],[60,10,4],[60,110,512],
  [24,24,1|4],[96,24,2|4],[24,96,1|512],[60,60,0],[240,60,2]]){
  red.fire('pointermove',10,x,y);
  assert.deepEqual(held.get(10),mask?[0,mask]:undefined,`摇杆坐标 ${x},${y}`);
 }
 assert.ok(red.captured.has(10));
 red.fire('pointerdown',11,10,60);
 red.fire('pointermove',11,60,110);
 assert.deepEqual([...held],[[10,[0,2]]]);
 red.fire('pointerup',11);
 assert.deepEqual([...held],[[10,[0,2]]]);
 blue.fire('pointerdown',12,96,96);
 assert.deepEqual(held.get(12),[1,2|512]);
 red.fire('pointerup',10);
 red.fire('pointermove',10,10,60);
 assert.deepEqual([...held],[[12,[1,2|512]]]);
 blue.fire('pointercancel',12);
 blue.fire('pointermove',12,60,10);
 assert.equal(held.size,0);
 red.fire('pointerdown',13,10,60);
 assert.deepEqual(held.get(13),[0,1]);
 red.fire('lostpointercapture',13);
 red.fire('pointermove',13,110,60);
 assert.equal(held.size,0);
 red.fire('pointerdown',14,110,60);
 assert.deepEqual(held.get(14),[0,2]);
 blocked=true;
 red.reset();
 assert.equal(held.size,0);assert.equal(red.captured.size,0);
 red.fire('pointerdown',15,10,60);
 assert.equal(held.size,0);
 blocked=false;
 for(const id of [14,15])red.fire('pointermove',id,110,60);
 assert.equal(held.size,0);
 red.fire('pointerdown',16,10,60);
 assert.deepEqual(held.get(16),[0,1]);
 red.fire('pointerup',16);
 assert.equal(held.size,0);
});
test('加宽后的两端都能碰撞、射击和反向移动，出生点不变',()=>{
 assert.equal(arenaLeft,-242);assert.equal(arenaRight,1202);
 assert.deepEqual(initial().players.map(p=>p.x),[285,675]);
 for(const dir of [-1,1]){
  const s=ready(80,[1,0]),[a,b]=s.players;
  const edge=dir===1?arenaRight:arenaLeft;
  b.x=edge;a.x=edge-dir*186;
  step(s,[16,0]);run(s,24);
  assert.equal(b.hp,b.maxHp-10);assert.equal(b.x,edge);
  run(s,60,[dir===1?2:1,0]);
  assert.equal(b.x,edge);assert.equal(a.x,edge-dir*62);
  run(s,14,[dir===1?1:2,dir===1?1:2]);
  assert.ok((edge-b.x)*dir>0);
 }
});
test('长按 J、K、U、H 与方向派生均只出招一次，冷却结束和换方向也不自动出招',()=>{
 for(const id of styles.keys()){
  for(const key of [16,32,128,256,512|16,512|32,1|16,2|32,4|16,4|32]){
   const s=ready(80,[id,0]),p=s.players[0];
   let starts=0;
   for(let i=0;i<(id===5&&key===128?610:200);i++){
    const held=i<60?key:(key&~(1|2|4|512))|(i<90?512:i<120?1:i<150?2:0);
    step(s,[held,0]);
    if(p.age===0&&moveFor(p))starts++;
   }
   assert.equal(starts,1,id+' / '+key);
   assert.deepEqual(p.cool,[0,0]);assert.equal(p.queued,0);
   assert.equal(p.action,'idle');
   step(s);step(s,[key,0]);assert.ok(moveFor(p));
  }
 }
});
test('斜推摇杆和技能同时输入时优先出招，不影响跳拳跳踢',()=>{
 for(const id of styles.keys())for(const direction of [1,2,1|512,2|512,1|4,2|4]){
  for(const [key,skill] of [[128,0],[256,1],[64,2]]){
   const s=ready(550,[id,0]),p=s.players[0];
   if(key===64){p.energy=100;step(s,[2048,0])}
   step(s,[direction|key,0]);
   assert.equal(p.skill,skill,id+' / '+direction+' / '+key);
   assert.equal(p.y,0);assert.equal(p.queued,0);
   if(key===64)assert.equal(p.ultimateReady,false);
  }
 }
 for(const key of [16,32]){
  const s=ready(500);step(s,[2|4|key,0]);
  assert.equal(s.players[0].variant,'air');assert.ok(s.players[0].y>0);
 }
});
test('虚化接技能时上推不会顶掉指令，跳起后点按则落地出招一次',()=>{
 for(const key of [128,256,64]){
  for(const jump of [false,true]){
   const s=ready(550),p=s.players[0];
   if(key===64){p.energy=100;step(s,[2048,0])}
   step(s,[2|(jump?4:1024),0]);step(s,[2|key,0]);
   step(s,[2|4,0]);
   const skill=[128,256,64].indexOf(key);
   for(let i=0;i<42&&p.skill!==skill;i++)step(s,[2,0]);
   assert.equal(p.skill,skill);assert.equal(p.y,0);assert.equal(p.queued,0);
   run(s,230);assert.equal(p.skill,-1);assert.equal(p.action,'idle');
  }
 }
 const interrupted=ready(500),p=interrupted.players[0];
 step(interrupted,[4,0]);step(interrupted,[128,0]);run(interrupted,6);step(interrupted,[32,0]);
 assert.equal(p.variant,'air');run(interrupted,50);assert.equal(p.cool[0],0);
});
test('连续极快交替按键不储存攻击，松开后再按能正常出腿',()=>{
 const s=ready(80,[6,0]),[a,b]=s.players;
 for(let f=0;f<90;f++)step(s,[[16,32,128,256][f%4],0]);
 assert.equal(b.hp,b.maxHp-6);assert.equal(a.action,'idle');
 assert.equal(a.queued,0);assert.equal(a.buffered,0);assert.deepEqual(a.cool,[0,0]);
 run(s,6);step(s,[32,0]);assert.equal(a.action,'kick');
});
test('双刃按节奏三连，第四次必须等收招；挥空不能提前接招',()=>{
 const s=ready(80,[6,0]),[a,b]=s.players;
 const starts=[];
 for(let t=0;t<=60;t++){
  step(s,[[0,14,29,44].includes(t)?16:0,0]);
  if(a.action==='punch'&&a.age===0)starts.push([t,a.chain]);
 }
 assert.deepEqual(starts,[[0,1],[15,2],[30,3]]);
 assert.equal(b.hp,b.maxHp-18);
 const miss=ready(450,[6,0]);step(miss,[16,0]);run(miss,9);step(miss,[16,0]);
 run(miss,15);assert.equal(miss.players[0].action,'idle');
 assert.equal(miss.players[0].combo,0);
});
test('攻击按住跨倒数时需要松开再按，冷却期间按住不会在恢复时偷放',()=>{
 const s=initial(),p=s.players[0];run(s,s.wait+30,[16,0]);
 assert.equal(p.action,'idle');step(s);step(s,[128,0]);assert.equal(p.skill,0);
 run(s,p.cool[0]-3);run(s,24,[128,0]);
 assert.equal(p.cool[0],0);assert.equal(p.skill,-1);
 step(s);step(s,[128,0]);assert.equal(p.skill,0);
});
test('远距离挥空，命中只扣一次血，拳脚距离不同',()=>{
 const s=ready(140,[2,0]),[a,b]=s.players;
 step(s,[16,0]);run(s,18);assert.equal(b.hp,b.maxHp);
 run(s,25,[32,0]);assert.equal(b.hp,b.maxHp-12);assert.ok(b.x>460);
 assert.equal(a.combo,1);assert.ok(a.energy>0&&b.energy>0);
 run(s,60);assert.equal(a.combo,0);
});
test('轻拳接轻拳再接踢腿，短按可预输入',()=>{
 const s=ready(),[a,b]=s.players;
 step(s,[16,0]);run(s,6);step(s,[16,0]);run(s,20);
 assert.equal(a.combo,2);step(s,[32,0]);run(s,24);
 assert.equal(a.combo,3);assert.equal(b.hp,b.maxHp-23);
});
test('防守挡下轻拳，减轻踢腿并增加能量',()=>{
 const s=ready(),b=s.players[1];
 step(s,[16,8]);run(s,18,[0,8]);assert.equal(b.hp,b.maxHp);assert.ok(b.energy>0);
 run(s,18,[32,8]);assert.equal(b.hp,b.maxHp-1);
 assert.ok(s.effects.some(e=>e.kind==='guard'));
});
test('双方均能边退边挡，换边当帧改判后退方向，空中不防',()=>{
 for(const side of [0,1]){
  const s=ready(),p=s.players[side],start=p.x;
  run(s,7,side?[16,2]:[1,16]);
  assert.equal(p.action,'walk');assert.equal(p.guard,true);
  assert.ok((p.x-start)*p.dir<0);assert.equal(p.hp,p.maxHp);
  assert.equal(s.hitstop,2);assert.equal(s.effects.at(-1).kind,'guard');
 }
 const s=ready(),[a,b]=s.players;
 a.x=b.x-3;a.y=120;
 step(s,[2,1]);
 assert.ok(a.x>b.x);assert.equal(b.dir,1);assert.equal(b.guard,true);
 step(s,[2,2]);assert.equal(b.guard,false);assert.equal(a.guard,true); // airborne, now facing left
 step(s,[8,8]);assert.equal(a.guard,false);assert.equal(b.guard,true);
});
test('下蹲闪过高拳和高箭，低扫能打中，蹲防减伤且不受冰冻',()=>{
 for(const [role,gap,frames] of [[0,80,10],[1,300,35]]){
  const s=ready(gap,[role,0]),[p,q]=s.players;
  run(s,frames,[16,512]);
  assert.equal(q.hp,q.maxHp);assert.equal(q.action,'crouch');assert.equal(q.crouch,true);
  assert.equal(q.guard,false);assert.equal(q.x,320+gap);
  assert.equal(p.combo,0);assert.equal(s.hitstop,0);
  assert.ok(!s.effects.some(e=>e.kind==='hit'||e.kind==='guard'));
 }
 for(const key of [512,514,520]){
  const s=ready(80,[5,0]),q=s.players[1],guard=key!==512;
  run(s,13,[512|32,key]);
  assert.equal(q.guard,guard);assert.equal(q.crouch,guard);
  assert.equal(q.action,guard?'crouch':'hurt');assert.equal(q.hitHeight,moveFor(s.players[0]).height);
  assert.equal(q.hp,q.maxHp-Math.round((guard?moveFor(s.players[0]).chip:moveFor(s.players[0]).damage)*.92));assert.equal(q.freeze,0);assert.equal(!!q.flight,!guard);
 }
 for(const key of [4,16,32,128,256]){
  const s=ready(),p=s.players[0];
  step(s,[512,0]);step(s,[512|key,0]);
  assert.equal(p.crouch,key===16||key===32);assert.equal(p.guard,false);
  assert.equal(p.action,key===4?'jump':key===32?'kick':'punch');
  if(key>=128)assert.equal(p.skill,key===128?0:1);
 }
});
test('武器与招式决定命中停顿，格挡 2 帧，双方与飞行物同停但计时继续',()=>{
 for(const [key,defense,frames,stop] of [[16,0,7,5],[32,0,11,5],[64,0,16,7],[32,8,11,2]]){
  const s=ready(),[a,b]=s.players;
  a.energy=100;
  if(key===64)step(s,[2048,0]);
  run(s,frames+(key===64?cutinTicks:0),[key,defense]);
  assert.equal(s.hitstop,stop);assert.equal(s.effects.at(-1).stop,stop);
  if(key===16)assert.equal(b.hitHeight,118);
  if(key===64)assert.equal(a.form,formTicks-16);
  s.shots.push({x:810,y:106,dir:1,side:0,age:1,style:1,type:'arrow',skill:-1});
  b.burn=30+stop;
  const pose=()=>s.players.map(p=>[p.x,p.y,p.vx,p.vy,p.push,p.action,p.age]);
  const before=pose(),clock=s.clock,life=b.hp,form=a.form;
  for(let i=1;i<=stop;i++){
   step(s);
   assert.equal(s.hitstop,stop-i);assert.deepEqual(pose(),before);
   assert.equal(s.shots[0].x,810);assert.equal(s.shots[0].age,1);
   assert.equal(s.clock,clock-i);assert.equal(s.effects.at(-1).age,i);
   assert.equal(a.form,Math.max(0,form-i));assert.equal(b.burn,30+stop-i);
  }
  assert.equal(b.hp,life-1);
  step(s);assert.equal(s.shots[0].x,810+styles[1].basic.speed);assert.equal(a.age,before[0][6]+1);
 }
 const s=ready(450);run(s,19,[16,0]);assert.equal(s.hitstop,0);
});
test('命中停顿内双方短按跨快照保留，恢复后只执行一次',()=>{
 const s=ready(80,[3,0]);
 run(s,6,[16,0]);step(s,[256,4]);
 assert.deepEqual(s.players.map(p=>p.buffered),[256,4]);
 const copy=JSON.parse(JSON.stringify(s));
 run(s,13);run(copy,13);assert.deepEqual(s,copy);
 const [a,b]=s.players;
 assert.equal(a.skill,1);assert.equal(a.age,0);assert.equal(a.buffered,0);
 run(s,6);assert.ok(b.y>0);assert.equal(b.buffered,0);
 run(s,160);assert.equal(a.skill,-1);assert.equal(a.cool[1],0);assert.equal(b.y,0);
});
test('墙角连续轻击可脱身，格挡后不能无限快速连拳',()=>{
 for(const id of [0,2,5,6]){
  const s=ready(80,[id,0]),[a,b]=s.players;
  a.x=arenaRight-80;b.x=arenaRight;
  run(s,8,[16,0]);
  for(let t=0;t<160;t++)step(s,[t%8===0?16:0,2]);
  assert.equal(b.guard,true);
  const damage=b.maxHp-b.hp;
  assert.ok(damage>0&&damage<=3*Math.round(styles[id].basic.damage*styles[id].stats.attack/100));
 }
 const s=ready();run(s,21,[16,8]);assert.equal(s.players[0].age,18);
});
test('高跳躲拳与空中飞踢',()=>{
 const s=ready(),[a,b]=s.players;
 run(s,9,[4,0]);run(s,8,[0,16]);assert.equal(a.hp,a.maxHp);
 run(s,11,[32,0]);assert.ok(b.hp<b.maxHp&&a.y>0);
});
test('能量满后释放贴地冰浪，命中、防守、跳过三种结果',()=>{
 const fire=key=>{
  const s=ready(360,[5,0]),[a,b]=s.players;
  run(s,20,[64,0]);assert.equal(s.shots.length,0);assert.equal(a.action,'idle');
  a.energy=100;step(s,[2048,0]);
  run(s,20+cutinTicks,[64,0]);assert.equal(s.shots.length,1);assert.equal(a.energy,0);
  run(s,80,[64,key]);assert.equal(s.shots.length,0);
  return b.maxHp-b.hp;
 };
 assert.equal(fire(0),21);assert.equal(fire(8),5);assert.equal(fire(4),9);
});
test('双方同时击倒不偏袒先手',()=>{
 const s=ready();s.players.forEach(p=>p.hp=3);
 run(s,7,[16,16]);assert.equal(s.phase,'break');assert.equal(s.roundWinner,-1);
 assert.deepEqual(s.wins,[0,0]);assert.ok(s.players.every(p=>p.action==='ko'));
});
test('时间到按血量判胜，第三局决胜后锁定战果',()=>{
 const s=ready();
 for(const winner of [1,0,1]){
  s.players[1-winner].hp=30;s.clock=1;
  step(s);assert.equal(s.roundWinner,winner);
  run(s,s.wait);
  if(s.phase==='intro'){run(s,s.wait);assert.ok(s.players.every(p=>p.hp===p.maxHp))}
 }
 assert.deepEqual(s.wins,[1,2]);assert.equal(s.winner,1);assert.equal(s.phase,'over');
 const final=JSON.stringify(s);run(s,3,[22,32]);assert.equal(JSON.stringify(s),final);
});
test('三局平局允许结束',()=>{
 const s=initial();run(s,3*(roundSeconds*60+120+126));assert.equal(s.winner,-1);assert.equal(s.phase,'over');
});
test('电脑能主动接近并在两局后结束比赛',()=>{
 const s=initial();
 while(s.phase!=='over'&&s.tick<5000)step(s,[0,bot(s,1)]);
 assert.deepEqual(s.wins,[0,2]);assert.equal(s.winner,1);
});
test('联机快照序列化后继续运行与逐帧运行一致',()=>{
 const s=initial();let copy=initial();
 for(let i=0;i<12000&&s.phase!=='over';i++){
  const masks=[bot(s,0),bot(s,1)];
  step(s,masks);step(copy,masks);
  if(i%13===0){
   const snapshot=JSON.stringify(copy);assert.ok(snapshot.length<2048);
   copy=JSON.parse(snapshot);assert.deepEqual(s,copy);
  }
  for(const p of s.players)assert.ok(p.hp>=0&&p.hp<=p.maxHp&&p.energy>=0&&p.energy<=100&&p.y>=0&&p.y<=210);
 }
 assert.deepEqual(s,copy);assert.equal(s.phase,'over');
});
function cast(style,skill,gap=80,response=0){
 const s=initial([style,0]);
 run(s,s.wait);
 const [p,q]=s.players;
 q.x=p.x+gap;
 if(skill===2){p.energy=100;step(s,[2048,0]);assert.equal(p.ultimateReady,true)}
 if(skill>=3)step(s,[512,response]);
 step(s,[[128,256,64,2|16,1|32][skill],response]);
 assert.equal(p.skill,skill);
 if(skill===2){
  assert.deepEqual(s.cutin,{left:cutinTicks,sides:[0]});
  run(s,cutinTicks,[64,response]);
  assert.equal(s.cutin,null);
 }else assert.equal(s.cutin,null);
 return s;
}
test('双方九种必杀按出手节奏分段判定，末击收招，命中中途重连不重复扣血',()=>{
 const damage=[[3,3,3,3,3,3,6],[3,3,3,3,3,3,3,6],[13,18],[4,4,4,4,4,4],[4,4,4,4,4,4,7],[6,6,9],[3,3,3,3,3,3,3,7],[5,5,5,8],[3,3,3,3,3,8]];
 // First to last actual contact, in 60 Hz ticks. Ignore cinematics and residue.
 const span=[108,126,43,92,114,50,112,72,91];
 for(const [id,expected] of damage.entries())for(const side of [0,1]){
  let s=ready(390,side?[0,id]:[id,0]);
  const mask=key=>side?[0,key]:[key,0];
  const x=s.players[side].x,times=[],losses=[],move=styles[id].moves[2];
  s.players[side].energy=100;
  step(s,mask(2048));step(s,mask(64));run(s,cutinTicks);
  for(let i=1;i<=180;i++){
   const hp=s.players[1-side].hp;
   step(s);
   if(!s.effects.some(e=>e.age===0&&e.kind==='hit'&&e.skill===2))continue;
   const p=s.players[side],q=s.players[1-side];
   times.push(i);losses.push(hp-q.hp);
   assert.equal(p.combo,losses.length);
   const beats={2:[7,11],3:[7,7,11],4:[7,5,9,11],6:[7,5,9,5,9,11],7:[7,5,9,5,9,7,11],8:[7,5,9,5,9,5,9,11]};
   assert.equal(s.hitstop,beats[expected.length][losses.length-1]);
   if(move.action==='punch'){
    assert.ok(Math.abs(p.x-x)>220);
    assert.equal(p.age,move.start+(losses.length-1)*move.interval);
   }
   if(id===7)assert.equal(q.vy,losses.length===4?16:0);
   const restored=JSON.parse(JSON.stringify(s));
   assert.deepEqual(restored,s);
   s=restored;
  }
  assert.deepEqual(losses,expected,move.name);
  assert.equal(times.at(-1)-times[0],span[id],move.name);
  assert.equal(s.players[side].skill,-1);assert.equal(s.players[side].ultimateReady,false);
  assert.equal(s.shots.length,0);
 }
});
test('剑客七剑可防可闪，首剑命中后旧版在途剑气仍扣血但不再打断',()=>{
 const guard=run(cast(0,2,390,8),140,[0,8]);
 assert.equal(guard.players[1].maxHp-guard.players[1].hp,8);
 assert.equal(guard.players[0].combo,0);
 const phase=cast(0,2,360);
 run(phase,10);run(phase,140,[0,1024]);
 assert.equal(phase.players[0].contacts,6);
 assert.equal(phase.players[1].maxHp-phase.players[1].hp,21);
 const sword=cast(0,2,390);
 run(sword,15);assert.equal(sword.players[0].contacts,1);
 const [a,b]=sword.players;
 sword.shots.push({x:a.x+15,y:90,dir:-1,side:1,age:1,style:0,type:'bolt',skill:2});
 run(sword,130);
 assert.equal(a.hp,a.maxHp-24);assert.equal(b.hp,b.maxHp-24);
 assert.equal(a.contacts,7);
 assert.equal(a.ultimateReady,false);
});
test('各流派多段必杀命中后不受冰冻、击退或抢招影响，末段出手后恢复正常',()=>{
 for(const [id,style] of styles.entries()){
  const s=cast(id,2,390),[p,q]=s.players,move=style.moves[2];
  for(let i=0;i<60&&!q.finisherTicks;i++)step(s);
  assert.ok(q.finisherTicks);
  assert.equal(p.superArmor,move.hits>1);
  const ice=()=>{
   s.shots.push({side:1,dir:-1,x:p.x+10,y:96,style:5,skill:1,type:'bolt',age:2});
   run(s,s.hitstop);step(s);
  };
  if(move.hits>1){
   ice();
   assert.equal(p.skill,2);assert.ok(p.hp<p.maxHp);
   assert.deepEqual([p.freeze,p.stun,p.push],[0,0,0]);
   for(let i=0;i<175&&p.superArmor;i++){
    step(s,[0,i%2?0:16|1024]);
    assert.equal(q.action,'hurt');
   }
   assert.equal(p.age,move.end+1);
   assert.equal(p.superArmor,false);
  }
  // The final projectile still lands when its caster is hit in recovery.
  ice();
  assert.equal(p.skill,-1);assert.equal(p.freeze,18);assert.equal(p.chill,90);assert.equal(p.action,'hurt');
  run(s,180);
  assert.equal(s.shots.length,0);
  // The next flaming punch refreshes burn before its first periodic tick.
  assert.equal(q.maxHp-q.hp,[24,27,31,24,36,21,28,23,23][id]);
 }
});
test('必杀起手即有保护，打空、格挡及残留弹体不影响保护',()=>{
 for(const kind of ['miss','block','old']){
  const s=cast(kind==='old'?1:0,2,kind==='block'?150:780),[p,q]=s.players;
  run(s,15,[0,kind==='block'?8:0]);
  if(kind==='old'){
   s.shots.push({side:0,dir:1,x:q.x-21,y:95,style:1,skill:2,type:'fan',age:45,released:15});
   step(s);
   assert.ok(q.finisherTicks);
  }
  assert.equal(p.superArmor,true);
  s.shots.push({side:1,dir:-1,x:p.x+18,y:96,style:1,skill:-1,type:'arrow',age:2});
  run(s,s.hitstop);step(s);
  assert.equal(p.skill,2);assert.ok(p.hp<p.maxHp);
 }
});
test('必杀首击与普通攻击同帧互中或被护甲吸收时仍不中断',()=>{
 for(const side of [0,1]){
  const s=ready(),p=s.players[side],q=s.players[1-side];
  const mask=key=>side?[0,key]:[key,0];
  p.energy=100;
  step(s,mask(2048));step(s,mask(64));run(s,cutinTicks+8);
  step(s,mask(16).reverse());run(s,6);
  assert.ok(p.superArmor&&p.hp===p.maxHp-6);
  assert.equal(q.hp,q.maxHp-3);assert.equal(q.action,'hurt');
  run(s,140);
  assert.equal(p.contacts,7);assert.equal(q.hp,q.maxHp-24);
 }
 const s=ready(160,[0,2]),[p,q]=s.players;
 p.energy=100;step(s,[2048,0]);step(s,[64,0]);run(s,cutinTicks+14);
 step(s,[0,256]);
 assert.equal(s.effects.at(-1).kind,'guard');assert.ok(q.hp<q.maxHp);
 assert.equal(p.superArmor,true);
});
test('双方同帧命中同时获得保护，任一方体力耗尽立即结束并清除保护',()=>{
 for(const lethal of [false,true]){
  const s=ready(80,[0,0]);
  for(const p of s.players){p.energy=100;if(lethal)p.hp=6}
  step(s,[2048,2048]);step(s,[64,64]);run(s,cutinTicks+15);
  assert.ok(s.players.every(p=>p.superArmor&&p.skill===2&&p.stun===0));
  run(s,lethal?27:124);
  assert.ok(s.players.every(p=>!p.superArmor&&p.hp===(lethal?0:p.maxHp-24)));
  if(lethal){
   assert.equal(s.phase,'break');assert.equal(s.roundWinner,-1);
   run(s,s.wait);assert.ok(s.players.every(p=>!p.superArmor));
  }
 }
});
test('必杀特写只走网络帧，冻住双方姿态、时钟、冷却、状态和飞行物',()=>{
 assert.equal(cutinTicks,54);
 const s=ready(450),[a,b]=s.players;
 a.energy=b.energy=100;
 step(s,[2048,2048]);
 Object.assign(a,{phaseCd:21,burn:99,cool:[32,45],combo:2,lastHit:s.tick-23});
 Object.assign(b,{freeze:23,stun:23,finisherTicks:140,finisherBy:4});
 s.shots.push({x:510,y:106,dir:1,side:0,age:1,style:1,type:'arrow',skill:-1});
 step(s,[64,0]);assert.deepEqual(s.cutin,{left:54,sides:[0]});
 assert.equal(a.age,0);assert.equal(a.skill,2);assert.equal(a.ultimateReady,false);
 const frozen=structuredClone(s);
 for(let i=1;i<cutinTicks;i++){
  step(s,[64,0]);
  assert.deepEqual(s,{...frozen,tick:frozen.tick+i,pausedTicks:i,cutin:{left:54-i,sides:[0]}});
 }
 step(s,[64,0]);
 assert.equal(s.cutin,null);assert.equal(s.clock,frozen.clock);
 assert.deepEqual(s.players,frozen.players);
 assert.equal(s.shots[0].x,510+styles[1].basic.speed);assert.equal(s.shots[0].age,2);
 step(s);
 assert.equal(s.clock,frozen.clock-1);assert.equal(a.age,1);
 assert.equal(a.combo,2);assert.equal(a.burn,97);assert.equal(b.freeze,21);
 assert.equal(b.finisherTicks,138);assert.equal(b.stun,21);
 assert.deepEqual(a.cool,[28,41]);
});
test('特写中按键不缓存，按住跨特写也须松开再按，原有预输入和双击窗口保留',()=>{
 const s=ready(600),[a,b]=s.players;
 a.energy=b.energy=100;
 step(s,[2048,2048]);step(s,[64,0]);
 run(s,12,[0,16]);run(s,10);run(s,cutinTicks-22,[0,64|32|1024|4]);
 step(s,[0,64|32|1024|4]);
 assert.equal(s.cutin,null);assert.equal(b.action,'idle');assert.equal(b.ultimateReady,true);
 assert.equal(b.buffered,0);assert.equal(b.queued,0);assert.equal(b.y,0);
 step(s);step(s,[0,64]);
 assert.deepEqual(s.cutin,{left:54,sides:[1]});
 assert.equal(b.ultimateReady,false);assert.equal(a.age,3);
 const buffered=ready(500),[caster,rival]=buffered.players;
 caster.energy=100;step(buffered,[2048,2]);rival.stun=3;
 step(buffered,[64,16]);assert.equal(rival.queued,16);
 run(buffered,cutinTicks+2);
 assert.equal(rival.action,'punch');assert.equal(rival.age,0);
 const dash=ready(500);dash.players[0].energy=100;
 step(dash,[2048,2]);step(dash,[64,0]);run(dash,cutinTicks);
 step(dash,[0,2]);assert.equal(dash.players[1].action,'dash');
});
test('特写前同帧发动的攻击正常扣血，起手不中断，最后一帧仍可判负',()=>{
 for(const side of [0,1]){
  for(const lastFrame of [false,true]){
   const s=ready(),p=s.players[side];
   p.energy=100;step(s,side?[0,2048]:[2048,0]);
   run(s,6,side?[16,0]:[0,16]);
   if(lastFrame)s.clock=1;
   step(s,side?[0,64]:[64,0]);
   if(!lastFrame){
    assert.deepEqual(s.cutin,{left:54,sides:[side]});
    assert.equal(p.hp,p.maxHp);assert.equal(p.age,0);assert.equal(p.skill,2);
    run(s,cutinTicks);assert.ok(p.superArmor&&p.skill===2&&!p.stun);assert.equal(s.hitstop,5);
   }else{
    assert.equal(s.phase,'break');assert.equal(s.roundWinner,1-side);
   }
   assert.equal(s.cutin,null);assert.equal(p.hp,p.maxHp-6);assert.equal(p.ultimateReady,false);
   run(s,65);assert.equal(s.shots.length,0);
  }
 }
});
test('双方同帧发动必杀只停一次，同时击倒仍为平局',()=>{
 const s=ready();
 for(const p of s.players){p.energy=100;p.hp=3}
 step(s,[2048,2048]);step(s,[64,64]);
 assert.deepEqual(s.cutin,{left:54,sides:[0,1]});
 assert.ok(s.players.every(p=>p.skill===2&&!p.ultimateReady));
 run(s,cutinTicks+14);assert.equal(s.phase,'fight');
 assert.equal(s.pausedTicks,54);
 step(s);assert.equal(s.phase,'break');assert.equal(s.roundWinner,-1);
 assert.equal(s.cutin,null);assert.ok(s.players.every(p=>p.action==='ko'));
});
test('九种形态用 O 开启，I 释放一次必杀，八秒到期，未满怒不能触发',()=>{
 assert.equal(formTicks,8*60);
 assert.equal(new Set(formNames).size,styles.length);
 const low=ready();low.players[0].energy=99;
 run(low,12,[2048,0]);assert.equal(low.players[0].form,0);assert.equal(low.players[0].energy,99);
 for(let i=0;i<styles.length;i++){
  const s=cast(i,2),[a,b]=s.players;
  assert.equal(a.form,formTicks-1);assert.equal(a.energy,0);assert.equal(a.skill,2);
  assert.equal(a.ultimateReady,false);
  assert.equal(a.action,styles[i].moves[2].action);assert.equal(b.form,0);
  run(s,formTicks-2,[64,0]);
  assert.equal(a.form,1);assert.equal(a.energy,0);assert.equal(a.skill,-1);
  assert.ok(b.hp<b.maxHp&&b.energy>0);
  step(s);assert.equal(a.form,0);
 }
});
test('形态内 U 和 H 都能使用且冷却加倍，结束后按原值回怒',()=>{
 const s=cast(0,2),[a,b]=s.players;
 run(s,165);
 step(s,[128,0]);assert.equal(a.skill,0);assert.equal(a.cool[0],styles[0].moves[0].cool);
 run(s,33);step(s,[256,0]);assert.equal(a.skill,1);
 assert.deepEqual(a.cool,[Math.max(0,styles[0].moves[0].cool-68),styles[0].moves[1].cool]);
 run(s,16);assert.equal(a.cool[0],0);assert.equal(a.energy,0);
 assert.equal(a.cool[1],styles[0].moves[1].cool-32);
 run(s,a.form-1);a.cool=[3,1];
 step(s);assert.equal(a.form,0);assert.deepEqual(a.cool,[1,0]);
 a.x=300;b.x=380;b.energy=0;
 run(s,7,[16,0]);assert.equal(a.energy,14);assert.equal(b.energy,8);
});
test('格挡、受击和冻结不暂停形态倒计时，也不增加怒气',()=>{
 const s=ready(80,[0,5]),[a,b]=s.players;
 a.energy=100;step(s,[2048,0]);step(s,[64,0]);run(s,165+cutinTicks);
 b.x=a.x+80;
 run(s,8,[8,16]);assert.equal(a.energy,0);assert.equal(a.hp,a.maxHp);
 run(s,28);b.energy=100;step(s,[0,2048]);step(s,[0,64]);run(s,cutinTicks+16);
 assert.ok(a.hp<a.maxHp&&a.freeze>0);assert.equal(a.energy,0);
 const before=a.form;
 run(s,15);assert.ok(a.freeze>0);assert.equal(a.form,before-15);
 s.clock=1;step(s);assert.equal(s.phase,'break');
 assert.ok(s.players.every(p=>p.form===0));
 run(s,s.wait);assert.ok(s.players.every(p=>p.form===0&&p.energy===0));
});
test('Ahrens 冰川涌冰冻与硬直同步，解冻后可行动',()=>{
 { const j=2,duration=180;
  const s=cast(fighterIndex('p-4'),j),q=s.players[1];
  for(let i=0;i<60&&!q.freeze;i++)step(s);
  assert.equal(q.freeze,duration);assert.equal(q.stun,duration);
  run(s,duration-2,[0,16]);step(s);
  assert.equal(q.freeze,1);assert.equal(q.stun,1);assert.equal(q.action,'hurt');
  step(s,[0,16]);
  assert.equal(q.freeze,0);assert.equal(q.stun,0);assert.equal(q.action,'punch');
 }
});
test('Claudio 普通点燃两秒，必杀两秒半，连击刷新，每半秒扣一血',()=>{
 for(const j of [0,1,2]){
  const s=cast(fighterIndex('p-13'),j),q=s.players[1];
  for(let i=0;i<60&&!q.burn;i++)step(s);
  const duration=j===2?150:120;
  assert.equal(q.burn,duration);
  if(j===1){
   assert.equal(s.hitstop,5);
   run(s,11);assert.equal(q.burn,109);
   step(s);assert.equal(q.burn,120);assert.equal(s.players[0].combo,2);
  }
  if(j===2){
   for(let hit=2;hit<=7;hit++){
    const gap=12+s.hitstop-1;
    run(s,gap);assert.equal(q.burn,150-gap);
    step(s);assert.equal(q.burn,150);assert.equal(s.players[0].combo,hit);
   }
  }
  const hp=q.hp;
  for(let i=1;i<=duration;i++){
   step(s);assert.equal(q.hp,hp-Math.floor(i/30));
   assert.equal(q.burn,duration-i);
  }
  run(s,32);assert.equal(q.hp,hp-duration/30);
 }
});
test('九种大招命中后余效跟随受击方，连段刷新，退变身后仍会消退，格挡与打空不触发',()=>{
 assert.equal(finisherDuration,192);
 for(const [id,duration] of [16,17,39,24,21,180,14,23,20].entries()){
  const s=cast(id,2,150),[p,q]=s.players;
  for(let i=0;i<90&&!q.finisherTicks;i++)step(s);
  assert.equal(q.finisherBy,id);
  assert.equal(q.finisherTicks,finisherDuration);assert.equal(q.stun,duration);
  p.form=1;run(s,180);
  assert.equal(p.form,0);assert.equal(q.stun,0);
  assert.equal(q.finisherBy,id);
  assert.ok(q.finisherTicks>=12&&q.finisherTicks<finisherDuration);
  run(s,q.finisherTicks-1);assert.equal(q.finisherTicks,1);
  step(s);assert.equal(q.finisherTicks,0);assert.equal(q.finisherBy,-1);
 }
 const guarded=run(cast(0,2,150),80,[0,8]).players[1];
 assert.ok(guarded.hp<guarded.maxHp);assert.equal(guarded.finisherTicks,0);
 const miss=run(cast(2,2,500),80,[0,4]).players[1];
 assert.equal(miss.hp,miss.maxHp);assert.equal(miss.finisherTicks,0);
});
test('普攻、成功格挡和护甲吸收不附带冰火状态',()=>{
 for(const [style,key] of [[4,256],[5,256]]){
  const normal=ready(80,[style,0]);
  run(normal,12,[16,0]);
  const guard=ready(80,[style,0]);run(guard,16,[key,8]);
  const armor=ready(80,[style,2]);
  run(armor,style===4?2:6,[key,0]);run(armor,4,[0,256]);
  for(const s of [guard,armor])assert.ok(s.effects.some(e=>e.kind==='guard'&&e.side===0));
  for(const s of [normal,guard,armor]){
   const q=s.players[1];
   assert.ok(q.hp<q.maxHp);
   assert.equal(q.freeze,0);assert.equal(q.chill,0);assert.equal(q.burn,0);
  }
 }
});
test('灼烧可结束对局，局间清除冰火并重置满血与时钟',()=>{
 const s=cast(4,0);
 run(s,16);assert.ok(s.players[1].burn>0);
 s.players[1].hp=1;s.players[0].freeze=50;s.players[0].stun=50;
 run(s,30);
 assert.equal(s.phase,'break');assert.equal(s.roundWinner,0);
 assert.ok(s.players.every(p=>!p.freeze&&!p.burn&&!p.stun));
 run(s,s.wait);
 assert.equal(s.clock,roundSeconds*60);
 assert.ok(s.players.every(p=>!p.freeze&&!p.burn&&p.hp===p.maxHp));
});
test('九种流派的 45 个独立技能都有判定，抢攻与反击可命中',()=>{
 assert.equal(styles.length,9);
 assert.equal(new Set(styles.flatMap(b=>b.moves.map(m=>m.name))).size,45);
 for(const [i,style] of styles.entries()){
  assert.equal(style.moves.length,5);
  for(const [j,m] of style.moves.entries()){
   const s=cast(i,j),[p,q]=s.players;
   assert.equal(p.style,i);assert.equal(p.action,m.action);
   if(j===2)assert.equal(p.energy,0);
   else assert.equal(p.cool[j%3],m.cool);
   if(m.shield){step(s,[0,16]);run(s,12);assert.ok(p.shield&&p.hp===p.maxHp&&q.hp===q.maxHp);continue}
   if(m.type==='counter')step(s,[0,16]);
   run(s,j===2?150:m.hits?30+7*(m.hits-1):75);
   assert.ok(q.hp<q.maxHp&&p.hp===p.maxHp,m.name);
   if(j!==2&&m.hits){
    const loss=amount=>Math.round(amount*style.stats.attack/100);
    assert.equal(q.maxHp-q.hp,loss(m.damage)*(m.hits-1)+loss(m.finish?.damage??m.damage),m.name);
   }
  }
 }
});
test('地面指令能分步、斜推或在命中停顿中输入，过期与反向不会误触',()=>{
 for(const side of [0,1])for(const technique of [3,4]){
  const mask=key=>side?[0,key]:[key,0];
  const direction=technique===3?(side?1:2):(side?2:1),button=technique===3?16:32;
  for(const combo of [[512,direction,0,button],[512,direction|512|button],[512|direction|button],[512,...Array(17).fill(0),direction|button],[512,...Array(17).fill(direction),direction|button]]){
   const s=ready(250);
   for(const input of combo)step(s,mask(input));
   const p=s.players[side];
   assert.equal(p.skill,technique);
   assert.deepEqual(p.cool,technique===3?[moveFor(p).cool,0]:[0,moveFor(p).cool]);
  }
  for(const combo of [[512,...Array(18).fill(0),direction|button],[512,direction,3-direction,direction|button],[512,direction,...Array(6).fill(0),button],[512|button],[direction|button],[4096],[8192]]){
   const s=ready(250);
   for(const input of combo)step(s,mask(input));
   assert.equal(s.players[side].skill,-1);
  }
  const s=ready();s.hitstop=3;
  step(s,mask(512));step(s,mask(direction|button));step(s);step(s);
  assert.equal(s.players[side].skill,technique);
 }
});
test('普通拳命中可衔接指令技，落空要收招，共用冷却且长按不连发',()=>{
 for(const gap of [80,400]){
  const s=ready(gap),p=s.players[0];
  step(s,[16,0]);run(s,8);step(s,[512,0]);step(s,[2|16,0]);
  run(s,12,[2|16,0]);
  assert.equal(p.skill,gap===80?3:-1);
  if(gap===80){
   run(s,65);step(s,[128,0]);assert.equal(p.skill,-1);
   assert.ok(p.cool[0]>0);step(s);step(s,[512|2|16,0]);
   assert.equal(p.variant,'low');assert.equal(p.skill,-1);
  }
 }
 const held=ready(240);
 run(held,180,[512|2|16,0]);assert.equal(held.players[0].skill,-1);
 assert.equal(held.players[1].maxHp-held.players[1].hp,15);
});
test('九种近身连招可在第一击停顿时输入，左右换边与重连后仍能在对手防守前连上',()=>{
 for(const [id,style] of styles.entries())for(const gap of [80,110])for(const side of [0,1]){
  let s=ready(gap,side?[0,id]:[id,0]);
  const mask=(key,response=0)=>side?[response,key]:[key,response];
  const follow=style.moves[style.follow];
  const command=[128,256,null,(side?1:2)|16,(side?2:1)|32][style.follow];
  step(s,mask(16));
  for(let i=0;i<18&&!s.hitstop;i++)step(s);
  assert.ok(s.players[side].linkAt>0,style.name);
  step(s,mask(style.follow>=3?512:0,8));
  s=JSON.parse(JSON.stringify(s));
  step(s,mask(command,8));
  let landed=0;
  for(let i=0;i<45;i++){
   step(s,mask(0,8));
   if(!landed)assert.ok(s.players[1-side].stun>0,style.name);
   if(s.effects.some(e=>!e.age&&e.kind==='hit'&&e.side===side&&e.skill===style.follow))landed++;
  }
  assert.equal(landed,follow.hits??1,follow.name);
 }
});
test('打空、格挡、装甲和上一箭残留不能触发命中接招',()=>{
 for(const mode of ['blocked','armor','miss']){
  const s=ready(mode==='miss'?420:80,[0,2]),p=s.players[0];
  step(s,[16,mode==='blocked'?8:mode==='armor'?256:0]);
  run(s,6,[0,mode==='blocked'?8:0]);
  assert.equal(p.linkAt,0);
  step(s,[512,0]);step(s,[2|16,0]);run(s,10);
  assert.equal(p.skill,-1);assert.equal(p.cool[0],0);
 }
 // The first arrow must still be airborne when the second draw begins.
 const s=ready(109+24*styles[1].basic.speed,[1,0]),p=s.players[0];
 step(s,[16,0]);run(s,31);step(s,[16,0]);
 for(let i=0;i<13&&!s.hitstop;i++)step(s);
 assert.ok(s.hitstop>0&&p.action==='punch');
 assert.equal(p.linkAt,0);
});
test('雷切的挑剑判定高于第一斩，锻钢连打只在末拳破防',()=>{
 const a=cast(0,3),b=cast(2,3,80,8);
 const heights=[],kinds=[];
 for(let i=0;i<50;i++){
  step(a);step(b,[0,8]);
  for(const e of a.effects)if(!e.age&&e.kind==='hit')heights.push(e.y);
  for(const e of b.effects)if(!e.age&&e.skill===3&&['hit','guard'].includes(e.kind))kinds.push(e.kind);
 }
 assert.deepEqual(heights,[69,110]);assert.deepEqual(kinds,['guard','hit']);
});
test('技能冷却独立，换局保留流派并恢复技能',()=>{
 const s=cast(5,0,410),p=s.players[0];
 run(s,45);step(s,[128,0]);assert.equal(p.skill,-1);
 step(s,[256,0]);assert.equal(p.skill,1);
 assert.ok(p.cool[0]>p.cool[1]&&p.cool[1]>0);
 s.clock=1;step(s);run(s,s.wait);
 assert.deepEqual(s.players.map(p=>p.style),[5,0]);
 assert.deepEqual(s.players[0].cool,[0,0]);
 assert.deepEqual(initial([10,null]).players.map(p=>p.style),[0,1]);
});
test('连续双击方向键冲刺，可直接转为进攻或防守',()=>{
 const s=ready(450),p=s.players[0];
 step(s,[2,0]);step(s);step(s,[2,0]);assert.equal(p.action,'dash');assert.ok(p.vx>5);
 step(s,[8,0]);assert.equal(p.action,'block');
 step(s,[1,0]);step(s);step(s,[1,0]);assert.equal(p.action,'dash');assert.ok(p.vx< -5);
 step(s,[32,0]);assert.equal(p.action,'kick');
});
test('九种武器都可使用前后、空中与下段拳脚，左右方向按面朝计算',()=>{
 assert.equal(new Set(Object.values(commandNames).flat()).size,8);
 for(const style of styles.keys())for(const side of [0,1]){
  for(const [variant,key] of [['forward',side?1:2],['back',side?2:1],['air',4],['low',512]]){
   for(const [i,attack] of [16,32].entries()){
    const s=ready(80,side?[0,style]:[style,0]);
    const p=s.players[side],q=s.players[1-side],start=p.x;
    step(s,side?[0,key|attack]:[key|attack,0]);
    const launch=variant==='back'&&i;
    assert.equal(p.variant,launch?'launcher':variant);assert.equal(p.skill,-1);
    assert.equal(p.action,i&&!launch?'kick':'punch');
    const m=moveFor(p);
    assert.equal(m.name,launch?styles[style].launcher.name:commandNames[variant][i]);
    if(variant==='forward')assert.ok((p.x-start)*p.dir>0);
    if(variant==='back')assert.ok((p.x-start)*p.dir<0);
    if(variant==='low')assert.ok(p.crouch&&m.height<80);
    if(variant==='air')assert.ok(p.y>0);
    run(s,40);assert.ok(q.hp<q.maxHp,style+' '+m.name);
    run(s,18);assert.equal(p.variant,'');
   }
  }
 }
});
test('先按 W 再出拳脚和先按 S 再出低招，低箭能打中蹲姿',()=>{
 for(const swing of [16,32])for(const delay of [1,6,12,17,26]){
  const s=ready(),[a,b]=s.players;
  run(s,delay,[4,0]);step(s,[swing,0]);assert.equal(a.variant,'air');
  run(s,24);assert.ok(b.hp<b.maxHp);
 }
 for(const swing of [16,32]){
  const s=ready(),p=s.players[0];
  run(s,6,[512,0]);step(s,[512|swing,0]);assert.equal(p.variant,'low');
 }
 const arrow=ready(300,[1,0]);
 run(arrow,10,[528,512]);assert.equal(arrow.shots[0].y,68);
 const copy=JSON.parse(JSON.stringify(arrow));
 run(arrow,18,[0,512]);run(copy,18,[0,512]);
 assert.deepEqual(copy,arrow);assert.ok(arrow.players[1].hp<arrow.players[1].maxHp);
});
test('L 短暂虚化穿身换边，后闪、无冷却、按住不连发和墙边不推人',()=>{
 assert.equal(phaseTicks,10);assert.equal(recoveryCooldown,72);
 for(const side of [0,1]){
  const s=ready(),p=s.players[side],q=s.players[1-side],x=p.x,y=q.x,dir=p.dir;
  const keys=side?[0,1025]:[1024,0];
  step(s,keys);assert.equal(p.action,'phase');assert.equal(p.phaseCd,0);
  assert.ok(s.effects.some(e=>e.kind==='phase'));
  run(s,phaseTicks-1,keys);
  assert.equal(p.x,x+180*dir);assert.equal(q.x,y);
  assert.equal(p.dir,-dir);assert.equal(q.dir,dir);
  run(s,82,side?[0,1024]:[1024,0]);assert.equal(p.action,'idle');assert.equal(p.phaseCd,0);
  assert.equal(p.x,x+180*dir);
  step(s);step(s,side?[0,1025]:[1026,0]);
  assert.equal(p.action,'phase');assert.equal(p.dash,dir);
 }
 const wall=ready(),[p,q]=wall.players;p.x=arenaRight-104;q.x=arenaRight;
 run(wall,11,[1024,0]);assert.equal(q.x,arenaRight);assert.equal(p.x,arenaRight-62);
 assert.equal(p.dir,1);assert.equal(q.dir,-1);
 step(wall);step(wall,[1025,0]);assert.equal(p.action,'phase');assert.equal(p.dash,-1);
});
test('九人左右两侧连续点 L，每段完整移动，受身计时不锁虚化',()=>{
 for(const id of styles.keys())for(const side of [0,1]){
  const s=ready(640,[id,id]),p=s.players[side],x=p.x;
  p.phaseCd=72;
  for(const key of [1026,1025,1026,1025]){
   step(s,side?[0,key]:[key,0]);
   assert.equal(p.action,'phase');assert.equal(p.age,0);
   run(s,phaseTicks-1);assert.equal(p.x,x+(key===1026?180:0));
  }
  assert.equal(p.phaseCd,32);
 }
});
test('虚化能避拳脚和箭，落位后恢复碰撞，变身期间也无冷却',()=>{
 const s=ready(),[a,b]=s.players;
 a.energy=100;step(s,[2048,0]);run(s,10,[1024,16]);
 assert.equal(a.hp,a.maxHp);assert.equal(a.phaseCd,0);
 assert.equal(s.hitstop,0);assert.equal(b.combo,0);
 run(s,16);run(s,7,[0,16]);assert.ok(a.hp<a.maxHp);
 const arrows=ready(180,[1,0]);
 run(arrows,11,[16,0]);run(arrows,10,[0,1024]);
 assert.equal(arrows.players[1].hp,arrows.players[1].maxHp);
 assert.ok(arrows.shots[0].x>arrows.players[1].x);
 arrows.clock=1;step(arrows);
 assert.ok(arrows.players.every(p=>!p.ultimateReady&&!p.phaseCd&&!p.variant));
});
test('满怒仍需 O，再按 I 只释放一次，长按、同帧和过期均不能抢放',()=>{
 for(const held of [false,true]){
  const s=ready(250),[p]=s.players;
  p.energy=100;
  if(held)run(s,5,[64,0]);
  assert.equal(p.energy,100);assert.equal(p.skill,-1);
  step(s,[2048|64,0]);
  assert.equal(p.form,formTicks);assert.equal(p.ultimateReady,true);
  assert.ok(s.effects.some(e=>e.kind==='form'));
  run(s,48,[64,0]);assert.equal(p.ultimateReady,true);assert.equal(p.skill,-1);
  step(s);step(s,[64,0]);
  assert.equal(p.skill,2);assert.equal(p.form,formTicks-50);assert.equal(p.ultimateReady,false);
  run(s,165+cutinTicks);step(s,[64,0]);assert.equal(p.skill,-1);assert.ok(p.form>0);
 }
 const s=ready(),p=s.players[0];p.energy=100;step(s,[2048,0]);
 run(s,formTicks-1);assert.equal(p.ultimateReady,true);assert.equal(p.form,1);
 step(s,[64,0]);assert.equal(p.skill,-1);assert.equal(p.ultimateReady,false);assert.equal(p.form,0);
});
test('擒拿可破防，滑铲能避高拳，肩撞抗打，反击有空窗',()=>{
 const grab=cast(2,0,80,8);
 run(grab,42,[0,8]);assert.equal(grab.players[1].hp,grab.players[1].maxHp-16);
 const slip=cast(6,0,80,16);
 run(slip,18);assert.equal(slip.players[0].hp,slip.players[0].maxHp);assert.equal(slip.players[1].hp,slip.players[1].maxHp-17);
 const armor=ready(80,[2,0]);step(armor,[0,16]);step(armor,[256,0]);
 run(armor,8);assert.equal(armor.players[0].hp,armor.players[0].maxHp-3);assert.equal(armor.players[0].action,'punch');
 const counter=cast(3,0);
 run(counter,28);assert.equal(counter.players[1].hp,counter.players[1].maxHp);
});
test('射程、落点与追击不同，命中变化不依赖绘制或设备',()=>{
 const lost=(i,j,range)=>{
  const target=run(cast(i,j,range),180).players[1];
  return target.maxHp-target.hp;
 };
 assert.equal(lost(2,2,430),31);
 assert.equal(lost(2,2,180),31);
 assert.equal(lost(1,2,430),27);
 assert.equal(lost(3,2,430),24);
 assert.equal(lost(4,2,430),31+1);
 const escape=cast(4,2,840);run(escape,52,[0,2]);assert.equal(escape.players[1].hp,escape.players[1].maxHp);
 const freeze=cast(5,1,202);run(freeze,18);assert.ok(freeze.players[1].stun>0&&freeze.players[1].chill>0&&freeze.players[1].freeze>0);
});
test('电脑使用技能，九种流派均可在联机快照间继续模拟',()=>{
 for(let i=0;i<styles.length;i++){
  const s=initial([i,8-i]);let copy=initial([i,8-i]),skill=false;
  while(s.phase!=='over'){
   const keys=[bot(s,0),bot(s,1)];
   step(s,keys);step(copy,keys);
   if(s.players.some(p=>p.skill===0||p.skill===1))skill=true;
   if(s.tick%29===0){
    copy=JSON.parse(JSON.stringify(copy));
    assert.deepEqual(s,copy);
   }
  }
  assert.ok(skill);assert.deepEqual(s,copy);
 }
});
test('按档案编号锁定职业，未知编号不分配角色',()=>{
 const ids=['p-13','p-2','p-3','p-1','p-4','p-0','p-5','p-7','p-14'];
 const names=['烈焰火人','疾风弓手','雷霆剑客','铁拳斗士','极寒冰人','潮汐武僧','暗影刺客','岩锤卫士','星辉法师'];
 assert.deepEqual(ids.map(id=>styles[fighterIndex(id)].name),names);
 // Roster order: Ahrens belongs to the ice kit, Claudio to the fire kit.
 const ice=styles[fighterIndex('p-4')],fire=styles[fighterIndex('p-13')];
 assert.deepEqual([ice.basic.name,...ice.moves.map(m=>m.name)],['冰拳','冰层防御','霜晶','冰川涌','冰裂掌','冰棱破']);
 assert.deepEqual([fire.basic.name,...fire.moves.map(m=>m.name)],['火拳','焰星','燃芯','火拳冲击','燎原突','焚空旋']);
 for(const id of ['','p-8','p-13 ','雷霆剑客',null,0])assert.equal(fighterIndex(id),-1);
 assert.equal(new Set(styles.map(r=>r.basic.name)).size,9);
 assert.equal(new Set(styles.map(r=>JSON.stringify(r.stats))).size,9);
});
test('面板血量、跑速、攻击、防御影响实际对局',()=>{
 for(const [i,r] of styles.entries()){
  const target=(i+1)%styles.length;
  const s=ready(460,[i,target]),[a,b]=s.players;
  assert.equal(a.maxHp,r.stats.hp*barCount);assert.equal(a.hp,a.maxHp);
  run(s,20,[2,0]);assert.equal(a.x-320,r.stats.speed);
  b.x=a.x+80;
  step(s,[32,0]);run(s,10);
  assert.equal(b.maxHp-b.hp,Math.round(11*r.stats.attack/styles[target].stats.defense));
 }
});
test('九种普攻，弓箭可远射与跳射，长剑比拳套触及更远',()=>{
 const attack=(id,gap=80,mask=16)=>{
  const s=ready(gap,[id,0]);step(s,[mask,0]);run(s,42);
  return s.players[1].maxHp-s.players[1].hp;
 };
 for(let i=0;i<styles.length;i++)assert.ok(attack(i)>0);
 assert.ok(attack(1,430)>0);assert.equal(attack(1,430,20),0);
 assert.ok(attack(0,160)>0);assert.equal(attack(2,160),0);
 const s=ready(430,[1,7]);step(s,[20,0]);run(s,9);
 assert.equal(s.shots[0].type,'arrow');assert.ok(s.shots[0].y>106);
});
test('时间到按剩余血量比例判胜，换局时各自满血',()=>{
 const s=ready(430,[6,7]),[a,b]=s.players;
 a.hp=68;b.hp=71;s.clock=1;step(s);
 assert.equal(s.roundWinner,0);
 run(s,s.wait);assert.ok(s.players.every(p=>p.hp===p.maxHp));
 run(s,s.wait);s.clock=1;step(s);
 assert.equal(s.roundWinner,-1);
});
test('九套独立角色图集，144 个动作的裁剪和脚底坐标都在图内',()=>{
 assert.equal(frames.length,styles.length);
 for(const [id,poses] of frames.entries()){
  const data=readFileSync(new URL('./web/fighter-'+id+'.webp',import.meta.url));
  assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
  assert.ok(data[20]&16,'missing alpha channel');
  const width=data.readUIntLE(24,3)+1,height=data.readUIntLE(27,3)+1;
  assert.equal(poses.length,16);
  for(const [x,y,w,h,foot,ground] of poses){
   assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height);
   assert.ok(foot>=x&&foot<x+w&&ground>=y&&ground<y+h);
  }
 }
});
test('技能、出手帧、格挡和倒地使用对应姿势',()=>{
 for(const [style,kit] of styles.entries()){
  const pose=(action,age=0,skill=-1)=>poseFrame({style,action,age,skill,chain:1},age);
  assert.equal(pose('block'),4);
  assert.equal(pose('ko',12),15);
  assert.equal(pose('kick',10),9);
  for(const [index,move] of [kit.basic,...kit.moves].entries()){
   const sequence=new Set();
   for(let age=0;age<move.length;age++){
    const frame=pose(move.action,age,index-1);
    assert.ok(frames[style][frame]);
    sequence.add(frame);
   }
   if(move.action!=='block')assert.ok(sequence.size>1,kit.name);
  }
 }
 assert.equal(poseFrame({style:fighterIndex('p-4'),action:'block',skill:0,age:3},3),4);
 assert.equal(poseFrame({style:fighterIndex('p-13'),action:'punch',skill:2,age:16},16),6);
});
test('九人双向挑空、追击、击飞及撞墙补击，落地后保护至站稳',()=>{
 assert.equal(new Set(styles.flatMap(k=>k.airMoves.map(m=>m.name))).size,18);
 for(const id of styles.keys())for(const side of [0,1]){
  let s=ready(90,side?[0,id]:[id,0]),tap=side?34:33;
  const dir=side?-1:1,edge=side?arenaLeft:arenaRight;
  s.players[side].x=edge-dir*240;s.players[1-side].x=edge-dir*150;
  const events=[],moves=new Set();
  let down=0,rise=0;
  for(let i=0;i<145;i++){
   step(s,side?[0,tap]:[tap,0]);tap=0;
   const p=s.players[side],q=s.players[1-side];
   if(p.variant==='drive'||p.variant==='lift')moves.add(moveFor(p).name);
   assert.ok(q.y<=210&&q.y>=0&&Number.isInteger(poseFrame(p,i))&&Number.isInteger(poseFrame(q,i)));
   for(const e of s.effects.filter(e=>!e.age&&['wall','hit','floor'].includes(e.kind))){
    events.push(e.kind);
    if(e.kind==='hit')tap=p.combo===1?16:p.combo===2?32:0;
    if(e.kind==='wall'){assert.equal(q.x,edge);assert.ok(q.flight.speed*dir<0);tap=16}
    if(e.kind==='floor')tap=16;
    s=JSON.parse(JSON.stringify(s));
   }
   if(q.action==='down')down++;
   if(q.action==='rise')rise++;
  }
  assert.deepEqual(events,['hit','hit','hit','wall','hit','floor'],styles[id].name);
  assert.deepEqual([...moves],styles[id].airMoves.map(m=>m.name));
  assert.equal(down,18);assert.equal(rise,14);assert.equal(s.players[1-side].action,'idle');
 }
});
test('贴身摔可破防并越肩换边，远距离落空，低扫可防，站起后恢复行动',()=>{
 const thrown=ready(),[p,q]=thrown.players;
 step(thrown,[50,8]);run(thrown,7,[0,8]);assert.ok(q.flight?.toss);
 assert.ok(q.x>p.x);run(thrown,17);assert.ok(q.x<p.x&&q.y>0);
 run(thrown,65);assert.equal(q.action,'idle');
 const miss=ready(170);run(miss,36,[50,0]);assert.equal(miss.players[1].hp,q.maxHp);
 const guard=ready();run(guard,16,[544,8]);assert.ok(!guard.players[1].flight);
 const fall=ready();run(fall,26,[544,0]);assert.equal(fall.players[1].action,'down');
 run(fall,34);step(fall,[0,16]);assert.equal(fall.players[1].action,'punch');
});
test('二段跳限一次，空中后退防守，受身独立冷却',()=>{
 const s=ready(330),[p]=s.players;
 step(s,[4,0]);run(s,26);assert.ok(p.vy<0);
 step(s,[5,0]);assert.ok(p.doubleJump&&p.vy>0&&p.guard);
 run(s,3);const vy=p.vy;step(s,[4,0]);assert.equal(p.vy,vy-1);
 run(s,45);assert.ok(!p.doubleJump&&!p.y);
 for(const key of [1024,48]){
  const game=ready(),victim=game.players[1];step(game,[33,0]);
  run(game,28);assert.ok(victim.flight&&victim.vy<0);
  step(game,[0,key|2]);assert.equal(victim.action,'recover');assert.equal(victim.phaseCd,recoveryCooldown);
  assert.ok(!victim.flight&&victim.vx>0);run(game,30);assert.equal(victim.action,'idle');
 }
 const quick=ready();run(quick,26,[544,0]);step(quick,[0,1024]);
 assert.equal(quick.players[1].action,'rise');
});
test('变身后近战完整命中才能提前接必杀，不能绕过一次限制',()=>{
 for(const block of [0,8]){
  const s=ready(80,[4,0]),p=s.players[0];p.energy=100;
  step(s,[2048,0]);step(s,[256,block]);run(s,17,[0,block]);
  step(s,[64,block]);run(s,6,[0,block]);assert.equal(!!s.cutin,!block);
  if(!block){assert.equal(p.ultimateReady,false);assert.equal(p.skill,2)}
 }
});
test('追击期间提前点腿能接上，按住拳无法自动追打',()=>{
 for(const id of styles.keys())for(const delay of [6,12,19,25,null]){
  const game=ready(100,[id,5]);let hits=0;
  for(let i=0;i<80;i++){
   step(game,[i===0?33:i===10||!delay&&i>10?16:i===10+delay?32:0,0]);
   if(game.effects.some(e=>!e.age&&e.kind==='hit'))hits++;
  }
  assert.equal(hits,delay?3:2,styles[id].name);
 }
});
test('受击和起身保留最后一次可用技能，冷却中不代按',()=>{
 for(const down of [false,true]){
  const s=ready(370),p=s.players[0];
  Object.assign(p,{action:down?'down':'hurt',stun:down?0:25,age:0});
  step(s,[128,0]);assert.equal(p.reply.key,128);
  step(s,[256,0]);assert.equal(p.reply.key,256);
  run(s,down?31:23);assert.equal(p.skill,1);assert.equal(p.reply,null);
 }
 const s=ready(),p=s.players[0];
 p.stun=25;p.action='hurt';p.cool[0]=10;
 step(s,[128,0]);run(s,26);assert.equal(p.skill,-1);
});
test('连续受击可虚化脱身，冻结或必杀连击中不可脱身',()=>{
 for(const status of [{},{freeze:18},{superStun:true}]){
  const s=ready(),[p,q]=s.players;
  Object.assign(p,{stun:24,action:'hurt',...status});q.combo=2;q.lastHit=s.tick;
  step(s,[1024,0]);assert.equal(p.action,Object.keys(status).length?'hurt':'phase');
 }
});
test('九种挑空独立触发特效，九人必杀起手即有霸体',()=>{
 assert.equal(new Set(styles.map(m=>m.launcher.name)).size,9);
 for(const id of styles.keys()){
  const s=ready(370,[id,0]),p=s.players[0];
  p.form=480;p.ultimateReady=true;
  step(s,[64,0]);assert.ok(p.superArmor);
  const game=ready(95,[id,0]);
  step(game,[33,0]);run(game,styles[id].launcher.start);
  assert.ok(game.effects.some(e=>e.kind==='launch'&&e.style===id));
 }
});
test('弓手五种近身攻击不发箭，切换不改已出手的箭',()=>{
 for(const dir of [0,1,2,4,512]){
  const game=ready(80,[1,0]),[p,q]=game.players;
  step(game,[16384|16|dir,0]);
  assert.equal(moveFor(p).type,'bowStrike');
  for(let i=0;i<32;i++){step(game,[16384,0]);assert.equal(game.shots.length,0)}
  assert.ok(q.hp<q.maxHp&&p.closeBow,'bow '+dir);
 }
 const s=ready(480,[1,0]),p=s.players[0];
 step(s,[16,0]);step(s,[16384,0]);run(s,10);
 assert.equal(s.shots[0].type,'arrow');assert.ok(p.closeBow);
 run(s,30);step(s,[16384|16,0]);assert.equal(moveFor(p).type,'arrow');
});
test('焰星和霜晶起手略慢于普攻，硬直短于连发间隔',()=>{
 for(const id of [4,5]){
  const s=ready(420,[id,1]),style=styles[id],m=style.moves[id-4];
  assert.equal(m.start,style.basic.start+2);assert.ok(m.cool<=style.basic.length+8);
  step(s,[id===4?128:256,0]);run(s,m.start-1);assert.equal(s.shots.length,0);
  step(s);assert.equal(s.shots.length,1);assert.ok(m.length>m.stun);
 }
});
test('弓手近战 U 两段、H 挑空，切换不改出手招式及冷却',()=>{
 for(const [j,key] of [128,256].entries()){
  const s=ready(100,[1,0]),[p,q]=s.players;
  step(s,[16384|key,0]);
  const move=styles[1].closeMoves[j];
  assert.equal(moveFor(p),move);
  step(s);step(s,[16384,0]);assert.equal(p.closeBow,false);
  assert.equal(moveFor(p),move);assert.equal(p.cool[j],move.cool-2);
  let hits=0;
  for(let i=0;i<32;i++){
   step(s);assert.equal(s.shots.length,0);
   if(s.effects.some(e=>e.age===0&&e.kind==='hit'))hits++;
  }
  assert.equal(hits,j?1:2);if(j)assert.ok(q.flight);
  run(s,25);step(s,[key,0]);assert.equal(p.skill,j?-1:0);
  run(s,150);step(s,[key,0]);assert.equal(moveFor(p),styles[1].moves[j]);
 }
});
test('霜晶短冻后减速且能还手，冰棱挑空',()=>{
 for(const slot of [1,3,4]){
  const s=cast(5,slot,90),q=s.players[1];
  for(let n=0;n<40&&q.hp===q.maxHp;n++)step(s);
  assert.ok(q.hp<q.maxHp);assert.equal(q.freeze,slot===1?18:0);
  if(slot===4)assert.ok(q.flight&&q.vy>0);
  if(slot===3)assert.ok(q.push>10);
  if(slot===1){
   assert.equal(q.chill,90);run(s,17);assert.equal(q.freeze,1);step(s);assert.equal(q.freeze,0);run(s,7);
   const x=q.x;run(s,10,[0,2]);assert.ok(q.x-x===42);
   step(s,[0,16]);assert.equal(q.action,'punch');run(s,60);assert.equal(q.chill,0);
  }
 }
});
test('火拳冲击七段近战无弹体，末击爆燃击飞',()=>{
 const s=cast(4,2,380),[p,q]=s.players;
 assert.equal(styles[4].stats.defense,101);
 for(let i=0;i<170&&p.combo<7;i++){
  step(s);assert.equal(s.shots.length,0);
 }
 assert.equal(p.combo,7);assert.ok(q.flight.wall&&q.burn>0);
});
test('弓手双向破弹，箭继续命中，冷却期间双方弹体各自生效',()=>{
 for(const side of [0,1])for(const id of [4,5]){
  const s=ready(460,side?[id,1]:[1,id]),a=s.players[side],b=s.players[1-side];
  const keys=side?[id===4?128:256,16]:[16,id===4?128:256];
  step(s,keys);
  for(let i=0;i<30&&!a.pierceCd;i++)step(s);
  assert.equal(a.pierceCd,60);assert.equal(s.shots.length,1);
  assert.ok(s.shots[0].pierced);assert.equal(s.effects.at(-1).kind,'pierce');
  const copy=JSON.parse(JSON.stringify(s));
  run(s,40);run(copy,40);assert.deepEqual(s,copy);
  assert.equal(a.hp,a.maxHp);assert.ok(b.hp<b.maxHp);
  const before=b.hp;
  step(s,keys);run(s,48);assert.ok(a.hp<a.maxHp&&b.hp<before);
  run(s,45);assert.equal(a.pierceCd,0);
 }
});
test('平射不能抵消冰川涌，错开高度的低箭不破火弹',()=>{
 for(const [id,key] of [[4,528],[5,16]]){
  const s=ready(460,[1,id]),[a,b]=s.players;
  b.form=480;b.ultimateReady=true;
  step(s,[key,id===4?128:64]);run(s,65+(id===5?cutinTicks:0));
  assert.ok(!a.pierceCd&&a.hp<a.maxHp);
 }
});
test('冰层防御可移动反击，拦截焰星且三秒后失效，投技和必杀也会被挡下',()=>{
 const s=ready(155,[5,4]),[p,q]=s.players;
 step(s,[128,128]);assert.equal(p.shield,180);assert.equal(p.cool[0],600);
 run(s,16);assert.equal(p.hp,p.maxHp);assert.equal(p.burn,0);
 assert.ok(s.effects.some(e=>e.kind==='shield'));
 const x=p.x;run(s,6,[2,0]);assert.ok(p.x>x);
 step(s,[256,0]);run(s,20);assert.ok(q.hp<q.maxHp&&p.shield>0);
 run(s,p.shield-1);assert.equal(p.shield,1);step(s);assert.equal(p.shield,0);
 step(s,[0,128]);run(s,28);assert.ok(p.hp<p.maxHp);
 for(const key of [50,64]){
  const game=ready(70,[2,5]),[attacker,defender]=game.players;
  attacker.form=400;attacker.ultimateReady=true;
  step(game,[key,128]);run(game,cutinTicks+34);
  assert.ok(defender.shield>0&&defender.hp===defender.maxHp);
  assert.equal(attacker.combo,0);assert.ok(!attacker.clean&&!defender.flight&&!defender.stun);
 }
});
test('大力冲拳双向跨全场，落下时追击，贴墙不提前反弹，防住首拳不追击',()=>{
 for(const side of [0,1])for(const guard of [0,8]){
  const s=ready(80,side?[0,2]:[2,0]),p=s.players[side],q=s.players[1-side];
  s.players[0].x=arenaLeft;s.players[1].x=arenaRight;
  p.form=480;p.ultimateReady=true;
  step(s,side?[guard,64]:[64,guard]);run(s,cutinTicks);
  const strikes=[];let peak=0;
  for(let i=0;i<100;i++){
   step(s,side?[guard,0]:[0,guard]);
   peak=Math.max(peak,q.y);
   if(s.effects.some(e=>!e.age&&e.kind==='hit'))strikes.push([p.age,q.y,q.flight.speed*p.dir]);
   if(q.flight?.uppercut)assert.ok(!q.flight.bounced);
  }
  assert.deepEqual(strikes,guard?[]:[[23,0,5],[59,24,24]]);
  assert.equal(peak,guard?0:190);
 }
});
test('冰墙拦截九种必杀及破防投技，无伤害、位移和控制，过期后逐击恢复判定',()=>{
 for(const id of styles.keys()){
  const s=ready(100,[id,5]),[a,b]=s.players;
  a.form=480;a.ultimateReady=true;
  step(s,[64,128]);run(s,cutinTicks);
  const start=b.x;
  let blocked=0;
  for(let i=0;i<165;i++){
   step(s);
   if(s.effects.some(e=>!e.age&&e.kind==='shield'))blocked++;
   assert.ok(b.shield>0&&!b.stun&&!b.freeze&&!b.flight&&!b.burn&&!b.finisherTicks);
   assert.equal(b.hp,b.maxHp);assert.equal(b.x,start);assert.equal(a.combo,0);
  }
  assert.ok(blocked>0,styles[id].name);
 }
 const s=ready(80,[2,5]),[a,b]=s.players;
 step(s,[256,128]);run(s,30);assert.equal(b.hp,b.maxHp);
 const grab=ready(80,[2,5]);
 step(grab,[128,128]);run(grab,20);
 assert.ok(grab.effects.some(e=>e.kind==='shield'));assert.equal(grab.players[1].hp,grab.players[1].maxHp);
 const late=ready(100,[4,5]),[fire,ice]=late.players;
 fire.form=480;fire.ultimateReady=true;ice.shield=25;
 step(late,[64,0]);run(late,cutinTicks+20);assert.equal(ice.hp,ice.maxHp);
 run(late,14);assert.ok(ice.hp<ice.maxHp&&ice.burn>0);
});
test('铁拳 H 抗打突进双向贴身，命中可接 U，贴墙不越位',()=>{
 assert.equal(styles[2].stats.defense,110);
 for(const side of [0,1])for(const distance of [65,390,620]){
  const s=ready(distance,side?[0,2]:[2,0]),p=s.players[side],q=s.players[1-side];
  const input=k=>side?[0,k]:[k,0];
  if(distance===65){
   q.x=side?arenaLeft:arenaRight;p.x=q.x-distance*p.dir;
  }
  step(s,input(256));
  for(let i=0;i<12&&!p.landed;i++)step(s);
  assert.ok(p.clean&&p.landed);
  assert.ok((q.x-p.x)*p.dir>=62&&(q.x-p.x)*p.dir<=92);
  step(s,input(128));run(s,14);
  assert.equal(p.skill,0);assert.ok(p.grip);run(s,35);assert.equal(p.combo,2);
  assert.equal(p.cool[1],0);assert.ok(p.cool[0]>0);
 }
});
test('锁肘双向贴墙抓摔，落地仅扣血一次，半途重连及致命摔均正常',()=>{
 for(const side of [0,1])for(const hp of [1,100]){
  const s=ready(80,side?[0,2]:[2,0]),p=s.players[side],q=s.players[1-side];
  q.x=side?arenaLeft:arenaRight;p.x=q.x-p.dir*80;q.hp=hp;
  step(s,side?[8,128]:[128,8]);run(s,19);
  assert.ok(p.grip&&q.caught&&q.y>0);assert.equal(q.hp,hp);
  const restored=JSON.parse(JSON.stringify(s));
  for(let i=0;i<18;i++){
   const keys=side?[1024,16]:[16,1024];step(s,keys);step(restored,keys);
   assert.deepEqual(restored,s);
   assert.ok(p.x>=arenaLeft&&q.x<=arenaRight&&q.x>=arenaLeft&&p.x<=arenaRight);
  }
  assert.ok(!p.grip&&!q.caught);assert.equal(q.y,0);
  assert.equal(q.hp,Math.max(0,hp-16));assert.equal(q.action,hp===1?'ko':'down');
  if(hp>1){
   assert.equal(s.hitstop,10);run(s,55);
   assert.equal(q.action,'idle');assert.equal(q.hp,84);
  }
 }
});
test('借浪、折光和潜影能应对普通冰火弹，收招后仍能受击',()=>{
 for(const id of [3,6,8])for(const caster of [4,5]){
  const s=ready(300,[id,caster]),p=s.players[0];
  step(s,[0,caster===4?128:256]);run(s,10);step(s,[128,0]);run(s,22);
  assert.equal(p.hp,p.maxHp);assert.equal(p.freeze+p.burn,0);
  run(s,50);step(s,[0,caster===4?128:256]);run(s,40);assert.ok(p.hp<p.maxHp);
 }
});
test('破风箭穿透焰星和霜晶，与平射共享破弹冷却',()=>{
 for(const id of [4,5]){
  const s=ready(460,[1,id]),[a,b]=s.players;
  step(s,[128,id===4?128:256]);run(s,35);
  assert.ok(a.pierceCd>0&&b.hp<b.maxHp);assert.equal(a.hp,a.maxHp);
 }
});
test('打盾获得有限怒气，陪练保留必杀',()=>{
 const s=ready(90,[0,5]),[a,b]=s.players;
 step(s,[16,128]);run(s,10);assert.equal(a.energy,8);assert.equal(b.hp,b.maxHp);
 a.form=200;a.ultimateReady=true;
 for(let i=0;i<100;i++)step(s,[bot(s,0),0]);
 assert.ok(a.ultimateReady&&b.shield);
});
test('九人各一招半秒冷却，松开重按可再发，长按不连发',()=>{
 for(const [id,style] of styles.entries()){
  const slot=[0,0,1,1,0,1,0,1,0][id],key=128<<slot;
  for(const close of style.closeMoves?[false,true]:[false]){
   const s=ready(740,[id,0]),p=s.players[0];
   if(close)p.closeBow=true;
   const moves=close?style.closeMoves:style.moves;
   assert.equal(moves.slice(0,2).filter(m=>m.cool===30).length,1);
   step(s,[key,0]);assert.equal(p.cool[slot],30,moves[slot].name);
   run(s,29);assert.equal(p.cool[slot],1);
   step(s,[key,0]);assert.equal(p.cool[slot],30,moves[slot].name);
   run(s,65,[key,0]);assert.equal(p.cool[slot],0);assert.equal(p.skill,-1);
  }
 }
});
console.log('Verified '+n+' fighting groups.');
