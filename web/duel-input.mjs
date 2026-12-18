import {shotName} from './duel-model.mjs';
import {powerOf} from './duel-movement.mjs';

const arrows=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
const wasd=['KeyW','KeyA','KeyS','KeyD'];
// Remote opponents have their own keyboard. Only the second player sharing
// this device needs separate keys.
const primary={move:wasd,labels:'WASD',shots:'123'};
const secondary={move:arrows,labels:'↑←↓→',shots:'789'};
const layoutFor=(vs,side)=>vs&&side===1?secondary:primary;
const kinds=Object.keys(shotName);
const team=['蓝方','橙方'];
export function padHTML(vs,side){
 const {labels,shots:keys}=layoutFor(vs,side);
 const text=globalThis.matchMedia?.('(pointer:coarse)')?.matches?'↑←↓→':labels;
 return `<div class="bank ${side?'red':'blue'}">
 <div role="group" class="stick" data-side="${side}" aria-label="${team[side]}移动">
  <div class="stick-disc">${[...text].map(key=>`<span>${key}</span>`).join('')}<i></i></div>
 </div>
 ${kinds.map((kind,i)=>`<button class="stroke" data-kind="${kind}" data-side="${side}" aria-label="${team[side]}${shotName[kind]}" aria-keyshortcuts="${keys[i]}"><svg><use href="#${kind}"/></svg>${shotName[kind]}<kbd>${keys[i]}</kbd><span class="force" aria-hidden="true"></span></button>`).join('')}</div>`;
}
export function attachInput(controls,getGame,press,chat){
 const keys=new Map(),sticks=[null,null];
 // A hold belongs to one turn and to one physical key or pointer. An old
 // key-up must never release the other player's shot after a point.
 let hold=null;
 function cancel(){
  if(!hold)return;
  hold.btn.classList.remove('holding');
  hold.btn.style.removeProperty('--power');
  hold.btn.querySelector('.force').textContent='';
  hold=null;
 }
 function meter(){
  if(!hold)return;
  const {btn,kind,side,vs}=hold;
  const x=axis(side,vs).x;
  if(Math.abs(x)>.28)hold.dx=Math.sign(x);
  const power=powerOf(performance.now()-hold.begin);
  const line=hold.dx<0?'左':hold.dx>0?'右':'';
  const label=line+shotName[kind]+' '+power+'%';
  if(label===hold.label)return;
  hold.label=label;
  btn.querySelector('.force').textContent=label;
  btn.style.setProperty('--power',power+'%');
 }
 function begin(kind,side,source){
  const g=getGame();
  if(!open()||hold||g.mutating||g.cool>0||g.m.turn!==side||g.charge||g.ms<g.recover)return;
  if(g.m.phase==='serve'&&kind==='smash'){press(kind,side,0,0);return}
  const btn=controls.querySelector('[data-side="'+side+'"][data-kind="'+kind+'"]');
  hold={kind,side,btn,source,begin:performance.now(),rev:g.m.rev,vs:g.mode==='local',dx:0};
  btn.classList.add('holding');meter();
 }
 function finish(source){
  if(!hold||hold.source!==source)return;
  meter();
  const h=hold;
  cancel();
  if(!open()||getGame().m.rev!==h.rev||chat.isOpen())return;
  press(h.kind,h.side,powerOf(performance.now()-h.begin),h.dx);
 }
 function release(){
  cancel();
  keys.clear();
  for(let i=0;i<2;i++)sticks[i]=null;
  controls.querySelectorAll('.stick-disc').forEach(stick=>stick.style.removeProperty('transform'));
 }
 function axis(side,vs){
  if(sticks[side])return sticks[side];
  const layout=layoutFor(vs,side).move;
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
  if(wasd.includes(e.code)||vs&&arrows.includes(e.code)){
   e.preventDefault();
   if(!keys.has(e.code)||keys.get(e.code)!==Infinity){
    keys.set(e.code,Infinity);
    keys.set(e.code+'-start',performance.now());
   }
   meter();return;
  }
  // Use physical digit codes so the top row and numeric keypad also work
  // on non-English layouts and with Num Lock switched off.
  const digit=/^(?:Digit|Numpad)([0-9])$/.exec(e.code)?.[1];
  if(!digit)return;
  const side=vs?Number(secondary.shots.includes(digit)):g.side;
  const idx=layoutFor(vs,side).shots.indexOf(digit);
  if(idx<0)return;
  e.preventDefault();
  if(!e.repeat)begin(kinds[idx],side,e.code);
 });
 document.addEventListener('keyup',e=>{
  if(keys.has(e.code))keys.set(e.code,keys.get(e.code+'-start')+58);
  finish(e.code);
 });
 function slide(e){
  const stick=e.target.closest('.stick');if(!stick)return;
  const side=+stick.dataset.side;
  if(sticks[side]?.id!==e.pointerId)return;
  const r=stick.getBoundingClientRect(),radius=Math.min(r.width,r.height)*.34;
  const dx=(e.clientX-r.left-r.width/2)/radius,dy=(e.clientY-r.top-r.height/2)/radius;
  const d=Math.hypot(dx,dy),n=d<.19?Infinity:Math.max(d,1);
  sticks[side]={id:e.pointerId,x:dx/n,y:dy/n};meter();
 }
 function end(e){
  if(e.type==='pointerup')finish(e.pointerId);
  else if(hold?.source===e.pointerId)cancel();
  for(const side of [0,1])if(sticks[side]?.id===e.pointerId)sticks[side]=null;
 }
 controls.addEventListener('pointerdown',e=>{
  if(e.button!==0||!open())return;
  const stick=e.target.closest('.stick'),btn=e.target.closest('.stroke');
  if(!stick&&!btn)return;
  e.preventDefault();
  if(chat.isOpen())chat.close();
  if(btn){btn.setPointerCapture(e.pointerId);begin(btn.dataset.kind,+btn.dataset.side,e.pointerId);return}
  stick.setPointerCapture(e.pointerId);
  sticks[+stick.dataset.side]={id:e.pointerId,x:0,y:0};
  slide(e);
 });
 controls.addEventListener('pointermove',slide);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])controls.addEventListener(type,end);
 controls.addEventListener('click',e=>{
  const btn=e.target.closest('.stroke');
  if(btn&&e.detail===0){begin(btn.dataset.kind,+btn.dataset.side,'click');finish('click')}
 });
 controls.addEventListener('contextmenu',e=>{if(e.target.closest('.stroke,.stick'))e.preventDefault()});
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',release);
 return {release,axis,show,cancel,meter,current:()=>hold};
}
