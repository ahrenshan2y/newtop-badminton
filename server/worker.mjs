import {initialState,validateImport,validGame} from '../web/engine.mjs';
const MAX_BYTES=1500000;
const encoder=new TextEncoder();
function reply(data,status=200,extra={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra}});}
function cors(req,env){const origin=req.headers.get('Origin');const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim());if(origin&&(allowed.includes(origin)||origin===new URL(req.url).origin))return {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization,If-None-Match','Access-Control-Expose-Headers':'ETag','Access-Control-Max-Age':'600','Vary':'Origin'};return {};}
async function loadState(env){let row=await env.DB.prepare('SELECT revision, data, updated_at, changed_by FROM tournament_state WHERE id = ?').bind('main').first();if(!row){await env.DB.prepare('INSERT OR IGNORE INTO tournament_state (id, revision, data, updated_at, changed_by) VALUES (?, ?, ?, ?, ?)').bind('main',0,JSON.stringify(initialState()),new Date().toISOString(),'赛事初始化').run();row=await env.DB.prepare('SELECT revision, data, updated_at, changed_by FROM tournament_state WHERE id = ?').bind('main').first();}return row;}
const DUEL_TTL=60*60*1000, DUEL_MAX_BYTES=2048;
const duelError=(error,status=400)=>reply({error},status);
const duelConflict=()=>duelError('房间已更新，请同步最新进度。',409);
const duelState=(names)=>({
 names,phase:names[1]?'serve':'waiting',turn:0,score:[0,0],games:[0,0],
 rally:0,last:null,again:[false,false],round:1
});

// Bound chunked requests as well as requests carrying a Content-Length.
async function duelPayload(req){
 if(!req.body)return duelError('请提交房间信息。');
 const tooLarge=()=>duelError('房间请求过大。',413);
 if(Number(req.headers.get('Content-Length'))>DUEL_MAX_BYTES)return tooLarge();
 const reader=req.body.getReader(),bytes=new Uint8Array(DUEL_MAX_BYTES);
 let length=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  if(length+value.length>bytes.length){await reader.cancel();return tooLarge();}
  bytes.set(value,length);
  length+=value.length;
 }
 try{
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
  if(data&&typeof data==='object'&&!Array.isArray(data))return data;
 }catch{}
 return duelError('房间请求格式无效。');
}

async function createDuel(DB,name,host){
 const game=duelState([name,'']),now=Date.now();
 for(let attempt=0;attempt<5;attempt++){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n&31]).join('');
  const [,insert]=await DB.batch([
   DB.prepare('DELETE FROM duel_rooms WHERE expires_at <= ?').bind(now),
   DB.prepare('INSERT OR IGNORE INTO duel_rooms (code, host_hash, data, expires_at) VALUES (?, ?, ?, ?) RETURNING revision')
     .bind(code,host,JSON.stringify(game),now+DUEL_TTL)
  ]);
  if(insert.results.length)return reply({code,side:0,rev:0,...game});
 }
 return duelError('暂时无法分配房间号，请重试。',503);
}

function validDuelEvent(event){
 if(!event||!['clear','drop','smash','miss'].includes(event.kind))return false;
 if(!Number.isInteger(event.at)||event.at<0||event.at>5000)return false;
 if(Object.keys(event).some(key=>!['kind','at','x','y'].includes(key)))return false;
 const {x,y}=event;
 return x===undefined&&y===undefined||
  Number.isInteger(x)&&x>=55&&x<=1145&&Number.isInteger(y)&&y>=120&&y<=500;
}

function playDuel(game,side,event){
 if(game.turn!==side||!['serve','rally'].includes(game.phase))return duelConflict();
 if(game.phase==='serve'&&(event.at!==0||!['clear','drop'].includes(event.kind))){
  return duelError('发球只能选择高远球或吊球，发球时间为 0。');
 }
 game.last={side,...event};
 game.turn=1-side;
 if(event.kind!=='miss'){
  game.phase='rally';
  game.rally++;
  return;
 }
 game.phase='serve';
 game.rally=0;
 game.score[game.turn]++;
 if(!validGame(...game.score))return;
 if(++game.games[game.turn]===2){
  game.phase='over';
 }else{
  game.score=[0,0];
  game.round++;
 }
}

