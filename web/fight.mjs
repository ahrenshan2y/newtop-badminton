import {fightLink,horizon} from './fight-net.mjs';
import {introFrame,introHUD} from './fight-cutin.mjs';
import {bindStick,bindStrike,mergePress} from './fight-stick.mjs';
import {watchRotation} from './fight-display.mjs';
import {initial,step,bot,styles,barCount,roundSeconds,formNames,formTicks,finisherDuration,commandNames,moveFor} from './fight-engine.mjs';
import {palette,movesFor} from './fight-picker.mjs';
import {drawFighters,prepare3D} from './fight-art.mjs';
import {available,avatar} from './chess-players.mjs';
export {initial};

export const rules=[
 '<strong>浮空连击</strong>　后＋腿挑空，松开后按拳追击，再按腿击飞。靠墙反弹时再按拳可补一击。一次浮空最多追击三次、反弹一次。',
 '<strong>空中防守</strong>　跳起后再按上可二段跳，空中按后防守。被挑空后下落时或倒地时按 L 或拳＋腿受身，可配合方向移动。受身单独冷却 1.2 秒，冰冻、强制击飞及追击耗尽时须等落地。',
 '<strong>必杀衔接</strong>　变身期间近战招式完整命中后，可按必杀跳过收招。每次变身仍限一次。',
 '<strong>投技与倒地</strong>　贴身向前同时按拳、腿可过肩摔。下＋腿扫倒对手。倒地和起身时短暂无敌，站稳后可以行动。',
 '<span class="ft-input-tip"><strong>地面指令</strong>　先下蹲，0.3 秒内接前＋拳或后＋腿。摇杆可从下滑到斜前或斜后。前为角色面朝方向，换边后相反。</span>',
 `每局 ${roundSeconds} 秒，三局两胜。每人 ${barCount} 条体力，全部耗尽即倒地。时间到时剩余体力比例较高者胜，三局胜场相同则平局。`,
 '<strong>1P / 联机</strong>　A D 移动，W 上跳，S 下蹲。J 拳击，K 腿击，L 虚化，U / H 技能，O 变身，I 必杀。',
 '<strong>同屏 2P</strong>　← → 移动，↑ 上跳，↓ 下蹲。1 拳击，2 腿击，3 虚化，4 / 7 技能，6 变身，5 必杀。支持小键盘。',
 '攻击键每按一次出一招，松开再按可衔接下一招。后退自动防守，下蹲加后退可蹲防。也可用 Ctrl 下蹲，同屏时 1P 用左 Ctrl，2P 用右 Ctrl。',
 '<strong>方向招式</strong>　配合方向按拳或腿，弓手按 P（同屏 2P 按 8）切换射箭与弓击，U、H 随形态切换并共用冷却。<br>'+
  [['前进','forward'],['后退','back'],['空中','air'],['下蹲','low']].map(([label,key])=>label+'　'+commandNames[key].join(' / ')).join('<br>'),
 '双击左或右快速冲刺。地面按 L 虚化，无冷却，每按一次移动一段，配合左右键短距离移动，可穿过对手。换边后防守方向随之改变。',
 `命中、受击和格挡积攒怒气。满怒后在地面按 O 变身 ${formTicks/60} 秒，期间按 I 可释放一次必杀。必杀出招前有 0.9 秒特写，期间双方计时暂停。变身结束，未用的必杀失效。变身时 U / H 冷却速度翻倍，不再积攒怒气。`,
 `必杀从起手至末击全程霸体，仍会扣血。受击时可预输入技能，连续受击可按 L 虚化脱身。末次命中后特效持续 ${finisherDuration/60} 秒。冰川涌冻结 ${styles[5].moves[2].stun/60} 秒。火拳冲击点燃 ${styles[4].moves[2].burn/60} 秒，普通点燃 2 秒，每半秒扣 1 点体力。`,
 '手机横放即可对战。左手摇杆移动、上跳或下蹲，右手同时点招。斜上和技能同时按，优先放技能。已经跳起时点可用的 U、H 或 I，落地出招。联机按 Enter 聊天，对战继续。娱乐对局不计入赛事积分。'
];
export function guide(g){
 const info=(g?.styles||[]).map((id,i)=>{
  const style=styles[id],second=g.mode==='local'&&i;
  const keys=[globalThis.matchMedia?.('(pointer:coarse)').matches?'拳':second?'1':'J',...movesFor(second)];
  const rows=[style.basic,...style.moves].map((move,j)=>{
   const shares=j>=4?'<em>与'+style.moves[j-4].name+'共用冷却</em>':'';
   return `<span class="ft-move-row"><kbd>${keys[j]}</kbd>
    <span><b>${move.name}</b>${shares}<small>${move.hint}</small></span></span>`;
  });
  return `<span class="ft-move-card ft-p${i}">
   <strong>${i?'蓝方':'红方'} · ${style.name}<small>${formNames[id]}</small></strong>
   <span class="ft-link"><b>近身连招</b>${keys[0]} 命中 → ${keys[style.follow+1]}　${style.moves[style.follow].name}</span>
   <span class="ft-link"><b>浮空连招</b>后＋腿 · ${style.launcher.name} → 拳 · ${style.airMoves[0].name} → 腿 · ${style.airMoves[1].name}</span>
   ${(style.closeMoves||[]).map((m,j)=>`<span class="ft-move-row"><kbd>${keys[j+1]}</kbd><span><b>近战 · ${m.name}</b><small>${m.hint} · 与${style.moves[j].name}共用冷却</small></span></span>`).join('')}${rows.slice(4).join('')}${rows.slice(0,4).join('')}</span>`;
 });
 return info.length?['<span class="ft-move-book">'+info.join('')+'</span>',...rules]:rules;
}

