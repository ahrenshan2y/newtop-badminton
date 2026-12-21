import assert from 'node:assert/strict';
import worker from './server/worker.mjs';
import {localDB} from './local-db.mjs';
import * as chess from './web/chess-engine.mjs';
import * as pool from './web/pool-engine.mjs';

const DB=localDB(),origin='https://ahrenshan2y.github.io',env={DB,ALLOWED_ORIGINS:origin};
const tokens=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()];
let checks=0;
async function test(name,check){await check();checks++;console.log('PASS '+name)}
async function call(kind,op,side,code,extra={},expected=200){
 const route=kind==='duel'?'duel':'table';
 const response=await worker.fetch(new Request('https://newtop.example/api/'+route,{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({kind,op,code,token:tokens[side],...extra})
 }),env);
 const data=await response.json();
 assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 for(const token of tokens)assert.ok(!JSON.stringify(data).includes(token));
 if(expected===null)return response.status;
 assert.equal(response.status,expected,data.error);
 if(expected!==200)assert.deepEqual(Object.keys(data),['error']);
 else if(route==='table'){
  const keys=['action','again','chat','code','kind','names','phase','rev','side','state'];
  if(kind==='chess')keys.push('playerIds','restartBy','undoBy','undoDepth');
  assert.deepEqual(Object.keys(data).sort(),keys.sort());
  assert.equal(data.kind,kind);
  assert.equal(data.side,side);
 }
 return data;
}
const host=kind=>call(kind,'create',0,undefined,{name:' 甲 '});
const join=(kind,code)=>call(kind,'join',1,code.toLowerCase(),{name:'乙'});
const open=async kind=>join(kind,(await host(kind)).code);
const sync=(room,side=0)=>call(room.kind,'sync',side,room.code);
const turn=(room,action)=>call(room.kind,'play',room.state.turn,room.code,{rev:room.rev,action});
const restart=(room,side,decision,status)=>call(room.kind,'restart',side,room.code,{rev:room.rev,decision},status);
const undo=(room,side,decision,status)=>call(room.kind,'undo',side,room.code,{rev:room.rev,decision},status);

await test('桌游建房、加入和重连，限制第三人访问',async()=>{
 for(const kind of [null,'','other','toString'])await call(kind,'create',0,null,{name:'甲'},400);
 for(const name of ['',null,'<姓名>',tokens[0]])await call('chess','create',0,null,{name},400);
 const room=await host('chess'),{code}=room;
 assert.match(code,/^[A-Z0-9]{6}$/);
 assert.deepEqual(room,{kind:'chess',code,side:0,rev:0,names:['甲',''],again:[false,false],
  phase:'waiting',action:null,chat:[],state:chess.initial(),playerIds:[null,null],restartBy:null,undoBy:null,undoDepth:0});
 await call('chess','resign',0,code,{},409);
 const ready=await join('chess',code);
 assert.deepEqual(ready,{...room,side:1,rev:1,names:['甲','乙'],phase:'playing'});
 assert.deepEqual(await join('chess',code),ready);
 assert.deepEqual(await sync(room),{...ready,side:0});
 await call('chess','join',2,code,{name:'丙'},409);
 for(const op of ['leave','sync','again','resign'])await call('chess',op,2,code,{},403);
 for(const token of tokens)assert.ok(!JSON.stringify(DB.sqlite.prepare('SELECT * FROM duel_rooms WHERE code=?').get(code)).includes(token));
});

