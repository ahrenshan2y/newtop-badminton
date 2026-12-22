// One step is one 60 Hz simulation frame, independent of render and network rate.
// All physics and timers use integers. The entire match fits in a JSON snapshot.
const LEFT=1,RIGHT=2,JUMP=4,GUARD=8,PUNCH=16,KICK=32,SPECIAL=64,CROUCH=512,PHASE=1024,FORM=2048;
const STRIKES=PUNCH|KICK|128|256;
// Internal queue flags. Never accepted as buttons from the network.
const QUARTER_F=4096,QUARTER_B=8192;
const GROUND_SKILLS=128|256|SPECIAL|QUARTER_F|QUARTER_B;
const GROUND_KEYS=GROUND_SKILLS|FORM|PHASE;
export const arenaLeft=-242,arenaRight=1202;
export const phaseTicks=10,phaseCooldown=72;
export const airCeiling=210;
const verticalSpeed=(y,v)=>Math.min(v,Math.floor((Math.sqrt(1+8*Math.max(0,airCeiling-y))-1)/2));
const phaseSpeed=18;
export const barCount=3;
export const roundSeconds=150;
export const formTicks=8*60;
export const formNames=['雷神剑体','风隼化身','熔钢铁躯','潮汐真身','烈焰真身','极寒真身','夜影化身','磐岩战甲','星辉圣体'];
const burnDuration=120,burnInterval=30;
export const finisherDuration=192;
export const cutinTicks=54;
// tick counts network frames. Timed input windows and AI decisions use
// the combat frame so a cinematic neither expires nor extends a combo.
const combatTick=s=>s.tick-(s.pausedTicks||0);
// Stable roster IDs keep equipment bound through team and name changes.
const playerIds=['p-3','p-2','p-1','p-0','p-13','p-4','p-5','p-7','p-14'];
export function fighterIndex(playerId){return playerIds.indexOf(playerId)}
const attacks={
 punch:{start:5,end:8,length:19,reach:112,height:118,damage:6,chip:0,stun:12,push:5,gain:14},
 kick:{action:'kick',start:10,end:14,length:32,reach:149,height:98,damage:11,chip:1,stun:17,push:8,gain:21},
 special:{start:15,length:39,damage:24,chip:6,stun:24,push:12,gain:0}
};
// The same move definitions drive input timing, collisions, previews and labels.
const punch=(name,hint,type,damage,extra={})=>({...attacks.punch,name,hint,type,action:'punch',
 start:5,end:10,length:29,damage,cool:96,chip:2,stun:16,gain:19,...extra});
const kick=(name,hint,type,damage,extra={})=>({...attacks.kick,name,hint,type,action:'kick',
 start:9,end:16,length:35,damage,cool:108,chip:2,...extra});
const shot=(name,hint,type,damage,extra={})=>({...attacks.special,name,hint,type,action:'special',
 start:15,end:15,height:96,speed:13,cool:120,damage,chip:2,stun:17,push:7,gain:17,...extra});
