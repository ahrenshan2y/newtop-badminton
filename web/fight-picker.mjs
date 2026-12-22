import {fighterIndex,styles,barCount,formNames,formTicks} from './fight-engine.mjs';
import {drawPreview,loadActor,prepare3D,switchGraphics,in3D} from './fight-art.mjs';
import {roster} from './duel-roles.mjs';
import {avatar} from './chess-players.mjs';

export const palette=['#ead0a4','#b9cebb','#d8c5ac','#a8c6ce','#edb18e','#bfd4df','#cebdc7','#dbb490','#ebce96'];
// Relative directions work on both sides, including immediately after a cross-up.
export function movesFor(second){
 const strike=globalThis.matchMedia?.('(pointer:coarse)').matches?['拳','腿']:second?['1','2']:['J','K'];
 return [...(second?['4','7','5']:['U','H','I']),'下 › 前+'+strike[0],'下 › 后+'+strike[1]];
}
const attributes=[['hp','体力'],['attack','攻击'],['defense','防御'],['speed','移速']];

function profileCard(seat,mode){
 const slot=document.createElement(mode==='online'?'section':'button');
 const label=mode==='solo'&&seat?'电脑':mode==='online'?'你':seat?'蓝方':'红方';
 slot.className='fp-card ft-p'+seat;
 if(mode!=='online'){
  slot.type='button';
  slot.setAttribute('aria-label','选择'+label+'选手');
 }
 slot.innerHTML=`<div class="fp-preview">
   <canvas width="500" height="468" aria-hidden="true"></canvas>
   <div class="fp-side">${seat+1}P <b>${label}</b></div>
  </div>
  <div class="fp-overview">
   <div class="fp-name"><strong></strong><span></span></div>
   <div class="fp-stats"></div>
  </div>
  <div class="fp-moves"></div>`;
 const canvas=slot.querySelector('canvas'),c=canvas.getContext('2d');
 let role,id,face,transformed=false,spin=0,grab=null,suppress=false;
 canvas.addEventListener('pointerdown',e=>{
  suppress=false;
  if(!in3D()||e.button!==0)return;
  grab={id:e.pointerId,x:e.clientX,angle:spin};
  canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==grab?.id)return;
  const dx=e.clientX-grab.x;
  if(!suppress&&Math.abs(dx)<4)return;
  suppress=true;
  spin=grab.angle+dx*(seat?-1:1)*.024;
  draw(performance.now()*.06);
 });
 canvas.addEventListener('lostpointercapture',()=>grab=null);
 canvas.addEventListener('click',e=>{
  if(suppress){suppress=false;e.preventDefault();e.stopPropagation()}
 });
 function draw(t){
  if(!role)return;
  c.clearRect(0,0,500,468);
  c.save();
  c.scale(2,2);
  c.translate(125,220);
  drawPreview(c,id,face,role.name,t,seat,transformed,spin);
  c.restore();
 }
 function showForm(active){
  transformed=active;
  slot.classList.toggle('fp-transformed',active);
  slot.querySelector('.fp-name span').textContent=active?formNames[id]:styles[id].name;
  draw(0);
 }
 function display(next){
  if(role===next)return;
  spin=0;role=next;id=fighterIndex(role.id);
  const model=styles[id];
  slot.style.setProperty('--tech',palette[id]);
  const name=slot.querySelector('.fp-name strong');
  name.textContent=name.title=role.name;
  slot.classList.toggle('fp-long-weapon',id===7||id===8||id===0);
  slot.querySelector('.fp-name span').textContent=transformed?formNames[id]:model.name;
  slot.querySelector('.fp-stats').innerHTML=attributes.map(([key,title])=>{
   const value=model.stats[key];
   const maximum=Math.max(...styles.map(style=>style.stats[key]));
   return `<div><span>${title}</span><i style="--level:${value/maximum*100}%"></i><b>${key==='hp'?value+'×'+barCount:value}</b></div>`;
  }).join('');
  const second=seat&&mode==='local';
  const [first,other,finish,...commands]=movesFor(second);
  const keys=[first,other,second?'6':'O',finish];
  const basic=(second?['1','2','3']:['J','K','L']).map((key,i)=>
   `<span title="${[model.basic.hint,'配合前后、跳跃或下蹲出腿','前后短移，无冷却，可穿过对手'][i]}"><kbd>${key}</kbd><b>${['拳','腿','虚化'][i]}</b>${i===0?'<small>'+model.basic.name+'</small>':''}</span>`
  ).join('');
  const form={name:'变身',hint:'满怒开启，解锁一次必杀'};
  slot.querySelector('.fp-moves').innerHTML='<div class="fp-basics">'+basic+'</div>'+
   [model.moves[0],model.moves[1],form,model.moves[2]].map((move,i)=>
   `<div${i===3?' class="fp-finisher"':''}><kbd>${keys[i]}</kbd><b>${move.name}</b><small>${move.hint}</small></div>`
  ).join('')+model.moves.slice(3,5).map((move,i)=>
   `<div class="fp-command" title="${move.hint} · 与${model.moves[i].name}共用冷却"><kbd>${commands[i]}</kbd><b>${move.name}</b></div>`
  ).join('');
  face=role.face;
  draw(0);
  loadActor(id).then(()=>{
   if(slot.isConnected&&role===next)draw(0);
  }).catch(()=>{});
  if(!face&&role.avatar){
   const image=new Image();
   image.src=role.avatar;
   image.decode().then(()=>{
    if(slot.isConnected&&role===next){face=image;draw(0)}
   }).catch(()=>{});
  }
 }
 return {slot,display,draw,showForm};
}