await test('象棋房间只保存选手编号，重连保留身份，旧局默认匿名',async()=>{
 const room=await call('chess','create',0,null,{name:'甲',playerId:'p-a',avatar:'unused-photo'});
 assert.deepEqual(room.playerIds,['p-a',null]);
 for(const playerId of ['',null,'__proto__','bad id',tokens[1],'a'.repeat(121)]){
  await call('chess','join',1,room.code,{name:'乙',playerId},400);
 }
 const joined=await call('chess','join',1,room.code,{name:'乙',playerId:'p-b',avatar:'unused-photo'});
 assert.deepEqual(joined.playerIds,['p-a','p-b']);
 assert.deepEqual(await call('chess','join',1,room.code,{name:'丙',playerId:'p-c'}),joined);
 assert.ok(!DB.sqlite.prepare('SELECT data FROM duel_rooms WHERE code=?').get(room.code).data.includes('unused-photo'));
 DB.sqlite.prepare("UPDATE duel_rooms SET data=json_remove(data,'$.playerIds','$.restartBy') WHERE code=?").run(room.code);
 const restored=await sync(room,1);
 assert.deepEqual(restored,{...joined,playerIds:[null,null]});
 assert.equal((await restart(restored,0,'offer')).restartBy,0);
});

await test('只有象棋双方在对局中可提出重开，必须提供有效决定和版本',async()=>{
 for(const kind of ['duel','pool']){
  const room=await host(kind);
  await call(kind,'restart',0,room.code,{rev:room.rev,decision:'offer'},400);
 }
 const room=await host('chess');
 await restart(room,0,'offer',409);
 const ready=await join('chess',room.code);
 for(const extra of [{decision:'offer'},{decision:'offer',rev:'1'},{rev:1},{rev:1,decision:'force'}]){
  await call('chess','restart',0,room.code,extra,400);
 }
 await restart(ready,2,'offer',403);
 for(const d of ['accept','cancel','decline'])await restart(ready,0,d,409);
 assert.deepEqual(await sync(ready,1),ready);
});

await test('发起重开不清局，仅对方可同意，重开与赛后再战均保留聊天和选手',async()=>{
 const hostRoom=await call('chess','create',0,null,{name:'甲',playerId:'p-a'});
 const ready=await call('chess','join',1,hostRoom.code,{name:'乙',playerId:'p-b'});
 const r=await turn(ready,{from:64,to:67});
 const offer=await restart(r,0,'offer');
 assert.deepEqual(offer,{...r,rev:r.rev+1,restartBy:0,action:null});
 assert.deepEqual(await sync(offer,1),{...offer,side:1});
 for(const d of ['accept','decline','offer'])await restart(offer,0,d,409);
 await restart(offer,1,'cancel',409);
 await restart(offer,1,'offer',409);
 await restart(r,1,'accept',409);
 await call('chess','again',0,r.code,{},409);
 const withChat=await call('chess','chat',1,r.code,{id:crypto.randomUUID(),text:'好，再来'});
 assert.equal(withChat.rev,offer.rev);
 assert.equal(withChat.restartBy,0);
 const reset=await restart(offer,1,'accept');
 assert.deepEqual(reset,{...ready,rev:offer.rev+1,chat:withChat.chat});
 await restart(offer,1,'accept',409);
 const vote=await restart(reset,1,'offer');
 const over=await call('chess','resign',0,r.code,{rev:vote.rev});
 assert.equal(over.state.winner,1);
 assert.equal(over.restartBy,null);
 await restart(over,0,'accept',409);
 const first=await call('chess','again',0,r.code,{playerId:'p-c'});
 assert.equal(first.phase,'over');
 const again=await call('chess','again',1,r.code);
 assert.deepEqual(again,{...reset,rev:first.rev+1});
});

await test('撤回、拒绝、继续落子和退出清除提议，不能重放旧同意',async()=>{
 const r=await turn(await open('chess'),{from:64,to:67});
 const first=await restart(r,1,'offer');
 const cancelled=await restart(first,1,'cancel');
 assert.deepEqual(cancelled,{...first,rev:first.rev+1,restartBy:null});
 const next=await restart(cancelled,1,'offer');
 await restart(first,0,'accept',409);
 const declined=await restart(next,0,'decline');
 assert.deepEqual(declined,{...cancelled,side:0,rev:next.rev+1});
 const third=await restart(declined,1,'offer');
 await call('chess','play',1,r.code,{rev:third.rev,action:{from:0,to:1}},400);
 assert.deepEqual(await sync(r,1),third);
 const moved=await turn(third,{from:1,to:18});
 assert.equal(moved.restartBy,null);
 assert.equal(moved.state.ply,2);
 await restart(third,0,'accept',409);
 const proposal=await restart(moved,0,'offer');
 const closed=await call('chess','leave',1,r.code);
 assert.equal(closed.restartBy,null);
 await restart(proposal,1,'accept',409);
 await restart(closed,0,'offer',409);
});

