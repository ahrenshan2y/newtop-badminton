import assert from 'node:assert/strict';
import worker from './server/worker.mjs';
import {localDB} from './local-db.mjs';

const DB=localDB(),origin='https://ahrenshan2y.github.io',env={DB,ALLOWED_ORIGINS:origin};
const endpoint='https://newtop.example/api/duel';
const tokens=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()];
const send=(body,method='POST',headers={})=>worker.fetch(new Request(endpoint,{
 method,headers:{Origin:origin,'Content-Type':'application/json',...headers},body
}),env);
let checks=0;
async function test(name,check){await check();console.log('PASS '+name);checks++;}
async function request(op,side,code,extra={}){
 const result=await send(JSON.stringify({op,token:tokens[side],code,...extra}));
 const data=await result.json();
 assert.equal(result.headers.get('Access-Control-Allow-Origin'),origin);
 assert.equal(result.headers.get('Cache-Control'),'no-store');
 for(const token of tokens)assert.ok(!JSON.stringify(data).includes(token));
 if(result.status===200){
  assert.deepEqual(Object.keys(data).sort(),['again','chat','code','games','last','names','phase','playerIds','positions','rally','rev','round','score','side','turn']);
  assert.equal(data.playerIds.length,2);
  assert.ok(data.playerIds.every(id=>id===null||typeof id==='string'));
  assert.ok(Array.isArray(data.chat)&&data.chat.length<=20);
  assert.equal(data.positions.length,2);
 }else{
  assert.deepEqual(Object.keys(data),['error']);
  assert.match(data.error,/\p{Script=Han}/u);
 }
 return {status:result.status,data};
}
async function ok(...args){
 const {status,data}=await request(...args);
 assert.equal(status,200,data.error);
 return data;
}
const create=()=>ok('create',0,undefined,{name:' 甲 '});
const join=code=>ok('join',1,code,{name:'乙'});
const sync=(room,side=0)=>ok('sync',side,room.code);
const move=(room,side,x,z)=>ok('sync',side,room.code,{pos:{x,z}});
const chat=(room,side,text,id=crypto.randomUUID())=>ok('chat',side,room.code,{text,id});
const play=(room,kind,at=0,coords={})=>ok('play',room.turn,room.code,{rev:room.rev,event:{kind,at,...coords}});

// Hold both first reads until the contenders see the same revision.
async function simultaneous(actions){
 const prepare=DB.prepare;
 let release,reads=0;
 const both=new Promise(resolve=>{release=resolve;});
 DB.prepare=sql=>{
  const stmt=prepare(sql);
  if(!sql.startsWith('SELECT')||!sql.includes('FROM duel_rooms'))return stmt;
  return {bind(...args){
   const bound=stmt.bind(...args);
   return {async first(){
    const row=await bound.first();
    if(++reads===2)release();
    await both;
    return row;
   }};
  }};
 };
 try{return await Promise.all(actions.map(fn=>fn()));}
 finally{DB.prepare=prepare;}
}

await test('跨域预检、请求大小和身份参数校验',async()=>{
 const preflight=await send(undefined,'OPTIONS');
 assert.equal(preflight.status,204);
 assert.match(preflight.headers.get('Access-Control-Allow-Methods'),/POST/);
 assert.equal((await send(undefined,'GET')).status,405);
 assert.equal((await send('{}','POST',{'Content-Type':'text/plain'})).status,415);
 assert.equal((await send('{}','POST',{'Content-Length':'9999'})).status,413);
 assert.equal((await send('大'.repeat(1024))).status,413);
 for(const raw of ['{','null','[]'])assert.equal((await send(raw)).status,400);
 for(const extra of [{name:''},{name:'甲'.repeat(41)},{name:'<b>'},{name:'甲',token:'123'}]){
  assert.equal((await request('create',0,undefined,extra)).status,400);
 }
 assert.equal((await request('sync',0,'?12345')).status,400);
});