// One timeline for simulation and both renderers. Only the closing blow
// launches or pushes hard, so a standing target stays in reach throughout.
function sequence(m,hits,interval,finish){
 const end=m.start+(hits-1)*interval+(m.action==='special'?0:3);
 // Cover the gap through the next blow, including the small extra flight
 // time caused by pushback. The last strike keeps its own recovery window.
 if(hits>1){
  finish={stun:m.stun,...finish};
  m={...m,stun:Math.max(m.stun,interval+3)};
 }
 return {...m,hits,interval,finish,end,length:Math.max(m.length,end+20)};
}
const superMove=(m,...beat)=>sequence({...m,gain:0,cool:0},...beat);
// Round each individual bar before computing total life. Damage carries
// straight through bar boundaries, including a combo's remaining strikes.
const stats=(base,attack,defense,speed)=>({hp:Math.round(base*1.2),attack,defense,speed});
// Link is the first recovery frame that can lead into a deliberate follow-up
// after contact. A miss always plays the full recovery.
const basic=(name,hint,extra)=>({...attacks.punch,name,hint,action:'punch',...extra});
export const styles=[
 {name:'雷霆剑客',stats:stats(100,100,100,112),
  basic:basic('挥斩','中距离剑斩',{reach:162,start:6,end:10,length:26,link:16,stop:5}),
  moves:[
   punch('奔雷刺','突进长剑直刺','rush',14,{speed:17,reach:162}),
   punch('弧光斩','挑剑击飞，截击跳跃','rise',15,{height:122,reach:154,speed:6,launch:10,cool:108}),
   superMove(punch('极电剑浪','突进七连斩，末剑击退','rush',3,{start:15,reach:162,height:96,speed:18,chip:1,push:2}),7,11,{damage:6,chip:2,stun:34,push:12})]},
 {name:'疾风弓手',stats:stats(96,100,105,122),
  closeMoves:[
   sequence(punch('穿风撞','踏步弓撞，反手横扫击退','bowRush',6,{start:7,reach:132,height:96,speed:14,chip:1,push:1,gain:8}),2,10,{damage:9,push:9,height:114}),
   punch('弦月挑','压低弓梢上挑，浮空可接拳追击','bowRise',13,{start:9,end:14,length:36,reach:148,height:107,speed:5,launch:10,cool:110})],
  basic:basic('射箭','平射可穿透普通火弹或冰弹，破弹冷却 1 秒',{type:'arrow',speed:27,height:106,start:9,end:9,length:22,damage:10,chip:2,stun:16,push:10,gain:10,stop:3}),
  moves:[
   shot('破风箭','高速破防，可穿透普通火弹或冰弹','arrow',13,{start:10,end:10,height:114,speed:29,push:12,stun:21,breaks:true}),
   shot('双弦','低位双箭，截击前进','echo',7,{height:68,speed:24,end:27,length:40,stun:10,gain:9,push:4,cool:110}),
   superMove(shot('千羽阵','三路交替，八箭连发','fan',3,{speed:21,heights:[35,95,158],push:1,chip:1}),8,11,{damage:6,push:6,stun:25})]},
 {name:'铁拳斗士',stats:stats(108,105,110,98),
  basic:basic('重拳','近身重拳，迅速收招',{damage:7,length:21,link:13,stop:5}),
  moves:[
   punch('锁肘','扣住对手抡起砸地，破防倒地','grab',15,{reach:94,height:96,breaks:true,push:0,cool:120,elbow:true}),
   punch('铆肩','抗打突进到对手面前，肩撞后可接锁肘','armor',13,{speed:55,reach:92,end:11,height:103,push:3,length:29,approach:true}),
   superMove(punch('大力冲拳','全场冲刺挑空，落下时重拳轰飞','powerPunch',12,{start:23,speed:82,reach:146,height:96,chip:2,push:0,launch:15,stun:21}),2,36,{damage:17,height:101,heavy:true,force:24,stun:28})]},
 {name:'潮汐武僧',stats:stats(104,106,108,112),
  basic:basic('掌击','将对手推开',{reach:130,damage:7,push:8,length:23,link:15,stop:4}),
  moves:[
   punch('借浪','架招反击近身攻击，前段化解普通冰火弹','counter',16,{action:'block',reach:182,length:24,cool:104,deflect:true}),
   shot('退潮线','贴地慢波封路','wave',15,{start:10,end:10,height:28,speed:14}),
   superMove(shot('潮汐叠浪','六重浪涌，逐浪击退','echo',4,{chip:1,push:3,stun:24}),6,11,{chip:2,push:9})]},
 {name:'烈焰火人',stats:stats(101,116,101,103),
  basic:basic('火拳','格挡仍受少量伤害',{chip:2,start:6,end:9,length:24,link:15,stop:4}),
  moves:[
   shot('焰星','破防火弹，命中点燃','bolt',10,{start:8,end:8,length:28,speed:20,breaks:true,burn:burnDuration}),
   punch('燃芯','突进两连拳，刷新灼烧','rush',8,{hits:2,end:15,speed:11,push:4,gain:10,length:34,cool:120,burn:burnDuration}),
   superMove(punch('火拳冲击','聚火突进，六拳连打后爆燃击飞','fireRush',3.5,{start:16,speed:30,reach:147,height:104,push:2,chip:1,burn:150,stun:21}),7,12,{damage:6,heavy:true,launch:10,force:17,push:9})]},
 {name:'极寒冰人',stats:stats(105,92,110,90),
  basic:basic('冰拳','命中延长硬直',{stun:17,push:4,damage:6,start:6,end:9,length:27,link:17,stop:5}),
  moves:[
   {name:'冰层防御',hint:'持续 3 秒，挡下所有攻击，包括投技与必杀',action:'block',type:'shield',start:0,end:7,length:8,shield:180,cool:600,reach:0},
   shot('霜晶','短冻 0.3 秒，寒霜减速 25% 共 1.5 秒','bolt',9,{start:8,end:8,length:31,speed:16,stun:18,push:2,chill:90,freeze:true}),
   superMove(shot('冰川涌','三重冰浪，冻结 3 秒','wave',7,{height:28,speed:21,chip:1,stun:180,push:1,freeze:true}),3,18,{damage:10,chip:3})]},
 {name:'暗影刺客',stats:stats(92,108,102,132),
  basic:basic('双刃','短刀快斩，可连三击',{reach:124,start:4,end:7,length:19,link:11,stop:4,damage:6,push:3,stun:9,gain:10}),
  moves:[
   kick('潜影','滑铲突入，避开高拳和中高位飞弹','slide',16,{height:35,speed:18,length:28}),
   shot('离影','后撤发射破防飞刃','fade',15,{start:10,end:10,speed:24,push:10,breaks:true,cool:99}),
   superMove(punch('暗夜追袭','突进八连刺，末击重创','rush',3,{start:10,reach:133,height:98,speed:28,chip:1,stun:14,push:2}),8,9,{damage:6.5,push:9,stun:18})]},
 {name:'岩锤卫士',stats:stats(112,100,110,85),
  basic:basic('锤击','蓄势横扫，大幅击退',{reach:175,height:96,start:12,end:17,length:36,stop:6,damage:11,chip:1,push:10,stun:17,gain:18}),
  moves:[
   punch('断层','举锤挑飞，震退对手','rise',11,{height:122,reach:146,speed:9,launch:7,push:11,length:42,cool:132}),
   kick('裂台','锤击地面，震荡前方','slam',11,{height:24,reach:258,stun:22,length:46}),
   superMove(punch('撼山擒','破防连擒，第四击抛飞','grab',5,{start:13,speed:24,reach:106,breaks:true,push:0,height:96,stun:23}),4,17,{damage:8,launch:12,push:13,stun:25})]},
 {name:'星辉法师',stats:stats(92,108,106,108),
  basic:basic('法击','法杖横击，中距离牵制',{reach:152,damage:7,start:7,end:10,push:7,length:28,link:17,stop:5}),
  moves:[
   punch('折光','法杖双击，挥杖挡开普通冰火弹','flurry',8,{speed:13,hits:2,end:15,push:3,gain:9,length:23,reach:152,deflect:true}),
   kick('日轮','腾空两次连击','leap',9,{speed:10,hits:2,end:19,height:48,push:3,gain:11,cool:105,length:40}),
   superMove(shot('晨光破幕','六道光束，穿透防守','pierce',3,{speed:27,push:3,breaks:true,stun:20}),6,11,{damage:7,push:10,stun:32})]}
];
// ↓ then forward + punch / ↓ then back + kick. Share U / H resources so
// choosing a different route doesn't bypass recovery or add free damage.
const techniques=[
 [sequence(punch('雷切','低斩接挑剑','rush',6,{start:7,height:69,reach:158,speed:14,push:1,gain:9,cool:119}),2,9,{height:110,damage:9,launch:8,push:7}),
  kick('燕返','撤步迎击，反踢挑空','retreat',13,{reach:177,height:128,launch:10,push:5,cool:125})],
 [shot('穿林箭','贴地快箭，打断突进','arrow',10,{start:9,end:9,height:32,speed:26,length:33,stun:20,cool:100}),
  sequence(shot('回风弦','退步两箭，先高后低','fade',6,{speed:21,heights:[132,53],push:3,gain:9,cool:156}),2,10,{damage:7,push:8})],
 [sequence(punch('锻钢连打','进步两拳，末拳破防','rush',6,{start:8,speed:10,reach:119,push:1,gain:9,cool:133}),2,10,{damage:10,breaks:true,push:10}),
  kick('冲炉膝','顶住攻击，膝撞挑飞','armor',15,{speed:4,reach:102,launch:9,stun:20,length:44,cool:155})],
 [punch('擒浪手','近身破防，背掌抛飞','grab',16,{reach:103,speed:4,height:88,breaks:true,launch:9,push:7,cool:144}),
  sequence(shot('回澜','近身双浪，第二浪击退','wave',7,{height:41,speed:15,range:435,push:2,gain:9,cool:145}),2,12,{damage:9,push:10})],
 [punch('燎原突','突肩破防，近身点燃','rush',10,{start:10,end:13,speed:16,reach:106,breaks:true,burn:burnDuration,push:8,cool:142,length:40}),
  kick('焚空旋','腾空踢飞，点燃对手','rise',11,{height:104,speed:5,launch:11,burn:burnDuration,cool:134})],
 [punch('冰裂掌','踏步出掌，寒气震退近敌','rush',13,{speed:10,reach:137,height:96,stun:17,push:13,cool:138}),
  shot('冰棱破','冰棱沿地刺出，挑空对手','wave',11,{height:24,range:545,speed:18,stun:16,launch:8,push:1,cool:168})],
 [sequence(punch('掠影刃','伏身掠过高拳，连刺两刀','slide',5,{speed:18,start:7,reach:122,height:56,push:1,gain:8,cool:115}),2,8,{damage:8,push:6}),
  sequence(kick('夜隼','跃起连踢，二段击退','leap',6,{start:8,height:50,speed:6,push:2,gain:9,cool:131}),2,9,{damage:8,push:9})],
 [punch('崩岳','蓄力破防，重锤砸退','crush',18,{start:18,end:22,length:51,height:86,reach:197,push:14,breaks:true,cool:172}),
  shot('地脉','踏地震波，近程挑飞','wave',13,{speed:16,range:365,height:29,launch:8,push:6,cool:149})],
 [sequence(shot('双星轨','高低双星，封锁跳跃','fan',6,{heights:[151,70],speed:20,push:2,gain:8,cool:129}),2,10,{damage:8,push:6}),
  shot('星移','后撤穿刺，击退追兵','fade',13,{speed:25,height:92,push:11,breaks:true,cool:151})]
];
// Only this route may cancel a clean hit early. A block, armored contact
// or whiff leaves time for retaliation. Keep one source for the move book.
const quickCooldown=30; // 60 Hz
const followUps=[3,3,3,3,4,3,3,1,0];
styles.forEach((style,i)=>{
 style.moves.push(...techniques[i]);
 style.follow=followUps[i];
 const slot=[0,0,1,1,0,1,0,1,0][i];
 for(const move of [style.moves[slot],style.closeMoves?.[slot]]){
  if(!move)continue;
  move.cool=quickCooldown;
  move.hint='0.5s · '+move.hint;
 }
});
export const commandNames={
 forward:['突进拳','冲膝踢'],back:['撤步拳','专属挑空'],air:['腾空拳','飞身踢'],low:['蹲直拳','扫堂腿']
};
// Directional attacks share the user's weapon, range and strength. Bake each
// set once so collision checks, previews and drawing all read the same data.
const commandSets=styles.map(({basic:b},id)=>{
 const weight=id===7?4:id===6?-1:0;
 const jab=(variant,start,end,length,height,reach,damage,extra={})=>{
  const delay=variant==='air'?0:weight;
  const m={...b,name:commandNames[variant][0],height,reach:(b.reach||112)+reach,
   start:start+delay,end:end+delay,length:length+delay,damage:b.damage+damage,...extra};
  if(b.type==='arrow'){
   const [release,duration,speed]={
    forward:[11,34,24],back:[12,35,22],air:[9,28,18],low:[9,30,17]
   }[variant];
   return {...m,reach:undefined,start:release,end:release,length:duration,speed,height:variant==='air'?106:height};
  }
  return m;
 };
 const leg=(variant,start,end,length,height,reach,damage,extra={})=>({...attacks.kick,
  name:commandNames[variant][1],action:'kick',start,end,length,height,reach,damage,...extra});
 return {
  forward:{
   punch:jab('forward',7,11,27,111,8,3,{stun:14,push:8}),
   kick:leg('forward',10,14,33,96,132,13,{stun:18,push:10})},
  back:{
   punch:jab('back',9,13,30,134,17,2,{launch:5,push:6})},
  air:{
   punch:jab('air',5,10,22,60,8,1,{stun:13,push:6}),
   kick:leg('air',8,13,25,34,156,12,{stun:15,push:8})},
  low:{
   punch:jab('low',5,9,21,68,-7,-1,{stun:10,push:4}),
   kick:leg('low',10,14,32,32,165,10,{stun:21,push:5})}
 };
});
// Air strings use the same animation clock and contact windows as standing
// attacks. Each weapon has its own reach, wind-up and launch trajectory.
// Width, point of contact and initial vertical impulse for each back+K.
const launchers=[
 ['惊雷撩剑',171,111,9],['穿云弓',165,119,8],['升龙铁拳',144,125,9],
 ['涌泉掌',155,84,8],['爆炎升拳',151,121,9],['冰柱破',174,32,9],
 ['逆月双刃',151,101,8],['裂地抡锤',177,83,9],['星轨升腾',169,78,8]
];
const aerials=[
 ['飞雷挑','断空斩',5,175,8,17],
 ['燕翎矢','逐风蹴',4,193,7,15],
 ['碎铁勾','破城膝',6,119,9,21],
 ['升潮掌','翻江腿',5,136,8,18],
 ['燃空拳','焰轮踢',5,123,9,18],
 ['霜牙掌','冰崖踢',6,139,8,16],
 ['穿影刺','残月刃',4,127,7,17],
 ['擎山锤','坠岩击',7,179,10,23],
 ['摘星杖','流星落',6,155,8,19]
];
for(const [id,[lift,finish,start,reach,up,force]] of aerials.entries()){
 const [name,width,height,launch]=launchers[id];
 styles[id].launcher={...attacks.kick,name,action:'punch',type:'launcher',
  start:8,end:13,length:31,height,reach:width,launch,damage:10,push:7,stop:5};
 const weapon=[0,6,7,8].includes(id);
 const make=(name,heavy)=>{
  const first=start+(heavy?2:0);
  return {name,action:heavy&&!weapon?'kick':'punch',type:'pursuit',heavy,
   start:first,end:first+3,length:first+(heavy?21:15),height:heavy?111:100,
   reach:heavy&&!weapon?146:reach,projectile:id===1&&!heavy,speed:30,damage:heavy?11:6,stop:heavy?9:5,
   chip:0,stun:15,push:0,gain:6,up,force,burn:id===4&&heavy?60:0};
 };
 styles[id].airMoves=[make(lift,false),make(finish,true)];
}
const toss=punch('过肩摔','贴身破防','grab',12,{reach:93,height:89,breaks:true,start:6,end:8,length:35,launch:10,throw:true});
// A room may still have the former ranged sword finisher in progress.
// Extend the follow-through, leaving the contact frame and deliberate
// cancels intact. A multi-hit sequence only slows after the last blow.
for(const id of [0,1,6,7,8]){
 const kit=styles[id];
 const moves=[kit.basic,kit.launcher,...kit.airMoves,...kit.moves,
  ...Object.values(commandSets[id]).map(set=>set.punch)];
 for(const m of moves){
  if(m.action==='kick'&&m.type!=='slam')continue;
  m.flourish=id===7?7:id===6?4:5;
  m.length+=m.flourish;
 }
}
export function poseAge(m,t){
 if(!m?.flourish||t<=m.end)return t;
 return m.end+(t-m.end)*(1-m.flourish/(m.length-m.end));
}
const legacyBlade=shot('极电剑浪','','bolt',24,{gain:0,chip:6,stun:34,push:12});
const bowBlows=Object.fromEntries([
 ['','弓背横击',117,104,6,8],['forward','踏步弓撞',145,97,8,10],
 ['back','回身弓挑',136,125,7,8],['air','落弓击',126,43,7,8],['low','弓梢扫',124,37,6,7]
].map(([key,name,reach,height,start,damage])=>[key,{...attacks.punch,name,action:'punch',
 type:'bowStrike',reach,height,start,end:start+5,damage,length:25,link:15,stop:5}]));