// The roster provides identity and photos. The engine is the sole source of
// the associated character, stats and moves for local play and the room server.
export function chooseFighters(root,submit,mode,seat=0,localPlayers=null){
 const online=mode==='online',sides=online?[seat]:[0,1];
 const storage='rooftop-fighters-'+mode+(online?seat:'');
 root.className='fp-pick'+(online?' fp-online':'');
 submit.disabled=true;
 let selection=[],active=0,auto=!online;
 async function load(force=false){
  root.textContent='正在读取选手…';
  const players=(localPlayers||await roster(force)).filter(r=>r.id&&fighterIndex(r.id)>=0);
  if(!root.isConnected)return;
  if(players.length<sides.length){
   root.innerHTML='<div class="fp-missing">暂时没有足够的选手资料。<button type="button" class="secondary">重新读取</button></div>';
   root.querySelector('button').onclick=()=>load(true);
   return;
  }
  let saved=[];
  try{const data=JSON.parse(localStorage.getItem(storage));if(Array.isArray(data))saved=data}catch{}
  for(const side of sides){
   const rest=players.filter(p=>!selection.includes(p));
   selection.push(rest.find(p=>p.id===saved[selection.length])||rest.find(p=>fighterIndex(p.id)===(side?5:4))||rest[0]);
  }
  root.innerHTML=`<div class="fp-versus"></div>
   <small class="fp-input-tip">先下蹲，0.3 秒内接前＋拳或后＋腿。前为角色面朝方向。</small>
   <div class="fp-team"><div class="fp-note">
    <div class="fp-hint" aria-live="polite"></div>
    <small>变身 ${formTicks/60} 秒 · 必杀一次<span> · 技能冷却双倍速</span></small>
    <button type="button" class="fp-transform" aria-pressed="false">预览变身</button>
    <button type="button" class="fp-mode" disabled>写实 2D</button>
   </div><div class="fp-grid" role="group" aria-label="格斗选手"></div></div>`;
  const versus=root.querySelector('.fp-versus'),grid=root.querySelector('.fp-grid'),hint=root.querySelector('.fp-hint');
  const previews=sides.map((side,i)=>{
   const card=profileCard(side,mode);
   if(!online)card.slot.onclick=()=>{active=i;auto=false;paint()};
   versus.append(card.slot);
   return card;
  });
  const tiles=players.map(p=>{
   const el=document.createElement('button');el.type='button';
   el.setAttribute('aria-label',p.name);
   el.className='fp-option';
   el.innerHTML='<i></i><strong></strong><small></small><em></em>';
   avatar(el.firstElementChild,p,p.name);
   el.querySelector('strong').textContent=p.name;
   el.querySelector('small').textContent=styles[fighterIndex(p.id)].name;
   el.onclick=()=>{
    if(!online&&selection[1-active]===p)selection[1-active]=selection[active];
    selection[active]=p;
    if(auto){active=1;auto=false}
    paint();
   };
   grid.append(el);
   return el;
  });
  function paint(){
   previews.forEach(({slot,display},i)=>{
    if(!online)slot.setAttribute('aria-pressed',String(i===active));
    display(selection[i]);
   });
   tiles.forEach((tile,i)=>{
    const selected=selection.indexOf(players[i]);
    tile.setAttribute('aria-pressed',String(selected>=0));
    tile.dataset.seat=selected<0?'':String(sides[selected]);
    tile.lastElementChild.textContent=selected<0?'':(sides[selected]+1)+'P';
   });
   hint.textContent=online?'选择你的角色':active===0?'选择红方 · 1P':mode==='solo'?'选择陪练 · CPU':'选择蓝方 · 2P';
  }
  const modeButton=root.querySelector('.fp-mode');
  const formButton=root.querySelector('.fp-transform');
  formButton.onclick=()=>{
   const active=formButton.getAttribute('aria-pressed')!=='true';
   formButton.setAttribute('aria-pressed',String(active));
   formButton.textContent=active?'普通形态':'预览变身';
   for(const card of previews)card.showForm(active);
  };
  function updateView(){
   modeButton.textContent=in3D()?'实时 3D':'写实 2D';
   modeButton.title=in3D()?'切换至写实 2D':'切换至实时 3D';
   for(const card of previews){
    const canvas=card.slot.querySelector('canvas');
    canvas.title=in3D()?'左右拖动旋转角色':'';
    canvas.style.cursor=in3D()?'grab':'';
    canvas.style.touchAction=in3D()?'pan-y':'';
    card.draw(0);
   }
  }
  modeButton.onclick=async()=>{
   modeButton.disabled=true;
   if(!in3D())modeButton.textContent='加载 3D…';
   const rendered=await prepare3D(true);
   if(!modeButton.isConnected)return;
   if(rendered)switchGraphics();
   updateView();
   modeButton.disabled=!rendered;
   if(!rendered)modeButton.title='设备无法开启 WebGL 2，已使用写实画面';
  };
  prepare3D().then(renderer=>{
   if(!modeButton.isConnected)return;
   updateView();
   modeButton.disabled=!renderer;
   if(!renderer)modeButton.title='设备无法开启 WebGL 2，已使用兼容画面';
  });
  paint();submit.disabled=false;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   let last=-100;
   function animate(t){
    if(!root.isConnected||!root.closest('dialog[open]'))return;
    if(t-last>32){
     for(const card of previews)card.draw(t*.06);
     last=t;
    }
    requestAnimationFrame(animate);
   }
   requestAnimationFrame(animate);
  }
 }
 load();
 return ()=>{
  if(selection.length!==sides.length)return null;
  const playerIds=selection.map(p=>p.id);
  try{localStorage.setItem(storage,JSON.stringify(playerIds))}catch{}
  return {roles:selection.slice(),names:selection.map(p=>p.name),playerIds,styles:playerIds.map(fighterIndex)};
 };
}
