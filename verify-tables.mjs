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
  assert.deepEqual(Object.keys(data).sort(),['action','again','chat','code','kind','names','phase','rev','side','state']);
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

await test('桌游建房、加入和重连，限制第三人访问',async()=>{
 for(const kind of [null,'','other','toString'])await call(kind,'create',0,null,{name:'甲'},400);
 for(const name of ['',null,'<姓名>',tokens[0]])await call('chess','create',0,null,{name},400);
 const room=await host('chess'),{code}=room;
 assert.match(code,/^[A-Z0-9]{6}$/);
 assert.deepEqual(room,{kind:'chess',code,side:0,rev:0,names:['甲',''],again:[false,false],
  phase:'waiting',action:null,chat:[],state:chess.initial()});
 await call('chess','resign',0,code,{},409);
 const ready=await join('chess',code);
 assert.deepEqual(ready,{...room,side:1,rev:1,names:['甲','乙'],phase:'playing'});
 assert.deepEqual(await join('chess',code),ready);
 assert.deepEqual(await sync(room),{...ready,side:0});
 await call('chess','join',2,code,{name:'丙'},409);
 for(const op of ['leave','sync','again','resign'])await call('chess',op,2,code,{},403);
 for(const token of tokens)assert.ok(!JSON.stringify(DB.sqlite.prepare('SELECT * FROM duel_rooms WHERE code=?').get(code)).includes(token));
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
