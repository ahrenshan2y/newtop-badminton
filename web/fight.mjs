import {initial,step,bot,styles,barCount,roundSeconds,formNames,formTicks} from './fight-engine.mjs';
import {palette,movesFor} from './fight-picker.mjs';
import {drawFighters,prepare3D} from './fight-art.mjs';
import {available,avatar} from './chess-players.mjs';
export {initial};

export const rules=[
 `每局 ${roundSeconds} 秒，三局两胜。每人 ${barCount} 条体力，全部耗尽即倒地。时间到时剩余体力比例较高者胜，三局胜场相同则平局。`,
 '<strong>1P / 联机</strong>　A D 移动，W 跳跃，S 防守。J 普攻，K 踢击，U / I 技能，L 必杀。',
 '<strong>同屏 2P</strong>　方向键移动，上跳下防。1 普攻，2 踢击，4 / 5 技能，3 必杀。支持小键盘。',
 '双击左或右快速冲刺。地面按技能键出招，每招单独冷却。每位选手的职业、属性和招式固定。',
 '弓手可以跳射，刺客可以近身连斩。按住防守可减少伤害，擒拿能破防。',
 '冰人技能命中后短暂冻结对手。火人技能点燃对手，持续 2 秒，每半秒扣 1 点体力。再次点燃会刷新时间。',
 `命中、受击和格挡都会积攒怒气。满怒后在地面按必杀，同时出招并变身 ${formTicks/60} 秒。变身时两招技能的冷却速度翻倍，期间不再积攒怒气。`,
 '手机可同时按方向和招式。联机按 Enter 聊天，对战继续。娱乐对局不计入赛事积分。'
];
export function guide(g){
 const info=(g?.styles||[]).map((id,i)=>{
  const style=styles[id],second=g.mode==='local'&&i;
  const keys=[second?'1':'J',...movesFor(second)];
  return '<strong>'+(i?'蓝方':'红方')+' · '+style.name+' → '+formNames[id]+'</strong><br>'+
   [style.basic,...style.moves].map((m,j)=>keys[j]+'　'+m.name+' · '+m.hint).join('<br>');
 });
 return [...info,...rules];
}