await test('重开同意与落子并发，只提交同一版本的一个决定',async()=>{
 const r=await turn(await open('chess'),{from:64,to:67});
 const offer=await restart(r,0,'offer');
 const action={from:1,to:18};
 const [accept,play]=await Promise.all([
  restart(offer,1,'accept',null),
  call('chess','play',1,r.code,{rev:offer.rev,action},null)
 ]);
 assert.deepEqual([accept,play].sort(),[200,409]);
 const latest=await sync(offer);
 assert.equal(latest.rev,offer.rev+1);
 assert.equal(latest.restartBy,null);
 assert.deepEqual(latest.state,accept===200?chess.initial():chess.play(r.state,action));
});

await test('悔棋只接受对局双方有效申请，尚未落子的一方不能申请',async()=>{
 for(const kind of ['duel','pool','fight']){
  await call(kind,'undo',0,'ABC123',{rev:1,decision:'offer'},400);
 }
 const waiting=await host('chess');
 await undo(waiting,0,'offer',409);
 const ready=await join('chess',waiting.code);
 await undo(ready,0,'offer',409);
 const first=await turn(ready,{from:64,to:67});
 assert.equal(first.undoDepth,1);
 for(const extra of [{decision:'offer'},{decision:'offer',rev:'2'},{rev:first.rev},{rev:first.rev,decision:'force'}]){
  await call('chess','undo',0,first.code,extra,400);
 }
 await undo(first,1,'offer',409);
 await undo(first,2,'offer',403);
 for(const d of ['cancel','decline','accept'])await undo(first,0,d,409);
 assert.deepEqual(await sync(first),first);
});

await test('对方同意后才可撤回一手，复原被吃棋子，保留聊天和选手',async()=>{
 const room=await call('chess','create',0,null,{name:'甲',playerId:'p-a'});
 const ready=await call('chess','join',1,room.code,{name:'乙',playerId:'p-b'});
 const first=await turn(ready,{from:64,to:1});
 const offer=await undo(first,0,'offer');
 assert.deepEqual(offer,{...first,action:null,undoBy:0,rev:first.rev+1});
 assert.deepEqual(await join('chess',room.code),{...offer,side:1});
 for(const d of ['accept','decline','offer'])await undo(offer,0,d,409);
 for(const d of ['offer','cancel'])await undo(offer,1,d,409);
 const chat=await call('chess','chat',1,room.code,{id:crypto.randomUUID(),text:'好，退一步'});
 assert.equal(chat.rev,offer.rev);
 assert.equal(chat.undoBy,0);
 const back=await undo(offer,1,'accept');
 assert.deepEqual(back,{...ready,rev:offer.rev+1,chat:chat.chat});
 assert.deepEqual(await sync(back),{...back,side:0});
 await undo(offer,1,'accept',409);
 await undo(back,0,'offer',409);
});

await test('已有应手则回退两手，复原重复局面记录并从新分支继续悔棋',async()=>{
 const first=await turn(await open('chess'),{from:82,to:63});
 const before=await turn(first,{from:1,to:18});
 const capture=await turn(before,{from:70,to:7});
 const reply=await turn(capture,{from:8,to:7});
 assert.equal(reply.undoDepth,2);
 const back=await undo(await undo(reply,0,'offer'),1,'accept');
 assert.deepEqual(back,{...before,rev:reply.rev+2,action:null});
 assert.deepEqual(await sync(back),{...back,side:0});
 const alternate=await turn(back,{from:64,to:67});
 const black=await undo(await undo(alternate,1,'offer'),0,'accept');
 assert.deepEqual(black,{...first,rev:alternate.rev+2,action:null});
 assert.equal(black.state.turn,1);
});

