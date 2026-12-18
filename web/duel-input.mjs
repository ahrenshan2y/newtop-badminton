import {shotName} from './duel-model.mjs';

const arrows=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
const wasd=['KeyW','KeyA','KeyS','KeyD'];
const kinds=Object.keys(shotName);
const team=['蓝方','橙方'];
export function padHTML(vs,side){
 const text=vs&&side===0?'WASD':'↑←↓→';
 const keys=vs?(side?'JKL':'FGH'):'ASD';
 return `<div class="bank ${side?'red':'blue'}">
 <div role="group" class="stick" data-side="${side}" aria-label="${team[side]}移动">
  <div class="stick-disc">${[...text].map(key=>`<span>${key}</span>`).join('')}<i></i></div>
 </div>
 ${kinds.map((kind,i)=>`<button class="stroke" data-kind="${kind}" data-side="${side}" aria-label="${team[side]}${shotName[kind]}"><svg><use href="#${kind}"/></svg>${shotName[kind]}<kbd>${keys[i]}</kbd></button>`).join('')}</div>`;
}
export function attachInput(controls,getGame,press,chat){
 const keys=new Map(),sticks=[null,null];
 function release(){
  keys.clear();
  for(let i=0;i<2;i++)sticks[i]=null;
  controls.querySelectorAll('.stick-disc').forEach(stick=>stick.style.removeProperty('transform'));
 }
 function axis(side,vs){
  if(sticks[side])return sticks[side];
  const layout=vs&&side===0?wasd:arrows;
  const now=performance.now(),[up,left,down,right]=layout.map(key=>Number(keys.get(key)>now));
  return {x:right-left,y:down-up};
 }
 function show(side,x,y){
  const disc=controls.querySelector(`.stick[data-side="${side}"] .stick-disc`);
  if(!disc)return;
  const value=x||y?`translate(${x*13}%,${y*13}%)`:'';
  if(disc.style.transform!==value)disc.style.transform=value;
 }
 const open=()=>getGame()&&!document.querySelector('dialog[open]')&&
  ['serve','rally'].includes(getGame().m?.phase);
 document.addEventListener('keydown',e=>{
  if(!open()||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
  const g=getGame(),vs=g.mode==='local';
  if(chat.isOpen()){
   if(e.key==='Escape'){chat.close();e.preventDefault()}
   return;
  }
  if(e.target.closest('input,textarea,[contenteditable=true]'))return;
  if(e.key==='Enter'&&g.online&&!e.repeat){
   e.preventDefault();chat.toggle();return;
  }
  if(arrows.includes(e.code)||vs&&wasd.includes(e.code)){
   e.preventDefault();
   if(!keys.has(e.code)||keys.get(e.code)!==Infinity){
    keys.set(e.code,Infinity);
    keys.set(e.code+'-start',performance.now());
   }
   return;
  }
  const key=e.code.replace(/^Key/,''),first=vs?'FGH':'ASD';
  if(e.repeat||key.length!==1)return;
  const idx=first.indexOf(key),second='JKL'.indexOf(key);
  if(idx<0&&second<0)return;
  e.preventDefault();press(kinds[idx>=0?idx:second],vs?Number(idx<0):g.side);
 });
 document.addEventListener('keyup',e=>{
  if(keys.has(e.code))keys.set(e.code,keys.get(e.code+'-start')+58);
 });
 function slide(e){
  const stick=e.target.closest('.stick');if(!stick)return;
  const side=+stick.dataset.side;
  if(sticks[side]?.id!==e.pointerId)return;
  const r=stick.getBoundingClientRect(),radius=Math.min(r.width,r.height)*.34;
  const dx=(e.clientX-r.left-r.width/2)/radius,dy=(e.clientY-r.top-r.height/2)/radius;
  const d=Math.hypot(dx,dy),n=d<.19?Infinity:Math.max(d,1);
  sticks[side]={id:e.pointerId,x:dx/n,y:dy/n};
 }
 function end(e){
  for(const side of [0,1])if(sticks[side]?.id===e.pointerId)sticks[side]=null;
 }
 controls.addEventListener('pointerdown',e=>{
  if(e.button!==0||!open())return;
  const stick=e.target.closest('.stick'),btn=e.target.closest('.stroke');
  if(!stick&&!btn)return;
  e.preventDefault();
  if(chat.isOpen())chat.close();
  if(btn){press(btn.dataset.kind,+btn.dataset.side);return}
  stick.setPointerCapture(e.pointerId);
  sticks[+stick.dataset.side]={id:e.pointerId,x:0,y:0};
  slide(e);
 });
 controls.addEventListener('pointermove',slide);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])controls.addEventListener(type,end);
 controls.addEventListener('click',e=>{
  const btn=e.target.closest('.stroke');
  if(btn&&e.detail===0)press(btn.dataset.kind,+btn.dataset.side);
 });
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',release);
 return {release,axis,show};
}
