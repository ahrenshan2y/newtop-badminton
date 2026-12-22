import {initialState,validateImport,validGame} from '../web/engine.mjs';
import * as chessEngine from '../web/chess-engine.mjs';
import * as poolEngine from '../web/pool-engine.mjs';
import * as fightEngine from '../web/fight-engine.mjs';
const MAX_BYTES=1500000;
const encoder=new TextEncoder();
function reply(data,status=200,extra={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra}});}
function cors(req,env){const origin=req.headers.get('Origin');const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim());if(origin&&(allowed.includes(origin)||origin===new URL(req.url).origin))return {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization,If-None-Match','Access-Control-Expose-Headers':'ETag','Access-Control-Max-Age':'600','Vary':'Origin'};return {};}
async function loadState(env){let row=await env.DB.prepare('SELECT revision, data, updated_at, changed_by FROM tournament_state WHERE id = ?').bind('main').first();if(!row){await env.DB.prepare('INSERT OR IGNORE INTO tournament_state (id, revision, data, updated_at, changed_by) VALUES (?, ?, ?, ?, ?)').bind('main',0,JSON.stringify(initialState()),new Date().toISOString(),'赛事初始化').run();row=await env.DB.prepare('SELECT revision, data, updated_at, changed_by FROM tournament_state WHERE id = ?').bind('main').first();}return row;}
const DUEL_TTL=60*60*1000, DUEL_MAX_BYTES=2048;
const duelError=(error,status=400)=>reply({error},status);
const duelConflict=()=>duelError('房间已更新，请同步最新进度。',409);
const duelState=(names,playerIds)=>({
 names,playerIds,phase:names[1]?'serve':'waiting',turn:0,score:[0,0],games:[0,0],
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

// Games share room codes and seat authentication, never match state.
const tableEngine=kind=>kind==='chess'?chessEngine:poolEngine;
const fixedFighters=ids=>fightEngine.initial(ids.map(fightEngine.fighterIndex));
const tableState=(kind,names,playerIds,arena="roof")=>({
 kind,names,phase:names[1]?'playing':'waiting',action:null,again:[false,false],
 state:kind==='fight'?fixedFighters(playerIds):tableEngine(kind).initial(),
 ...(kind==='fight'?{arena,playerIds,inputs:[0,0],taps:[0,0]}:{}),
 ...(kind==='chess'?{playerIds,restartBy:null,undoBy:null,undoDepth:0}:{})
});
async function createDuel(DB,name,host,playerId,kind,arena){
 const names=[name,''],playerIds=[playerId??null,null];
 const game=kind?tableState(kind,names,playerIds,arena):duelState(names,playerIds),now=Date.now();
 for(let attempt=0;attempt<5;attempt++){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n&31]).join('');
  const [,insert]=await DB.batch([
   DB.prepare('DELETE FROM duel_rooms WHERE expires_at <= ?').bind(now),
   DB.prepare('INSERT OR IGNORE INTO duel_rooms (code, host_hash, data, expires_at) VALUES (?, ?, ?, ?) RETURNING revision')
     .bind(code,host,JSON.stringify(game),now+DUEL_TTL)
  ]);
  if(insert.results.length)return reply({code,side:0,rev:0,...game,chat:[],...(kind?{}:{positions:[null,null]})});
 }
 return duelError('暂时无法分配房间号，请重试。',503);
}

const duelUUID=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
// Same format as player ids in validateImport. Characters are cosmetic, not credentials.
const duelPlayerId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(value)&&
 !['__proto__','constructor','prototype'].includes(value);
const duelInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const duelFields={at:[0,5000],x:[55,1145],y:[120,500],lane:[-285,285],aim:[-255,255],px:[-285,285],pz:[35,700],power:[0,100]};
function validDuelEvent(event){
 if(!event||!['clear','drop','smash','miss'].includes(event.kind))return false;
 if(event.at===undefined||(event.x===undefined)!==(event.y===undefined))return false;
 return Object.keys(event).every(k=>k==='kind'||(Object.hasOwn(duelFields,k)&&duelInt(event[k],...duelFields[k])));
}

// Keep movement and messages outside the versioned match data. Each write
// operates on the current column in SQLite, independent of in-flight shots.
// Strictly increasing timestamps let clients ignore delayed poll responses.
async function duelRoom(DB,code,key,op,pos,id,text,kind){
 const now=Date.now();
 const read=DB.prepare('SELECT revision, host_hash, guest_hash, data, chat, positions FROM duel_rooms WHERE code = ? AND expires_at > ?')
   .bind(code,now);
 // Position and chat writes precede the snapshot check. Match the game here
 // too. Existing badminton rooms lack a kind, which SQLite reads as NULL.
 const writable="WHERE code = ? AND expires_at > ? AND (host_hash = ? OR guest_hash = ?) "+
  "AND json_extract(data, '$.kind') IS ? AND json_extract(data, '$.phase') <> 'closed'";
 const guard=[code,now,key,key,kind];
 if(op==='sync'&&pos){
  const updated=await DB.prepare("UPDATE duel_rooms SET positions = json_set(positions, CASE WHEN host_hash = ? THEN '$[0]' ELSE '$[1]' END, "+
   "json_object('x', ?, 'z', ?, 'ts', max(?, coalesce(json_extract(positions, CASE WHEN host_hash = ? THEN '$[0].ts' ELSE '$[1].ts' END), 0)+1))), "+
   'expires_at = ? '+writable+' RETURNING revision, host_hash, guest_hash, data, chat, positions')
   .bind(key,pos.x,pos.z,now,key,now+DUEL_TTL,...guard).first();
  if(updated)return updated;
 }
 if(op==='chat'){
  // The batch atomically appends, records the id, and returns a snapshot. Keep
  // only ids for older messages so late retries cannot resurrect discarded text.
  const append=DB.prepare("UPDATE duel_rooms SET chat = json_insert("+
   "CASE WHEN json_array_length(chat) >= 20 THEN json_remove(chat, '$[0]') ELSE chat END, '$[#]', "+
   "json_object('id', ?, 'side', CASE WHEN host_hash = ? THEN 0 ELSE 1 END, 'text', ?, 'ts', "+
   "max(?, coalesce(json_extract(chat, '$[#-1].ts'), 0)+1))), expires_at = ? "+
   writable+' AND NOT EXISTS (SELECT 1 FROM duel_message_ids WHERE code = ? AND id = ?)')
   .bind(id,key,text,now,now+DUEL_TTL,...guard,code,id);
  const remember=DB.prepare('INSERT OR IGNORE INTO duel_message_ids (code, id) SELECT code, ? FROM duel_rooms '+writable)
   .bind(id,...guard);
  const [,,result]=await DB.batch([append,remember,read]);
  return result.results[0];
 }
 return read.first();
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

function validTableAction(kind,action){
 if(kind==='fight'||!action||typeof action!=='object'||Array.isArray(action))return false;
 if(kind==='chess')return Object.keys(action).length===2&&duelInt(action.from,0,89)&&duelInt(action.to,0,89);
 // Older shots omit the contact point. New shots must specify both coordinates
 // on the unit disc, independently of any ball-in-hand table coordinates.
 const {spinX,spinY}=action;
 return Number.isFinite(action.angle)&&Number.isFinite(action.power)&&
  (action.x===undefined)===(action.y===undefined)&&
  (spinX===undefined)===(spinY===undefined)&&
  Object.keys(action).every(k=>['angle','power','x','y','spinX','spinY'].includes(k)&&Number.isFinite(action[k]))&&
  (spinX===undefined||spinX*spinX+spinY*spinY<=1);
}

// Resolve the profile once when occupying a seat. Never copy player images or
// fetch the full tournament record on the high-frequency input path.
async function fighterName(DB,playerId,name,waiting){
 const row=await loadState({DB});
 const players=JSON.parse(row.data).players;
 const registeredName=id=>players.find(p=>p.id===id&&p.confirmed)?.name.trim();
 if(waiting&&registeredName(waiting.playerIds[0])!==waiting.names[0]){
  return duelError('房主的选手档案已变更，请房主重新建房。',409);
 }
 const registered=registeredName(playerId);
 if(!registered)return duelError('选手档案未确认，请刷新后重新选择。');
 if(registered!==name)return duelError('姓名与选手档案不一致，请刷新后重新选择。');
 return registered;
}

// Only server time advances the fight. Store time in sixtieths of a
// millisecond so a 60 Hz simulation carries fractions across requests.
const fightClock=previous=>({at:Date.now()*60,expires:[0,0],seq:previous?.seq||[-1,-1]});
function validControls({mask,taps,seq}){
 if(mask===undefined&&taps===undefined&&seq===undefined)return true;
 const validFightBits=n=>duelInt(n,0,20479)&&!(n&12288);
 return validFightBits(mask)&&(taps===undefined||validFightBits(taps))&&Number.isSafeInteger(seq)&&seq>=0;
}
function clearFightControls(game){
 game.inputs=[0,0];game.taps=[0,0];game.state.hitstop=0;game.state.cutin=null;
 for(const p of game.state.players){
  p.form=p.keys=p.queued=p.buffered=0;
  p.guard=p.crouch=false;
  p.phaseCd=0;p.variant='';p.ultimateReady=false;p.superArmor=false;
 }
}
function advanceFight(game,time,side,{op,mask,taps=0,seq}){
 const {state,inputs}=game,now=Date.now()*60;
 const before=state.tick;
 // Bound work after a suspended tab, and release a disconnected player's
 // held keys after half a second even if only their opponent is polling.
 time.at=Math.max(time.at,now-60000);
 while(time.at+1000<=now&&state.phase!=='over'){
  const keys=[0,0];
  for(let i=0;i<2;i++){
   if(time.at>=time.expires[i])inputs[i]=game.taps[i]=0;
   keys[i]=inputs[i]|game.taps[i];
   state.players[i].keys&=~game.taps[i];
   game.taps[i]=0;
  }
  fightEngine.step(state,keys);
  time.at+=1000;
 }
 if(op==='resign'&&state.phase!=='over'){
  state.phase='over';state.wait=0;state.winner=state.roundWinner=1-side;
  state.wins[1-side]=2;state.message=game.names[side]+' 认输';
  state.players.forEach((p,i)=>{p.action=i===side?'ko':'win';if(p.grip||p.caught){p.grip=p.caught=p.y=0}p.age=p.freeze=p.burn=p.form=0;p.skill=-1});
 }
 if(state.phase==='over'){
  game.phase='over';clearFightControls(game);
  return true;
 }
 // Process the elapsed interval using *previous* keys. Keep edges until a
 // full tick actually runs, even if a key goes down and up in the same tick.
 if(mask!==undefined&&seq>time.seq[side]){
  time.seq[side]=seq;
  time.expires[side]=now+30000;
  game.taps[side]|=taps|(mask&~inputs[side]);
  inputs[side]=mask;
  return true;
 }
 return state.tick!==before;
}

// Keep private checkpoints rather than copying the whole move list and
// repetition history for every ply. Replaying a block costs at most 31 moves.
function recordChessMove(log,state,action){
 if(!log.length||log.at(-1).moves.length===32){
  if(log.length===4)log.shift();
  log.push({state,moves:[]});
 }
 log.at(-1).moves.push(action);
}
function undoDepth(log){
 return Math.min(2,log.reduce((n,block)=>n+block.moves.length,0));
}
function rewindChess(log,count){
 let block;
 while(count--){
  block=log.at(-1);
  block.moves.pop();
  if(!block.moves.length)log.pop();
 }
 return block.moves.reduce(chessEngine.play,block.state);
}

function playTable(game,side,op,action){
 if(game.phase!=='playing')return duelConflict();
 if(op==='resign'){
  game.state={...game.state,winner:1-side,message:game.names[side]+' 认输'};
  game.action=null;
 }else{
  if(game.state.turn!==side)return duelConflict();
  // Only an action travels from the caller. The server adjudicates legal moves,
  // pockets, fouls, retained turns and victories with the shared game engines.
  try{game.state=tableEngine(game.kind).play(game.state,action);}
  catch{return duelError(game.kind==='chess'?'这一步不能走，请重新选子。':'出杆无效，请重新瞄准。');}
  game.action=action;
 }
 if(game.kind==='chess')game.restartBy=game.undoBy=null;
 if(game.state.winner!==null)game.phase='over';
}

async function duelApi(req,DB,table=false){
 if(req.method!=='POST')return duelError('请使用 POST 请求。',405);
 if(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json'){
  return duelError('请提交 JSON 数据。',415);
 }
 const input=await duelPayload(req);
 if(input instanceof Response)return input;
 const {op,token,rev,event,pos,playerId,action,decision}=input;
 const kind=table?input.kind:null;
 if(table&&!['chess','pool','fight'].includes(kind))return duelError('请选择有效的游戏。');
 if(kind==='fight'&&op==='sync'&&!validControls(input))return duelError('格斗操作无效。');
 if(kind==='fight'){
  if(input.arena!==undefined&&(op!=='create'||!['roof','forest','beach'].includes(input.arena)))return duelError('请由房主在创建房间时选择场地。');
  if(input.style!==undefined||input.styles!==undefined)return duelError('每位选手的角色和技能固定，请刷新后重新选人。');
  if(op==='create'||op==='join'){
   if(fightEngine.fighterIndex(playerId)<0)return duelError('请选择一位可参战的选手。');
  }else if(playerId!==undefined||input.name!==undefined)return duelError('对局中无法更换选手，请重新建房。');
 }
 const proposal=op==='restart'||op==='undo';
 if(proposal){
  if(kind!=='chess'||!['offer','accept','cancel','decline'].includes(decision)||!Number.isSafeInteger(rev)||rev<0){
   return duelError(op==='undo'?'象棋悔棋请求无效，请刷新对局。':'象棋重开请求无效，请刷新对局。');
  }
 }else if(!['create','join','sync','play','leave','again','chat'].includes(op)&&!(table&&op==='resign'))return duelError('未知对战操作。');
 if(!duelUUID(token))return duelError('对战身份无效。');
 const code=typeof input.code==='string'?input.code.trim().toUpperCase():'';
 if(op!=='create'&&!/^[A-Z0-9]{6}$/.test(code))return duelError('请输入 6 位房间号。');
 const name=typeof input.name==='string'?input.name.trim():'';
 if(op==='create'||op==='join'||op==='again'){
  const maxName=kind==='fight'?60:40;
  if((op!=='again'||input.name!==undefined)&&(!name||[...name].length>maxName||/[<>\x00-\x1f\x7f]/.test(name))){
   return duelError('请输入 1 至 '+maxName+' 个字符的选手名。');
  }
  if((table&&name.toLowerCase()===token.toLowerCase())||playerId!==undefined&&(!duelPlayerId(playerId)||playerId.toLowerCase()===token.toLowerCase())){
   return duelError('选手编号无效。');
  }
 }
 if(op==='play'&&(!Number.isSafeInteger(rev)||rev<0||!(table?validTableAction(kind,action):validDuelEvent(event)))){
  return duelError(table?'对局操作无效。':'击球参数无效。');
 }
 if(op==='resign'&&rev!==undefined&&(!Number.isSafeInteger(rev)||rev<0))return duelError('对局版本无效。');
 if(table&&pos!==undefined)return duelError('此游戏没有位置同步。');
 if(op==='sync'&&pos!==undefined&&(!pos||!duelInt(pos.x,-285,285)||!duelInt(pos.z,35,700)||
   Object.keys(pos).some(k=>k!=='x'&&k!=='z')))return duelError('选手位置无效。');
 const id=duelUUID(input.id)?input.id.toLowerCase():'';
 const text=typeof input.text==='string'?input.text.trim():'';
 if(op==='chat'){
  if(!id||id===token.toLowerCase())return duelError('消息编号无效。');
  if(!text||[...text].length>100||/[<>\x00-\x1f\x7f]/.test(text))return duelError('请输入 1 至 100 个字符的纯文本。');
 }
 const digest=await crypto.subtle.digest('SHA-256',encoder.encode(token.toLowerCase()));
 const key=btoa(String.fromCharCode(...new Uint8Array(digest)));
 if(op==='create'){
  const selected=kind==='fight'?await fighterName(DB,playerId,name):name;
  if(selected instanceof Response)return selected;
  return createDuel(DB,selected,key,playerId,kind,input.arena);
 }

 // Retry independent actions (e.g. simultaneous rematch votes), never replay a shot.
 for(let attempt=0;attempt<(kind==='fight'?6:3);attempt++){
  const row=await duelRoom(DB,code,key,op,pos,id,text,kind);
  if(!row)return duelError('房间不存在或已过期。',404);
  // Keep rematch picks, simulation timing and chess checkpoints server-side.
  let {picks,timing,undoLog,...game}=JSON.parse(row.data);
  if((game.kind??null)!==kind)return duelError('请核对游戏类型和房间号。',404);
  if(kind==='fight'){
   game.state.hitstop??=0;game.state.cutin??=null;
   for(const p of game.state.players){
    p.form??=0;p.hitHeight??=100;p.buffered??=0;
    p.guard??=p.action==='block';p.crouch??=false;
    p.phaseCd??=0;p.variant??='';p.ultimateReady??=false;p.superArmor??=false;
   }
  }
  if(kind!=='pool')game.playerIds??=[null,null];
  if(kind==='chess'){
   undoLog??=[];
   game.restartBy??=null;
   game.undoBy??=null;
   game.undoDepth=undoDepth(undoLog);
  }
  let guest=row.guest_hash,side=key===row.host_hash?0:key===guest?1:-1;
  const snapshot=({revision,chat,positions})=>reply({code,side,rev:revision,...game,chat:JSON.parse(chat),
   ...(table?{}:{positions:JSON.parse(positions)})});
  if(op==='join'){
   if(side!==-1){
    if(kind==='fight'&&(game.playerIds[side]!==playerId||game.names[side]!==name)){
     return duelError('你已在该房间中，请使用原选手重连。',409);
    }
    return snapshot(row);
   }
   if(game.phase!=='waiting'||guest)return duelError('房间已满或已关闭。',409);
   if(kind==='fight'){
    if(game.playerIds[0]===playerId)return duelError('对方已选择这位选手，请换一位。',409);
    if(fightEngine.fighterIndex(game.playerIds[0])<0)return duelError('房间使用旧版角色，请房主重新建房。',409);
   }
   const selected=kind==='fight'?await fighterName(DB,playerId,name,game):name;
   if(selected instanceof Response)return selected;
   guest=key;
   side=1;
   game.names[1]=selected;
   if(kind!=='pool')game.playerIds[1]=playerId??null;
   game.phase=table?'playing':'serve';
   if(kind==='fight'){
    game.state=fixedFighters(game.playerIds);
    timing=fightClock();
   }
  }else{
   if(side===-1)return duelError('你不是该房间的选手。',403);
   if(op==='chat'&&game.phase==='closed')return duelError('房间已关闭。',409);
   if(op==='chat'||(op==='leave'&&game.phase==='closed'))return snapshot(row);
   if(kind==='fight'&&game.phase==='playing'&&(op==='sync'||op==='resign')){
    if(!advanceFight(game,timing,side,input))return snapshot(row);
   }else if(op==='sync')return snapshot(row);
   else if(op==='leave'){
    game.phase='closed';
    if(table)game.action=null;
    if(kind==='chess')game.restartBy=game.undoBy=null;
    if(kind==='fight')clearFightControls(game);
    picks=undefined;
   }else if(proposal){
    // The offer belongs to this exact revision. An intervening move, withdrawal
    // or a new offer invalidates old decisions, including delayed retries.
    if(game.phase!=='playing'||rev!==row.revision)return duelConflict();
    const required=decision==='offer'?null:decision==='cancel'?side:1-side;
    const undo=op==='undo',field=undo?'undoBy':'restartBy';
    if(game[field]!==required||(undo?game.restartBy:game.undoBy)!==null)return duelConflict();
    if(undo){
     // Undo through the applicant's last move, including a reply if played.
     const applicant=game.undoBy??side;
     const count=applicant===game.state.turn?2:1;
     if(count>game.undoDepth)return duelConflict();
     if(decision==='accept')game.state=rewindChess(undoLog,count);
    }else if(decision==='accept'){
     game=tableState(kind,game.names,game.playerIds,game.arena);
    }
    game[field]=decision==='offer'?side:null;
    game.action=null;
   }else if(table&&op==='again'){
    if(game.phase!=='over')return duelConflict();
    if(kind==='fight'&&(game.playerIds[0]===game.playerIds[1]||game.playerIds.some(id=>fightEngine.fighterIndex(id)<0))){
     return duelError('旧版房间缺少两位不同的选手，请重新建房。',409);
    }
    if(game.again[side])return snapshot(row);
    game.again[side]=true;
    game.action=null;
    if(game.again[1-side]){
     game=tableState(kind,game.names,game.playerIds,game.arena);
     if(kind==='fight')timing=fightClock(timing);
    }
   }else if(op==='again'){
    if(game.phase!=='over')return duelConflict();
    if(game.again[side])return snapshot(row);
    game.again[side]=true;
    picks??={names:game.names.slice(),playerIds:game.playerIds.slice()};
    if(name)picks.names[side]=name;
    if(playerId!==undefined)picks.playerIds[side]=playerId;
    if(game.again[1-side]){
     game=duelState(picks.names,picks.playerIds);
     picks=undefined;
    }
   }else{
    if((op==='play'||rev!==undefined)&&rev!==row.revision)return duelConflict();
    const before=game.state;
    const error=table?playTable(game,side,op,action):playDuel(game,side,event);
    if(error)return error;
    if(kind==='chess'&&op==='play')recordChessMove(undoLog,before,action);
   }
  }
  if(kind==='chess'){
   if(game.phase!=='playing'||game.state.ply===0)undoLog=[];
   game.undoDepth=undoDepth(undoLog);
  }
  const now=Date.now();
  const saved=await DB.prepare('UPDATE duel_rooms SET revision = revision + 1, data = ?, guest_hash = ?, expires_at = ? WHERE code = ? AND revision = ? AND host_hash = ? AND expires_at > ? RETURNING revision, chat, positions')
   .bind(JSON.stringify({...game,picks,timing,undoLog}),guest,now+DUEL_TTL,code,row.revision,row.host_hash,now).first();
  if(saved)return snapshot(saved);
  if(op==='play'||(op==='resign'&&kind!=='fight')||proposal)return duelConflict();
 }
 return duelConflict();
}

async function api(req,env){const path=new URL(req.url).pathname;if(!env.DB)return reply({error:'共享数据库尚未连接，请联系赛事管理员。'},503);
 if(path==='/api/duel')return duelApi(req,env.DB);
 if(path==='/api/table')return duelApi(req,env.DB,true);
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