await test('跨过第 32 手检查点悔棋时，局面和棋谱一起回退',async()=>{
 let r=await open('chess');
 for(let file=0;file<9;file+=2){
  for(const [from,to] of [[82,63],[1,18],[63,82],[18,1],[54+file,45+file],[27+file,36+file]]){
   r=await turn(r,{from,to});
  }
 }
 const before=await turn(r,{from:82,to:63});
 const after=await turn(await turn(before,{from:1,to:18}),{from:63,to:82});
 const back=await undo(await undo(after,1,'offer'),0,'accept');
 assert.deepEqual(back,{...before,rev:after.rev+2,action:null});
});

await test('悔棋与重开申请互斥，拒绝或撤回不改棋局，旧同意不能重放',async()=>{
 const r=await turn(await open('chess'),{from:64,to:67});
 const first=await undo(r,0,'offer');
 await restart(first,0,'offer',409);
 await restart(first,1,'accept',409);
 const cancelled=await undo(first,0,'cancel');
 assert.deepEqual(cancelled,{...r,rev:first.rev+1,action:null});
 const next=await undo(cancelled,0,'offer');
 await undo(first,1,'accept',409);
 const declined=await undo(next,1,'decline');
 assert.deepEqual(declined,{...cancelled,rev:next.rev+1,side:1});
 const reset=await restart(declined,1,'offer');
 await undo(reset,0,'offer',409);
 await undo(reset,0,'accept',409);
 const fresh=await restart(reset,0,'accept');
 assert.equal(fresh.undoDepth,0);
 await undo(fresh,0,'offer',409);
});

await test('悔棋申请在合法落子、认输或离房后失效，再战不继承历史',async()=>{
 const first=await turn(await open('chess'),{from:64,to:67});
 const offer=await undo(first,0,'offer');
 await call('chess','play',1,first.code,{rev:offer.rev,action:{from:0,to:1}},400);
 assert.deepEqual(await sync(offer),offer);
 const moved=await turn(offer,{from:1,to:18});
 assert.equal(moved.undoBy,null);
 await undo(offer,1,'accept',409);
 const pending=await undo(moved,1,'offer');
 const over=await call('chess','resign',0,moved.code,{rev:pending.rev});
 assert.equal(over.undoBy,null);
 await undo(over,0,'accept',409);
 await undo(over,1,'offer',409);
 await call('chess','again',0,moved.code);
 const again=await call('chess','again',1,moved.code);
 assert.equal(again.undoDepth,0);
 const last=await undo(await turn(again,{from:64,to:67}),0,'offer');
 const closed=await call('chess','leave',1,last.code);
 assert.equal(closed.undoBy,null);
 await undo(last,1,'accept',409);
});

await test('同意悔棋和落子并发时只生效一个决定',async()=>{
 const first=await turn(await open('chess'),{from:64,to:67});
 const offer=await undo(first,0,'offer'),action={from:1,to:18};
 const [accept,play]=await Promise.all([
  undo(offer,1,'accept',null),
  call('chess','play',1,offer.code,{rev:offer.rev,action},null)
 ]);
 assert.deepEqual([accept,play].sort(),[200,409]);
 const latest=await sync(offer);
 assert.equal(latest.rev,offer.rev+1);
 assert.equal(latest.undoBy,null);
 assert.equal(latest.undoDepth,accept===200?0:2);
 assert.deepEqual(latest.state,accept===200?chess.initial():chess.play(first.state,action));
});

await test('旧棋局没有可验证历史时只能撤销升级后走的棋',async()=>{
 const first=await turn(await open('chess'),{from:64,to:67});
 const {kind,names,phase,action,again,state,playerIds,restartBy}=first;
 const legacy={kind,names,phase,action,again,state,playerIds,restartBy};
 DB.sqlite.prepare('UPDATE duel_rooms SET data=? WHERE code=?').run(JSON.stringify(legacy),first.code);
 const restored=await sync(first);
 assert.deepEqual(restored,{...first,undoDepth:0});
 await undo(restored,0,'offer',409);
 const replied=await turn(restored,{from:1,to:18});
 assert.equal(replied.undoDepth,1);
 await undo(replied,0,'offer',409);
 const back=await undo(await undo(replied,1,'offer'),0,'accept');
 assert.deepEqual(back,{...restored,rev:replied.rev+2,action:null});
});

