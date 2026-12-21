import assert from 'node:assert/strict';
import {initial,step,bot,styles} from './web/fight-engine.mjs';
let n=0;
function test(name,check){check();n++;console.log('PASS '+name)}
function run(s,frames,masks=[0,0]){
 for(let i=0;i<frames;i++)step(s,masks);
 return s;
}
function ready(distance=80){
 const s=initial();
 run(s,s.wait);
 s.players[0].x=320;s.players[1].x=320+distance;
 return s;
}
test('倒数时锁定双方，开局时钟 60 秒',()=>{
 const s=initial(),start=s.players[0].x;
 run(s,s.wait,[18,33]);
 assert.equal(s.phase,'fight');assert.equal(s.players[0].x,start);assert.equal(s.clock,3600);
 run(s,60);assert.equal(s.clock,3540);
});
test('行走不会穿过对方或越界，跳过对手后自动转向',()=>{
 const s=ready(100),[a,b]=s.players;
 run(s,90,[2,1]);assert.equal(b.x-a.x,62);
 run(s,40,[6,0]);assert.ok(a.x>b.x);assert.equal(a.dir,-1);assert.equal(b.dir,1);
 assert.equal(a.y,0);
 run(s,160,[2,1]);assert.equal(a.x,914);assert.equal(b.x,46);
});
test('远距离挥空，命中只扣一次血，拳脚距离不同',()=>{
 const s=ready(140),[a,b]=s.players;
 run(s,19,[16,0]);assert.equal(b.hp,100);
 run(s,25,[32,0]);assert.equal(b.hp,89);assert.ok(b.x>460);
 assert.equal(a.combo,1);assert.ok(a.energy>0&&b.energy>0);
 run(s,60);assert.equal(a.combo,0);
});
test('轻拳接轻拳再接踢腿，短按可预输入',()=>{
 const s=ready(),[a,b]=s.players;
 step(s,[16,0]);run(s,6);step(s,[16,0]);run(s,9);
 assert.equal(a.combo,2);step(s,[32,0]);run(s,16);
 assert.equal(a.combo,3);assert.equal(b.hp,77);
});
test('防守挡下轻拳，减轻踢腿并增加能量',()=>{
 const s=ready(),b=s.players[1];
 step(s,[16,8]);run(s,18,[0,8]);assert.equal(b.hp,100);assert.ok(b.energy>0);
 run(s,11,[32,8]);assert.equal(b.hp,99);
 assert.ok(s.effects.some(e=>e.kind==='guard'));
});
test('高跳躲拳与空中飞踢',()=>{
 const s=ready(),[a,b]=s.players;
 run(s,9,[4,0]);run(s,8,[0,16]);assert.equal(a.hp,100);
 run(s,11,[32,0]);assert.ok(b.hp<100&&a.y>0);
});
test('能量满后释放远程必杀，命中、防守、跳过三种结果',()=>{
 const fire=key=>{
  const s=ready(360),[a,b]=s.players;
  run(s,20,[64,0]);assert.equal(s.shots.length,0);assert.equal(a.action,'idle');
  a.energy=100;
  run(s,20,[64,0]);assert.equal(s.shots.length,1);assert.equal(a.energy,0);
  run(s,58,[64,key]);assert.equal(s.shots.length,0);
  return b.hp;
 };
 assert.equal(fire(0),76);assert.equal(fire(8),94);assert.equal(fire(4),100);
});
test('双方同时击倒不偏袒先手',()=>{
 const s=ready();s.players.forEach(p=>p.hp=3);
 run(s,6,[16,16]);assert.equal(s.phase,'break');assert.equal(s.roundWinner,-1);
 assert.deepEqual(s.wins,[0,0]);assert.ok(s.players.every(p=>p.action==='ko'));
});
test('时间到按血量判胜，第三局决胜后锁定战果',()=>{
 const s=ready();
 for(const winner of [1,0,1]){
  s.players[1-winner].hp=30;s.clock=1;
  step(s);assert.equal(s.roundWinner,winner);
  run(s,s.wait);
  if(s.phase==='intro'){run(s,s.wait);assert.ok(s.players.every(p=>p.hp===100))}
 }
 assert.deepEqual(s.wins,[1,2]);assert.equal(s.winner,1);assert.equal(s.phase,'over');
 const final=JSON.stringify(s);run(s,3,[22,32]);assert.equal(JSON.stringify(s),final);
});
test('三局平局允许结束',()=>{
 const s=initial();run(s,12000);assert.equal(s.winner,-1);assert.equal(s.phase,'over');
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
  for(const p of s.players)assert.ok(p.hp>=0&&p.hp<=100&&p.energy>=0&&p.energy<=100&&p.y>=0&&p.y<=153);
 }
 assert.deepEqual(s,copy);assert.equal(s.phase,'over');
});
function cast(style,skill,gap=80,response=0){
 const s=initial([style,1]);
 run(s,s.wait);
 const [p,q]=s.players;
 q.x=p.x+gap;
 if(skill===2)p.energy=100;
 step(s,[[128,256,64][skill],response]);
 assert.equal(p.skill,skill);
 return s;
}
test('九种流派的 27 个独立技能都有判定，抢攻与反击可命中',()=>{
 assert.equal(styles.length,9);
 assert.equal(new Set(styles.flatMap(b=>b.moves.map(m=>m.name))).size,27);
 for(const [i,style] of styles.entries()){
  assert.equal(style.moves.length,3);
  for(const [j,m] of style.moves.entries()){
   const s=cast(i,j),[p,q]=s.players;
   assert.equal(p.style,i);assert.equal(p.action,m.action);
   if(j===2)assert.equal(p.energy,0);
   else assert.equal(p.cool[j],m.cool);
   if(m.type==='counter')step(s,[0,16]);
   run(s,75);
   assert.ok(q.hp<100&&p.hp===100,m.name);
   if(m.hits)assert.equal(100-q.hp,m.damage*m.hits);
  }
 }
});
test('技能冷却独立，换局保留流派并恢复技能',()=>{
 const s=cast(6,0,410),p=s.players[0];
 run(s,45);step(s,[128,0]);assert.equal(p.skill,-1);
 step(s,[256,0]);assert.equal(p.skill,1);
 assert.ok(p.cool[1]>p.cool[0]&&p.cool[0]>0);
 s.clock=1;step(s);run(s,s.wait);
 assert.deepEqual(s.players.map(p=>p.style),[6,1]);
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
test('擒拿可破防，滑铲能避高拳，肩撞抗打，反击有空窗',()=>{
 const grab=cast(2,0,80,8);
 run(grab,8,[0,8]);assert.equal(grab.players[1].hp,85);
 const slip=cast(6,0,80,16);
 run(slip,18);assert.equal(slip.players[0].hp,100);assert.equal(slip.players[1].hp,88);
 const armor=cast(2,1,80,16);
 run(armor,8);assert.equal(armor.players[0].hp,97);assert.equal(armor.players[0].action,'punch');
 const counter=cast(3,0);
 run(counter,28);assert.equal(counter.players[1].hp,100);
});
test('射程、落点与追击不同，命中变化不依赖绘制或设备',()=>{
 const hp=(i,j,range)=>run(cast(i,j,range),80).players[1].hp;
 assert.equal(hp(2,2,430),100);
 assert.equal(hp(2,2,180),71);
 assert.equal(hp(1,2,430),73);
 assert.equal(hp(3,2,430),74);
 assert.equal(hp(4,2,430),73);
 const escape=cast(4,2,230);run(escape,52,[0,2]);assert.equal(escape.players[1].hp,100);
 const freeze=cast(5,1,202);run(freeze,31);assert.ok(freeze.players[1].stun>30);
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
console.log('Verified '+n+' fighting groups.');