export function moveFor(p){
 if(p.style===1&&p.bash&&p.action==='punch'&&p.skill<0&&Object.hasOwn(bowBlows,p.variant))return bowBlows[p.variant];
 if(p.variant==='launcher'||p.variant==='back'&&p.action==='kick')return styles[p.style].launcher;
 if(p.style===0&&p.action==='special'&&p.skill===2)return legacyBlade;
 if(p.skill>=0)return (p.closeCast&&styles[p.style].closeMoves?.[p.skill])||styles[p.style].moves[p.skill];
 if(p.variant==='throw')return toss;
 if(p.variant==='lift'||p.variant==='drive')return styles[p.style].airMoves[Number(p.variant==='drive')];
 if(p.variant)return commandSets[p.style][p.variant]?.[p.action];
 return p.action==='punch'?styles[p.style].basic:attacks[p.action];
}

const clampX=x=>Math.max(arenaLeft,Math.min(arenaRight,x));
const recharge=(p,n)=>{if(!p.form)p.energy=Math.min(100,p.energy+n)};

function fighter(x,dir,style){
 const maxHp=barCount*styles[style].stats.hp;
 return {x,y:0,dir,vx:0,vy:0,pace:0,maxHp,hp:maxHp,energy:0,form:0,freeze:0,chill:0,burn:0,finisherTicks:0,finisherBy:-1,action:'idle',age:0,combo:0,
  style,skill:-1,cool:[0,0],tap:0,tapUntil:0,dash:0,contacts:0,contactAt:0,
  guard:false,crouch:false,hitHeight:100,buffered:0,variant:'',phaseCd:0,ultimateReady:false,superArmor:false,
  lastHit:-100,lastPress:-100,keys:0,queued:0,until:0,stun:0,push:0,landed:false,chain:0};
}
function stage(ids){
 const index=i=>Number.isInteger(ids?.[i])&&styles[ids[i]]?ids[i]:i;
 return {phase:'intro',wait:120,clock:roundSeconds*60,players:[fighter(285,1,index(0)),fighter(675,-1,index(1))],
  roundWinner:null,hitstop:0,cutin:null,shots:[],effects:[]};
}
export function initial(ids=[0,1]){
 return {tick:0,pausedTicks:0,round:1,wins:[0,0],winner:null,...stage(ids)};
}
function pose(p,action){
 if(p.action!==action){p.action=action;p.age=0}
}
function effect(s,side,kind,x,y,skill=s.players[side].skill,stop=0){
 s.effects.push({side,kind,x,y,age:0,skill,style:s.players[side].style,stop});
}
function commandMotion(p,move,dx,other){
 const t=p.age;
 if(move.type==='launcher'){
  if(t<5)p.vx=-p.dir*3;
  return;
 }
 if(move.type==='pursuit'){
  if(t<=move.start&&!p.landed){
   const gap=(other.x-p.x)*p.dir;
   p.vx=p.dir*Math.max(0,Math.min(14,gap-84))||0;
   if(!t)p.vy=verticalSpeed(p.y,Math.max(8,Math.min(16,Math.ceil((other.y-p.y)/5)+6)));
  }
  return;
 }
 p.crouch=p.variant==='low'&&t<=move.end;
 if(p.variant==='air'&&p.y+p.vy>0){
  p.vx=dx*4;
  // Follow the striking limb down from the apex. A jump attack can connect
  // after takeoff without an invisible hitbox beneath the character's feet.
  if(t===move.start-3&&p.y>132&&move.type!=='arrow')p.vy=Math.min(p.vy,-10);
  if(t===move.start&&p.y>95&&move.type!=='arrow')p.vy=Math.min(p.vy,-7);
 }
 if(p.landed)return;
 if(p.variant==='forward'&&t<move.start)p.vx=p.dir*(p.action==='kick'?7:6);
 if(p.variant==='back'&&t<5)p.vx=-p.dir*(p.action==='kick'?3:5);
 if(p.variant==='low'&&p.action==='kick'&&t<move.start)p.vx=p.dir;
}
function air(p){
 p.y+=p.vy;
 if(p.y<=0){p.y=0;p.vy=0;p.doubleJump=false}
 else p.vy--;
}
function motion(p,m,target){
 const {type,end,speed}=m;
 const t=p.age;
 if(m.approach){
  const gap=(target.x-p.x)*p.dir;
  if(!p.landed&&t<=end&&gap>73)p.vx=p.dir*Math.min(speed,gap-73);
  return;
 }
 if(type==='powerPunch'){
  const gap=(target.x-p.x)*p.dir;
  if(t>=5&&t<=m.start)p.vx=p.dir*Math.min(speed,Math.max(0,Math.ceil((gap-96)/(m.start-t+1))))||0;
  else if(target.flight?.uppercut&&t>m.start+6)p.vx=p.dir*Math.min(11,Math.max(0,gap-94))||0;
  return;
 }
 if(type==='fade'&&t<12)p.vx=-p.dir*8;
 else if(type==='retreat'&&t<6)p.vx=-p.dir*6;
 else if(type==='rise'){
  if(t===5)p.vy=p.style===0?10:6;
  if(t<10)p.vx=p.dir*(speed||4);
 }else if(type==='leap'){
  if(t===1)p.vy=11;
  if(t<19)p.vx=p.dir*speed;
 }else if(m.action!=='special'&&m.interval){
  // Dash up to striking distance, then step in with each swing. Never
  // shove the opponent simply by advancing, or chase a successful cross-up.
  if(!t||t>end||p.landed||type==='fireRush'&&t<5)return;
  const pace=t<=m.start?speed:(t-m.start)%m.interval>=m.interval-3?5:0;
  const gap=(target.x-p.x)*p.dir;
  const space=gap-Math.round(m.reach*.7);
  if(pace&&space>0)p.vx=p.dir*Math.min(pace,space);
 }else if(m.action!=='special'&&t<=end&&speed&&!p.landed){
  p.vx=p.dir*speed;
 }
}
const attackMask=p=>PUNCH|KICK|(p.cool[0]?0:128)|(p.cool[1]?0:256);
const skillIndex=intent=>intent&SPECIAL?2:intent&128?0:intent&256?1:intent&QUARTER_F?3:intent&QUARTER_B?4:-1;
// A key down is one attack, even during impact. Ignore overlapping presses
// less than 100 ms apart instead of turning a flurry into a stored combo.
function press(s,p,keys){
 keys&=4095|16384;
 let edge=keys&~p.keys;
 p.keys=keys;
 const now=combatTick(s);
 if(edge&attackMask(p)){
  if(now-p.lastPress<6)edge&=p.action==='hurt'||p.action==='down'||p.action==='rise'?~(PUNCH|KICK):~STRIKES;
  p.lastPress=now;
 }
 // Sample before hit stop buffering. A short diagonal and button can arrive
 // together when the network combines several taps in one update.
 const dx=Number(!!(keys&RIGHT))-Number(!!(keys&LEFT));
 if(p.y||keys&JUMP||edge&(PHASE|SPECIAL|FORM|128|256)){
  p.motion=null;
 }else{
  if(p.motion&&now>p.motion.until)p.motion=null;
  if(keys&CROUCH&&!dx)p.motion={dir:0,until:now+18};
  if(dx){
   const dir=dx*p.dir;
   if(p.motion?.dir===0||edge&CROUCH){
    p.motion={dir,until:p.motion?.until??now+18};
   }else if(p.motion&&p.motion.dir!==dir)p.motion=null;
  }else if(p.motion?.dir){
   // Allow six frames after the thumb leaves the stick. Holding the final
   // direction keeps the full 0.3s input window, even on a slow connection.
   p.motion.until=Math.min(now+5,p.motion.until);
  }
  if(edge&(PUNCH|KICK)){
   if(p.motion?.dir===1&&edge&PUNCH&&!p.cool[0])edge|=QUARTER_F;
   if(p.motion?.dir===-1&&edge&KICK&&!p.cool[1])edge|=QUARTER_B;
   p.motion=null;
  }
 }
 return edge;
}
function control(s,side,keys){
 const p=s.players[side];
 const now=combatTick(s);
 const buffered=p.buffered;
 const pressed=press(s,p,keys)|buffered;
 // Snapshot stance at attack startup. Switching never converts a flying arrow.
 if(p.style===1&&pressed&16384)p.closeBow=!p.closeBow;
 keys|=buffered;
 p.buffered=0;
 const dx=Number(!!(keys&RIGHT))-Number(!!(keys&LEFT));
 p.vx=0;
 p.guard=p.crouch=false;
 const tech=!!(pressed&PHASE)||((keys&(PUNCH|KICK))===(PUNCH|KICK)&&!!(pressed&(PUNCH|KICK)));
 // Preserve a single deliberate skill across hit stun and knockdown. A fresh
 // skill replaces the pending one. Never store a skill that was cooling down.
 const waiting=p.flight||p.stun>0||['down','rise','recover'].includes(p.action);
 if(p.reply&&(now>p.reply.until||p.reply.key===SPECIAL&&(!p.form||!p.ultimateReady)))p.reply=null;
 if(waiting){
  const ready=pressed&((attackMask(p)&384)|(p.form&&p.ultimateReady?SPECIAL:0));
  if(ready&&p.freeze<=30)p.reply={key:ready&SPECIAL?SPECIAL:ready&128?128:256,until:now+42};
  if(tech)p.reply=null;
 }
 // Escape a grounded pressure string at the cost of the normal phase
 // cooldown. A cinematic, a frozen victim or an ultimate still takes priority.
 const foe=s.players[1-side];
 if(p.stun&&!p.flight&&!p.y&&!p.freeze&&!p.phaseCd&&pressed&PHASE&&
    foe.combo>=2&&!foe.superArmor&&!p.superStun){
  p.stun=p.push=0;
  p.dir=Math.sign(foe.x-p.x)||p.dir;
  p.dash=dx||-p.dir;p.vx=p.dash*phaseSpeed;p.phaseCd=phaseCooldown;
  p.queued=0;foe.combo=0;pose(p,'phase');effect(s,side,'phase',p.x,72);return;
 }
 if(p.flight){
  if(tech&&!p.flight.uppercut&&!p.freeze&&p.vy<0&&p.flight.left>0&&!p.flight.wall&&!p.phaseCd){
   p.flight=null;p.stun=p.push=p.queued=0;p.phaseCd=phaseCooldown;
   p.doubleJump=true;p.vx=dx*7;p.vy=p.y<26?-5:p.y>143?0:4;
   pose(p,'recover');effect(s,side,'phase',p.x,p.y+45);return;
  }
  p.vx=p.flight.speed;p.queued=0;p.motion=null;return;
 }
 if(p.action==='recover'&&p.age<10){
  p.vx=dx*6;p.queued=0;return;
 }
 if(p.action==='down'||p.action==='rise'){
  p.queued=0;p.motion=null;
  if(p.action==='down'){
   if(tech&&!p.phaseCd){p.age=18;p.phaseCd=phaseCooldown}
   if(p.age>=18){pose(p,'rise');p.dir=Math.sign(s.players[1-side].x-p.x)||p.dir}
   return;
  }
  if(p.age<14)return;
  pose(p,'idle');
 }
 const move=moveFor(p);
 // Buffer only the end of recovery. Confirming a hit grants a little extra
 // time to choose a follow-up, never an automatic attack after a long stun.
 const moves=attackMask(p)|(p.cool[0]?0:QUARTER_F)|(p.cool[1]?0:QUARTER_B)|
  (p.ultimateReady&&p.form?SPECIAL:0)|(p.energy===100&&!p.form?FORM:0)|(p.phaseCd?0:PHASE);
 if(now>p.until)p.queued=0;
 // A stick can cross the jump sector on the same frame as a thumb tap,
 // or while the tap is waiting for recovery. Only J/K use jumping attacks.
 const fresh=pressed&moves;
 if(fresh&&!waiting)p.reply=null;
 if(fresh||((pressed&JUMP)&&!(p.queued&GROUND_KEYS))){
  const jumpBit=fresh&GROUND_KEYS?0:pressed&JUMP;
  p.queued=fresh|jumpBit|(keys&(LEFT|RIGHT|CROUCH));
  const recovery=move?move.length-p.age:p.stun;
  const airLink=p.variant==='lift'||p.variant==='launcher';
  const attackBuffer=(fresh&GROUND_SKILLS)?16:(buffered&STRIKES)||airLink?11:5;
  const controlBuffer=buffered&p.queued?Math.max(9,recovery):9;
  p.until=now+(p.queued&STRIKES?attackBuffer:controlBuffer);
 }
 // Already in a normal jump? Keep one ready skill through landing, never
 // extend it through hit stun, a launcher or another attack.
 if(p.y&&p.action==='jump'&&(p.queued&GROUND_SKILLS))p.until=Math.max(p.until,now+1);
 if(p.stun>0){
  p.stun--;
  if(p.stun>0)return;
 }
 if(p.reply&&!p.y){
  if(p.reply.key&moves){p.queued=p.reply.key;p.until=now+3}
  p.reply=null;
 }
 if(p.y&&p.action==='hurt'&&p.reply)return;
 if(p.action==='phase'&&p.age<phaseTicks){p.vx=p.dash*phaseSpeed;return}
 const intent=p.queued&moves;
 const route=skillIndex(intent);
 const other=s.players[1-side],flight=other.flight;
 const pursuit=!p.superArmor&&flight&&flight.left>0&&!flight.wall&&route<0&&
  (intent===PUNCH||intent===KICK)&&Math.abs(other.x-p.x)<245&&
  (!move||p.age>=move.length||p.landed&&p.age>=p.contactAt+2);
 const superCancel=route===2&&p.skill!==2&&p.clean&&p.landed&&!p.y&&move&&p.age>=p.contactAt+2;
 const flourishCancel=move?.flourish&&p.age>=move.length-move.flourish&&(intent||p.queued&JUMP);
 const shoulderLink=move?.approach&&p.clean&&p.landed&&route===0&&p.age>=p.contactAt+5;
 // A fresh press after cooldown can skip the cosmetic recovery tail.
 const repeatQuick=route>=0&&route===p.skill&&move?.cool===quickCooldown&&p.age>move.end&&!p.y;
 const cancel=repeatQuick||shoulderLink||flourishCancel||superCancel||p.skill===-1&&!p.variant&&p.action==='punch'&&p.age<move.length&&
  (route===styles[p.style].follow?p.linkAt>0&&p.age>=p.linkAt:
   p.landed&&p.age>=move.link&&((intent&(KICK|GROUND_SKILLS))||(intent&PUNCH&&p.chain<(p.style===6?3:2))));
 const missed=move?.type==='powerPunch'&&!p.clean&&p.age>=move.start+19;
 if(move&&!missed&&p.age<move.length&&!cancel&&!pursuit){
  p.guard=p.action==='block'&&!move.shield;
  if(p.skill>=0)motion(p,move,s.players[1-side]);
  else if(p.variant)commandMotion(p,move,dx,other);
  else if(p.y)p.vx=dx*4;
  else if(move.type==='arrow')p.vx=dx;
  else if(p.age<move.start&&p.action!=='special')p.vx=p.dir*2+dx*2;
  else if(p.age>move.end)p.vx=dx*2;
  return;
 }
 p.skill=-1;p.variant='';p.superArmor=false;
 p.dir=Math.sign(s.players[1-side].x-p.x)||p.dir;
 const direction=p.queued&(LEFT|RIGHT);
 const steer=direction===LEFT?-1:direction===RIGHT?1:dx;
 if(!p.y&&intent&PHASE){
  p.dash=steer||p.dir;
  p.vx=p.dash*phaseSpeed;p.phaseCd=phaseCooldown;
  p.push=p.tap=p.queued=0;
  pose(p,'phase');effect(s,side,'phase',p.x,72);
  return;
 }
 if(!p.y&&intent&FORM){
  p.energy=0;p.form=formTicks;p.ultimateReady=true;
  p.queued=0;
  effect(s,side,'form',p.x,84);
 }
 const jump=!pursuit&&!!(p.queued&JUMP)&&(!p.y||p.action==='jump'&&!p.doubleJump);
 // Down alone slips high strikes. Down + back or guard also covers lows.
 // A fresh attack or jump can leave the crouch without releasing Ctrl.
 if(!p.y&&(keys&GUARD||keys&CROUCH&&!intent&&!jump)){
  p.crouch=!!(keys&CROUCH);
  p.guard=!!(keys&GUARD)||dx===-p.dir;
  pose(p,p.crouch?'crouch':'block');p.queued=0;return;
 }
 if(jump){
  p.queued=0;
  if(p.y){
   p.doubleJump=true;
   p.vy=verticalSpeed(p.y,16);
  }else p.vy=19;
  effect(s,side,'jump',p.x,p.y+1);
 }
 const airborne=p.y>0||p.vy>0;
 const index=airborne?-1:route;
 const closeMove=p.closeBow&&styles[p.style].closeMoves?.[index];
 const skill=closeMove||styles[p.style].moves[index];
 const grab=!airborne&&!skill&&!pursuit&&steer===p.dir&&(intent&48)===48;
 const launcher=!airborne&&!skill&&!pursuit&&steer===-p.dir&&!!(intent&KICK)&&!((keys|p.queued)&CROUCH);
 const action=launcher?'punch':pursuit?styles[p.style].airMoves[Number(intent===KICK)].action:
  grab?'punch':skill?skill.action:intent&KICK?'kick':intent&PUNCH?'punch':null;
 if(action){
  if(launcher)p.variant='launcher';
  else if(pursuit)p.variant=intent===KICK?'drive':'lift';
  else if(grab)p.variant='throw';
  else if(!skill)p.variant=airborne?'air':(keys|p.queued)&CROUCH?'low':steer===p.dir?'forward':steer?'back':'';
  p.chain=cancel&&!repeatQuick?p.chain+1:1;
  p.action=action;p.age=0;
  if(p.style===1)p.bash=!!(p.closeBow&&!skill&&!grab&&!pursuit&&!launcher&&action==='punch');
  p.queued=0;p.landed=p.clean=false;p.contacts=0;p.contactAt=0;p.linkAt=0;
  if(skill){
   p.skill=index;
   if(p.style===1)p.closeCast=!!closeMove;
   p.guard=action==='block'&&!skill.shield;
   if(skill.shield)p.shield=skill.shield;
   if(index===2){
    p.superArmor=true;
    p.ultimateReady=false;
    s.cutin??={left:cutinTicks,sides:[]};
    s.cutin.sides.push(side);
   }else p.cool[index>=3?index-3:index]=skill.cool;
   motion(p,skill,s.players[1-side]);
   effect(s,side,'burst',p.x,p.y+84);
  }else if(p.variant)commandMotion(p,moveFor(p),dx,other);
  else p.vx=p.style===1&&action==='punch'?dx:p.dir*2;
  return;
 }
 // A dash can be cancelled by jumping, guarding or attacking.
 p.guard=dx===-p.dir;
 if(p.action==='dash'&&p.age<9&&!airborne){p.vx=p.dash*(p.chill?10:13);return}
 if(!airborne&&dx&&(pressed&(LEFT|RIGHT))){
  if(dx===p.tap&&now<=p.tapUntil){
   p.tap=0;p.dash=dx;p.vx=dx*(p.chill?10:13);
   pose(p,'dash');effect(s,side,'dash',p.x,4);return;
  }
  p.tap=dx;p.tapUntil=now+13;
 }
 // Carry sub-pixel movement between ticks so even a 2% speed change
 // translates to real distance without introducing floating-point drift.
 if(airborne)p.vx=dx*4;
 else if(dx){
  p.pace+=Math.round(5*styles[p.style].stats.speed*(p.chill?.75:1));
  p.vx=dx*Math.floor(p.pace/100);
  p.pace%=100;
 }
 pose(p,airborne?'jump':dx?'walk':'idle');
}
function movePair(s){
 const [a,b]=s.players;
 const phasing=[a,b].filter(p=>p.action==='phase');
 if(phasing.length===1){
  const [p]=phasing,q=p===a?b:a;
  const gap=(q.x-p.x)*p.dash,exit=q.x+62*p.dash;
  // Don't cross if there's no room to reappear on the other side. Capping the
  // approach here avoids a visible jump backwards when a rival hugs the wall.
  if(gap>0&&(clampX(exit)!==exit||gap+62>(phaseTicks-p.age)*phaseSpeed)){
   p.vx=gap>62?p.dash*Math.min(phaseSpeed,gap-62):0;
  }
 }
 for(const p of [a,b]){
  p.x=clampX(p.x+p.vx+p.push);
  p.push-=Math.sign(p.push);
  const f=p.flight;
  if(f?.uppercut){
   // Bring even an airborne opponent back into the follow-up lane.
   const u=Math.min(1,++f.elapsed/styles[2].moves[2].interval);
   const y=Math.round((1-u)*f.from+u*24+4*u*(1-u)*(178-f.from*.55));
   p.vy=y-p.y;p.y=y;
   if(u===1)f.uppercut=false;
   continue;
  }
  air(p);
  if(!f)continue;
  if(f.toss>0&&!--f.toss)p.dir=Math.sign((p===a?b:a).x-p.x)||p.dir;
  const side=p===a?0:1;
  if(f.speed&&(p.x===arenaLeft&&f.speed<0||p.x===arenaRight&&f.speed>0)&&!f.bounced){
   f.bounced=true;f.wall=false;f.speed=-Math.sign(f.speed)*8;
   p.vy=verticalSpeed(p.y,p.y>110?3:11);p.age=0;
   s.hitstop=Math.max(s.hitstop,6);
   effect(s,side,'wall',p.x,p.y+70,-1,6);
  }else if(!p.y){
   p.flight=null;p.stun=p.vx=p.push=p.freeze=0;
   pose(p,'down');effect(s,side,'floor',p.x,3,-1,4);
  }
 }
 // Phase is intangible for the entire travel. Resolve the last step on the
 // moving fighter alone, never shoving a stationary rival into the wall.
 if(phasing.length===1){
  const [p]=phasing,q=p===a?b:a;
  const exit=Math.sign(p.x-q.x)||p.dash;
  const space=q.x+exit*62;
  if(p.age===phaseTicks-1&&Math.abs(q.x-p.x)<62){
   p.x=clampX(space)===space?space:q.x-exit*62;
  }
  if(p.age===phaseTicks-1)p.dir=Math.sign(q.x-p.x);
 }
 // A jump can swap sides in the movement pass. Retarget free stances before
 // checking contact so the old back direction becomes forward immediately.
 for(const p of [a,b]){
  if(p.y||p.skill>=0||!['idle','walk','crouch','block','dash'].includes(p.action))continue;
  const other=p===a?b:a;
  if((other.x-p.x)*p.dir<0){
   p.dir=-p.dir;
   const back=p.dir===1?LEFT:RIGHT;
   p.guard=!!(p.keys&GUARD)||(p.keys&(LEFT|RIGHT))===back;
  }
 }
 // Only let fighters cross when the jumping fighter clears the other torso.
 if(phasing.some(p=>p.age<phaseTicks-1)||a.flight?.toss||b.flight?.toss||Math.abs(a.y-b.y)>108||a.action==='down'||b.action==='down')return;
 const [left,right]=a.x<=b.x?[a,b]:[b,a];
 if(right.x-left.x<62){
  left.x=Math.max(arenaLeft,Math.min(arenaRight-62,Math.floor((left.x+right.x-62)/2)));
  right.x=left.x+62;
 }
}
function evades(target,y){
 return target.action==='phase'||target.action==='recover'||target.action==='down'||target.action==='rise'||
  target.flight&&(target.flight.left<=0||target.flight.wall)||
  y-target.y>=105&&target.crouch||y-target.y>=94&&moveFor(target)?.type==='slide'&&target.age<=16;
}
function strike(s,side,hits){
 const p=s.players[side],target=s.players[1-side],move=moveFor(p);
 // Protect startup and every active frame, including a simultaneous final
 // exchange. Projectiles already launched travel independently in recovery.
 p.superArmor=p.skill===2&&!!move&&p.age<=move.end&&
  (move.type!=='powerPunch'||p.age<=move.start||p.clean);
 if(!move||p.age<move.start||p.age>move.end||p.action==='block')return;
 const since=p.age-move.start;
 if(!since&&move.type==='launcher'){
  const gap=Math.min(move.reach,Math.max(54,(target.x-p.x)*p.dir));
  effect(s,side,'launch',p.x+gap*p.dir,0);
  s.effects.at(-1).dir=p.dir;
 }
 const index=move.interval?Math.floor(since/move.interval):0;
 const last=move.finish&&index===move.hits-1;
 if(move.type==='powerPunch'){
  if(!last&&since>0)return;
  if(last&&!p.clean)return;
 }
 if(p.action==='special'||move.type==='arrow'||move.projectile){
  const fire=move.interval?since%move.interval===0:since===0||(move.type==='echo'&&p.age===27);
  if(!fire)return;
  const sky=move.type==='meteor';
  const x=sky?target.x-p.dir*94:p.x+p.dir*64;
  const y=sky?285:move.heights?move.heights[index%move.heights.length]:p.y+move.height;
  s.shots.push({x,y,side,dir:p.dir,age:0,type:move.type,skill:p.skill,style:p.style,
   ...(move.interval?{released:p.age}:{}),
   ...(p.variant?{variant:p.variant}:{}),...(last?{last:true}:{})});
  effect(s,side,'burst',x,y);
  return;
 }
 // Timed strings have a separate four-frame contact window per swing. Missing
 // one cannot bunch later blows together or hit between animations.
 if(p.landed)return;
 if(move.interval){
  const offset=since%move.interval;
  if(offset>3||p.contactAt>=p.age-offset)return;
 }else if(p.contacts&&p.age-p.contactAt<7)return;
 const gap=(target.x-p.x)*p.dir;
 const height=last?move.finish.height??move.height:move.height;
 const y=p.y+(p.skill<0&&!p.variant&&p.y&&p.action==='kick'?41:height);
 if(gap<0||gap>move.reach||y<target.y+6||y>target.y+163)return;
 if(move.elbow&&(target.y||target.flight||target.superArmor||target.skill===2))return;
 if(move.type==='grab'&&(target.y>10||move.throw&&(target.stun||target.flight)))return;
 if(move.type==='pursuit'&&!target.flight)return;
 if(evades(target,y))return;
 hits.push({side,dir:p.dir,y,move,skill:p.skill,last,index});
 if(move.hits>1){
  p.contactAt=p.age;p.contacts++;
  p.landed=p.contacts===move.hits;
 }else {p.landed=true;p.contactAt=p.age}
}
// Resolve crossing paths before fighter contacts, independent of shot order.
function pierceBolts(s){
 if(s.shots.length<2)return;
 for(const arrow of s.shots){
  if(arrow.style!==1||arrow.type!=='arrow'||(arrow.skill!==-1&&arrow.skill!==0)||
     arrow.variant==='air'||arrow.variant==='low'||arrow.pierced)continue;
  const owner=s.players[arrow.side];
  if(owner.pierceCd)continue;
  const move=arrow.skill===0?styles[1].moves[0]:arrow.variant?commandSets[1][arrow.variant].punch:styles[1].basic;
  const speed=arrow.age?move.speed:0;
  let first=null,time=Infinity;
  for(const bolt of s.shots){
   if(bolt.piercedAway||bolt.type!=='bolt'||bolt.side===arrow.side||bolt.dir!==-arrow.dir||
      !(bolt.style===4&&bolt.skill===0||bolt.style===5&&bolt.skill===1)||
      Math.abs(bolt.y-arrow.y)>18)continue;
   const gap=(bolt.x-arrow.x)*arrow.dir;
   const approach=speed+(bolt.age?styles[bolt.style].moves[bolt.skill].speed:0);
   if(gap<0||gap>approach+10)continue;
   const at=Math.max(0,gap-10)/Math.max(1,approach);
   if(at<time){first=bolt;time=at}
  }
  if(first){
   owner.pierceCd=60;arrow.pierced=true;
   first.piercedAway=true;
   effect(s,arrow.side,'pierce',arrow.x+arrow.dir*speed*time,arrow.y,-1);
  }
 }
}
function projectiles(s,hits){
 pierceBolts(s);
 s.shots=s.shots.filter(shot=>{
  if(shot.piercedAway)return false;
  const target=s.players[1-shot.side];
  const kit=styles[shot.style??0];
  const move=kit===styles[0]&&shot.type==='bolt'?legacyBlade:
   shot.variant==='lift'?kit.airMoves[0]:shot.variant?commandSets[shot.style][shot.variant].punch:shot.skill===-1?kit.basic:kit.moves[shot.skill??2];
  if(move.projectile&&!target.flight)return false;
  const sky=move.type==='meteor';
  if(shot.age++){
   shot.x+=shot.dir*(sky?6:move.speed);
   if(sky)shot.y-=13;
   else if(shot.variant==='air')shot.y-=26;
  }
  if(!evades(target,shot.y)&&Math.abs(shot.x-target.x)<=45&&target.y<=shot.y+12&&target.y+174>=shot.y){
   const defense=moveFor(target);
   if(move.type==='bolt'&&(shot.style===4||shot.style===5)&&defense?.deflect&&
      target.age<=defense.end&&target.dir===-shot.dir){
    effect(s,1-shot.side,'guard',shot.x,shot.y,0);
    return false;
   }
   const owner=s.players[shot.side];
   if(move.projectile&&owner.variant==='lift'&&owner.age===move.start+shot.age-1){
    owner.landed=true;owner.contactAt=owner.age;
   }
   hits.push({...shot,move});
   return false;
  }
  return shot.x>=arenaLeft-76&&shot.x<=arenaRight+76&&shot.y>=0&&(!move.range||shot.age*move.speed<=move.range);
 });
}
function confirmContact(s,event){
 const {side,move,dir}=event;
 const target=s.players[1-side],defense=moveFor(target);
 const breaks=event.last?move.finish?.breaks??move.breaks:move.breaks;
 event.blocked=target.guard&&target.dir===-dir&&!breaks;
 event.armor=defense?.type==='armor'&&target.age<=defense.end&&!breaks;
}
// Pair short and long accents to keep the impact span, then hold the
// decisive pose. A dodged strike still occupies its own beat.
function impactPause(move,index){
 if(index===move.hits-1)return 11;
 if(!index||index===move.hits-2&&move.hits%2)return 7;
 return index%2?5:9;
}
function hit(s,{side,dir,y,move,skill=-1,last,blocked,armor,index,released,age}){
 if(last&&move.finish)move={...move,...move.finish};
 const attacker=s.players[side],target=s.players[1-side];
 // The first ice wave to connect owns the three-second freeze. Follow-up
 // waves deal damage without resetting either the freeze or its hit stun.
 if(skill===2&&move.freeze&&target.freeze&&target.finisherTicks&&target.finisherBy===attacker.style){
  move={...move,stun:target.freeze};
 }
 if(target.shield){
  recharge(attacker,move.gain?Math.min(8,move.gain):0);
  effect(s,1-side,'shield',target.x-dir*49,y,-1);
  return;
 }
 const defense=moveFor(target);
 const base=blocked?move.chip:armor?Math.ceil(move.damage/2):move.damage;
 const damage=Math.round(base*styles[attacker.style].stats.attack/styles[target.style].stats.defense);
 target.hp=Math.max(0,target.hp-damage);
 // One shared stop, even if several arrows connect on the same frame.
 const stop=blocked||armor?2:skill===2&&move.interval?
  impactPause(move,index??(released-move.start)/move.interval):skill===2||move.damage>=15?7:move.stop??5;
 s.hitstop=Math.max(s.hitstop,stop);
 target.hitHeight=Math.max(0,y-target.y);
 effect(s,side,blocked||armor?'guard':'hit',target.x-dir*(blocked?30:14),y,skill,stop);
 const push=blocked?3:move.push;
 target.push=armor||target.superArmor||!push?0:dir*push;
 // A jab bounced off a guard cannot loop into another fast jab. The attacker
 // can still commit to a slower kick or spend a skill to change the rhythm.
 if((blocked||armor)&&move===styles[attacker.style].basic&&move.reach)attacker.chain=3;
 if(blocked){
  recharge(attacker,move.gain?4:0);recharge(target,7);
  if(defense?.type==='counter'&&move.action!=='special'&&move.type!=='arrow'&&target.age<17){
   target.action='punch';target.age=0;target.push=0;target.guard=false;
   effect(s,1-side,'burst',target.x,112);
  }
  return;
 }
 recharge(attacker,move.gain);recharge(target,damage+2);
 if(!armor){
  // A landed finisher leaves a single, victim-bound trail. Subsequent
  // hits refresh it without keeping the defender stunned for its lifetime.
  if(skill===2){target.finisherBy=attacker.style;target.finisherTicks=finisherDuration}
  if(move.burn)target.burn=Math.max(target.burn,move.burn);
 }
 // A confirmed super trades at full damage, including fire. Keep its
 // timeline intact even against a launcher, grab or incoming ice shot.
 if(!armor&&!target.superArmor){
  target.superStun=skill===2;
  if(move.reach&&attacker.action!=='hurt')attacker.clean=true;
  // Contact belongs to this swing only. In particular a distant arrow
  // fired on the previous attack cannot unlock a later, unrelated shot.
  const style=styles[attacker.style];
  if((move===style.basic||move.type==='bowStrike')&&moveFor(attacker)===move&&!attacker.y&&!target.y&&
   (move.type!=='arrow'||attacker.age===move.start+age-1)){
   const next=style.moves[style.follow];
   // Keep the impact pose before cancelling recovery. Leave at least one
   // stun frame at the next contact for a correctly timed close-range link.
   const flight=next.action==='special'?2:0;
   const hold=Math.max(1,Math.min(3,move.stun-next.start-flight-1));
   attacker.linkAt=attacker.age+hold;
  }
  if(move.chill)target.chill=move.chill;
  if(move.freeze)target.freeze=Math.max(target.freeze,move.stun);
  // Give the defender an opening after a long uninterrupted string. At a wall
  // the striker absorbs some recoil rather than pinning the defender in place.
  // Timed supers end on their own and can only be used once per form.
  const extended=!move.interval&&attacker.combo>=3&&target.stun>0;
  target.stun=Math.max(extended?Math.min(6,move.stun):move.stun,target.freeze,attacker.superArmor?target.stun:0);
  if(extended&&move.reach&&(dir>0?target.x>arenaRight-59:target.x<arenaLeft+59))attacker.push=-dir*7;
  target.guard=target.crouch=false;
  target.action='hurt';target.age=0;target.vx=0;target.skill=-1;target.variant='';
  const f=target.flight;
  const sweep=move===commandSets[attacker.style].low.kick;
  if(move.type==='powerPunch'&&!last){
   target.flight={uppercut:true,elapsed:0,from:target.y,left:1,bounced:false,wall:false,speed:dir*5};
   target.vy=19;target.push=0;
  }else if(f&&skill===2&&move.type!=='powerPunch'){
   target.flight=null;target.vy=0;
  }else if(f||move.launch||sweep){
   const heavy=move.heavy||move.throw;
   const left=f?f.left-1:3;
   const speed=heavy?move.force||15:sweep?6:move.up?2:3;
   const up=move.throw?17:heavy?11:sweep?4:move.up?move.up+3:move.launch?move.launch+4:6;
   target.flight={left:sweep?0:left,bounced:!!f?.bounced,wall:!!heavy,speed:dir*speed};
   target.vy=verticalSpeed(target.y,up);
   target.push=0;
   if(move.throw){
    const behind=attacker.x-dir*74;
    if(clampX(behind)===behind){
     target.flight.toss=10;
     target.flight.speed=-dir*17;
    }
   }
  }else if(target.y)target.vy=Math.min(3,target.vy);
 }
 attacker.combo++;
 attacker.lastHit=combatTick(s);
}
// Grip and victim share one clock. Damage and KO belong to the landing,
// never the initial hand contact. Only scalar state crosses the network.
function catchElbow(s,side){
 const p=s.players[side],q=s.players[1-side];
 p.grip=1;p.vx=p.push=p.queued=0;
 q.caught=1;q.action='hurt';q.skill=-1;q.variant='';q.guard=q.crouch=false;
 q.stun=q.age=q.freeze=q.vx=q.vy=q.push=q.queued=q.combo=0;
 q.dir=-p.dir;q.motion=q.reply=null;
 s.hitstop=3;
 effect(s,side,'grip',q.x-p.dir*26,113,0,3);
}
function carryElbow(s,side,masks){
 const p=s.players[side],q=s.players[1-side],n=++p.grip;
 q.caught=n;
 for(const [i,a] of s.players.entries()){
  a.keys=masks[i]|0;a.buffered=0;
 }
 const lift=Math.max(0,Math.min(1,(n-6)/13));
 const drop=Math.max(0,(n-21)/9);
 const rise=lift*lift*(3-2*lift);
 const gap=58-31*rise+82*drop*drop;
 const center=clampX(p.x+p.dir*gap);
 q.x=center;
 if((center-p.x)*p.dir<gap-1)p.x=clampX(center-p.dir*gap);
 q.y=Math.round(87*rise*(1-drop*drop));
 // A ranged shot already in flight can break the hold.
 const incoming=[];
 projectiles(s,incoming);
 if(incoming.length){
  p.grip=q.caught=0;
  q.stun=5;q.vy=-3;
  for(const event of incoming){confirmContact(s,event);hit(s,event)}
  return;
 }
 if(n<30)return;
 p.grip=q.caught=0;p.age=17;
 hit(s,{side,dir:p.dir,y:20,move:styles[2].moves[0],skill:0});
 q.stun=q.push=q.vy=q.y=0;pose(q,'down');q.age=4;
 s.hitstop=10;
 effect(s,1-side,'slam',q.x,1,0,10);
}
function resolveContacts(s){
 // Always collect both sides before delivering damage. This also resolves
 // strikes already due on the activation frame after a cut-in resumes.
 const hits=[];
 strike(s,0,hits);strike(s,1,hits);
 projectiles(s,hits);
 // Confirm both sides before either hit can overwrite a simultaneous cast.
 for(const event of hits)confirmContact(s,event);
 for(const event of hits){
  if(event.move.elbow&&!s.players[1-event.side].shield){
   if(hits.length===1)catchElbow(s,event.side);
  }else hit(s,event);
 }
 for(const p of s.players)if(p.action==='hurt')p.combo=0;
}
function finishRound(s){
 const [a,b]=s.players;
 // Compare remaining life as a fraction of each character's own health bar.
 const margin=a.hp*b.maxHp-b.hp*a.maxHp;
 const w=margin===0?-1:margin>0?0:1;
 s.roundWinner=w;
 if(w!==-1)s.wins[w]++;
 s.phase='break';s.wait=126;
 s.shots=[];s.hitstop=0;s.cutin=null;
 s.players.forEach((p,i)=>{
  p.flight=p.reply=null;
  if(p.grip||p.caught){p.grip=p.caught=0;p.y=0}
  p.vx=p.push=p.stun=p.freeze=p.chill=p.burn=p.shield=p.form=0;p.skill=-1;
  p.finisherTicks=0;p.finisherBy=-1;
  p.guard=p.crouch=false;p.keys=p.buffered=p.queued=0;
  p.variant='';p.phaseCd=0;p.ultimateReady=p.superArmor=false;
  p.vy=Math.min(p.vy,0);
  pose(p,!p.hp?'ko':w===i?'win':w<0?'idle':'hurt');
 });
}
export function step(s,masks=[0,0]){
 if(s.phase==='over')return s;
 s.tick++;
 s.pausedTicks??=0;
 s.cutin??=null;
 if(s.cutin){
  s.pausedTicks++;
  // Sample releases and holds, but never queue attacks during the close-up.
  // A held button must be released before its next rising edge.
  s.players.forEach((p,i)=>{p.keys=masks[i]|0});
  if(--s.cutin.left===0){
   s.cutin=null;
   resolveContacts(s);
   if(s.players.some(p=>!p.hp))finishRound(s);
  }
  return s;
 }
 s.hitstop??=0;
 s.effects=s.effects.filter(e=>++e.age<18);
 for(const p of s.players){
  // Rooms opened before the styles update still use the original inputs.
  if(!p.cool)Object.assign(p,{style:s.players.indexOf(p),skill:p.action==='special'?2:-1,cool:[0,0]});
  p.maxHp??=100;p.pace??=0;p.burn??=0;p.freeze??=0;p.chill??=0;p.form??=0;
  p.hitHeight??=100;p.buffered??=0;p.guard??=p.action==='block';p.crouch??=false;
  p.variant??='';p.phaseCd??=0;p.ultimateReady??=false;
  p.lastPress??=-100;p.finisherTicks??=0;p.finisherBy??=-1;
  if(p.phaseCd>0)p.phaseCd--;
  if(p.pierceCd>0)p.pierceCd--;
  if(!s.hitstop)p.age++;
  // Charge elapsed time to the previous tick's form, even in hit stun.
  const rate=p.form>0?2:1;
  if(p.form>0&&--p.form===0)p.ultimateReady=false;
  for(let i=0;i<2;i++)if(p.cool[i]>0)p.cool[i]=Math.max(0,p.cool[i]-rate);
  if(combatTick(s)-p.lastHit>54)p.combo=0;
 }
 if(s.phase==='intro'){
  s.players.forEach((p,i)=>{p.keys=masks[i]|0});
  if(--s.wait===0)s.phase='fight';
 }else if(s.phase==='break'){
  s.players.forEach(air);
  if(--s.wait===0){
   const [a,b]=s.wins;
   if(a===2||b===2||s.round===3){
    s.winner=a===b?-1:a>b?0:1;
    s.phase='over';
   }else{
    s.round++;
    Object.assign(s,stage(s.players.map(p=>p.style)));
   }
  }
 }else{
  // Process existing timers before resolving new contacts. Reapplying fire
  // refreshes one timer. A weaker burn cannot shorten an existing one.
  for(const p of s.players){
   if(p.finisherTicks>0&&--p.finisherTicks===0)p.finisherBy=-1;
   if(p.chill>0)p.chill--;
   if(p.shield>0)p.shield--;
   if(p.freeze>0){
    p.freeze--;
    if(s.hitstop&&p.stun>0)p.stun--;
   }
   if(p.burn>0&&--p.burn%burnInterval===0&&!p.shield)p.hp=Math.max(0,p.hp-1);
  }
  if(s.hitstop){
   // Freeze poses and physical motion, never the match clock or timed effects.
   // Capture rising edges from both local and server-delivered short taps.
   s.hitstop--;
   s.players.forEach((p,i)=>{
    p.buffered|=press(s,p,masks[i]|0);
    if(p.queued)p.until++;
   });
  }else if(s.players[0].grip||s.players[1].grip){
   carryElbow(s,s.players[0].grip?0:1,masks);
  }else{
   control(s,0,masks[0]|0);control(s,1,masks[1]|0);
   movePair(s);
   // Freeze after both inputs have been accepted and before this frame's
   // contacts. A timeout or lethal burn still resolves immediately.
   if(!s.cutin||s.clock===1||s.players.some(p=>!p.hp))resolveContacts(s);
  }
  if(--s.clock===0||s.players.some(p=>!p.hp))finishRound(s);
 }
 return s;
}