await test('同一个身份也不能跨游戏加入、移动、聊天或读写对局',async()=>{
 const games=['chess','pool','duel'];
 for(const kind of games){
  const room=await host(kind),{code}=room;
  for(const other of games.filter(g=>g!==kind)){
   await call(other,'join',1,code,{name:'乙'},404);
   await call(other,'sync',0,code,{},404);
   await call(other,'leave',0,code,{},404);
   await call(other,'chat',0,code,{text:'你好',id:crypto.randomUUID()},404);
  }
  if(kind!=='duel'){
   await call('duel','sync',0,code,{pos:{x:1,z:100}},404);
   await call(kind,'sync',0,code,{pos:{x:1,z:100}},400);
   assert.equal(DB.sqlite.prepare('SELECT positions FROM duel_rooms WHERE code=?').get(code).positions,'[null,null]');
  }
  assert.deepEqual(await call(kind,'sync',0,code),room);
 }
});

await test('服务端执子与出杆，双方看到同一局面、最后操作和消息',async()=>{
 for(const [kind,engine,action,invalid] of [
  ['chess',chess,{from:64,to:67},[{from:0,to:1},{from:64,to:65.5},{from:64,to:66,turn:1}]],
  ['pool',pool,{angle:0,power:90},[{angle:0,power:101},{angle:0,power:40,x:0},{angle:0,power:10,x:90,y:90}]]
 ]){
  const ready=await open(kind),{code,rev}=ready;
  await call(kind,'play',1,code,{rev,action},409);
  await call(kind,'play',0,code,{action},400);
  for(const bad of [...invalid,null,[],{...action,winner:0}])await call(kind,'play',0,code,{rev,action:bad},400);
  assert.deepEqual(await sync(ready,1),ready);
  const chat={id:crypto.randomUUID(),text:'好棋好球'};
  await Promise.all([call(kind,'play',0,code,{rev,action,state:{winner:0}}),call(kind,'chat',1,code,chat)]);
  const after=await sync(ready);
  assert.equal(after.rev,rev+1);
  assert.deepEqual(after.action,action);
  assert.deepEqual(after.state,engine.play(ready.state,action));
  assert.equal(after.chat.length,1);
  assert.equal(after.chat[0].text,chat.text);
  assert.equal(after.chat[0].side,1);
  assert.deepEqual(await call(kind,'chat',1,code,chat),{...after,side:1});
  assert.deepEqual(await sync(ready,1),{...after,side:1});
  await call(kind,'play',0,code,{rev,action},409);
  await call(kind,'resign',1,code,{rev},409);
 }
});

await test('八球拒绝缺项、非数字和越出白球表面的击点，不改变台面或版本',async()=>{
 const ready=await open('pool'),{code,rev}=ready;
 const shot={angle:0,power:90};
 for(const point of [
  {spinX:0},{spinY:0},{spinX:null,spinY:0},{spinX:0,spinY:'0'},
  {spinX:true,spinY:0},{spinX:0,spinY:[]},{spinX:{},spinY:0},
  {spinX:1.001,spinY:0},{spinX:0,spinY:-1.001},{spinX:.8,spinY:.601},
  {spinX:-.9,spinY:-.9},{spinX:0,spinY:0,spinZ:0}
 ])await call('pool','play',0,code,{rev,action:{...shot,...point}},400);
 // Large JSON exponents can decode as infinities even though JSON.stringify
 // would turn a non-finite numeric input into null.
 const raw=JSON.stringify({kind:'pool',op:'play',token:tokens[0],code,rev,action:{...shot,spinX:0,spinY:'huge'}});
 const response=await worker.fetch(new Request('https://newtop.example/api/table',{
  method:'POST',headers:{'Content-Type':'application/json'},body:raw.replace('"huge"','1e999')
 }),env);
 assert.equal(response.status,400);
 assert.deepEqual(await sync(ready,1),ready);
});

