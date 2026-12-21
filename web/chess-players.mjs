import {roster} from './duel-roles.mjs';


const guestIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>';
const botIcon='<svg aria-hidden="true"><use href="#bot"/></svg>';
export const available=async()=> (await roster()).filter(p=>p.id);
function remember(key,ids){
 try{localStorage.setItem('chess-'+key,JSON.stringify(ids))}catch{}
}
function recalled(key){
 try{
  const ids=JSON.parse(localStorage.getItem('chess-'+key));
  return Array.isArray(ids)?ids:[];
 }catch{return []}
}

// Use the profile photo first. The thumbnail cut from the match poster is a fallback.
export function avatar(parent,role,name,bot=false){
 const el=document.createElement('span');
 el.className='q-face';
 el.setAttribute('role','img');
 el.setAttribute('aria-label',name+'的头像');
 function fallback(){
  if(role?.face){
   const c=document.createElement('canvas');
   c.width=c.height=108;c.getContext('2d').drawImage(role.face,0,0,108,108);
   el.replaceChildren(c);
  }else if(bot||!role&&['你','红方','黑方','蓝方','访客'].includes(name)){
   el.innerHTML=bot?botIcon:guestIcon;
  }else el.textContent=Array.from(name)[0]||'?';
 }
 if(role?.avatar){
  const img=new Image();
  img.alt='';img.onerror=fallback;img.src=role.avatar;
  el.append(img);
 }else fallback();
 parent.replaceChildren(el);
}
function choice(p,action){
 const tile=document.createElement('button');
 tile.className='q-option';tile.type='button';
 tile.title=p.name;tile.setAttribute('aria-label',p.name);
 tile.innerHTML='<i></i><b></b>';
 avatar(tile.firstElementChild,p,p.name);
 tile.lastElementChild.textContent=p.name;
 tile.onclick=action;
 return tile;
}
export function localRoles(root,mode,onStart,kind='chess',onRoles){
 const sides=kind==='fight'?['红方','蓝方']:['红方','黑方'];
 const storage=kind==='chess'?mode:kind+'-'+mode;
 const solo=mode==='solo',labels=solo?['你','电脑']:sides;
 const slots=root.querySelector('.q-slots'),grid=root.querySelector('.q-grid');
 let selected=[null,null],active=0,first=true;
 const slotButtons=sides.map((side,i)=>{
  const b=document.createElement('button');
  b.type='button';b.innerHTML='<i></i><span><small></small><b></b></span>';
  b.querySelector('small').textContent=side+(solo?(i?' · 电脑':' · 你'):'');
  b.onclick=()=>{active=i;first=false;paint()};
  slots.append(b);return b;
 });
 const items=[];
 function paint(){
  onRoles?.(selected,items.map(([,p])=>p));
  slotButtons.forEach((b,i)=>{
   const p=selected[i],name=p?.name||labels[i];
   avatar(b.firstElementChild,p,name,solo&&i===1);
   b.querySelector('b').textContent=name;
   b.setAttribute('aria-pressed',String(i===active));
  });
  for(const [b,p] of items){
   const side=selected.indexOf(p);
   b.setAttribute('aria-pressed',String(side>=0));
   b.dataset.side=side;
  }
 }
 paint();
 const start=root.querySelector('[data-start]');
 start.disabled=true;
 const slow=setTimeout(()=>{
  if(!root.isConnected)return;
  start.textContent='使用默认头像开局';start.disabled=false;
 },3800);
 start.onclick=()=>{
  const ids=selected.map(p=>p?.id||null);
  if(items.length)remember(storage,ids);
  onStart({names:selected.map((p,i)=>p?.name||labels[i]),playerIds:ids,roles:selected});
 };
 available().then(players=>{
  clearTimeout(slow);
  if(!root.isConnected)return;
  start.textContent=kind==='fight'?'开始格斗':'开始对局';start.disabled=false;
  grid.replaceChildren();
  if(!players.length){grid.hidden=true;return}
  const keys=recalled(storage);
  selected[0]=players.find(p=>p.id===keys[0])||players[0];
  const rest=players.filter(p=>p!==selected[0]);
  selected[1]=rest.find(p=>p.id===keys[1])||rest[0]||null;
  for(const p of players){
   const b=choice(p,()=>{
    if(selected[1-active]===p)selected[1-active]=selected[active];
    selected[active]=p;
    if(first)active=1;
    first=false;paint();
   });
   grid.append(b);items.push([b,p]);
  }
  paint();
 });
}

export function onlineRole(form,kind='chess',onRoles){
 const storage=kind==='chess'?'online':kind+'-online';
 const input=form.elements.nickname,grid=form.querySelector('.q-grid'),tiles=[];
 let selected=null,pinned=false;
 const [last,alias]=recalled(storage);
 function sync(){
  const name=input.value.trim();
  if(!pinned&&name!==selected?.name){
   const matches=tiles.filter(([,p])=>p.name===name);
   selected=matches.length===1?matches[0][1]:null;
  }
  onRoles?.([selected],tiles.map(([,p])=>p));
  for(const [button,p] of tiles)button.setAttribute('aria-pressed',String(selected===p));
 }
 input.addEventListener('input',sync);
 available().then(players=>{
  if(!form.isConnected)return;
  grid.replaceChildren();
  if(!players.length){grid.parentElement.hidden=true;return}
  for(const p of players){
   const tile=choice(p,()=>{
    pinned=selected!==p;
    selected=pinned?p:null;
    if(pinned)input.value=p.name.slice(0,20);
    onRoles?.([selected],players);
    for(const [b,item] of tiles)b.setAttribute('aria-pressed',String(item===selected));
   });
   tiles.push([tile,p]);grid.append(tile);
  }
  selected=players.find(p=>p.id===last&&alias===input.value);
  pinned=!!selected&&selected.name!==input.value;
  sync();
 });
 return ()=>{
  const id=selected?.id;
  remember(storage,[id,input.value.trim()]);
  return id;
 };
}

export function refreshFaces(game){
 const targets=document.querySelectorAll('.seat i');
 for(let i=0;i<2;i++){
  const bot=game.mode==='solo'&&i===1;
  avatar(targets[i],game.roles?.[i],game.names[i],bot);
 }
 if(!game.online||!game.playerIds?.some(Boolean))return;
 available().then(players=>{
  if(!game.view||game.gone)return;
  game.roles=game.playerIds.map(id=>players.find(p=>p.id===id));
  for(let i=0;i<2;i++)avatar(targets[i],game.roles[i],game.names[i]);
  document.querySelectorAll('.xq-rail .q-message-pic').forEach(el=>{
   const i=Number(el.dataset.side);
   avatar(el,game.roles[i],game.names[i]);
  });
 });
}