await test('创建、加入、重连，双方只能读取自己的席位',async()=>{
 const room=await create(),{code}=room;
 assert.match(code,/^[A-Z0-9]{6}$/);
 assert.deepEqual(room,{code,rev:0,side:0,names:['甲',''],playerIds:[null,null],phase:'waiting',turn:0,score:[0,0],games:[0,0],rally:0,last:null,again:[false,false],round:1,chat:[],positions:[null,null]});
 assert.equal((await request('play',0,code,{rev:0,event:{kind:'clear',at:0}})).status,409);
 assert.deepEqual(await ok('join',0,code,{name:'房主'}),room);
 const ready=await join(code.toLowerCase());
 assert.deepEqual(ready,{...room,side:1,rev:1,names:['甲','乙'],phase:'serve'});
 assert.deepEqual(await join(code),ready);
 assert.deepEqual(await sync(room),{...ready,side:0});
 assert.equal((await request('join',2,code,{name:'丙'})).status,409);
 for(const op of ['sync','play','leave','again']){
  assert.equal((await request(op,2,code,{rev:1,event:{kind:'clear',at:0}})).status,403);
 }
 const stored=DB.sqlite.prepare('SELECT * FROM duel_rooms WHERE code = ?').get(code);
 for(const token of tokens)assert.ok(!JSON.stringify(stored).includes(token));
});

await test('双方可以选同一人，重连、移动、聊天和击球保留各自的角色',async()=>{
 const role={name:'Claudio',playerId:'p-0'};
 const room=await ok('create',0,undefined,role);
 assert.deepEqual(room.playerIds,['p-0',null]);
 const ready=await ok('join',1,room.code,role);
 assert.deepEqual(ready.playerIds,['p-0','p-0']);
 assert.deepEqual(ready.names,['Claudio','Claudio']);
 assert.deepEqual(await ok('join',1,room.code,{name:'另一个人',playerId:'p-1'}),ready);
 assert.deepEqual((await move(room,1,125,120)).playerIds,ready.playerIds);
 assert.deepEqual((await chat(room,0,'开球了')).playerIds,ready.playerIds);
 const served=await play(ready,'drop');
 assert.deepEqual(served.playerIds,ready.playerIds);
 assert.deepEqual(await sync(room,1),{...served,side:1});
});

await test('拒绝无效角色及重赛名字，旧房间缺少角色字段时正常读取',async()=>{
 const room=await create(),{code}=room;
 for(const playerId of ['',null,false,123,{},[],tokens[0],' a','a'.repeat(121),'p-0\n','<x>','__proto__','constructor','prototype']){
  for(const op of ['create','join','again']){
   assert.equal((await request(op,0,code,{name:'测试',playerId})).status,400);
  }
 }
 for(const name of ['  ',null,34,'甲'.repeat(41),'<文字>'])assert.equal((await request('again',0,code,{name})).status,400);
 DB.sqlite.prepare("UPDATE duel_rooms SET data = json_remove(data,'$.playerIds') WHERE code=?").run(code);
 assert.deepEqual(await sync(room),room);
 const playerId='A_'.repeat(60);
 const ready=await ok('join',1,code,{name:'乙',playerId});
 assert.deepEqual(ready.playerIds,[null,playerId]);
 assert.deepEqual((await sync(room)).playerIds,ready.playerIds);
});

await test('同时加入只占一个客席，同时击球只提交一拍，旧版本不可重放',async()=>{
 const {code}=await create();
 const results=await simultaneous([1,2].map(i=>()=>request('join',i,code,{name:'对手'+i})));
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const joined=results.find(r=>r.status===200).data;
 assert.equal(joined.side,1);
 const shot={rev:1,event:{kind:'drop',at:0,x:55,y:500}};
 const hit=()=>request('play',0,code,shot);
 const hits=await simultaneous([hit,hit]);
 assert.deepEqual(hits.map(r=>r.status).sort(),[200,409]);
 assert.equal((await hit()).status,409);
 const state=await sync(joined);
 assert.deepEqual(state,{...joined,side:0,rev:2,turn:1,phase:'rally',rally:1,last:{side:0,...shot.event}});
});

