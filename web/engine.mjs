export const COLORS=['#3c7c65','#6474a6','#a57b45','#7d66a2','#478494','#a56374','#64844b','#8b795f'];
export const GAME_POINTS=7;
export function makeSeason(id,names){
 const teams=names.map((name,i)=>({id:`${id}-t${i}`,name,members:'',color:COLORS[i%8]}));
 const size=2**Math.ceil(Math.log2(teams.length));const matches=[];let cursor=0;
 for(let r=0;r<Math.log2(size);r++)for(let i=0;i<size/2**(r+1);i++){
  const m={id:`${id}-r${r}m${i}`,round:r,index:i,a:null,b:null,winner:null,sets:[],status:'pending',method:'',court:'',time:''};
  if(!r){m.a=teams[cursor++]?.id||null;if(i<teams.length-size/2)m.b=teams[cursor++]?.id||null;if(!m.b){m.winner=m.a;m.status='done';m.method='bye';}}
  matches.push(m);
 }
 return {id,title:id,teams,matches,size,archived:false,format:3,gamePoints:GAME_POINTS,notes:'',extras:[]};
}
export function allSeasonMatches(s){return [...s.matches,...(s.losers?.matches||[]),...(s.extras||[])];}
export function firstRoundLoser(s,index){const m=s.matches.find(x=>x.round===0&&x.index===index);return m?.winner&&m.a&&m.b?[m.a,m.b].find(id=>id!==m.winner)||null:null;}
export function participants(s,m){return [0,1].map(side=>{const override=m.slots?.[side];if(override){if(override.type==='team')return override.teamId;const parent=allSeasonMatches(s).find(x=>x.id===override.matchId);return override.type==='loser'?matchLoser(s,parent):parent?.winner||null;}if(m.branch==='losers'){if(!m.round)return m.sources?.[side]===null?null:firstRoundLoser(s,m.sources?.[side]);return s.losers.matches.find(x=>x.round===m.round-1&&x.index===m.index*2+side)?.winner||null;}if(m.round<=0)return side?m.b:m.a;return s.matches.find(p=>p.round===m.round-1&&p.index===m.index*2+side)?.winner||null;});}
export function matchLoser(s,m){return m?.winner?participants(s,m).find(id=>id&&id!==m.winner)||null:null;}
export function seasonPodium(s){const final=allSeasonMatches(s).find(m=>m.id===s.championMatchId)||s.matches.at(-1),bronze=s.extras.find(m=>m.placement==='third'||m.title==='三四名决赛'),entries=[];if(final?.status==='done'&&final.winner&&final.method!=='bye'){entries.push({rank:1,metal:'gold',label:'金牌',teamId:final.winner});const second=matchLoser(s,final);if(second)entries.push({rank:2,metal:'silver',label:'银牌',teamId:second});}if(bronze?.status==='done'&&bronze.winner&&bronze.method!=='bye')entries.push({rank:3,metal:'bronze',label:'铜牌',teamId:bronze.winner});return entries.filter((entry,i)=>entries.findIndex(x=>x.teamId===entry.teamId)===i);}
export function playerMedals(state,p){if(!p.confirmed)return [];return state.seasons.flatMap(s=>seasonPodium(s).filter(entry=>p.aliases[s.id]===entry.teamId).map(entry=>({...entry,seasonId:s.id,seasonTitle:s.title,teamName:team(s,entry.teamId)?.name||''})));}
export function playerLoserTitles(state,p){if(!p.confirmed)return [];return state.seasons.flatMap(s=>{const final=s.losers?.matches.find(m=>m.round===Math.log2(s.losers.size)-1&&m.index===0);return final?.status==='done'&&final.method!=='bye'&&final.winner&&p.aliases[s.id]===final.winner?[{seasonId:s.id,seasonTitle:s.title,teamName:team(s,final.winner)?.name||'',label:'败者组冠军',metal:'loser-star'}]:[];});}
function randomIndex(bound){const limit=2**32-(2**32%bound),bytes=new Uint32Array(1);do{crypto.getRandomValues(bytes);}while(bytes[0]>=limit);return bytes[0]%bound;}
export function randomSeasonDraft(state,id,title,entries,nextIndex=randomIndex){title=String(title||'').trim();if(!title||title.length>20||state.seasons.some(s=>s.title===title))throw Error('请填写不重复的赛季名称（最多 20 字）。');if(state.seasons.some(s=>s.id===id))throw Error('该赛季已经存在。');if(entries.length<2||entries.length>32)throw Error('请选择 2–32 名参赛选手。');const rows=entries.map(e=>({playerId:e.playerId,teamName:String(e.teamName||'').trim()}));if(new Set(rows.map(e=>e.playerId)).size!==rows.length||rows.some(e=>!state.players.some(p=>p.id===e.playerId&&p.confirmed)))throw Error('请使用不同的已确认选手。');if(rows.some(e=>!e.teamName||e.teamName.length>60)||new Set(rows.map(e=>e.teamName)).size!==rows.length)throw Error('每个战队名需为 1–60 字，并且不能重复。');for(let i=rows.length-1;i>0;i--){const j=nextIndex(i+1);if(!Number.isInteger(j)||j<0||j>i)throw Error('抽签结果无效，请重试。');[rows[i],rows[j]]=[rows[j],rows[i]];}const season=makeSeason(id,rows.map(e=>e.teamName));season.title=title;season.notes='随机抽签生成首轮对阵；每局 7 分，三局两胜。';ensureLosers(season);if(rows.length>=4)thirdPlaceMatch(season);return {season,bindings:rows.map((entry,i)=>({playerId:entry.playerId,teamId:season.teams[i].id}))};}
export function seasonCreationDraft(state,id,title,entries,mode='random'){if(!['random','manual'].includes(mode))throw Error('请选择随机抽签或手动排阵。');const draft=randomSeasonDraft(state,id,title,entries,mode==='manual'?bound=>bound-1:undefined);if(mode==='manual')draft.season.notes='按手动签位顺序生成首轮对阵；每局 7 分，三局两胜。';return draft;}
export function applyRandomSeason(state,draft){const s=draft.season,bindings=draft.bindings;if(state.seasons.some(x=>x.id===s.id||x.title===s.title))throw Error('赛季已存在，请重新抽签。');if(bindings.length!==s.teams.length||new Set(bindings.map(b=>b.playerId)).size!==bindings.length||new Set(bindings.map(b=>b.teamId)).size!==bindings.length||bindings.some(b=>!s.teams.some(t=>t.id===b.teamId)||!state.players.some(p=>p.id===b.playerId&&p.confirmed)))throw Error('参赛选手已变化，请重新抽签。');state.seasons.push(structuredClone(s));for(const b of bindings)state.players.find(p=>p.id===b.playerId).aliases[s.id]=b.teamId;state.active=s.id;return s;}
export function team(s,id){return s.teams.find(t=>t.id===id);}
export function roundName(s,r){const left=s.size/2**r;return left===2?'决赛':left===4?'半决赛':`${left}强赛`;}
export function dependencies(s,m){const result=[];for(let side=0;side<2;side++){const slot=m.slots?.[side];let parent,kind='winner';if(slot){if(['winner','loser'].includes(slot.type)){parent=allSeasonMatches(s).find(x=>x.id===slot.matchId);kind=slot.type;}}else if(m.branch==='losers'){if(!m.round){parent=s.matches.find(x=>x.round===0&&x.index===m.sources?.[side]);kind='loser';}else parent=s.losers.matches.find(x=>x.round===m.round-1&&x.index===m.index*2+side);}else if(m.round>0)parent=s.matches.find(x=>x.round===m.round-1&&x.index===m.index*2+side);if(parent)result.push({match:parent,side,kind});}return result;}
const clearMatch=m=>Object.assign(m,{winner:null,sets:[],status:'pending',method:''});
export function invalidate(s,m){const queue=[m.id],seen=new Set(queue);while(queue.length){const id=queue.shift();for(const child of allSeasonMatches(s)){if(!seen.has(child.id)&&dependencies(s,child).some(d=>d.match.id===id)){clearMatch(child);seen.add(child.id);queue.push(child.id);}}}}
export function validateGraph(s){const all=allSeasonMatches(s),visiting=new Set(),done=new Set();function visit(m){if(visiting.has(m.id))throw Error('这个晋级来源会形成循环，请选择不依赖本场的比赛。');if(done.has(m.id))return;visiting.add(m.id);for(const d of dependencies(s,m))visit(d.match);visiting.delete(m.id);done.add(m.id);}all.forEach(visit);}
export function matchLevels(s){const levels=new Map();function level(m){if(levels.has(m.id))return levels.get(m.id);const parents=dependencies(s,m);const l=parents.length?1+Math.max(...parents.map(d=>level(d.match))):0;levels.set(m.id,l);return l;}validateGraph(s);allSeasonMatches(s).forEach(level);return levels;}
function updateLoserByes(s){for(const m of s.losers?.matches||[]){if(!m.round&&m.sources[1]===null&&!m.slots?.[1]){const a=participants(s,m)[0];Object.assign(m,{winner:a||null,sets:[],status:a?'done':'pending',method:a?'bye':''});}}}
export function ensureLosers(s){if(s.losers)return s.losers;const sourceIndices=s.matches.filter(m=>m.round===0&&m.a&&m.b).map(m=>m.index);const count=sourceIndices.length;if(count<2){s.losers={size:0,matches:[]};return s.losers;}const size=2**Math.ceil(Math.log2(count));let order=[...sourceIndices];if(count===4)order=[order[0],order[2],order[1],order[3]];
 const legacy=(s.extras||[]).find(m=>sourceIndices.some(i=>firstRoundLoser(s,i)===m.a)&&sourceIndices.some(i=>firstRoundLoser(s,i)===m.b));if(legacy){const a=sourceIndices.find(i=>firstRoundLoser(s,i)===legacy.a),b=sourceIndices.find(i=>firstRoundLoser(s,i)===legacy.b);order=[a,b,...order.filter(i=>i!==a&&i!==b)];}
 const matches=[];let cursor=0;for(let r=0;r<Math.log2(size);r++)for(let i=0;i<size/2**(r+1);i++){const m={id:`${s.id}-Lr${r}m${i}`,branch:'losers',round:r,index:i,a:null,b:null,winner:null,sets:[],status:'pending',method:'',court:'',time:''};if(!r)m.sources=[order[cursor++],i<count-size/2?order[cursor++]:null];if(!r&&!i&&legacy)Object.assign(m,{id:legacy.id,winner:legacy.winner,sets:legacy.sets,status:legacy.status,method:legacy.method,court:legacy.court,time:legacy.time});matches.push(m);}s.losers={size,matches};if(legacy)s.extras=s.extras.filter(m=>m!==legacy);updateLoserByes(s);return s.losers;
}
export function configureLosers(s,order){ensureLosers(s);const pool=s.matches.filter(m=>m.round===0&&m.a&&m.b).map(m=>m.index);if(order.length!==pool.length||new Set(order).size!==order.length||order.some(i=>!pool.includes(i)))throw Error('每个首轮负者须安排一次，不能遗漏或重复。');let cursor=0;for(const m of s.losers.matches.filter(m=>!m.round)){const next=[order[cursor++],m.sources[1]===null?null:order[cursor++]];if(JSON.stringify(next)!==JSON.stringify(m.sources)){invalidate(s,m);clearMatch(m);m.sources=next;m.slots=undefined;}}updateLoserByes(s);}
export function configureOpponents(s,m,slots){const before=m.slots;m.slots=slots;try{validateGraph(s);}catch(e){m.slots=before;throw e;}if(JSON.stringify(before||[null,null])!==JSON.stringify(slots)){invalidate(s,m);clearMatch(m);}updateLoserByes(s);}
export function additionalMatch(s,id,title,slots,champion=false){const m={id,title,branch:'custom',round:-1,index:s.extras.length,a:null,b:null,slots,winner:null,sets:[],status:'pending',method:'',court:'',time:''};s.extras.push(m);try{validateGraph(s);}catch(e){s.extras.pop();throw e;}if(champion)s.championMatchId=id;return m;}
export function thirdPlaceMatch(s){const existing=s.extras.find(m=>m.placement==='third'||m.title==='三四名决赛');if(existing)return existing;const semis=s.matches.filter(m=>m.round===Math.log2(s.size)-2).sort((a,b)=>b.index-a.index);if(semis.length!==2)throw Error('至少需要四支队伍，才能安排两场半决赛负者争夺季军。');const m=additionalMatch(s,s.id+'-third-place','三四名决赛',semis.map(m=>({type:'loser',matchId:m.id})));m.placement='third';return m;}
export function matchRoundName(s,m){if(m.title)return m.title;if(m.branch==='losers'){const n=s.losers.size/2**m.round;return '败者组 · '+(n===2?'决赛':n===4?'半决赛':`${n}进${n/2}`);}return m.round<0?'附加赛':'主赛 · '+roundName(s,m.round);}
export function setResult(s,m,winner,sets=[],method='score',status='done'){
 const ids=participants(s,m);if(!ids[0]||!ids[1])throw Error('双方队伍尚未确定。');if(ids[0]===ids[1])throw Error('同一战队不能同时占据两个对手位，请调整晋级来源。');
 if(winner&&!ids.includes(winner))throw Error('获胜队伍不在本场对阵中。');
 if(status==='done'&&method==='score'&&ids[validateScores(sets,s.format).side]!==winner)throw Error('获胜队伍与局分不一致。');
 if(m.winner!==winner)invalidate(s,m);
 Object.assign(m,{winner,sets,status,method});
 updateLoserByes(s);
}
export function validateScores(sets,format=3){
 if(format!==3)throw Error('本赛事固定为三局两胜。');const needed=2;let a=0,b=0;let ended=false,blank=false;const clean=[];
 for(const pair of sets){if(pair[0]===''&&pair[1]===''){blank=true;continue;}if(blank)throw Error('请按顺序填写局分，不可跳过前一局。');if(ended)throw Error('比赛已分出胜负，请清空多余局数。');
  if(pair.some(x=>x===''||!Number.isInteger(Number(x))||Number(x)<0||Number(x)>GAME_POINTS))throw Error('每局双方比分须为 0–7 的整数。');
  const [x,y]=pair.map(Number);
  if(!validGame(x,y))throw Error('每局先到 7 分获胜，请填写 7:0 至 7:6，或相反方向的完整局分。');
  x>y?a++:b++;clean.push([x,y]);ended=a===needed||b===needed;
 }
 if(!ended)throw Error('本赛事为三局两胜，请补齐获胜所需的两局胜局。');
 return {side:a>b?0:1,sets:clean};
}
export function initialState(){
 const s1=makeSeason('S1',['本地','瑞安','温州','黑龙','NPC','浙江','云南','可丢']);
 [1,2,5,6].forEach((t,i)=>setResult(s1,s1.matches[i],s1.teams[t].id,[],'source'));
 setResult(s1,s1.matches[4],s1.teams[2].id,[],'source');setResult(s1,s1.matches[5],s1.teams[6].id,[],'source');setResult(s1,s1.matches[6],s1.teams[6].id,[],'source');
 s1.archived=true;s1.notes='S1 原图：云南冠军；未标注比分。底部有额外连线与涂改，未计入主赛结果。';
 const s2=makeSeason('S2',['猩猩','海报','福报','GXC','怒布','可拉','梨阿','麦生']);
 [1,3,5,6].forEach((t,i)=>setResult(s2,s2.matches[i],s2.teams[t].id,[],'source'));
 s2.notes='已确认：梨阿尚未夺冠；复活赛猩猩战胜怒布。复活赛后续对阵尚未提供，单独记录，不自动接入主赛。原图未标注局分，按已确认胜出场次计入个人积分。';
 s2.extras=[{id:'S2-revival-1',round:-1,index:0,a:s2.teams[0].id,b:s2.teams[4].id,winner:s2.teams[0].id,sets:[],status:'done',method:'source',court:'',time:''}];
 const players=[];for(const s of [s1,s2])for(const t of s.teams){let p=players.find(p=>p.name===t.name);if(!p){p={id:`p-${players.length}`,name:t.name,avatar:'',bio:'',location:'',discipline:'',hand:'',aliases:{},confirmed:false};players.push(p);}p.aliases[s.id]=t.id;}
 s2.notes='已确认：梨阿尚未夺冠；败者组首场猩猩战胜怒布。所有首轮负者均进入败者组，后续对阵可手动调整，胜者可接入主赛指定位置。原图未标注局分，按已确认胜出场次计入个人积分。';
 [s1,s2].forEach(ensureLosers);
 return {version:1,schemaVersion:5,seasons:[s1,s2],players,challenges:[],active:'S2',logs:[{at:new Date().toISOString(),text:'导入 S1、S2 原图中的队伍及已确认晋级关系；确认 S2 复活赛猩猩胜出'}]};
}
export function validGame(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&Math.min(x,y)>=0&&Math.max(x,y)===GAME_POINTS&&Math.min(x,y)<GAME_POINTS;}
export function setChallengeResult(state,challenge,winner,sets=[],method='manual'){
 const ids=[challenge.a,challenge.b];if(ids[0]===ids[1]||ids.some(id=>!state.players.some(p=>p.id===id)))throw Error('请选择两名不同的选手。');
 if(winner&&!ids.includes(winner))throw Error('胜者必须是本场挑战赛的参赛选手。');
 if(winner&&method==='score'&&ids[validateScores(sets,3).side]!==winner)throw Error('指定胜者与挑战赛比分不一致。');
 Object.assign(challenge,{winner:winner||null,sets:winner&&method==='score'?sets:[],method:winner?method:'',status:winner?'done':'pending'});
}
export function playerRankings(state,seasons=state.seasons){
 return state.players.map(p=>{
  let games=0,tournamentWins=0,challengeWins=0;
  for(const s of seasons){const tid=p.aliases[s.id];if(!tid)continue;
   for(const m of allSeasonMatches(s)){
    if(m.method==='bye')continue;
    if(!participants(s,m).includes(tid))continue;
    if(m.status==='done'&&m.winner===tid)tournamentWins++;
    games+=m.sets.filter(pair=>validGame(...pair)).length;
   }
  }
  if(seasons===state.seasons)for(const c of state.challenges||[]){if(c.a!==p.id&&c.b!==p.id)continue;if(c.status==='done'&&c.winner===p.id)challengeWins++;games+=c.sets.filter(pair=>validGame(...pair)).length;}
  const matchWins=tournamentWins+challengeWins;return {...p,points:matchWins,games,matchWins,tournamentWins,challengeWins};
 }).filter(p=>seasons===state.seasons||seasons.some(s=>p.aliases[s.id]))
 .sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'zh'));
}
export function confirmedRankings(state,seasons=state.seasons){return playerRankings(state,seasons).filter(p=>p.confirmed&&(seasons.some(s=>p.aliases[s.id])||seasons===state.seasons&&(state.challenges||[]).some(c=>c.a===p.id||c.b===p.id)));}
export function challengeRankings(state){return state.players.filter(p=>p.confirmed&&(state.challenges||[]).some(c=>c.a===p.id||c.b===p.id)).map(p=>{const matches=(state.challenges||[]).filter(c=>c.a===p.id||c.b===p.id),wins=matches.filter(c=>c.status==='done'&&c.winner===p.id).length;return {...p,points:wins,matchWins:wins,challengeWins:wins,tournamentWins:0,games:matches.reduce((n,c)=>n+c.sets.filter(pair=>validGame(...pair)).length,0)};}).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'zh'));}
export function validateImport(d){
 const isId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
 const isText=(x,max)=>typeof x==='string'&&x.length<=max;
 if(!d||d.version!==1||!Array.isArray(d.seasons)||!d.seasons.length||d.seasons.length>30)throw Error('备份格式无效。');
 const seasonIds=new Set(),globalMatches=new Set();for(const s of d.seasons){
  if(!s||!isId(s.id)||seasonIds.has(s.id)||!isText(s.title,120)||!Array.isArray(s.teams)||s.teams.length<2||s.teams.length>32||s.size!==2**Math.ceil(Math.log2(s.teams.length))||!Array.isArray(s.matches)||s.matches.length!==s.size-1||s.format!==3||!Array.isArray(s.extras)||s.extras.length>100)throw Error('赛季结构无效；本赛事固定为三局两胜。');seasonIds.add(s.id);s.gamePoints??=GAME_POINTS;if(s.gamePoints!==GAME_POINTS)throw Error('本赛事固定为每局 7 分。');
  const ids=new Set();for(const t of s.teams){if(!t||!isId(t.id)||ids.has(t.id)||!isText(t.name,60)||!t.name.trim())throw Error('队伍资料无效。');ids.add(t.id);}
  const scheduled=[];for(let r=0;r<Math.log2(s.size);r++)for(let i=0;i<s.size/2**(r+1);i++){const ms=s.matches.filter(m=>m.round===r&&m.index===i);if(ms.length!==1)throw Error('对阵结构无效。');if(!r)scheduled.push(ms[0].a,...(ms[0].b?[ms[0].b]:[]));}
  if(scheduled.length!==s.teams.length||new Set(scheduled).size!==s.teams.length||scheduled.some(id=>!ids.has(id)))throw Error('初始对阵队伍重复或缺失。');
  ensureLosers(s);const losers=s.losers,sourcePool=s.matches.filter(m=>m.round===0&&m.a&&m.b).map(m=>m.index),expectedSize=sourcePool.length<2?0:2**Math.ceil(Math.log2(sourcePool.length));
  if(losers.size!==expectedSize||!Array.isArray(losers.matches)||losers.matches.length!==Math.max(0,expectedSize-1))throw Error('败者组结构无效。');
  const arranged=[];for(let r=0;r<Math.log2(expectedSize);r++)for(let i=0;i<expectedSize/2**(r+1);i++){const ms=losers.matches.filter(m=>m.round===r&&m.index===i&&m.branch==='losers');if(ms.length!==1)throw Error('败者组轮次无效。');if(!r){if(!Array.isArray(ms[0].sources)||ms[0].sources.length!==2)throw Error('败者组来源无效。');arranged.push(...ms[0].sources.filter(x=>x!==null));}}
  if(arranged.length!==sourcePool.length&&sourcePool.length>=2||new Set(arranged).size!==arranged.length||arranged.some(i=>!sourcePool.includes(i)))throw Error('败者组首轮负者安排重复或遗漏。');
  const all=allSeasonMatches(s);for(const m of all){
   if(!m||!isId(m.id)||globalMatches.has(m.id)||!Array.isArray(m.sets)||m.sets.length>s.format||!['pending','live','done'].includes(m.status)||!['','source','score','manual','bye'].includes(m.method))throw Error('比赛资料无效。');globalMatches.add(m.id);
   if(s.extras.includes(m)&&(m.round!==-1||m.branch!=='custom'&&(!ids.has(m.a)||!ids.has(m.b)||m.a===m.b)))throw Error('附加赛资料无效。');
   if(m.slots){if(!Array.isArray(m.slots)||m.slots.length!==2)throw Error('对手来源无效。');for(const slot of m.slots){if(slot===null)continue;if(!slot||slot.type==='team'&&!ids.has(slot.teamId)||['winner','loser'].includes(slot.type)&&!all.some(x=>x.id===slot.matchId)||!['team','winner','loser'].includes(slot.type))throw Error('对手来源指向不存在的队伍或比赛。');}}
   if(m.title!==undefined&&!isText(m.title,80))throw Error('比赛名称无效。');
   if(m.sets.some(pair=>!Array.isArray(pair)||pair.length!==2||pair.some(x=>!Number.isInteger(x)||x<0||x>GAME_POINTS)||pair.every(x=>x===GAME_POINTS)))throw Error('局分资料无效：每局为 7 分制，不允许超过 7 分或 7:7。');
   const p=participants(s,m);if(m.winner&&!p.includes(m.winner))throw Error('晋级队伍不在对应对阵中。');if(m.status==='done'&&!m.winner||m.status!=='done'&&m.winner)throw Error('比赛状态与胜者不一致。');
   if(m.method==='bye'&&(m.round!==0||p[1]!==null||m.winner!==p[0]||m.sets.length))throw Error('轮空资料无效。');
   if(m.method!=='bye'&&(m.sets.length||m.winner)&&!p.every(Boolean))throw Error('缺少上轮晋级结果。');
   if(m.status==='pending'&&(m.sets.length||m.method))throw Error('未开始比赛包含赛果。');
   if(m.sets.length&&m.method!=='score')throw Error('局分与赛果类型不一致。');
   if(m.method==='score'&&m.status==='done'){const result=validateScores(m.sets,s.format);if(m.winner!==p[result.side])throw Error('比分与胜者不一致。');}
   if(m.status==='live'){let a=0,b=0;for(let i=0;i<m.sets.length;i++){if(a===(s.format===3?2:1)||b===(s.format===3?2:1))throw Error('进行中的比赛已经结束。');const pair=m.sets[i];if(validGame(...pair))pair[0]>pair[1]?a++:b++;else if(i<m.sets.length-1)throw Error('未完成的局分后仍有下一局。');}if(a===(s.format===3?2:1)||b===(s.format===3?2:1))throw Error('进行中的比赛已经结束。');}
   m.court=isText(m.court,100)?m.court:'';m.time=isText(m.time,40)?m.time:'';
  }
  validateGraph(s);if(s.championMatchId&&!all.some(m=>m.id===s.championMatchId))throw Error('总决赛场次不存在。');
  if(s.referenceImage&&(!isText(s.referenceImage,600000)||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s.referenceImage)))throw Error('赛季原图资料无效。');
  s.referenceUpdatedAt=isText(s.referenceUpdatedAt,40)?s.referenceUpdatedAt:'';
  s.notes=isText(s.notes,5000)?s.notes:'';s.archived=!!s.archived;
 }
 if(!Array.isArray(d.players)||d.players.length>1000)throw Error('备份缺少有效的选手档案。');const pids=new Set();
 for(const p of d.players){if(!p||!isId(p.id)||pids.has(p.id)||!isText(p.name,60)||!p.name.trim()||!p.aliases||typeof p.aliases!=='object'||Array.isArray(p.aliases))throw Error('选手档案无效。');pids.add(p.id);for(const [sid,tid]of Object.entries(p.aliases)){const s=d.seasons.find(s=>s.id===sid);if(!s||!team(s,tid))throw Error('选手绑定了不存在的战队。');}if(p.avatar&&(!isText(p.avatar,500000)||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.avatar)))throw Error('头像资料无效。');if(p.portrait&&(!isText(p.portrait,250000)||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.portrait)))throw Error('参赛照片资料无效。');for(const key of ['bio','location','discipline','hand'])p[key]=isText(p[key],key==='bio'?2000:100)?p[key]:'';p.confirmed=!!p.confirmed;}
 d.challenges??=[];if(!Array.isArray(d.challenges)||d.challenges.length>2000)throw Error('个人挑战赛记录无效或过多。');const cids=new Set();
 for(const c of d.challenges){
  if(!c||!isId(c.id)||cids.has(c.id)||globalMatches.has(c.id)||!pids.has(c.a)||!pids.has(c.b)||c.a===c.b||!['pending','done'].includes(c.status)||!Array.isArray(c.sets)||c.sets.length>3||!['','manual','score'].includes(c.method)||!isText(c.title,80))throw Error('个人挑战赛资料无效。');cids.add(c.id);
  if(c.sets.some(pair=>!Array.isArray(pair)||pair.length!==2||pair.some(x=>!Number.isInteger(x)||x<0||x>GAME_POINTS)))throw Error('个人挑战赛局分无效。');
  if(c.status==='pending'&&(c.winner||c.sets.length||c.method)||c.status==='done'&&![c.a,c.b].includes(c.winner))throw Error('挑战赛状态与胜者不一致。');
  if(c.status==='done'&&c.method==='score'){const result=validateScores(c.sets,3);if([c.a,c.b][result.side]!==c.winner)throw Error('挑战赛比分与胜者不一致。');}
  if(c.status==='done'&&(!c.method||c.method==='manual'&&c.sets.length))throw Error('挑战赛赛果类型无效。');
  for(const key of ['court','time','createdAt','updatedAt'])c[key]=isText(c[key],100)?c[key]:'';c.notes=isText(c.notes,2000)?c.notes:'';
 }
 if(!seasonIds.has(d.active))d.active=d.seasons[0].id;d.schemaVersion=5;d.logs=Array.isArray(d.logs)?d.logs.filter(l=>l&&isText(l.text,1000)&&typeof l.at==='string'&&!Number.isNaN(Date.parse(l.at))).slice(0,200):[];return d;
}
