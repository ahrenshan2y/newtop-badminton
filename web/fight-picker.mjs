import {fighterIndex,styles} from './fight-engine.mjs';
import {drawPreview,loadActor} from './fight-art.mjs';
import {roster} from './duel-roles.mjs';
import {avatar} from './chess-players.mjs';

export const palette=['#ead0a4','#b9cebb','#d8c5ac','#a8c6ce','#edb18e','#bfd4df','#cebdc7','#dbb490','#ebce96'];
export const movesFor=second=>second?['4','5','3']:['U','I','L'];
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
 let role,id,face;
 function draw(t){
  if(!role)return;
  c.clearRect(0,0,500,468);
  c.save();
  c.scale(2,2);
  c.translate(125,220);
  drawPreview(c,id,face,role.name,t,seat);
  c.restore();
 }
 function display(next){
  if(role===next)return;
  role=next;id=fighterIndex(role.id);
  const model=styles[id];
  slot.style.setProperty('--tech',palette[id]);
  const name=slot.querySelector('.fp-name strong');
  name.textContent=name.title=role.name;
  slot.querySelector('.fp-name span').textContent=model.name;
  slot.querySelector('.fp-stats').innerHTML=attributes.map(([key,title])=>{
   const value=model.stats[key];
   return `<div><span>${title}</span><i style="--level:${Math.min(100,value/1.35)}%"></i><b>${value}</b></div>`;
  }).join('');
  const second=seat&&mode==='local';
  const keys=[second?'1':'J',...movesFor(second)];
  slot.querySelector('.fp-moves').innerHTML=[model.basic,...model.moves].map((move,i)=>
   `<div><kbd>${keys[i]}</kbd><b>${move.name}</b><small>${move.hint}</small></div>`
  ).join('');
  face=role.face;
  draw(0);
  loadActor(id).then(()=>{
   if(slot.isConnected&&role===next)draw(0);
  }).catch(()=>{});
  if(role.avatar){
   const image=new Image();
   image.src=role.avatar;
   image.decode().then(()=>{
    if(slot.isConnected&&role===next){face=image;draw(0)}
   }).catch(()=>{});
  }
 }
 return {slot,display,draw};
}

// The roster provides identity and photos. The engine is the sole source of
// the associated character, stats and moves for local play and the room server.
export function chooseFighters(root,submit,mode,seat=0){
 const online=mode==='online',sides=online?[seat]:[0,1];
 const storage='rooftop-fighters-'+mode+(online?seat:'');
 root.className='fp-pick'+(online?' fp-online':'');
 submit.disabled=true;
 let selection=[],active=0,auto=!online;
 async function load(force=false){
  root.textContent='正在读取选手…';
  const players=(await roster(force)).filter(r=>r.id&&fighterIndex(r.id)>=0);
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
   <div class="fp-team"><div class="fp-hint" aria-live="polite"></div><div class="fp-grid" role="group" aria-label="格斗选手"></div></div>`;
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
  paint();submit.disabled=false;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   let last=-100;
   function animate(t){
    if(!root.isConnected||!root.closest('dialog[open]'))return;
    if(t-last>32){
     for(const card of previews)card.draw(Math.floor(t*.06));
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