await test('回合限制、发球限制、时间和击球坐标校验，重连保留落点',async()=>{
 const room=await join((await create()).code),{code,rev}=room;
 const clear={kind:'clear',at:0};
 assert.equal((await request('play',1,code,{rev,event:clear})).status,409);
 assert.equal((await request('play',0,code,{event:clear})).status,400);
 for(const event of [null,{kind:'lob',at:0},{kind:'smash',at:0},{kind:'miss',at:0},{...clear,side:1},
   ...[1,-1,0.5,5001,'0'].map(at=>({...clear,at})),{...clear,x:55},{...clear,y:120},
   ...[[54,120],[1146,120],[55,119],[55,501],[55.2,120],[55,120.8]].map(([x,y])=>({...clear,x,y}))]){
  assert.equal((await request('play',0,code,{rev,event})).status,400);
 }
 assert.deepEqual(await sync(room,1),room);
 const serve=await play(room,'clear',0,{x:1145,y:120});
 const smash=await play(serve,'smash',5000,{x:55,y:500});
 assert.equal(smash.rally,2);
 assert.deepEqual((await sync(smash)).last,{side:1,kind:'smash',at:5000,x:55,y:500});
 const lost=await play(smash,'miss',712);
 assert.deepEqual(lost,{...smash,side:0,turn:1,rev:4,score:[0,1],phase:'serve',last:{side:0,kind:'miss',at:712},rally:0});
});

await test('击球方向、落点和球员坐标有界，旧击球格式仍可用',async()=>{
 const room=await join((await create()).code),{code,rev}=room;
 for(const [key,min,max] of [['lane',-285,285],['aim',-255,255],['px',-285,285],['pz',35,700]]){
  for(const n of [min-1,max+1,100.5,'100',null]){
   const event={kind:'clear',at:0,[key]:n};
   assert.equal((await request('play',0,code,{rev,event})).status,400);
  }
 }
 const coords={x:55,y:500,lane:285,aim:-255,px:-285,pz:35};
 const serve=await play(room,'clear',0,coords);
 assert.deepEqual((await sync(serve)).last,{side:0,kind:'clear',at:0,...coords});
 const smash=await play(serve,'smash',550,{lane:-285,aim:255,px:285,pz:700});
 assert.deepEqual(smash.last,{side:1,kind:'smash',at:550,lane:-285,aim:255,px:285,pz:700});
 assert.deepEqual((await play(smash,'miss',700)).score,[0,1]);
});

await test('击球力度接受 0 至 100 的整数，双方同步保留原值，旧客户端可省略',async()=>{
 const room=await join((await create()).code),{code,rev}=room;
 for(const power of [-1,101,49.5,'70',null,false]){
  assert.equal((await request('play',0,code,{rev,event:{kind:'clear',at:0,power}})).status,400);
 }
 assert.deepEqual(await sync(room,1),room);
 let state=room;
 for(const [kind,at,power] of [['drop',0,0],['clear',740,100],['smash',920,43]]){
  const side=state.turn;
  state=await play(state,kind,at,{power});
  assert.deepEqual(state.last,{side,kind,at,power});
  assert.deepEqual((await sync(state,1-side)).last,state.last);
 }
 const legacy=await play(state,'clear',640);
 assert.ok(!Object.hasOwn(legacy.last,'power'));
 assert.deepEqual((await sync(legacy)).last,legacy.last);
});

await test('双人同时移动和聊天不改变击球版本，聊天与击球互不覆盖',async()=>{
 const room=await join((await create()).code);
 const results=await Promise.all([
  move(room,0,-285,35),move(room,1,285,700),chat(room,0,'你好'),chat(room,1,'好球！')
 ]);
 for(const state of results)assert.equal(state.rev,room.rev);
 const ready=await sync(room);
 assert.equal(ready.chat.length,2);
 assert.deepEqual(ready.chat.map(m=>[m.side,m.text]).sort(),[[0,'你好'],[1,'好球！']]);
 assert.deepEqual(ready.positions.map(({x,z})=>[x,z]),[[-285,35],[285,700]]);
 for(const record of [...ready.chat,...ready.positions])assert.ok(Number.isSafeInteger(record.ts)&&record.ts>0);
 await Promise.all([play(room,'drop'),move(room,1,110,220),chat(room,0,'轮到你了')]);
 const latest=await sync(room);
 assert.equal(latest.rev,room.rev+1);
 assert.deepEqual(latest.last,{side:0,kind:'drop',at:0});
 assert.deepEqual(latest.chat.slice(0,2),ready.chat);
 assert.equal(latest.chat[2].text,'轮到你了');
 assert.deepEqual(latest.positions[0],ready.positions[0]);
 assert.equal(latest.positions[1].x,110);
 assert.ok(latest.positions[1].ts>ready.positions[1].ts);
 assert.deepEqual(await join(room.code),{...latest,side:1});
 const next=await play(latest,'smash',600);
 assert.deepEqual(next.chat,latest.chat);
 assert.deepEqual(next.positions,latest.positions);
});