// Bit 8 remains reserved for older clients. Walking back now guards.
const labels=['左移','右移','上跳',null,'拳击','腿击','必杀','技能一','技能二','下蹲','虚化','变身',null,null,'切近战'];
const keys=['A','D','W',null,'J','K','I','U','H','S','L','O',null,null,'P'],digits=['←','→','↑',null,'1','2','5','4','7','↓','3','6',null,null,'8'];
const codes=keys.map(key=>key&&'Key'+key);
const second=['ArrowLeft','ArrowRight','ArrowUp',null,...digits.slice(4).map(key=>key==='↓'?'ArrowDown':'Digit'+key)];
const fps=1000/60;
function deck(side,local,id){
 const secondSeat=local&&side===1;
 const style=styles[id];
 const command=i=>{
  const skill=style.moves[[7,8,6].indexOf(i)],name=skill?.name||labels[i];
  const key=secondSeat?digits[i]:keys[i];
  const hint=i<2?'后退自动防守':i===4?style.basic.name+' · 可配合方向出招':i===5?'配合前后、跳跃或下蹲出腿':
   i===6?'变身后可用一次 · '+skill.hint:i===9?'配合后退蹲防':i===10?'配合左右键虚化穿过对手，无冷却':
   i===11?'满怒变身 '+formTicks/60+' 秒，解锁一次必杀':skill?.hint||name;
  const caption=i===6?`<span class="ft-finisher"><b>${name}</b><small>冷却中</small></span>`:`<span>${name}</span>`;
  return `<button data-bit="${1<<i}" data-side="${side}" title="${key} · ${i===6?name+' · ':''}${hint}" aria-label="${side+1}P ${labels[i]}${skill?' · '+name:''}"${i===6?' disabled':''}><kbd>${key}</kbd>${caption}${i===7||i===8||i===10?'<em></em>':''}</button>`;
 };
 return `<div class="ft-pad ft-p${side}" style="--tech:${palette[id]}"><b>${side+1}P</b>
 <span class="ft-stick" data-side="${side}" role="group" aria-label="${side+1}P 移动摇杆，上跳下蹲，左右移动"><i></i><i></i><i></i><i></i><b></b></span>
 <div class="ft-arrows">${[0,1,2,9].map(command).join('')}</div><div>${[4,5,10,7,8,11,6].map(command).join('')}${id===1?command(14):''}</div></div>`;
}
function gauges(i){
 return `<div class="ft-person ft-p${i}">
  <div class="ft-portrait"></div>
  <div class="ft-info">
   <div class="ft-label"><strong></strong><small></small><span><i></i><i></i></span></div>
   <div class="ft-life" role="meter" aria-label="${i+1}P 体力" aria-valuemin="0">
    ${'<div class="ft-bar"><span></span><i></i></div>'.repeat(barCount)}<b></b>
   </div>
   <div class="ft-status"><span class="ft-hitname" hidden></span><span class="ft-stance" hidden></span><span class="ft-pierceCd" hidden></span><span class="ft-shield" hidden></span><span class="ft-chill" hidden></span><span class="ft-freeze" hidden></span><span class="ft-burn" hidden></span></div>
  </div>
  <div class="ft-combo"></div>
  <div class="ft-power" role="meter" aria-label="${i+1}P 怒气" aria-valuemin="0" aria-valuemax="100"><b>怒气</b><i></i></div>
 </div>`;
}
const say=(node,text)=>{if(node.textContent!==text)node.textContent=text};
function gauge(parent,side,g,faces,hero){
 const root=parent.querySelector('.ft-person.ft-p'+side);
 const hp=root.querySelector('.ft-life'),power=root.querySelector('.ft-power'),combo=root.querySelector('.ft-combo');
 const bars=[...hp.querySelectorAll('.ft-bar')],total=hp.querySelector('b');
 const status=[['shield','冰层防御'],['pierceCd','破弹冷却'],['chill','寒霜减速'],['freeze','冰冻'],['burn','灼烧']].map(([key,title])=>{
  const badge=root.querySelector('.ft-'+key);
  let prev=0;
  return p=>{
   const tenths=Math.ceil((p[key]||0)/6);
   if(tenths===prev)return;
   prev=tenths;badge.hidden=!tenths;
   badge.textContent=tenths?title+' '+(tenths/10).toFixed(1)+'s':'';
  };
 });
 const marks=[...root.querySelectorAll('.ft-label i')];
 const name=g.names[side],tag=g.mode==='local'||g.online&&g.side!==side?side+1+'P':g.mode==='solo'&&side===1?'CPU':'你 · '+(side+1)+'P';
 root.querySelector('strong').textContent=name;
 root.querySelector('small').textContent=tag+' · '+styles[g.styles[side]].name;
 const picture=root.querySelector('.ft-portrait');
 function portrait(role){
  avatar(picture,role,name,g.mode==='solo'&&side===1);
  avatar(hero,role,name,g.mode==='solo'&&side===1);
  faces[side]=role?.face||null;
  const img=!role?.face&&picture.querySelector('img');
  if(img)img.decode().then(()=>{if(img.isConnected)faces[side]=img}).catch(()=>{});
 }
 portrait(g.roles?.[side]);
 if(g.online&&!g.peer&&g.playerIds?.[side]){
  available().then(players=>{if(root.isConnected)portrait(players.find(p=>p.id===g.playerIds[side]))});
 }
 const pad=parent.querySelector('.ft-pad.ft-p'+side);
 const swap=pad?.querySelector('[data-bit="16384"]');
 const jab=swap&&pad.querySelector('[data-bit="16"]');
 let lastBow;
 const ultimateKey=pad?.querySelector('[data-bit="64"]');
 const stance=root.querySelector('.ft-stance'),hitName=root.querySelector('.ft-hitname');
 const skills=[128,256].map(bit=>pad?.querySelector('[data-bit="'+bit+'"]'));
 const keySet=g.mode==='local'&&side?digits:keys;
 const touch=matchMedia('(pointer:coarse)').matches;
 const readyLabel=pad?'满怒 · '+(touch?'变身':keySet[11]+' 变身'):'满怒';
 const finisher=pad&&!touch?keySet[6]+' 必杀':'必杀';
 let life,capacity,energy,form,ultimate,wins,hits,pose='',lock;
 return s=>{
  const p=s.players[side];
  if(swap&&lastBow!==!!p.closeBow){
   lastBow=!!p.closeBow;
   const pair=lastBow?styles[1].closeMoves:styles[1].moves;
   for(const j of [0,1]){
    const button=skills[j],m=pair[j];
    say(button.querySelector('span'),m.name);
    button.title=keySet[7+j]+' · '+m.hint;
    button.setAttribute('aria-label',(side+1)+'P 技能'+(j?'二':'一')+' · '+m.name);
   }
   const mode=lastBow?'切远程':'切近战',hit=lastBow?'弓击':'射箭';
   for(const [button,label] of [[swap,mode],[jab,hit]]){
    say(button.querySelector('span'),label);
    button.setAttribute('aria-label',(side+1)+'P '+label);
    button.title=button.querySelector('kbd').textContent+' · '+label;
   }
   swap.setAttribute('aria-pressed',String(lastBow));
  }
  const remaining=s.phase==='fight'?(p.form||0):0;
  skills.forEach((button,j)=>{
   if(!button)return;
   // Only the part of a cooldown covered by the transformation is accelerated.
   const frames=p.cool[j]-Math.min(remaining,Math.floor(p.cool[j]/2));
   const text=frames?(Math.ceil(frames/6)/10).toFixed(1)+'s':'';
   say(button.lastElementChild,text);
   button.classList.toggle('cooling',frames>0);
  });
  if(life!==p.hp||capacity!==p.maxHp){
   life=p.hp;capacity=p.maxHp||100;
   // Old rooms finish their current round with the original single bar.
   const count=capacity===styles[p.style]?.stats.hp*barCount?barCount:1;
   bars.forEach((bar,i)=>{
    bar.hidden=i>=count;
    const fill=Math.max(0,Math.min(1,life*count/capacity-i));
    bar.style.setProperty('--value',fill*100+'%');
   });
   hp.setAttribute('aria-valuemax',capacity);
   total.textContent=life+' / '+capacity;
   hp.setAttribute('aria-valuenow',life);
   hp.classList.toggle('low',life<=capacity*.2);
  }
  for(const update of status)update(p);
  const mark=p.finisherTicks>0?styles[p.finisherBy]?.moves[2]?.name:'';
  if(hitName.hidden===!!mark)hitName.hidden=!mark;
  if(mark)say(hitName,'必杀 · '+mark);
  const attack=p.grip?'锁肘摔':p.caught?'被擒拿':(p.closeCast&&p.skill>=0||moveFor(p)?.type==='bowStrike')?moveFor(p).name:['launcher','drive','lift','throw'].includes(p.variant)?moveFor(p)?.name:
   p.skill===3||p.skill===4?styles[p.style].moves[p.skill]?.name:
   commandNames[p.variant]?.[p.action==='punch'?0:p.action==='kick'?1:-1];
  const pending=p.action==='jump'&&((p.queued&(128|256))||(p.queued&64&&p.ultimateReady));
  const nextPose=s.phase!=='fight'?'':p.reply?'已预输入':p.freeze?'':p.action==='recover'?'受身':p.action==='down'?'倒地':p.action==='rise'?'起身保护':
   p.flight?(p.flight.wall?'击飞':p.flight.bounced?'撞墙反弹':p.flight.left?'浮空':'落地中'):
   pending?'落地出招':p.action==='phase'?'虚化':p.superArmor?'霸体':attack||
   (p.crouch?(p.guard?'蹲防':'下蹲'):p.guard?(p.action==='walk'?'后撤防守':'防守'):'');
  if(pose!==nextPose){
   pose=nextPose;
   stance.hidden=!pose;say(stance,pose);
   stance.classList.toggle('attack',!!(pose&&attack)||pose==='霸体');
   stance.classList.toggle('shift',pose==='虚化');
  }
  const charge=s.phase==='fight'?p.energy:0;
  const tenths=Math.ceil(remaining/6);
  const availableUltimate=!!(remaining&&p.ultimateReady);
  // Rage unlocks the transformation only. The finisher has no timer of its own.
  const reason=availableUltimate?'':remaining?'已释放':'冷却中';
  if(ultimateKey&&lock!==reason){
   lock=reason;
   ultimateKey.disabled=!availableUltimate;
   say(ultimateKey.querySelector('small'),lock);
   ultimateKey.setAttribute('aria-description',lock||'可释放一次');
  }
  if(energy!==charge||form!==tenths||ultimate!==availableUltimate){
   const active=tenths>0,ready=!active&&charge===100;
   energy=charge;form=tenths;ultimate=availableUltimate;
   const seconds=(tenths/10).toFixed(1);
   const title=active?formNames[p.style]+' '+seconds+'s'+(ultimate?' · '+finisher:''):ready?readyLabel:'怒气';
   say(power.firstElementChild,title);
   power.style.setProperty('--value',(active?remaining/formTicks*100:energy)+'%');
   power.setAttribute('aria-label',(side+1)+'P '+(active?formNames[p.style]+' 剩余秒数':'怒气'));
   power.setAttribute('aria-valuemax',active?formTicks/60:100);
   power.setAttribute('aria-valuenow',active?seconds:energy);
   power.classList.toggle('ready',ready);
   power.classList.toggle('transformed',active);
   pad?.classList.toggle('ready',ready);
   pad?.classList.toggle('transformed',active);
   pad?.classList.toggle('ultimate',ultimate);
  }
  if(wins!==s.wins[side]){
   wins=s.wins[side];
   marks.forEach((m,i)=>m.classList.toggle('won',i<wins));
  }
  if(hits!==p.combo){
   hits=p.combo;say(combo,hits>1?hits+' HITS':'');
   if(hits>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    combo.animate([{transform:'scale(1.38)'},{transform:'scale(1)'}],{duration:180});
  }
 };
}
export function controls(parent,g,blocked,poke,link){
 const abort=new AbortController(),signal=abort.signal;
 const listen=(target,name,fn)=>target.addEventListener(name,fn,{signal});
 const held=[0,0],edge=[0,0],sources=new Map(),buttons=[...parent.querySelectorAll('.ft-pad button')];
 const finishers=[0,1].map(side=>buttons.find(b=>Number(b.dataset.side)===side&&b.dataset.bit==='64'));
 // A renewed network lease must never turn a held strike into a new tap.
 // Only directions and crouch travel continuously. Other keys use taps.
 const continuous=()=>held[g.side]&(1|2|512);
 let taps=0,lastSent=0,seq=0;
 function set(key,side,bit){
  // Send a fresh press only. Disabling a consumed touch button can otherwise
  // suppress pointerup and leave a held input across a later transformation.
  if(bit===64){
   if(!finishers[side]||finishers[side].disabled)return;
   edge[side]|=bit;
   if(g.online){taps|=bit;link?.input(continuous(),bit);poke()}
   return;
  }
  if(bit)sources.set(key,[side,bit]);else if(!sources.delete(key))return;
  const old=held.slice();
  held.fill(0);
  for(const [id,b] of sources.values())held[id]|=b;
  for(let i=0;i<2;i++)edge[i]=mergePress(edge[i],old[i],held[i]);
  for(const b of buttons)b.classList.toggle('down',!!(held[b.dataset.side]&b.dataset.bit));
  if(g.online&&held[g.side]!==old[g.side]){taps=mergePress(taps,old[g.side],held[g.side]);link?.input(continuous(),held[g.side]&~old[g.side]);poke()}
 }
 const unavailable=()=>blocked()||g.phase==='over';
 const contacts=[
  ...Array.from(parent.querySelectorAll('.ft-stick'),el=>bindStick(el,listen,unavailable,set)),
  ...buttons.map(el=>bindStrike(el,listen,unavailable,set))
 ];
 function release(){
  sources.clear();held.fill(0);edge.fill(0);taps=0;link?.clear();
  contacts.forEach(reset=>reset());
  buttons.forEach(b=>b.classList.remove('down'));
  if(g.online&&lastSent)poke();
 }
 const editing=target=>target?.isContentEditable||target?.closest?.('input,textarea,select,dialog,[role=textbox]');
 const controlKey=e=>e.key==='Control'&&!e.code?(e.location===2?'ControlRight':'ControlLeft'):e.code;
 listen(window,'keydown',e=>{
  if(g.phase==='over'||e.defaultPrevented||e.isComposing||e.metaKey||e.altKey||blocked()||editing(e.target))return;
  const code=controlKey(e);
  const ctrl=code==='ControlLeft'||code==='ControlRight';
  // Only accept a chord if Control began as crouch in this game. Never
  // capture arbitrary modifier shortcuts carried over from a menu or chat.
  if(e.ctrlKey&&!ctrl&&(e.shiftKey||!sources.has('ControlLeft')&&!sources.has('ControlRight')))return;
  let index=code==='ControlLeft'?9:codes.indexOf(code),side=g.side;
  if(index<0){
   index=code==='ControlRight'?9:second.indexOf(code.replace('Numpad','Digit'));
   if(g.mode==='local')side=1;
  }
  if(index<0)return;
  if(!ctrl)e.preventDefault();
  if(!e.repeat)set(code,side,1<<index);
 });
 listen(window,'keyup',e=>set(controlKey(e)));
 listen(document,'focusin',e=>{if(editing(e.target))release()});
 listen(window,'blur',release);
 listen(document,'visibilitychange',release);
 return {release,held,edge,destroy:()=>abort.abort(),
  dirty:()=>!!taps||continuous()!==lastSent,
  packet:()=>{
   seq=Math.max(seq+1,Date.now());
   const packet={seq,mask:continuous(),taps};
   taps=0;lastSent=packet.mask;
   return packet;
  }
 };
}

// A dry contact transient over a falling drum tone. The quick high end
// distinguishes a guard from the deeper decay of a kick or a finisher.
function makeImpact(audio,weight){
 const guard=weight===2,rate=audio.sampleRate;
 const duration=guard?.11:.08+.035*weight;
 const sound=audio.createBuffer(1,Math.ceil(duration*rate),rate);
 const out=sound.getChannelData(0),rad=2*Math.PI/rate;
 let phase=0,soft=0;
 for(let i=0;i<out.length;i++){
  const t=i/rate,noise=Math.random()*2-1;
  soft+=(noise-soft)*.28;
  phase+=rad*((guard?225:82-5*weight)+235*Math.exp(-t*95));
  const snap=(noise-soft)*.26*Math.exp(-125*t);
  const body=(.36*Math.sin(phase)+.28*soft)*Math.exp(-t*6/duration);
  const ring=guard?.11*Math.sin(1850*rad*i)*Math.exp(-68*t):0;
  out[i]=(body+snap+ring)*Math.min(1,t*2800)*(.38+.087*weight);
 }
 return sound;
}

export function mount(parent,g,{tone,getAudio,finish,blocked,poke}){
 prepare3D();
 const local=g.mode==='local';
 parent.innerHTML=`<div class="ft-stage">
  <canvas width="1920" height="972" role="img" aria-label="格斗擂台"></canvas>
  ${gauges(0)}${gauges(1)}
  <div class="ft-time"><b>${roundSeconds}</b><span>ROUND 1</span></div>
  ${g.online?'<div class="ft-net" hidden></div>':''}
  <div class="ft-banner" role="status" hidden></div>
 </div>
 <div class="ft-keys${local?' duo':''}">${local?deck(0,true,g.styles[0])+deck(1,true,g.styles[1]):deck(g.side,false,g.styles[g.side])}</div>`;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 parent.querySelector('.ft-stage').dataset.arena=g.arena||'roof';
 const cut=introHUD(parent.querySelector('.ft-stage'),g,tone,still);
 const faces=[null,null],gaugesUI=[0,1].map(i=>gauge(parent,i,g,faces,cut.portraits[i]));
 const canvas=parent.querySelector('.ft-stage>canvas'),c=canvas.getContext('2d');
 c.scale(2,2);
 const time=parent.querySelector('.ft-time'),banner=parent.querySelector('.ft-banner');
 let frame,prev=performance.now(),carry=0,state,remote=[0,0],remoteEdges=[0,0],serverTick=0;
 let announced='',paused=false,finished=false;
 const link=g.online?fightLink(g.side):null,net=parent.querySelector('.ft-net');
 let received=prev;
 const pad=controls(parent,g,()=>paused||blocked()||g.online&&
  (g.offline||performance.now()-received>horizon*fps),poke,link);
 const rotation=watchRotation(parent,g.online,pad.release);
 // Resize the game's safe framing only on actual stage size changes.
 const display=canvas.parentElement;
 let framing;
 function resize(){
  const {clientWidth:w,clientHeight:h}=display;
  const body=document.body;
  const density=body.classList.contains('ft-mobile')&&w&&w<960?1.5:2;
  if(canvas.width!==960*density&&c.setTransform){
   canvas.width=960*density;canvas.height=486*density;
   c.setTransform(density,0,0,density,0,0);
  }
  if(!body.classList.contains('ft-mobile')||!w||!h){framing=null;return}
  // Project the actual thumb controls back into the 960 × 486 camera.
  // This includes safe-area padding and both forms of landscape mode.
  const turned=body.classList.contains('ft-turned');
  const box=display.getBoundingClientRect();
  const keys=parent.querySelector('.ft-keys');
  const stick=keys.querySelector('.ft-stick').getBoundingClientRect();
  const attacks=keys.querySelector('.ft-pad>div:last-child').getBoundingClientRect();
  const left=turned?stick.bottom-box.top:stick.right-box.left;
  const right=turned?attacks.top-box.top:attacks.left-box.left;
  framing={ratio:w/h,duo:local,base:(keys.offsetTop-5)*486/h,
   gap:(right-left)*486/h,shift:(w-right-left)*243/h};
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
 observer?.observe(display);window.addEventListener('resize',resize);resize();
 const screen=document.getElementById('ft-screen');
 const overlays=['duel-chat','duel-chat-preview','toast'].map(id=>document.getElementById(id)).filter(Boolean);
 screen?.append(...overlays);
 const pause=document.querySelector('#fight-pause');
 pause.hidden=g.online;
 function setPause(value){
  paused=value;pad.release();pause.textContent=value?'继续':'暂停';
 }
 pause.onclick=()=>setPause(!paused);
 function visibility(){if(!g.online&&document.hidden&&state?.phase!=='over')setPause(true)}
 document.addEventListener('visibilitychange',visibility);

 function advance(){
  const masks=pad.held.map(value=>value&(1|2|512));
  for(let i=0;i<2;i++){
   const other=g.online&&i!==g.side;
   if(other)masks[i]=state.tick-serverTick<30?remote[i]:0;
   const edge=(other?0:pad.edge[i])|remoteEdges[i];
   state.players[i].keys&=~edge;
   masks[i]|=edge;
  }
  pad.edge.fill(0);remoteEdges=[0,0];
  if(g.mode==='solo')masks[1]=bot(state,1);
  step(state,masks);
 }
 const played=new Map(),impacts=new Map();
 let pulse;
 function feedback(s,t){
  if(played.get(s.phase)!==s.round){
   if(s.phase==='break'){tone(170,38,.44,.28);tone(90,40,.35,.13,.1)}
   if(s.phase==='fight'){tone(920,920,.22,.11);tone(1270,1270,.24,.08,.08)}
   played.set(s.phase,s.round);
  }
  // Effect age keeps advancing during hit stop. Use the original contact
  // tick so neither frozen poses nor corrected network frames replay sound.
  let weight=0,dir=1;
  for(const e of s.effects){
   const contact=e.kind==='hit'||e.kind==='guard';
   const id=e.side+'-'+(contact?'contact':e.kind),stamp=s.tick-(s.pausedTicks||0)-e.age;
   if(e.age>11||stamp<=(played.get(id)??-100)+2)continue;
   played.set(id,stamp);
   if(contact){
    const level=e.stop||(e.kind==='guard'?2:e.skill===2?7:e.skill>=0?5:3);
    if(level>weight){weight=level;dir=e.dir||s.players[e.side].dir}
   }else if(e.kind==='wall'){
    weight=Math.max(weight,7);dir=-s.players[e.side].dir;
    tone(121,32,.24,.14);tone(410,73,.09,.04,.035);
   }else if(e.kind==='floor')tone(92,31,.18,.12);
   else if(e.kind==='jump')tone(165,380,.1,.036);
   else if(e.kind==='dash')tone(190,71,.1,.05);
   else if(e.kind==='phase'){
    tone(580,87,.13,.06);
    tone(154,760,.11,.04,.055);
   }else if(e.kind==='form'){
    const impactAt=Math.max(0,(13-e.age)/60);
    tone(90,348,.23,.09);
    tone(122,38,.39,.2,impactAt);
    tone(410+e.style*31,790+e.style*42,.26,.048,impactAt);
   }
   else if(e.kind==='burst'){
    tone(86,390,.15,.075);
    if(e.skill===2)tone(565,51,.34,.15,.045);
   }
  }
  if(!weight)return;
  if(!still)pulse={at:t,dir,strength:weight===2?.75:weight*.68,duration:32+weight*12};
  const audio=getAudio?.();
  if(audio){
   if(!impacts.has(weight))impacts.set(weight,makeImpact(audio,weight));
   const source=audio.createBufferSource();
   source.buffer=impacts.get(weight);
   source.playbackRate.value=.965+(s.tick%8)*.01;
   source.connect(audio.destination);source.start();
  }else if(!getAudio){
   tone(weight===2?790:190,56,.04+.025*weight,.045*weight);
  }
 }
 function render(s,t){
  if(net&&g.online){
   const stalled=t-received>horizon*fps;
   const retry=Math.ceil(((g.retryAt||0)-t)/1000);
   const status=g.offline?(retry>0?retry+'s 重连':'重连中'):stalled?'等待同步':g.quality?.ms?g.quality.ms+' ms':'';
   net.hidden=!status||g.phase==='over';
   say(net,status);
   net.classList.toggle('weak',!!(g.quality?.weak||stalled||g.offline));
  }
  const secs=Math.max(0,Math.ceil(s.clock/60));
  say(time.firstElementChild,String(secs).padStart(2,'0'));
  say(time.lastElementChild,'ROUND '+s.round);
  time.classList.toggle('urgent',secs<11);
  for(const update of gaugesUI)update(s);
  const title=paused?'已暂停':s.phase==='intro'?(s.wait>38?'ROUND '+s.round:'FIGHT!'):
   s.phase==='break'?(s.roundWinner===-1?'DRAW':s.clock===0?'TIME UP':'K.O.'):'';
  if(title!==announced){
   announced=title;banner.hidden=!title;say(banner,title);
   if(title&&!still)banner.animate([{opacity:0,scale:1.55},{opacity:1,scale:1}],{duration:195});
  }
  c.clearRect(0,0,960,486);
  c.save();
  feedback(s,t);
  if(pulse){
   const progress=(t-pulse.at)/pulse.duration;
   if(progress>=1)pulse=null;
   else{
    const amplitude=pulse.strength*(1-progress)**2;
    c.translate(pulse.dir*amplitude*Math.cos(13*progress),-amplitude*.46*Math.cos(16*progress));
   }
  }
  const sub=paused||s.hitstop?0:Math.min(1,carry/fps);
  const moment=introFrame(s,sub,still);
  cut.update(s,moment,sub);
  drawFighters(c,s,faces,g.names,sub,moment,framing,cut.flashes);

  c.restore();
 }
 function loop(t){
  const elapsed=Math.max(0,Math.min(t-prev,100));prev=t;
  if(state&&!document.hidden){
   const running=!paused&&(g.online||!blocked());
   if(running)carry+=elapsed;else pad.edge.fill(0);
   while(carry>=fps){
    carry-=fps;
    if(state.phase!=='over'&&(!g.online||state.tick<serverTick+horizon))advance();
   }
   render(state,t);
   if(!g.online&&!finished&&state.phase==='over'){finished=true;finish(state)}
  }
  if(!finished&&!g.gone)frame=requestAnimationFrame(loop);
 }
 frame=requestAnimationFrame(loop);
 return {
  update(s,packet){
   if(!g.online){state=s;return}
   // A chat response can repeat the last tick without confirming controls.
   if(state&&s.tick<=serverTick&&packet.cursor==null&&s.phase!=='over')return;
   received=performance.now();
   if(received-prev>700||packet.latency>400)pad.release();
   serverTick=s.tick;
   const projected=link.restore(s,packet,received);
   state=projected.state;remote=projected.remote;remoteEdges=projected.edges;
   pad.edge.fill(0);
   prev=received;carry=0;
  },
  packet:pad.packet,dirty:pad.dirty,release:pad.release,
  cursor:()=>link.cursor(),
  sample(ms){
   link.sample(ms);
   g.quality=link.quality();
   const q=g.quality;
   if(net)net.title='往返 '+q.ms+' ms · 波动 '+q.jitter+' ms · 最近 '+q.total+' 次同步失败 '+q.failed+' 次';
  },
  destroy(){
   cancelAnimationFrame(frame);finished=true;observer?.disconnect();window.removeEventListener('resize',resize);
   document.body.append(...overlays);rotation.destroy();pad.destroy();
   document.removeEventListener('visibilitychange',visibility);
   pause.onclick=null;pause.hidden=true;
  }
 };
}