await test('八球带旋转出杆后双方与重连台面完全一致，旧版无击点出杆仍按中心球处理',async()=>{
 const shot={angle:0,power:90};
 for(const point of [{},{spinX:0,spinY:0},{spinX:-.6,spinY:.8},{spinX:1,spinY:0},{spinX:.23,spinY:-.67}]){
  const ready=await open('pool'),action={...shot,...point};
  const result=await turn(ready,action);
  const guest=await sync(ready,1);
  assert.deepEqual(guest,{...result,side:1});
  assert.deepEqual(guest.action,action);
  assert.deepEqual(guest.state,pool.play(ready.state,guest.action));
  if(!point.spinX&&!point.spinY)assert.deepEqual(guest.state,pool.play(ready.state,shot));
  await call('pool','play',0,ready.code,{rev:ready.rev,action},409);
  assert.deepEqual(await sync(ready),result);
 }
});

await test('八球自由球摆位与击点分别传送和校验',async()=>{
 const ready=await turn(await open('pool'),{angle:0,power:1});
 assert.equal(ready.state.free,true);
 const action={angle:0,power:80,x:190,y:240,spinX:-.4,spinY:-.4};
 const result=await turn(ready,action);
 assert.deepEqual(result.state,pool.play(ready.state,action));
 assert.deepEqual((await sync(ready)).action,action);
});

await test('并发加入和重复提交只生效一次，认输与再战由房间统一确认',async()=>{
 const {code}=await host('pool');
 const enter=side=>call('pool','join',side,code,{name:'客人'},null);
 assert.deepEqual((await Promise.all([enter(1),enter(2)])).sort(),[200,409]);
 const hit=()=>call('pool','play',0,code,{rev:1,action:{angle:0,power:90}},null);
 assert.deepEqual((await Promise.all([hit(),hit()])).sort(),[200,409]);
 const first=await call('pool','sync',0,code);
 const guest=(await call('pool','sync',1,code,{},null))===200?1:2;
 const over=await call('pool','resign',0,code,{rev:first.rev});
 assert.equal(over.state.winner,1);
 assert.equal(over.phase,'over');
 assert.equal(over.action,null);
 await call('pool','play',0,code,{rev:over.rev,action:{angle:0,power:90}},409);
 await Promise.all([0,guest].map(side=>call('pool','again',side,code,{},null)));
 const next=await sync(over);
 assert.deepEqual(next,{...over,phase:'playing',rev:over.rev+2,state:pool.initial(),again:[false,false]});
});

await test('象棋实际走到和棋，单方请求再战不重置，关闭与过期处理',async()=>{
 let r=await open('chess');
 for(let i=0;i<2;i++)for(const [from,to] of [[82,63],[1,18],[63,82],[18,1]])r=await turn(r,{from,to});
 assert.equal(r.state.winner,'draw');
 assert.equal(r.phase,'over');
 const vote=await call('chess','again',1,r.code);
 assert.deepEqual(vote.again,[false,true]);
 assert.deepEqual(vote.state,r.state);
 assert.deepEqual(await call('chess','again',1,r.code),vote);
 const closed=await call('chess','leave',0,r.code);
 assert.equal(closed.phase,'closed');
 assert.deepEqual(await sync(closed,1),{...closed,side:1});
 await call('chess','chat',1,r.code,{id:crypto.randomUUID(),text:'你好'},409);
 DB.sqlite.prepare('UPDATE duel_rooms SET expires_at=0 WHERE code=?').run(r.code);
 await call('chess','sync',0,r.code,{},404);
 for(const table of ['tournament_state','tournament_history']){
  assert.equal(DB.sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,0);
 }
});
DB.sqlite.close();
console.log('Verified '+checks+' table room groups.');