await test('消息按房间和 UUID 去重，截取最后 20 条，过期后删除关联编号',async()=>{
 const room=await join((await create()).code),id=crypto.randomUUID();
 const sendOnce=()=>chat(room,1,'第一次',id);
 const [a,b]=await Promise.all([sendOnce(),sendOnce()]);
 assert.deepEqual(a,b);
 assert.equal(a.chat.length,1);
 assert.equal(a.chat[0].id,id);
 assert.deepEqual(await chat(room,1,'重试',id.toUpperCase()),a);
 const other=await create();
 assert.equal((await chat(other,0,'另一房间',id)).chat[0].text,'另一房间');
 for(let i=1;i<=21;i++)await chat(room,i%2,'消息'+i);
 const state=await sendOnce();
 assert.deepEqual(state.chat.map(m=>m.text),Array.from({length:20},(_,i)=>'消息'+(i+2)));
 assert.ok(state.chat.every((m,i)=>!i||m.ts>state.chat[i-1].ts));
 assert.equal(state.rev,room.rev);
 const count=code=>DB.sqlite.prepare('SELECT COUNT(*) AS n FROM duel_message_ids WHERE code=?').get(code).n;
 assert.equal(count(room.code),22);
 DB.sqlite.prepare('UPDATE duel_rooms SET expires_at = 0 WHERE code = ?').run(room.code);
 await create();
 assert.equal(count(room.code),0);
 assert.equal(count(other.code),1);
});

await test('拒绝无效消息、越界移动和第三方操作，关闭后不再写入',async()=>{
 const room=await join((await create()).code),{code}=room;
 const message={text:'你好',id:crypto.randomUUID()};
 for(const text of ['','   ','含有\n换行','甲'.repeat(101),null,{},'<b>']){
  assert.equal((await request('chat',1,code,{...message,text})).status,400);
 }
 for(const id of ['','bad-id',null,tokens[0]])assert.equal((await request('chat',0,code,{...message,id})).status,400);
 for(const pos of [null,{}, {x:1},{z:35},{x:0,z:100,side:0},
   ...[[-286,35],[286,35],[0,34],[0,701],[0.2,35],[0,35.6],['5',100]].map(([x,z])=>({x,z}))]){
  assert.equal((await request('sync',1,code,{pos})).status,400);
 }
 assert.equal((await request('chat',2,code,message)).status,403);
 assert.equal((await request('sync',2,code,{pos:{x:1,z:35}})).status,403);
 assert.deepEqual(await sync(room,1),room);
 const saved=await chat(room,0,'🏸'.repeat(100),message.id);
 assert.equal(saved.chat[0].text,'🏸'.repeat(100));
 const closed=await ok('leave',0,code);
 assert.equal((await request('chat',1,code,message)).status,409);
 assert.deepEqual(await move(room,0,120,350),closed);
});

async function point(room,winner){
 let next=await play(room,'clear');
 if(next.turn===winner)next=await play(next,'drop',450);
 return play(next,'miss',720);
}
let final;
await test('完整三局，7 分、6 平后领先 2 分、11 平后封顶，胜方发下一局',async()=>{
 let r=await join((await create()).code);
 for(let i=0;i<7;i++)r=await point(r,0);
 assert.deepEqual([r.round,r.turn,r.games,r.score,r.phase],[2,0,[1,0],[0,0],'serve']);
 assert.deepEqual(r.last,{side:1,kind:'miss',at:720});
 for(let i=0;i<6;i++)r=await point(await point(r,0),1);
 r=await point(r,1);
 assert.deepEqual(r.score,[6,7]);
 r=await point(r,1);
 assert.deepEqual([r.round,r.turn,r.games,r.score,r.phase],[3,1,[1,1],[0,0],'serve']);
 for(let i=0;i<11;i++)r=await point(await point(r,0),1);
 assert.deepEqual(r.score,[11,11]);
 final=await point(r,1);
 assert.deepEqual([final.round,final.turn,final.games,final.score,final.phase],[3,1,[1,2],[11,12],'over']);
 assert.equal((await request('play',1,r.code,{rev:final.rev,event:{kind:'clear',at:0}})).status,409);
});

