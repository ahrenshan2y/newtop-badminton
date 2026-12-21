import assert from 'node:assert/strict';
import worker from './server/worker.mjs';
import {localDB} from './local-db.mjs';
import {initial,step,formTicks} from './web/fight-engine.mjs';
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
  for(const bad of [{mask:0},{seq:0},{mask:512,seq:1},{mask:-1,seq:2},{mask:1,seq:'3'},
   {mask:1,taps:512,seq:2},{mask:1,taps:1.5,seq:2},{mask:true,seq:2},{mask:1,seq:-1}]){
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
  for(const [i,p] of legacy.state.players.entries()){
   delete p.maxHp;delete p.pace;delete p.form;
   p.hp=70+i;p.style=8-i;
  }
  DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(legacy),code);
  now+=125;
  const r=await sync(code,1,{seq:1,mask:2});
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
  assert.deepEqual(next.state.players.map(p=>[p.maxHp,p.hp]),[[354,354],[378,378]]);
 });
 await check('联机冰冻与灼烧跨轮询持续并消退，和本地逐帧判定一致',async()=>{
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
   assert.equal(state.players[0].freeze>0,i===0);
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
  // Both clients use the same public button as before. Only server ticks
  // may start the form or change the remaining duration.
  await sync(code,0,{seq:1,mask:0,taps:64});
  const checkFrame=async(milliseconds,masks)=>{
   now+=milliseconds;
   for(let j=0;j<milliseconds*60/1000;j++)step(state,j===0?masks:[0,0]);
   assert.deepEqual((await sync(code,0)).state,state);
   assert.deepEqual((await sync(code,1)).state,state);
  };
  await checkFrame(1000,[64,0]);await checkFrame(500,[0,0]);
  assert.deepEqual(state.players.map(p=>p.form),[formTicks-89,0]);
  await Promise.all([
   sync(code,0,{seq:2,mask:0,taps:128,form:999}),
   sync(code,1,{seq:1,mask:0,taps:64})
  ]);
  await checkFrame(250,[128,64]);
  const [a,b]=state.players;
  assert.equal(a.skill,0);assert.equal(b.skill,2);
  assert.equal(b.form-a.form,90);
  const cool=a.cool[0];await checkFrame(250,[0,0]);
  assert.equal(a.cool[0],cool-30);assert.equal(a.energy+b.energy,0);
  assert.deepEqual((await enter(code)).state,state);
  const over=await call('resign',0,code);
  assert.ok(over.state.players.every(p=>!p.form&&p.skill===-1));
  await call('again',0,code);
  assert.deepEqual((await call('again',1,code)).state,initial());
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
  const full=await sync(code,0,{mask:511,taps:511,seq:2});
  assert.equal(full.inputs[0],511);
  assert.equal(full.taps[0],511);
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
  for(let i=1;i<=360&&r.phase==='playing';i++){
   const [a,b]=r.state.players;
   const mask=Math.abs(a.x-b.x)<92?16:a.x<b.x?2:1;
   now+=125;
   r=await sync(code,0,{mask,seq:i});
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
