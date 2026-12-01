export const COLORS=['#3c7c65','#6474a6','#a57b45','#7d66a2','#478494','#a56374','#64844b','#8b795f'];
export function makeSeason(id,names){
 const teams=names.map((name,i)=>({id:`${id}-t${i}`,name,members:'',color:COLORS[i%8]}));
 const size=2**Math.ceil(Math.log2(teams.length));const matches=[];let cursor=0;
 for(let r=0;r<Math.log2(size);r++)for(let i=0;i<size/2**(r+1);i++){
  const m={id:`${id}-r${r}m${i}`,round:r,index:i,a:null,b:null,winner:null,sets:[],status:'pending',method:'',court:'',time:''};
  if(!r){m.a=teams[cursor++]?.id||null;if(i<teams.length-size/2)m.b=teams[cursor++]?.id||null;if(!m.b){m.winner=m.a;m.status='done';m.method='bye';}}
  matches.push(m);
 }
 return {id,title:id,teams,matches,size,archived:false,format:3,notes:'',extras:[]};
}
export function participants(s,m){if(m.round<=0)return [m.a,m.b];return [0,1].map(k=>s.matches.find(p=>p.round===m.round-1&&p.index===m.index*2+k)?.winner||null);}
export function team(s,id){return s.teams.find(t=>t.id===id);}
export function roundName(s,r){const left=s.size/2**r;return left===2?'决赛':left===4?'半决赛':`${left}强赛`;}
export function invalidate(s,m){if(m.round<0)return;let r=m.round+1,i=Math.floor(m.index/2);while(r<Math.log2(s.size)){const next=s.matches.find(x=>x.round===r&&x.index===i);Object.assign(next,{winner:null,sets:[],status:'pending',method:''});r++;i=Math.floor(i/2);}}
export function setResult(s,m,winner,sets=[],method='score',status='done'){
 const ids=participants(s,m);if(!ids[0]||!ids[1])throw Error('双方队伍尚未确定。');
 if(winner&&!ids.includes(winner))throw Error('获胜队伍不在本场对阵中。');
 if(status==='done'&&method==='score'&&ids[validateScores(sets,s.format).side]!==winner)throw Error('获胜队伍与局分不一致。');
 if(m.winner!==winner)invalidate(s,m);
 Object.assign(m,{winner,sets,status,method});
}
export function validateScores(sets,format=3){
 const needed=format===3?2:1;let a=0,b=0;let ended=false,blank=false;const clean=[];
 for(const pair of sets){if(pair[0]===''&&pair[1]===''){blank=true;continue;}if(blank)throw Error('请按顺序填写局分，不可跳过前一局。');if(ended)throw Error('比赛已分出胜负，请清空多余局数。');
  if(pair.some(x=>x===''||!Number.isInteger(Number(x))||Number(x)<0||Number(x)>30))throw Error('每局双方比分须为 0–30 的整数。');
  const [x,y]=pair.map(Number);const hi=Math.max(x,y),lo=Math.min(x,y);
  if(!(hi===21&&lo<=19||hi>21&&hi<30&&hi-lo===2||hi===30&&(lo===28||lo===29)))throw Error('请填写完整局分：21 分制，领先 2 分取胜，30 分封顶。');
  x>y?a++:b++;clean.push([x,y]);ended=a===needed||b===needed;
 }
 if(!ended)throw Error(`本赛季为${format===3?'三局两胜':'一局决胜'}，请补齐获胜所需的局分。`);
 return {side:a>b?0:1,sets:clean};
}
export function initialState(){
 const s1=makeSeason('S1',['本地','瑞安','温州','黑龙','NPC','浙江','云南','可丢']);
 [1,2,5,6].forEach((t,i)=>setResult(s1,s1.matches[i],s1.teams[t].id,[],'source'));
 setResult(s1,s1.matches[4],s1.teams[2].id,[],'source');setResult(s1,s1.matches[5],s1.teams[6].id,[],'source');setResult(s1,s1.matches[6],s1.teams[6].id,[],'source');
 s1.archived=true;s1.notes='S1 原图：云南冠军；未标注比分。底部有额外连线与涂改，未计入主赛结果。';
 const s2=makeSeason('S2',['猩猩','海报','福报','GXC','怒布','可拉','梨阿','麦生']);
 [1,3,5,6].forEach((t,i)=>setResult(s2,s2.matches[i],s2.teams[t].id,[],'source'));
 s2.notes='已确认：梨阿尚未夺冠；复活赛猩猩战胜怒布。复活赛后续对阵尚未提供，单独记录，不自动接入主赛。原图未标注局分，补录后才计入个人积分。';
 s2.extras=[{id:'S2-revival-1',round:-1,index:0,a:s2.teams[0].id,b:s2.teams[4].id,winner:s2.teams[0].id,sets:[],status:'done',method:'source',court:'',time:''}];
 const players=[];for(const s of [s1,s2])for(const t of s.teams){let p=players.find(p=>p.name===t.name);if(!p){p={id:`p-${players.length}`,name:t.name,avatar:'',bio:'',location:'',discipline:'',hand:'',aliases:{},confirmed:false};players.push(p);}p.aliases[s.id]=t.id;}
 return {version:1,seasons:[s1,s2],players,active:'S2',logs:[{at:new Date().toISOString(),text:'导入 S1、S2 原图中的队伍及已确认晋级关系；确认 S2 复活赛猩猩胜出'}]};
}
export function validGame(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<=30&&y<=30&&(Math.max(x,y)===21&&Math.min(x,y)<=19||Math.max(x,y)>21&&Math.max(x,y)<30&&Math.abs(x-y)===2||Math.max(x,y)===30&&[28,29].includes(Math.min(x,y)));}
export function rankings(seasons){const accounts=new Map();for(const s of seasons){for(const t of s.teams){const names=t.members?.trim()?t.members.split(/[/、,，\n]/).map(n=>n.trim()).filter(Boolean):[t.name];for(const name of new Set(names)){if(!accounts.has(name))accounts.set(name,{name,points:0,games:0,wins:0,teams:new Set()});accounts.get(name).teams.add(t.name);}}
 for(const m of [...s.matches,...(s.extras||[])]){if(m.method==='bye')continue;const p=participants(s,m);for(const pair of m.sets){if(!validGame(...pair))continue;for(let side=0;side<2;side++){const t=team(s,p[side]);if(!t)continue;const names=t.members?.trim()?t.members.split(/[/、,，\n]/).map(n=>n.trim()).filter(Boolean):[t.name];for(const name of new Set(names)){const ac=accounts.get(name);ac.games++;if((pair[0]>pair[1]?0:1)===side){ac.points++;ac.wins++;}}}}}}
 return [...accounts.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'zh'));
}
export function playerRankings(state,seasons=state.seasons){return state.players.map(p=>{let points=0,games=0,matchWins=0;for(const s of seasons){const tid=p.aliases[s.id];if(!tid)continue;for(const m of [...s.matches,...(s.extras||[])]){if(m.method==='bye')continue;const ids=participants(s,m),side=ids.indexOf(tid);if(side<0)continue;if(m.winner===tid)matchWins++;for(const pair of m.sets){if(validGame(...pair)){games++;if((pair[0]>pair[1]?0:1)===side)points++;}}}}return {...p,points,games,matchWins};}).filter(p=>seasons===state.seasons||seasons.some(s=>p.aliases[s.id])).sort((a,b)=>b.points-a.points||b.matchWins-a.matchWins||a.name.localeCompare(b.name,'zh'));}
export function validateImport(d){
 const isId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
 const isText=(x,max)=>typeof x==='string'&&x.length<=max;
 if(!d||d.version!==1||!Array.isArray(d.seasons)||!d.seasons.length||d.seasons.length>30)throw Error('备份格式无效。');
 const seasonIds=new Set(),globalMatches=new Set();for(const s of d.seasons){
  if(!s||!isId(s.id)||seasonIds.has(s.id)||!isText(s.title,120)||!Array.isArray(s.teams)||s.teams.length<2||s.teams.length>32||s.size!==2**Math.ceil(Math.log2(s.teams.length))||!Array.isArray(s.matches)||s.matches.length!==s.size-1||![1,3].includes(s.format)||!Array.isArray(s.extras)||s.extras.length>100)throw Error('赛季结构不完整。');seasonIds.add(s.id);
  const ids=new Set();for(const t of s.teams){if(!t||!isId(t.id)||ids.has(t.id)||!isText(t.name,60)||!t.name.trim())throw Error('队伍资料无效。');ids.add(t.id);}
  const scheduled=[];for(let r=0;r<Math.log2(s.size);r++)for(let i=0;i<s.size/2**(r+1);i++){const ms=s.matches.filter(m=>m.round===r&&m.index===i);if(ms.length!==1)throw Error('对阵结构无效。');if(!r)scheduled.push(ms[0].a,...(ms[0].b?[ms[0].b]:[]));}
  if(scheduled.length!==s.teams.length||new Set(scheduled).size!==s.teams.length||scheduled.some(id=>!ids.has(id)))throw Error('初始对阵队伍重复或缺失。');
  for(const m of [...s.matches,...s.extras]){
   if(!m||!isId(m.id)||globalMatches.has(m.id)||!Array.isArray(m.sets)||m.sets.length>s.format||!['pending','live','done'].includes(m.status)||!['','source','score','manual','bye'].includes(m.method))throw Error('比赛资料无效。');globalMatches.add(m.id);
   if(s.extras.includes(m)&&(m.round!==-1||!ids.has(m.a)||!ids.has(m.b)||m.a===m.b))throw Error('复活赛资料无效。');
   if(m.sets.some(pair=>!Array.isArray(pair)||pair.length!==2||pair.some(x=>!Number.isInteger(x)||x<0||x>30)))throw Error('局分资料无效。');
   const p=participants(s,m);if(m.winner&&!p.includes(m.winner))throw Error('晋级队伍不在对应对阵中。');if(m.status==='done'&&!m.winner||m.status!=='done'&&m.winner)throw Error('比赛状态与胜者不一致。');
   if(m.method==='bye'&&(m.round!==0||m.b!==null||m.winner!==m.a||m.sets.length))throw Error('轮空资料无效。');
   if(m.method!=='bye'&&(m.sets.length||m.winner)&&!p.every(Boolean))throw Error('缺少上轮晋级结果。');
   if(m.status==='pending'&&(m.sets.length||m.method))throw Error('未开始比赛包含赛果。');
   if(m.sets.length&&m.method!=='score')throw Error('局分与赛果类型不一致。');
   if(m.method==='score'&&m.status==='done'){const result=validateScores(m.sets,s.format);if(m.winner!==p[result.side])throw Error('比分与胜者不一致。');}
   if(m.status==='live'){let a=0,b=0;for(let i=0;i<m.sets.length;i++){if(a===(s.format===3?2:1)||b===(s.format===3?2:1))throw Error('进行中的比赛已经结束。');const pair=m.sets[i];if(validGame(...pair))pair[0]>pair[1]?a++:b++;else if(i<m.sets.length-1)throw Error('未完成的局分后仍有下一局。');}if(a===(s.format===3?2:1)||b===(s.format===3?2:1))throw Error('进行中的比赛已经结束。');}
   m.court=isText(m.court,100)?m.court:'';m.time=isText(m.time,40)?m.time:'';
  }
  s.notes=isText(s.notes,5000)?s.notes:'';s.archived=!!s.archived;
 }
 if(!Array.isArray(d.players)||d.players.length>1000)throw Error('备份缺少有效的选手档案。');const pids=new Set();
 for(const p of d.players){if(!p||!isId(p.id)||pids.has(p.id)||!isText(p.name,60)||!p.name.trim()||!p.aliases||typeof p.aliases!=='object'||Array.isArray(p.aliases))throw Error('选手档案无效。');pids.add(p.id);for(const [sid,tid]of Object.entries(p.aliases)){const s=d.seasons.find(s=>s.id===sid);if(!s||!team(s,tid))throw Error('选手绑定了不存在的战队。');}if(p.avatar&&(!isText(p.avatar,500000)||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.avatar)))throw Error('头像资料无效。');for(const key of ['bio','location','discipline','hand'])p[key]=isText(p[key],key==='bio'?2000:100)?p[key]:'';p.confirmed=!!p.confirmed;}
 if(!seasonIds.has(d.active))d.active=d.seasons[0].id;d.logs=Array.isArray(d.logs)?d.logs.filter(l=>l&&isText(l.text,1000)&&typeof l.at==='string'&&!Number.isNaN(Date.parse(l.at))).slice(0,200):[];return d;
}