await test('再战需双方确认，重复操作无效，并发确认可合并',async()=>{
 const {code}=final;
 final=await chat(final,0,'再来一场！');
 const vote=await ok('again',0,code);
 assert.deepEqual(vote,{...final,side:0,again:[true,false],rev:final.rev+1});
 assert.deepEqual(await ok('again',0,code),vote);
 let r=await ok('again',1,code);
 assert.deepEqual(r,{code,side:1,rev:final.rev+2,names:final.names,playerIds:final.playerIds,phase:'serve',turn:0,score:[0,0],games:[0,0],round:1,rally:0,last:null,again:[false,false],chat:final.chat,positions:[null,null]});
 for(let i=0;i<14;i++)r=await point(r,0);
 assert.deepEqual([r.round,r.games,r.phase],[2,[2,0],'over']);
 await simultaneous([0,1].map(side=>()=>ok('again',side,code)));
 const reset=await sync(r);
 assert.equal(reset.rev,r.rev+2);
 assert.equal(reset.phase,'serve');
 assert.equal(reset.round,1);
});

await test('两人确认前保留上一场角色，确认后应用各自选择，兼容旧客户端和并发再战',async()=>{
 const old={name:'甲',playerId:crypto.randomUUID()};
 const {code}=await ok('create',0,undefined,old);
 let r=await ok('join',1,code,{name:'乙',playerId:'p-1'});
 for(let i=0;i<14;i++)r=await point(r,0);
 const vote=await ok('again',1,code,{name:'丙',playerId:'p-2'});
 assert.deepEqual(vote,{...r,side:1,rev:r.rev+1,again:[false,true]});
 assert.deepEqual(await ok('again',1,code,{name:'丁',playerId:'p-3'}),vote);
 assert.deepEqual(await sync(r),{...vote,side:0});
 const message=await chat(r,0,'准备好了');
 assert.deepEqual(message.names,r.names);
 assert.deepEqual(message.playerIds,r.playerIds);
 r=await ok('again',0,code);
 assert.deepEqual(r.names,['甲','丙']);
 assert.deepEqual(r.playerIds,[old.playerId,'p-2']);
 assert.deepEqual(r.chat,message.chat);
 assert.deepEqual(await sync(r,1),{...r,side:1});
 for(let i=0;i<14;i++)r=await point(r,0);
 const picks=[{name:'甲换人',playerId:'p-4'},{name:'乙换人',playerId:'p-5'}];
 await simultaneous(picks.map((pick,side)=>()=>ok('again',side,code,pick)));
 const reset=await sync(r);
 assert.equal(reset.rev,r.rev+2);
 assert.deepEqual(reset.names,picks.map(p=>p.name));
 assert.deepEqual(reset.playerIds,picks.map(p=>p.playerId));
 assert.deepEqual(reset.chat,message.chat);
 assert.deepEqual(reset.again,[false,false]);
 assert.equal(reset.phase,'serve');
});

await test('离场关闭，轮询只读，过期房间拒绝访问且新建时清理，赛事数据独立',async()=>{
 const r=await join((await create()).code);
 const closed=await ok('leave',1,r.code);
 assert.equal(closed.phase,'closed');
 assert.deepEqual(await sync(r),{...closed,side:0});
 assert.equal((await request('join',2,r.code,{name:'丙'})).status,409);
 assert.equal((await request('play',0,r.code,{rev:closed.rev,event:{kind:'clear',at:0}})).status,409);
 const fresh=await create();
 const expiry=()=>DB.sqlite.prepare('SELECT expires_at FROM duel_rooms WHERE code = ?').get(fresh.code)?.expires_at;
 assert.ok(Math.abs(expiry()-Date.now()-3_600_000)<5_000);
 const next=Date.now()+60_000;
 DB.sqlite.prepare('UPDATE duel_rooms SET expires_at = ? WHERE code = ?').run(next,fresh.code);
 await sync(fresh);
 assert.equal(expiry(),next);
 DB.sqlite.prepare('UPDATE duel_rooms SET expires_at = 0 WHERE code = ?').run(fresh.code);
 assert.equal((await request('sync',0,fresh.code)).status,404);
 await create();
 assert.equal(expiry(),undefined);
 assert.deepEqual(await sync(r,1),closed);
 for(const table of ['tournament_state','tournament_history']){
  assert.equal(DB.sqlite.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,0);
 }
});
DB.sqlite.close();
console.log('Verified '+checks+' duel room groups.');