// A deterministic sparring partner chooses a tactic every 12 ticks. It
// sometimes waits, misses a guard or steps back to leave a punish window.
export function bot(s,side=1){
 if(s.phase!=='fight')return 0;
 if(s.cutin)return s.players[side].keys;
 // Release buttons between decisions. The bot uses the same discrete input
 // edges and recovery windows as a human while movement stays continuous.
 const choice=tactic(s,side);
 return combatTick(s)%12===11?choice&~(STRIKES|SPECIAL|FORM|PHASE):choice;
}
function tactic(s,side){
 const p=s.players[side],q=s.players[1-side],d=Math.abs(q.x-p.x);
 const f=q.x>p.x?RIGHT:LEFT,b=f===RIGHT?LEFT:RIGHT;
 const tick=combatTick(s);
 let n=(Math.floor(tick/12)+side*211+s.round*31)|0;
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 const choice=((n^(n>>>16))>>>0)%100;
 // Phase through incoming guard-breaking shots when a guard would fail.
 if(!p.phaseCd&&!p.y&&choice<73&&s.shots.some(a=>a.side!==side&&
    a.dir*(p.x-a.x)>0&&Math.abs(a.x-p.x)<185&&a.skill>=0&&styles[a.style]?.moves[a.skill]?.breaks))
  return PHASE|f;
 if(s.shots.some(a=>a.side!==side&&Math.abs(a.x-p.x)<185)&&choice<73)
  return p.style===5&&!p.cool[0]&&!p.y?128:GUARD;
 if(p.style===5&&!p.cool[0]&&!p.y&&d<160&&attacks[q.action]&&choice<60)return 128;
 const available=m=>m.action==='special'?(!m.range||d<m.range):d<(m.reach+(m.speed||0)*(m.interval?m.start:m.end));
 const skills=styles[p.style].moves;
 if(q.flight&&!q.flight.wall&&q.flight.left&&d<215)
  return q.flight.left===2?KICK:PUNCH;
 // Wait out a visible shield instead of wasting a finisher into it.
 if(q.shield>0)return d<330?b:GUARD;
 if(p.style===1&&(!p.closeBow&&d<155||p.closeBow&&d>240))return 16384;
 if(d<93&&q.guard&&choice>72)return f|PUNCH|KICK;
 if(d<135&&choice>=84&&choice<92&&!q.crouch)return b|KICK;
 if(!p.form&&p.energy===100&&choice<71)return FORM;
 if(p.form&&p.ultimateReady&&available(skills[2])&&choice<71)return SPECIAL;
 if(p.y)return f|(d<158?KICK:0);
 if(!p.phaseCd&&choice>=94&&d<=116&&attacks[q.action])return PHASE|f;
 if(q.crouch&&choice<55&&d<=150)return CROUCH|KICK;
 // Briefly reset the distance between exchanges so a beginner can react.
 if(d<225&&(tick+side*53)%103<31)return d<152?b:0;
 for(const i of [choice%2,1-choice%2]){
  const m=p.closeBow?styles[p.style].closeMoves[i]:skills[i];
  // The practice opponent also has to crouch, turn and press the button.
  if(!p.cool[i]&&choice>=70&&choice<84&&available(skills[i+3]))
   return tick%12<2?CROUCH:i===0?f|PUNCH:b|KICK;
  if(!p.cool[i]&&choice>50&&choice<84&&available(m)&&
   (m.type!=='counter'||attacks[q.action]))return i===0?128:256;
 }
 if(p.style===1&&!p.closeBow&&d>153)return choice>35?PUNCH:b;
 if(p.style===1&&p.closeBow&&d<=153&&choice<50)return choice<32?PUNCH:KICK;
 if(d>164)return f|(d<246&&choice<23?JUMP:0);
 if(q.y&&choice<58||attacks[q.action]&&choice<34)return GUARD;
 if(choice>=83)return b;
 if(choice<25)return 0;
 if(d>133)return f;
 return d>102||choice<39?KICK:PUNCH;
}