async function duelApi(req,DB){
 if(req.method!=='POST')return duelError('请使用 POST 请求。',405);
 if(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json'){
  return duelError('请提交 JSON 数据。',415);
 }
 const input=await duelPayload(req);
 if(input instanceof Response)return input;
 const {op,token,rev,event}=input;
 if(!['create','join','sync','play','leave','again'].includes(op))return duelError('未知对战操作。');
 if(typeof token!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)){
  return duelError('对战身份无效。');
 }
 const code=typeof input.code==='string'?input.code.trim().toUpperCase():'';
 if(op!=='create'&&!/^[A-Z0-9]{6}$/.test(code))return duelError('请输入 6 位房间号。');
 const name=typeof input.name==='string'?input.name.trim():'';
 if((op==='create'||op==='join')&&(!name||[...name].length>40||/[<>\x00-\x1f\x7f]/.test(name))){
  return duelError('请输入 1 至 40 个字符的选手名。');
 }
 if(op==='play'&&(!Number.isSafeInteger(rev)||rev<0||!validDuelEvent(event)))return duelError('击球参数无效。');
 const digest=await crypto.subtle.digest('SHA-256',encoder.encode(token.toLowerCase()));
 const key=btoa(String.fromCharCode(...new Uint8Array(digest)));
 if(op==='create')return createDuel(DB,name,key);

 // Retry independent actions (e.g. simultaneous rematch votes), never replay a shot.
 for(let attempt=0;attempt<3;attempt++){
  const row=await DB.prepare('SELECT revision, host_hash, guest_hash, data FROM duel_rooms WHERE code = ? AND expires_at > ?')
   .bind(code,Date.now()).first();
  if(!row)return duelError('房间不存在或已过期。',404);
  const game=JSON.parse(row.data);
  let guest=row.guest_hash,side=key===row.host_hash?0:key===guest?1:-1;
  const snapshot=revision=>reply({code,side,rev:revision,...game});
  if(op==='join'){
   if(side!==-1)return snapshot(row.revision);
   if(game.phase!=='waiting'||guest)return duelError('房间已满或已关闭。',409);
   guest=key;
   side=1;
   game.names[1]=name;
   game.phase='serve';
  }else{
   if(side===-1)return duelError('你不是该房间的选手。',403);
   if(op==='sync'||(op==='leave'&&game.phase==='closed'))return snapshot(row.revision);
   if(op==='leave'){
    game.phase='closed';
   }else if(op==='again'){
    if(game.phase!=='over')return duelConflict();
    if(game.again[side])return snapshot(row.revision);
    game.again[side]=true;
    if(game.again[1-side])Object.assign(game,duelState(game.names));
   }else{
    if(rev!==row.revision)return duelConflict();
    const error=playDuel(game,side,event);
    if(error)return error;
   }
  }
  const now=Date.now();
  const saved=await DB.prepare('UPDATE duel_rooms SET revision = revision + 1, data = ?, guest_hash = ?, expires_at = ? WHERE code = ? AND revision = ? AND host_hash = ? AND expires_at > ? RETURNING revision')
   .bind(JSON.stringify(game),guest,now+DUEL_TTL,code,row.revision,row.host_hash,now).first();
  if(saved)return snapshot(saved.revision);
  if(op==='play')return duelConflict();
 }
 return duelConflict();
}