const labels=['左移','右移','跳跃','防守','普攻','踢击','必杀','技能一','技能二'];
const keys=['A','D','W','S','J','K','L','U','I'],digits=['←','→','↑','↓','1','2','3','4','5'];
const codes=['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyL','KeyU','KeyI'];
const second=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Digit1','Digit2','Digit3','Digit4','Digit5'];
const fps=1000/60;
function deck(side,secondSeat,id){
 const style=styles[id];
 const command=i=>{
  const skill=i===4?style.basic:style.moves[[7,8,6].indexOf(i)],name=skill?.name||labels[i];
  return `<button data-bit="${1<<i}" data-side="${side}" title="${skill?.hint||name}" aria-label="${side+1}P ${labels[i]}${skill?' · '+name:''}"><kbd>${(secondSeat?digits:keys)[i]}</kbd><span>${name}</span>${skill?'<em></em>':''}</button>`;
 };
 return `<div class="ft-pad ft-p${side}" style="--tech:${palette[id]}"><b>${side+1}P</b>
 <div>${[0,1,2,3].map(command).join('')}</div><div>${[4,5,7,8,6].map(command).join('')}</div></div>`;
}
function gauges(i){
 return `<div class="ft-person ft-p${i}">
  <div class="ft-portrait"></div>
  <div class="ft-info">
   <div class="ft-label"><strong></strong><small></small><span><i></i><i></i></span></div>
   <div class="ft-life" role="meter" aria-label="${i+1}P 体力" aria-valuemin="0">
    ${'<div class="ft-bar"><span></span><i></i></div>'.repeat(barCount)}<b></b>
   </div>
   <div class="ft-status"><span class="ft-freeze" hidden></span><span class="ft-burn" hidden></span></div>
  </div>
  <div class="ft-combo"></div>
  <div class="ft-power" role="meter" aria-label="${i+1}P 怒气" aria-valuemin="0" aria-valuemax="100"><b>怒气</b><i></i></div>
 </div>`;
}
const say=(node,text)=>{if(node.textContent!==text)node.textContent=text};
function gauge(parent,side,g,faces){
 const root=parent.querySelector('.ft-person.ft-p'+side);
 const hp=root.querySelector('.ft-life'),power=root.querySelector('.ft-power'),combo=root.querySelector('.ft-combo');
 const bars=[...hp.querySelectorAll('.ft-bar')],total=hp.querySelector('b');
 const status=[['freeze','冰冻'],['burn','灼烧']].map(([key,title])=>{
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
  faces[side]=role?.face||null;
  const img=!role?.face&&picture.querySelector('img');
  if(img)img.decode().then(()=>{if(img.isConnected)faces[side]=img}).catch(()=>{});
 }
 portrait(g.roles?.[side]);
 if(g.online&&g.playerIds?.[side]){
  available().then(players=>{if(root.isConnected)portrait(players.find(p=>p.id===g.playerIds[side]))});
 }
 const pad=parent.querySelector('.ft-pad.ft-p'+side);
 const skills=[128,256].map(bit=>pad?.querySelector('[data-bit="'+bit+'"]'));
 const formKey=g.mode==='local'&&side?'3':'L';
 const readyLabel=pad?'满怒 · '+(matchMedia('(pointer:coarse)').matches?styles[g.styles[side]].moves[2].name:formKey+' 变身'):'满怒';
 let life,capacity,energy,form,wins,hits;
 return s=>{
  const p=s.players[side];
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
  const charge=s.phase==='fight'?p.energy:0;
  const tenths=Math.ceil(remaining/6);
  if(energy!==charge||form!==tenths){
   const active=tenths>0,ready=!active&&charge===100;
   energy=charge;form=tenths;
   const seconds=(tenths/10).toFixed(1);
   const title=active?formNames[p.style]+' '+seconds+'s':ready?readyLabel:'怒气';
   say(power.firstElementChild,title);
   power.style.setProperty('--value',(active?remaining/formTicks*100:energy)+'%');
   power.setAttribute('aria-label',(side+1)+'P '+(active?formNames[p.style]+' 剩余秒数':'怒气'));
   power.setAttribute('aria-valuemax',active?formTicks/60:100);
   power.setAttribute('aria-valuenow',active?seconds:energy);
   power.classList.toggle('ready',ready);
   power.classList.toggle('transformed',active);
   pad?.classList.toggle('ready',ready);
   pad?.classList.toggle('transformed',active);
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
function controls(parent,g,blocked,poke){
 const abort=new AbortController(),signal=abort.signal;
 const listen=(target,name,fn)=>target.addEventListener(name,fn,{signal});
 const held=[0,0],edge=[0,0],sources=new Map(),buttons=[...parent.querySelectorAll('.ft-pad button')];
 let taps=0,lastSent=0,seq=0;
 function set(key,side,bit){
  if(bit)sources.set(key,[side,bit]);else if(!sources.delete(key))return;
  const old=held.slice();
  held.fill(0);
  for(const [id,b] of sources.values())held[id]|=b;
  for(let i=0;i<2;i++)edge[i]|=held[i]&~old[i];
  for(const b of buttons)b.classList.toggle('down',!!(held[b.dataset.side]&b.dataset.bit));
  if(g.online&&held[g.side]!==old[g.side]){taps|=held[g.side]&~old[g.side];poke()}
 }
 function release(){
  sources.clear();held.fill(0);edge.fill(0);taps=0;
  buttons.forEach(b=>b.classList.remove('down'));
  if(g.online&&lastSent)poke();
 }
 for(const b of buttons){
  listen(b,'pointerdown',e=>{
   if(blocked()||e.button!==0||g.phase==='over')return;
   e.preventDefault();b.setPointerCapture(e.pointerId);
   set(e.pointerId,Number(b.dataset.side),Number(b.dataset.bit));
  });
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])listen(b,evt,e=>set(e.pointerId));
  listen(b,'contextmenu',e=>e.preventDefault());
  listen(b,'click',e=>{
   if(e.detail||blocked()||e.pointerType)return;
   set(b,Number(b.dataset.side),Number(b.dataset.bit));set(b);
  });
 }
 listen(window,'keydown',e=>{
  if(g.phase==='over'||e.ctrlKey||e.metaKey||e.altKey||blocked()||e.target.closest?.('input,textarea,[contenteditable=true]'))return;
  let index=codes.indexOf(e.code),side=g.side;
  if(index<0){
   index=second.indexOf(e.code.replace('Numpad','Digit'));
   if(g.mode==='local')side=1;
  }
  if(index<0)return;
  e.preventDefault();
  if(!e.repeat)set(e.code,side,1<<index);
 });
 listen(window,'keyup',e=>set(e.code));
 listen(window,'blur',release);
 listen(document,'visibilitychange',release);
 return {release,held,edge,destroy:()=>abort.abort(),
  dirty:()=>!!taps||held[g.side]!==lastSent,
  packet:()=>{
   seq=Math.max(seq+1,Date.now());
   const packet={seq,mask:held[g.side],taps};
   taps=0;lastSent=packet.mask;
   return packet;
  }
 };
}

export function mount(parent,g,{tone,finish,blocked,poke}){
 prepare3D();
 const local=g.mode==='local';
 parent.innerHTML=`<div class="ft-stage">
  <canvas width="1920" height="864" role="img" aria-label="屋顶格斗擂台"></canvas>
  ${gauges(0)}${gauges(1)}
  <div class="ft-time"><b>${roundSeconds}</b><span>ROUND 1</span></div>
  <div class="ft-banner" role="status" hidden></div>
 </div>
 <div class="ft-keys${local?' duo':''}">${local?deck(0,false,g.styles[0])+deck(1,true,g.styles[1]):deck(g.side,false,g.styles[g.side])}</div>`;
 const faces=[null,null],gaugesUI=[0,1].map(i=>gauge(parent,i,g,faces));
 const canvas=parent.querySelector('.ft-stage>canvas'),c=canvas.getContext('2d');
 c.scale(2,2);
 const time=parent.querySelector('.ft-time'),banner=parent.querySelector('.ft-banner');
 const pad=controls(parent,g,blocked,poke);
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let frame,prev=performance.now(),carry=0,state,remote=[0,0],remoteEdges=[0,0],serverTick=0;
 let announced='',lastPhase='',soundTick=-1,paused=false,finished=false;
 const pause=document.querySelector('#fight-pause');
 pause.hidden=g.online;
 function setPause(value){
  paused=value;pad.release();pause.textContent=value?'继续':'暂停';
 }
 pause.onclick=()=>setPause(!paused);
 function visibility(){if(!g.online&&document.hidden&&state?.phase!=='over')setPause(true)}
 document.addEventListener('visibilitychange',visibility);

 function advance(){
  const masks=pad.held.slice();
  for(let i=0;i<2;i++){
   const other=g.online&&i!==g.side;
   if(other)masks[i]=remote[i];
   const edge=(other?0:pad.edge[i])|remoteEdges[i];
   state.players[i].keys&=~edge;
   masks[i]|=edge;
  }
  pad.edge.fill(0);remoteEdges=[0,0];
  if(g.mode==='solo')masks[1]=bot(state,1);
  step(state,masks);
 }
 function sound(s){
  if(lastPhase!==s.phase){
   if(s.phase==='break'){tone(170,38,.44,.28);tone(90,40,.35,.13,.1)}
   if(s.phase==='fight'){tone(920,920,.22,.11);tone(1270,1270,.24,.08,.08)}
   lastPhase=s.phase;
  }
  for(const e of s.effects){
   if(s.tick-e.age<=soundTick)continue;
   if(e.kind==='hit'){tone(160,36,.19,.28);tone(790,115,.052,.13)}
   if(e.kind==='guard'){tone(1440,550,.12,.085);tone(460,360,.075,.09)}
   if(e.kind==='jump')tone(165,380,.1,.036);
   if(e.kind==='burst'){tone(66,560,.18,.19);tone(680,44,.4,.19,.09)}
  }
  soundTick=Math.max(soundTick,s.tick);
 }
 function render(s){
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
  c.clearRect(0,0,960,432);
  c.save();
  if(!still){
   const hit=s.effects.find(e=>e.kind==='hit'&&e.age<5);
   if(hit)c.translate((5-hit.age)*Math.cos(s.tick*3),1.6*Math.sin(s.tick*2));
  }
  drawFighters(c,s,faces,g.names,Math.min(1,carry/fps));
  c.restore();
  sound(s);
 }
 function loop(t){
  const elapsed=Math.max(0,Math.min(t-prev,100));prev=t;
  if(state&&!document.hidden){
   const running=!paused&&(g.online||!blocked());
   if(running)carry+=elapsed;else pad.edge.fill(0);
   while(carry>=fps){
    carry-=fps;
    if(state.phase!=='over'&&(!g.online||state.tick<serverTick+24))advance();
   }
   render(state);
   if(!g.online&&!finished&&state.phase==='over'){finished=true;finish(state)}
  }
  if(!finished&&!g.gone)frame=requestAnimationFrame(loop);
 }
 frame=requestAnimationFrame(loop);
 return {
  update(s,packet){
   if(!g.online){state=s;return}
   // Predict the current frame between snapshots. Only the server can settle a round.
   serverTick=s.tick;
   state=structuredClone(s);
   remote=packet.inputs.slice();remoteEdges=packet.taps.slice();
   const lead=Math.min(10,Math.round((packet.latency||0)/fps));
   for(let i=0;i<lead&&state.phase!=='over';i++)advance();
   prev=performance.now();carry=0;
  },
  packet:pad.packet,dirty:pad.dirty,release:pad.release,
  destroy(){
   cancelAnimationFrame(frame);finished=true;pad.destroy();
   document.removeEventListener('visibilitychange',visibility);
   pause.onclick=null;pause.hidden=true;
  }
 };
}
