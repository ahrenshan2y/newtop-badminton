import assert from 'node:assert/strict';
import worker from './server/worker.mjs';
import {localDB} from './local-db.mjs';
import {initial,step,styles,formTicks,cutinTicks} from './web/fight-engine.mjs';
import {initialState} from './web/engine.mjs';

const DB=localDB(),tokens=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()];
const ids=['p-3','p-2','p-1','p-0','p-13','p-4','p-5','p-7','p-14'];
const entry=i=>({name:'选手'+i,playerId:ids[i]});
const tournament=initialState();
for(const p of tournament.players){
 const i=ids.indexOf(p.id);
 if(i>=0){p.name=entry(i).name;p.confirmed=true}
}
const original=JSON.stringify(tournament);
DB.sqlite.prepare('INSERT INTO tournament_state (id,revision,data,updated_at,changed_by) VALUES (?,?,?,?,?)')
 .run('main',1,original,new Date().toISOString(),'测试');
const realTime=Date.now;
let now=Date.now(),checks=0;
Date.now=()=>now;
async function check(label,test){
 await test();
 checks++;console.log('PASS '+label);
}
async function call(op,side,code,extra={},expected=200){
 const req=new Request('https://newtop.example/api/table',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({kind:'fight',op,token:tokens[side],code,...extra})
 });
 const res=await worker.fetch(req,{DB}),data=await res.json();
 assert.equal(res.status,expected,data.error);
 if(expected!==200)return;
 assert.equal(data.side,side);
 assert.equal(data.kind,'fight');
 assert.equal(data.timing,undefined);
 for(const token of tokens)assert.ok(!JSON.stringify(data).includes(token));
 return data;
}
const host=()=>call('create',0,null,{...entry(0),avatar:'unused-image'});
const enter=code=>call('join',1,code,entry(1));
const open=async()=>enter((await host()).code);
const sync=(code,side=0,data={})=>call('sync',side,code,data);
async function ready(code){
 let r=await sync(code);
 while(r.state.phase==='intro'){
  now+=Math.min(1000,Math.ceil(r.state.wait*1000/60));
  r=await sync(code);
 }
 assert.equal(r.state.phase,'fight');
 return r;
}
try{
 await check('房主选场地，加入、重连和再战保持一致，拒绝无效场地',async()=>{
  await call('create',0,null,{...entry(0),arena:'unknown'},400);
  for(const arena of ['forest','beach','roof']){
   const {code}=await call('create',0,null,{...entry(0),arena});
   await call('join',1,code,{...entry(1),arena:'roof'},400);
   const game=await enter(code);
   assert.equal(game.arena,arena);
   assert.equal((await sync(code)).arena,arena);
   await call('resign',0,code,{rev:game.rev});
   await call('again',0,code);
   assert.equal((await call('again',1,code)).arena,arena);
  }
 });
 await check('双方头像编号与房间绑定，重连保留，第三人不可控制',async()=>{
  const room=await host(),{code}=room;
  assert.deepEqual(room.playerIds,[ids[0],null]);
  assert.deepEqual(room.state,initial());
  now+=5000;
  assert.deepEqual(await sync(code,0,{mask:2,seq:1}),room);
  await call('resign',0,code,{},409);
  await call('join',1,code,{name:'乙',playerId:'bad id'},400);
  const game=await enter(code);
  assert.deepEqual(game.playerIds,ids.slice(0,2));
  assert.deepEqual(game.names,[entry(0).name,entry(1).name]);
  assert.deepEqual(game.state,initial());
  assert.equal(game.phase,'playing');
  assert.deepEqual(await enter(code),game);
  await call('join',1,code,entry(2),409);
  await call('join',2,code,entry(2),409);
  for(const op of ['leave','sync','resign','again'])await call(op,2,code,{},403);
  for(const kind of ['chess','pool'])await call('sync',0,code,{kind},404);
  assert.ok(!DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data.includes('unused-image'));
 });
 await check('格斗只接收有效按键，不能提交伤害、胜者或改写时钟',async()=>{
  const room=await open(),{code}=room;
  for(const bad of [{mask:0},{seq:0},{mask:4096,seq:1},{mask:-1,seq:2},{mask:1,seq:'3'},
   {mask:1,taps:4096,seq:2},{mask:1,taps:1.5,seq:2},{mask:true,seq:2},{mask:1,seq:-1}]){
   await call('sync',0,code,bad,400);
  }
  await call('play',0,code,{action:{angle:0,power:1},rev:1},400);
  await call('restart',1,code,{decision:'offer',rev:1},400);
  await call('again',0,code,{},409);
  assert.deepEqual(await sync(code,1,{timing:{at:1},inputs:[1,2],state:{winner:1}}),room);
 });
 await check('缺失或未确认的档案、假名、指定技能与重复选人均不会占用房间',async()=>{
  const {code}=await host();
  for(const bad of [{},{name:'乙'},{...entry(1),playerId:'p-15'},{...entry(1),playerId:null},
    {...entry(1),name:entry(2).name},{...entry(1),style:4},{...entry(1),style:null},{...entry(1),styles:[0,1]}]){
   await call('create',0,null,bad,400);
   await call('join',1,code,bad,400);
  }
  await call('join',1,code,entry(0),409);
  const update=DB.sqlite.prepare("UPDATE tournament_state SET data=? WHERE id='main'");
  const disabled=structuredClone(tournament);
  disabled.players.find(p=>p.id===ids[1]).confirmed=false;
  update.run(JSON.stringify(disabled));
  await call('create',0,null,entry(1),400);
  await call('join',1,code,entry(1),400);
  const renamed=structuredClone(tournament);
  renamed.players.find(p=>p.id===ids[0]).name='已改名';
  update.run(JSON.stringify(renamed));
  await call('join',1,code,entry(1),409);
  update.run(original);
  assert.equal((await sync(code)).phase,'waiting');
  assert.equal((await enter(code)).phase,'playing');
 });
 await check('九位选手按档案锁定属性与技能，重连和再战不可调换',async()=>{
  for(let i=0;i<ids.length;i++){
   const j=(i+1)%ids.length;
   const room=await call('create',0,null,entry(i));
   const {code}=room;
   assert.equal(room.state.players[0].style,i);
   const game=await call('join',1,code,entry(j));
   assert.deepEqual(game.state,initial([i,j]));
   assert.deepEqual(game.playerIds,[ids[i],ids[j]]);
   assert.deepEqual(await call('join',1,code,entry(j)),game);
   await call('sync',0,code,{style:2},400);
   await call('sync',0,code,entry(j),400);
   await call('resign',0,code);
   await call('again',0,code,{style:5},400);
   await call('again',0,code,entry(j),400);
   await call('again',0,code);
   const restarted=await call('again',1,code);
   assert.deepEqual(restarted.state,game.state);
   assert.deepEqual(restarted.playerIds,game.playerIds);
  }
 });
 await check('旧版对局延续血量与招式，再战时按选手档案载入新属性',async()=>{
  const {code}=await open();
  const legacy=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  delete legacy.state.hitstop;delete legacy.state.cutin;delete legacy.state.pausedTicks;
  for(const [i,p] of legacy.state.players.entries()){
   delete p.maxHp;delete p.pace;delete p.form;
   delete p.hitHeight;delete p.crouch;delete p.guard;delete p.buffered;
   delete p.ultimateReady;delete p.phaseCd;delete p.variant;
   p.hp=70+i;p.style=8-i;
  }
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(legacy),code);
  const reconnected=await enter(code);
  assert.equal(reconnected.state.hitstop,0);
  assert.ok(reconnected.state.players.every(p=>p.phaseCd===0&&p.variant===''&&p.ultimateReady===false));
  assert.ok(reconnected.state.players.every(p=>p.hitHeight===100&&p.crouch===false&&p.guard===false&&p.buffered===0));
  now+=125;
  const r=await sync(code,1,{seq:1,mask:2});
  assert.equal(r.state.cutin,null);assert.equal(r.state.pausedTicks,0);
  assert.deepEqual(r.state.players.map(p=>[p.hp,p.maxHp,p.style]),[[70,100,8],[71,100,7]]);
  assert.ok(r.state.players.every(p=>p.form===0));
  await call('resign',0,code);
  await call('again',0,code);
  const next=await call('again',1,code);
  assert.deepEqual(next.state,initial([0,1]));
 });
 await check('旧版单条血房间保留当前比分和计时，下一局加载三条血',async()=>{
  const {code}=await call('create',0,null,entry(4));
  await call('join',1,code,entry(5));
  const room=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  room.state.phase='fight';room.state.wait=0;room.state.clock=6;
  for(const [i,p] of room.state.players.entries()){
   delete p.freeze;delete p.burn;
   p.maxHp=i?105:98;p.hp=i?50:48;
  }
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);
  now+=100;
  const done=await sync(code);
  assert.equal(done.state.phase,'break');assert.equal(done.state.roundWinner,0);
  assert.deepEqual(done.state.players.map(p=>[p.maxHp,p.hp]),[[98,48],[105,50]]);
  for(let i=0;i<2;i++){now+=1000;await sync(code)}
  now+=100;
  const next=await sync(code);
  assert.equal(next.state.clock,9000);
  assert.deepEqual(next.state.players.map(p=>[p.maxHp,p.hp]),[[363,363],[378,378]]);
 });
 await check('联机寒霜减速与灼烧跨轮询持续并消退，和本地逐帧判定一致',async()=>{
  const {code}=await call('create',0,null,entry(4));
  await call('join',1,code,entry(5));
  const {state}=await ready(code);
  assert.equal(state.clock,9000);
  await Promise.all([sync(code,0,{seq:1,mask:0,taps:128}),sync(code,1,{seq:1,mask:0,taps:256})]);
  for(const [i,elapsed] of [850,1000,1000].entries()){
   now+=elapsed;
   for(let j=0;j<elapsed*60/1000;j++)step(state,i===0&&j===0?[128,256]:[0,0]);
   const result=await sync(code,i%2);
   assert.deepEqual(result.state,state);
   assert.equal(state.players[0].freeze,0);assert.equal(state.players[0].chill>0,i<2);
   assert.equal(state.players[1].burn>0,i<2);
  }
 });
 await check('双方独立开必杀，联机冷却、形态、重连、认输与再战一致',async()=>{
  const {code}=await open();
  await ready(code);
  const room=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  const {state}=room;
  for(const p of state.players)p.energy=100;
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);
  // Only server ticks grant the ultimate after an explicit form activation.
  await sync(code,0,{seq:1,mask:0,taps:2048});
  const checkFrame=async(milliseconds,masks)=>{
   now+=milliseconds;
   for(let j=0;j<milliseconds*60/1000;j++)step(state,j===0?masks:[0,0]);
   assert.deepEqual((await sync(code,0)).state,state);
   assert.deepEqual((await sync(code,1)).state,state);
  };
  await checkFrame(50,[2048,0]);
  assert.equal(state.players[0].ultimateReady,true);
  await sync(code,0,{seq:2,mask:0,taps:64});
  await checkFrame(900,[64,0]);assert.deepEqual(state.cutin,{left:1,sides:[0]});
  await checkFrame(950,[0,0]);await checkFrame(500,[0,0]);
  assert.equal(state.players[0].ultimateReady,false);
  assert.deepEqual(state.players.map(p=>p.form),[formTicks-89,0]);
  // Reconnect mid-combo, then wait for the seventh strike and its stun.
  assert.equal(state.players[0].contacts,5);
  assert.equal(state.players[0].superArmor,true);
  assert.deepEqual((await enter(code)).state,state);
  await checkFrame(1000,[0,0]);
  assert.equal(state.players[0].contacts,7);
  assert.equal(state.players[0].superArmor,false);
  assert.ok(state.players[1].stun>0);
  await checkFrame(500,[0,0]);
  assert.equal(state.players[1].stun,0);
  await sync(code,1,{seq:1,mask:0,taps:2048});
  await checkFrame(50,[0,2048]);
  assert.deepEqual(state.players.map(p=>p.ultimateReady),[false,true]);
  assert.deepEqual((await enter(code)).state,state);
  await Promise.all([
   sync(code,0,{seq:3,mask:0,taps:128,form:999}),
   sync(code,1,{seq:2,mask:0,taps:64})
  ]);
  await checkFrame(900,[128,64]);assert.deepEqual(state.cutin,{left:1,sides:[1]});
  await checkFrame(50,[0,0]);
  const [a,b]=state.players;
  assert.equal(a.skill,0);assert.equal(b.skill,2);
  assert.ok(state.players.every(p=>!p.ultimateReady));
  assert.equal(b.form-a.form,180);
  const cool=a.cool[0];await checkFrame(400,[0,0]);
  assert.equal(a.cool[0],Math.max(0,cool-48));assert.equal(a.energy+b.energy,0);
  assert.deepEqual((await enter(code)).state,state);
  // Activation ticks are 180 frames apart. Test the exact second at which
  // each side loses its form, including a reconnect between expirations.
  await checkFrame(500,[0,0]);
  for(let second=4;second<formTicks/60;second++)await checkFrame(1000,[0,0]);
  assert.deepEqual([a.form,b.form],[1,181]);
  await checkFrame(50,[0,0]);
  assert.deepEqual([a.form,b.form],[0,178]);
  assert.deepEqual((await enter(code)).state,state);
  await checkFrame(1000,[0,0]);await checkFrame(1000,[0,0]);await checkFrame(950,[0,0]);
  assert.equal(b.form,1);
  await checkFrame(50,[0,0]);
  assert.equal(b.form,0);
  const over=await call('resign',0,code);
  assert.ok(over.state.players.every(p=>!p.form&&p.skill===-1));
  await call('again',0,code);
  assert.deepEqual((await call('again',1,code)).state,initial());
 });
 await check('九种必杀在双方房间逐击扣血，中途重连不漏击、不重复结算',async()=>{
  const counts=[7,8,2,6,7,3,8,4,6];
  const pauses={2:[7,11],3:[7,7,11],4:[7,5,9,11],6:[7,5,9,5,9,11],7:[7,5,9,5,9,7,11],8:[7,5,9,5,9,5,9,11]};
  for(const [style,expected] of counts.entries()){
   const opponent=style===0?1:0;
   const {code}=await call('create',0,null,entry(style));
   await call('join',1,code,entry(opponent));
   await ready(code);
   const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
   const [caster,target]=game.state.players;
   Object.assign(caster,{form:formTicks,ultimateReady:true});
   target.x=caster.x+150;
   DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
   const input={seq:1,mask:0,taps:64};
   await sync(code,0,input);
   let hits=0,hp=target.hp,firstHit;
   // Each poll covers nine frames, shorter than even the fastest flurry.
   // Count distinct contact events, not projectiles spawned or burn ticks.
   for(let poll=0;poll<30;poll++){
    now+=150;
    const {state}=await sync(code,0);
    assert.deepEqual((await sync(code,1)).state,state);
    const fresh=state.effects.filter(e=>e.age<9&&e.kind==='hit'&&e.skill===2&&e.side===0);
    const [a,b]=state.players;
    if(fresh.length){
     assert.equal(fresh.length,1);
     assert.ok(b.hp<hp);
     firstHit??=state.tick-fresh[0].age;
     hits++;
     assert.equal(a.combo,hits);
     assert.equal(fresh[0].stop,pauses[expected][hits-1]);
     if(hits===Math.ceil(expected/2)){
      assert.equal(a.superArmor,true);
      assert.deepEqual((await call('join',1,code,entry(opponent))).state,state);
      assert.deepEqual((await sync(code,0,input)).state,state);
     }
    }
    if(style===5&&hits)assert.equal(b.freeze,Math.max(0,180-(state.tick-firstHit)));
    hp=b.hp;
   }
   assert.equal(hits,expected,'style '+style);
  }
 });
 await check('联机同帧双必杀共用一个特写，重连可续播，特写中输入不缓存或伪造',async()=>{
  const {code}=await open();
  await ready(code);
  const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  const {state}=game;
  for(const p of state.players){p.form=100;p.ultimateReady=true}
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
  const advance=async(ms,first=[0,0])=>{
   now+=ms;
   for(let i=0;i<ms*60/1000;i++)step(state,i?[0,0]:first);
   assert.deepEqual((await sync(code,0)).state,state);
   assert.deepEqual((await sync(code,1)).state,state);
  };
  await Promise.all([0,1].map(side=>sync(code,side,{seq:1,mask:0,taps:64})));
  await advance(300,[64,64]);
  assert.deepEqual(state.cutin,{left:cutinTicks-17,sides:[0,1]});
  assert.deepEqual((await enter(code)).state,state);
  await sync(code,1,{seq:2,mask:0,taps:128,cutin:null,pausedTicks:0});
  await advance(600,[0,128]);
  assert.deepEqual(state.cutin,{left:1,sides:[0,1]});
  assert.equal(state.clock,8999);
  assert.ok(state.players.every(p=>p.form===99&&p.skill===2&&!p.queued&&!p.buffered&&!p.ultimateReady));
  await advance(50);
  assert.equal(state.cutin,null);assert.equal(state.clock,8997);
  assert.equal(state.pausedTicks,cutinTicks);
  await advance(850);
  assert.ok(state.players.every(p=>p.hp<p.maxHp&&p.cool[0]===0));
 });
 await check('特写中认输或离房立即退出特写',async()=>{
  for(const op of ['resign','leave']){
   const {code}=await open();
   await ready(code);
   const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
   Object.assign(game.state.players[0],{form:300,ultimateReady:true});
   DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
   await sync(code,0,{seq:1,mask:0,taps:64});
   now+=200;
   assert.ok((await sync(code)).state.cutin);
   const result=await call(op,0,code);
   assert.equal(result.state.cutin,null);
   assert.equal(result.phase,op==='resign'?'over':'closed');
  }
 });
 await check('双方技能短按与长按同步到对应流派，冷却及动作与本地一致',async()=>{
  const {code}=await call('create',0,null,entry(4));
  await call('join',1,code,entry(7));
  const {state}=await ready(code);
  await Promise.all([
   sync(code,0,{mask:128,seq:1}),
   sync(code,1,{mask:0,taps:256,seq:1})
  ]);
  now+=17;
  const result=await sync(code);
  step(state,[128,256]);
  assert.deepEqual(result.state,state);
  for(const [side,p] of result.state.players.entries()){
   assert.equal(p.skill,side);
   assert.ok(p.cool[side]>0);
  }
  now+=100;
  for(let i=0;i<6;i++)step(state,[128,0]);
  assert.deepEqual((await sync(code,1)).state,state);
  const full=await sync(code,0,{mask:4095,taps:4095,seq:2});
  assert.equal(full.inputs[0],4095);
  assert.equal(full.taps[0],4095);
 });
 await check('弓手联机切换加出招，同一输入包不重复切换',async()=>{
  const {code}=await open(),{state}=await ready(code);
  const packet={seq:1,mask:0,taps:16384|16};
  await sync(code,1,packet);now+=50;
  step(state,[0,packet.taps]);step(state);step(state);
  const result=await sync(code,1,packet);
  assert.deepEqual(result.state,state);
  assert.ok(result.state.players[1].closeBow&&result.state.players[1].bash);
 });
 await check('双端斜上滑动同时点技能，重试同一包只出招一次',async()=>{
  const {code}=await open(),{state}=await ready(code);
  const packets=[{seq:5,mask:2,taps:4|128},{seq:9,mask:1,taps:4|256}];
  for(const side of [0,1])await sync(code,side,packets[side]);
  now+=17;step(state,[2|4|128,1|4|256]);
  for(const side of [0,1]){
   const snapshot=await sync(code,side,packets[side]);
   assert.deepEqual(snapshot.state,state);
   assert.deepEqual(snapshot.taps,[0,0]);
   assert.equal(state.players[side].skill,side);assert.equal(state.players[side].y,0);
  }
 });
 await check('九位选手联机搓招按朝向出招，跨包、重连和同帧合并均共享对应冷却',async()=>{
  for(const skill of [3,4])for(let i=0;i<ids.length;i++){
   const j=(i+1)%ids.length;
   const {code}=await call('create',0,null,entry(i));
   await call('join',1,code,entry(j));
   const {state}=await ready(code);
   // One stick reaches down in the previous packet. The other rolls
   // through down and taps the attack between two network requests.
   await sync(code,0,{seq:1,mask:0,taps:512});
   now+=100;
   for(let frame=0;frame<6;frame++)step(state,[frame?0:512,0]);
   assert.deepEqual((await sync(code)).state,state);
   assert.deepEqual((await call('join',1,code,entry(j))).state,state);
   const directions=skill===3?[2,1]:[1,2],attack=skill===3?16:32;
   const packets=directions.map((mask,side)=>({seq:2,mask,taps:attack|(side?512:0)}));
   for(const side of [0,1])await sync(code,side,packets[side]);
   now+=17;
   step(state,packets.map(({mask,taps})=>mask|taps));
   for(const [side,p] of state.players.entries()){
    const snapshot=await sync(code,side,packets[side]);
    assert.deepEqual(snapshot.state,state);
    assert.deepEqual(snapshot.taps,[0,0]);
    assert.equal(p.skill,skill);
    const move=styles[p.style].moves[skill];
    assert.equal(p.action,move.action);
    assert.deepEqual(p.cool,skill===3?[move.cool,0]:[0,move.cool]);
   }
  }
 });
 await check('联机浮空、撞墙、倒地与起身逐帧重连保持一致',async()=>{
  const {code}=await open();await ready(code);
  const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  const {state}=game,[a,b]=state.players;
  a.x=962;b.x=1052;
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
  const start=now,events=[];let tap=33;
  for(let frame=1;frame<=130;frame++){
   if(tap)await sync(code,0,{seq:frame,mask:0,taps:tap});
   now=start+Math.ceil(frame*1000/60);
   step(state,[tap,0]);tap=0;
   assert.deepEqual((await sync(code,frame%2)).state,state);
   for(const e of state.effects.filter(e=>!e.age&&['wall','hit','floor'].includes(e.kind))){
    events.push(e.kind);
    if(e.kind==='hit')tap=a.combo===1?16:a.combo===2?32:0;
    if(e.kind==='wall')tap=16;
    assert.deepEqual((await enter(code)).state,state);
   }
  }
  assert.deepEqual(events,['hit','hit','hit','wall','hit','floor']);
  assert.equal(b.action,'idle');
 });
 await check('联机挥斩命中可接雷切，停顿中分包搓招和重连不留防守空隙，起手被挡则无连击',async()=>{
  for(const guarded of [false,true]){
   const {code}=await open();
   await ready(code);
   const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
   const {state}=game,[a,b]=state.players;
   b.x=a.x+80;
   DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
   const start=now,heights=[];
   await sync(code,0,{seq:1,mask:0,taps:16});
   if(guarded)await sync(code,1,{seq:1,mask:8});
   for(let frame=1;frame<=48;frame++){
    // The defender starts holding guard immediately after the first hit.
    // Renew the input lease so the final strike also tests active defence.
    if(frame===8||frame===30)await sync(code,1,{seq:frame,mask:8});
    const tap=frame===1?16:frame===8?512:frame===9?2|16:0;
    if(frame===8||frame===9)await sync(code,0,{seq:frame,mask:0,taps:tap});
    now=start+Math.ceil(frame*1000/60);
    step(state,[tap,guarded||frame>=8?8:0]);
    const client=await sync(code,frame%2);
    assert.deepEqual(client.state,state);
    if(frame===7){
     assert.equal(a.age,6);assert.equal(state.hitstop,guarded?2:5);
     assert.equal(b.maxHp-b.hp,guarded?0:6);
    }
    if(frame===9)assert.deepEqual((await enter(code)).state,state);
    for(const e of client.state.effects)if(e.age===0&&e.kind==='hit'){
     heights.push(e.y);
     if(heights.length===2)assert.deepEqual((await enter(code)).state,state);
     if(heights.length===3)assert.equal(b.vy,12);
    }
   }
   assert.deepEqual(heights,guarded?[]:[118,69,110]);
   assert.equal(a.combo,guarded?0:3);
   assert.equal(a.cool[0]>0,!guarded);
   if(!guarded)assert.equal(b.maxHp-b.hp,20); // 6 + 6 + 8 against 108 defense
  }
 });
 await check('联机虚化穿身换边和方向出招可重连，双端仍与本地一致',async()=>{
  const {code}=await open();
  await ready(code);
  const room=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  const {state}=room,[a,b]=state.players;
  b.x=a.x+80;
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);
  const checkFrame=async(frames,keys=[0,0])=>{
   now+=frames*1000/60;
   for(let i=0;i<frames;i++)step(state,i===0?keys:[0,0]);
   assert.deepEqual((await sync(code)).state,state);
   assert.deepEqual((await sync(code,1)).state,state);
  };
  await sync(code,0,{seq:1,mask:0,taps:1024});
  await checkFrame(6,[1024,0]);assert.equal(a.action,'phase');
  assert.deepEqual((await enter(code)).state,state);
  await checkFrame(6);assert.ok(a.x>b.x);assert.equal(a.dir,-1);
  await sync(code,0,{seq:2,mask:0,taps:1|16});
  await sync(code,1,{seq:1,mask:0,taps:512|16});
  await checkFrame(3,[17,528]);
  assert.equal(a.variant,'forward');assert.equal(b.variant,'low');
  assert.deepEqual((await enter(code)).state,state);
  await checkFrame(21);assert.ok(a.hp<a.maxHp);assert.equal(b.hp,b.maxHp);
 });
 await check('联机 O 和 I 同按不自动释放，按住 I 及伪造资格不能再放一次',async()=>{
  const {code}=await open();
  await ready(code);
  const room=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  room.state.players[0].energy=100;
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);
  await sync(code,0,{seq:1,mask:2048|64});
  now+=100;
  const active=await sync(code,0,{seq:2,mask:64});
  assert.equal(active.state.players[0].ultimateReady,true);
  now+=150;
  const held=await sync(code,0,{seq:3,mask:0});
  assert.equal(held.state.players[0].skill,-1);assert.equal(held.state.players[0].ultimateReady,true);
  await sync(code,0,{seq:4,mask:0,taps:64});
  now+=100;
  const first=(await sync(code,1)).state.players[0];
  assert.equal(first.skill,2);assert.equal(first.ultimateReady,false);
  now+=900;await sync(code,1);
  now+=1000;await sync(code,1);
  now+=1000;await sync(code,1);
  now+=700;
  await sync(code,0,{seq:5,mask:0,taps:64,ultimateReady:true,energy:100});
  now+=100;
  const second=(await sync(code,1)).state.players[0];
  assert.equal(second.skill,-1);assert.equal(second.ultimateReady,false);assert.ok(second.form>0);
 });
 await check('短按和同帧松开不会丢失，乱序或重复数据不能重放',async()=>{
  const {code}=await open();
  await ready(code);
  await sync(code,0,{seq:1,mask:4});
  const sent=await sync(code,0,{seq:2,mask:0});
  assert.deepEqual(sent.taps,[4,0]);
  assert.deepEqual(await sync(code,0,{seq:1,mask:32}),sent);
  now+=17;
  const jumped=await sync(code);
  assert.ok(jumped.state.players[0].y>0);
  assert.deepEqual(jumped.taps,[0,0]);
  await sync(code,1,{seq:2,mask:0,taps:16});
  now+=17;
  const punch=await sync(code,1);
  assert.equal(punch.state.players[1].action,'punch');
  assert.deepEqual(await sync(code,1,{seq:2,mask:0,taps:16}),punch);
 });
 await check('联机下蹲闪拳、后退防守、停顿时短按接踢，重连保留完整状态',async()=>{
  const {code}=await open();
  await ready(code);
  const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  const {state}=game,[a,b]=state.players;
  b.x=a.x+80;
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
  const advance=async(ms,frames,keys)=>{
   now+=ms;
   for(let i=0;i<frames;i++)step(state,keys);
   assert.deepEqual((await sync(code,0)).state,state);
   assert.deepEqual((await sync(code,1)).state,state);
  };
  await sync(code,0,{seq:1,mask:16});
  await sync(code,1,{seq:1,mask:514});
  await advance(117,7,[16,514]);
  assert.equal(b.crouch,true);assert.equal(b.guard,true);assert.equal(state.hitstop,0);
  await sync(code,1,{seq:2,mask:2});
  await advance(17,1,[16,2]);
  assert.equal(b.action,'walk');assert.equal(b.guard,true);assert.equal(b.hp,b.maxHp);
  assert.equal(state.hitstop,2);assert.equal(state.effects.at(-1).stop,2);
  await sync(code,0,{seq:2,mask:0,taps:32});
  await advance(17,1,[32,2]);
  assert.equal(a.buffered,32);assert.equal(state.hitstop,1);
  assert.deepEqual((await enter(code)).state,state);
  await advance(167,10,[0,2]);
  assert.equal(a.action,'kick');assert.equal(a.buffered,0);assert.equal(state.hitstop,0);
 });
 await check('联机反复同步长按与蹲下换向不连发，松开再按才有下一击',async()=>{
  const {code}=await open();
  await ready(code);
  const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
  const {state}=game,[a,b]=state.players;
  b.x=a.x+80;
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
  const press=async(seq,mask)=>{
   await sync(code,0,{seq,mask});
   now+=200;
   for(let i=0;i<12;i++)step(state,[mask,0]);
   assert.deepEqual((await sync(code,1)).state,state);
  };
  for(let i=1;i<=12;i++){
   await press(i,i<6?16:i<10?512|16:16);
   assert.equal(b.maxHp-b.hp,6);assert.equal(a.energy,14);
   if(i===3)assert.deepEqual((await enter(code)).state,state);
  }
  assert.equal(a.action,'idle');
  await press(13,0);await press(14,512|16);
  assert.equal(a.variant,'low');assert.equal(b.maxHp-b.hp,11);
 });
 await check('联机连续短按不重复入队，服务器和本地均拒绝过密的按键',async()=>{
  const {code}=await open(),{state}=await ready(code);
  const p=state.players[0];
  for(let i=1;i<=18;i++){
   const key=i%2?16:32;
   await sync(code,0,{seq:i,mask:0,taps:key});
   now+=50;
   step(state,[key,0]);step(state);step(state);
   assert.deepEqual((await sync(code,1)).state,state);
  }
  assert.equal(p.action,'idle');assert.equal(p.queued,0);assert.equal(p.age,27-styles[p.style].basic.flourish);
 });
 await check('联机停顿中认输或离房会清空姿态、暂停和按键',async()=>{
  for(const op of ['resign','leave']){
   const {code}=await open();
   await ready(code);
   const game=JSON.parse(DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(code).data);
   game.state.players[1].x=game.state.players[0].x+80;
   DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(game),code);
   await sync(code,0,{seq:1,mask:32});await sync(code,1,{seq:1,mask:514});
   now+=184;
   const paused=await sync(code,0,{seq:2,mask:0,taps:16});
   assert.equal(paused.state.hitstop,2);assert.equal(paused.state.players[1].crouch,true);
   now+=17;
   assert.equal((await sync(code)).state.players[0].buffered,16);
   const ended=await call(op,0,code);
   assert.equal(ended.state.hitstop,0);
   assert.deepEqual(ended.inputs,[0,0]);assert.deepEqual(ended.taps,[0,0]);
   assert.ok(ended.state.players.every(p=>!p.crouch&&!p.guard&&!p.buffered&&!p.queued&&!p.keys));
  }
 });
 await check('两侧并发更新和聊天互不覆盖，固定帧与本地模拟一致',async()=>{
  const {code}=await open(),{state}=await ready(code);
  const updates=await Promise.all([
   sync(code,0,{seq:12,mask:2}),sync(code,1,{seq:21,mask:1}),
   call('chat',1,code,{id:crypto.randomUUID(),text:'准备好了'})
  ]);
  assert.notEqual(updates[0].rev,updates[1].rev);
  const inputs=[2,1];
  for(let i=0;i<6;i++){
   now+=50;
   for(let j=0;j<3;j++)step(state,inputs);
   const r=await sync(code,i%2);
   assert.deepEqual(r.inputs,inputs);
   assert.deepEqual(r.state,state);
   assert.equal(r.chat[0].text,'准备好了');
  }
 });
 await check('断线清除按键，标签页长时间挂起后限制追帧',async()=>{
  const {code}=await open(),{state}=await ready(code);
  await sync(code,0,{mask:2,seq:1});
  now+=600;
  const expired=await sync(code,1);
  assert.deepEqual(expired.inputs,[0,0]);
  for(let frame=0;frame<36;frame++)step(state,[frame<30?2:0,0]);
  assert.deepEqual(expired.state,state);
  now+=120000;
  const back=await sync(code);
  assert.equal(back.state.tick-state.tick,60);
  assert.deepEqual(back,await sync(code));
 });
 await check('服务端从按键判定命中与胜负，三局两胜后同步停表',async()=>{
  const {code}=await open();
  let r=await ready(code);
  // Walk up, then send distinct taps so each punch has a release between it
  // and the next. No repeated attacks result from a held network input.
  for(let i=1;i<=720&&r.phase==='playing';i++){
   const [a,b]=r.state.players;
   const close=Math.abs(a.x-b.x)<92;
   const mask=close?0:a.x<b.x?2:1;
   now+=125;
   r=await sync(code,0,{mask,taps:close?16:0,seq:i});
  }
  assert.equal(r.phase,'over');
  assert.equal(r.state.winner,0);
  assert.equal(r.state.wins[0],2);
  now+=2000;
  assert.deepEqual(await sync(code,1),{...r,side:1});
 });
 await check('认输与输入可并发，重开需双方确认，保留选手和聊天',async()=>{
  const {code}=await open();
  const chat=await call('chat',0,code,{id:crypto.randomUUID(),text:'再来一局'});
  await Promise.all([sync(code,0,{mask:16,seq:now}),call('resign',1,code)]);
  const over=await sync(code);
  assert.equal(over.state.phase,'over');
  assert.equal(over.state.winner,0);
  const voted=await call('again',0,code);
  assert.deepEqual(voted.again,[true,false]);
  assert.deepEqual(voted.state,over.state);
  assert.deepEqual(await call('again',0,code),voted);
  const r=await call('again',1,code);
  assert.deepEqual(r.chat,chat.chat);
  assert.deepEqual(r.playerIds,ids.slice(0,2));
  assert.deepEqual(r.state,initial());
  assert.deepEqual(r.inputs,[0,0]);
  assert.deepEqual(r.taps,[0,0]);
  assert.deepEqual(r.again,[false,false]);
  assert.equal((await call('leave',0,code)).phase,'closed');
  assert.equal((await sync(code,1,{seq:now,mask:1})).phase,'closed');
  now+=3600001;
  await call('sync',0,code,{},404);
  assert.equal(DB.sqlite.prepare("SELECT data FROM tournament_state WHERE id='main'").get().data,original);
  assert.equal(DB.sqlite.prepare('SELECT COUNT(*) AS n FROM tournament_history').get().n,0);
 });
}finally{
 Date.now=realTime;
 DB.sqlite.close();
}
console.log('Verified '+checks+' fighting room groups.');