async function api(req,env){const path=new URL(req.url).pathname;if(!env.DB)return reply({error:'共享数据库尚未连接，请联系赛事管理员。'},503);
 if(path==='/api/duel')return duelApi(req,env.DB);
 if(path==='/api/health')return reply({ok:true,service:'NEWTOP',storage:'D1',editing:'public'});
 if(path==='/api/state'&&req.method==='GET'){
  const row=await loadState(env),etag='"'+row.revision+'"';if(req.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers:{ETag:etag,'Cache-Control':'no-store'}});
  return reply({revision:row.revision,state:validateImport(JSON.parse(row.data)),updatedAt:row.updated_at,updatedBy:row.changed_by},200,{ETag:etag});
 }
 if(path==='/api/state'&&req.method==='PUT'){
  const editor={name:'访客'};
  if(Number(req.headers.get('Content-Length')||0)>MAX_BYTES)return reply({error:'赛事数据过大，请压缩头像或导出备份。'},413);
  const raw=await req.text();if(encoder.encode(raw).length>MAX_BYTES)return reply({error:'赛事数据超过 1.5 MB，请减少头像大小。'},413);let payload;
  let clientSchema;try{payload=JSON.parse(raw);clientSchema=payload.state?.schemaVersion||1;if(!Number.isSafeInteger(payload.revision)||payload.revision<0)throw Error('数据版本无效。');validateImport(payload.state);}catch(e){return reply({error:e.message||'赛事数据无效。'},400);}
  const old=await loadState(env);if(old.revision!==payload.revision)return reply({error:'另一位编辑已更新赛事，请加载最新数据后重试。',revision:old.revision,state:JSON.parse(old.data),updatedBy:old.changed_by},409);
  if(clientSchema<4&&JSON.parse(old.data).challenges?.length)return reply({error:'网站已加入个人挑战赛，请刷新页面后再编辑，避免覆盖新的挑战赛记录。',revision:old.revision,state:validateImport(JSON.parse(old.data)),updatedBy:old.changed_by},409);
  if(clientSchema<5&&JSON.parse(old.data).seasons.some(s=>(s.extras||[]).some(m=>m.slots?.some(slot=>slot?.type==='loser'))))return reply({error:'赛程已加入三四名决赛，请刷新页面后再编辑。',revision:old.revision,state:validateImport(JSON.parse(old.data)),updatedBy:old.changed_by},409);
  if(clientSchema<6)return reply({error:'计分规则与规则文字区已更新，请刷新页面后再编辑。',revision:old.revision,state:validateImport(JSON.parse(old.data)),updatedBy:old.changed_by},409);
  const now=new Date().toISOString();const next=await env.DB.prepare('UPDATE tournament_state SET revision = revision + 1, data = ?, updated_at = ?, changed_by = ? WHERE id = ? AND revision = ? RETURNING revision').bind(JSON.stringify(payload.state),now,editor.name,'main',payload.revision).first();
  if(!next){const latest=await loadState(env);return reply({error:'检测到同时编辑，请加载最新数据后重试。',revision:latest.revision,state:JSON.parse(latest.data),updatedBy:latest.changed_by},409);}
  await env.DB.prepare('INSERT OR IGNORE INTO tournament_history (revision, data, created_at, changed_by) VALUES (?, ?, ?, ?)').bind(old.revision,old.data,old.updated_at,old.changed_by).run();
  await env.DB.prepare('DELETE FROM tournament_history WHERE revision < ?').bind(next.revision-30).run();
  return reply({revision:next.revision,updatedAt:now,updatedBy:editor.name});
 }
 return reply({error:'接口不存在。'},404);
}
export default {async fetch(req,env){const url=new URL(req.url);if(url.pathname.startsWith('/api/')){const headers=cors(req,env);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});try{const res=await api(req,env);for(const [k,v]of Object.entries(headers))res.headers.set(k,v);return res;}catch(e){console.error('NEWTOP API failure',e.message);return reply({error:'服务暂时不可用，请稍后重试；未成功的修改可导出恢复。'},500,headers);}}
 const path=url.pathname==='/'?'/index.html':url.pathname;const asset=EMBEDDED_ASSETS[path];if(!asset)return new Response('Not found',{status:404});return new Response(asset.base64?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':path.endsWith('.html')||path.endsWith('.mjs')?'no-cache':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
}};
