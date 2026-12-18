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
  assert.deepEqual(Object.keys(data).sort(),['again','code','games','last','names','phase','rally','rev','round','score','side','turn']);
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
 assert.deepEqual(room,{code,rev:0,side:0,names:['甲',''],phase:'waiting',turn:0,score:[0,0],games:[0,0],rally:0,last:null,again:[false,false],round:1});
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
 const vote=await ok('again',0,code);
 assert.deepEqual(vote,{...final,side:0,again:[true,false],rev:final.rev+1});
 assert.deepEqual(await ok('again',0,code),vote);
 let r=await ok('again',1,code);
 assert.deepEqual(r,{code,side:1,rev:final.rev+2,names:final.names,phase:'serve',turn:0,score:[0,0],games:[0,0],round:1,rally:0,last:null,again:[false,false]});
 for(let i=0;i<14;i++)r=await point(r,0);
 assert.deepEqual([r.round,r.games,r.phase],[2,[2,0],'over']);
 await simultaneous([0,1].map(side=>()=>ok('again',side,code)));
 const reset=await sync(r);
 assert.equal(reset.rev,r.rev+2);
 assert.equal(reset.phase,'serve');
 assert.equal(reset.round,1);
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
