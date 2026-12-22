import {API_BASE} from './config.mjs';
import {drawPlayer} from './duel-player.mjs';

const fallback=[{name:'蓝方'},{name:'橙方'}];
let cached,loading,etag,updated=0;

// The blue NEWTOP event posters share a left-hand portrait. Sample a small
// thumbnail to distinguish that layout from centered replacement photos.
export function posterLayout(rgb){
 let dark=0,light=0;
 for(let y=0;y<10;y++)for(let x=10;x<16;x++){
  const i=4*(y*16+x),r=rgb[i],b=rgb[i+2];
  if(b>r+36)dark++;
  if(r>175&&b>185)light++;
 }
 return dark>=12&&light>=14;
}
async function faceFrom(url,poster){
 if(!/^data:image\/(?:jpeg|png|webp);base64,/i.test(url))return null;
 const img=new Image();
 img.src=url;
 await img.decode();
 const canvas=document.createElement('canvas'),sw=img.naturalWidth,sh=img.naturalHeight;
 canvas.width=canvas.height=16;
 const c=canvas.getContext('2d');
 c.drawImage(img,0,0,16,16);
 const branded=poster&&posterLayout(c.getImageData(0,0,16,16).data);
 const size=Math.min(sw,sh)*(branded?.374:poster?.76:1);
 const x=Math.max(0,sw*(branded?.329:.5)-size/2);
 const y=Math.max(0,sh*(branded?.26:poster?.405:.5)-size/2);
 canvas.width=canvas.height=224;
 c.imageSmoothingQuality='high';
 c.drawImage(img,x,y,size,size,0,0,224,224);
 // Keep the slanted NEWTOP lettering outside the visible player token.
 if(branded){
  const rim=c.createLinearGradient(170,112,192,116);
  rim.addColorStop(0,'#02155100');rim.addColorStop(1,'#021551');
  c.fillStyle=rim;c.fillRect(0,0,224,224);
 }
 return canvas;
}
async function makeRole({id,name,portrait,avatar}){
 const face=await faceFrom(portrait,true).catch(()=>null)||
  await faceFrom(avatar,false).catch(()=>null);
 return {id,name,face,avatar:/^data:image\/(?:jpeg|png|webp);base64,/i.test(avatar)?avatar:''};
}
const phoneCache='newtop-phone-roles';
export async function savedPlayers(){
 if(!globalThis.caches)return [];
 const record=await (await caches.open(phoneCache)).match('./fighters');
 return record?Promise.all((await record.json()).map(makeRole)):[];
}
export async function savePlayers(){
 const res=await fetch(API_BASE+'/api/state',{cache:'no-store',signal:AbortSignal.timeout(16000)});
 if(!res.ok)throw Error('无法下载选手资料');
 const players=(await res.json()).state.players.filter(p=>p.confirmed).map(({id,name,portrait,avatar})=>({id,name,portrait,avatar}));
 if(players.length<2)throw Error('可用选手不足');
 await (await caches.open(phoneCache)).put('./fighters',new Response(JSON.stringify(players)));
}
export function roster(force=false){
 if(loading)return loading;
 if(!force&&cached&&Date.now()-updated<30000)return Promise.resolve(cached);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000);
 loading=(async()=>{
  const headers=etag?{'If-None-Match':etag}:{};
  const res=await fetch(API_BASE+'/api/state',{cache:'no-store',signal:ctrl.signal,headers});
  if(res.status===304&&cached){updated=Date.now();return cached}
  if(!res.ok)throw Error();
  const {state}=await res.json();
  const players=state.players.filter(p=>p.confirmed);
  if(!players.length){cached=etag=null;return fallback}
  cached=await Promise.all(players.map(makeRole));
  etag=res.headers.get('etag');updated=Date.now();
  return cached;
 })().catch(async()=>{
  if(cached)return cached;
  const saved=await savedPlayers().catch(()=>[]);
  return saved.length?saved:fallback;
 }).finally(()=>{clearTimeout(timer);loading=null});
 return loading;
}

export function assignRoles(players,match){
 players=players||cached||[];
 return match.names.map((name,i)=>players.find(r=>r.id&&r.id===match.playerIds?.[i])||{name});
}
function preview(canvas,selection,sides){
 const c=canvas.getContext('2d'),duo=sides.length===2;
 const w=duo?356:240,h=232;
 canvas.width=w*2;canvas.height=h*2;c.scale(2,2);
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function paint(t){
  if(!canvas.isConnected||!canvas.closest('dialog[open]'))return;
  c.clearRect(0,0,w,h);
  sides.forEach((side,index)=>{
   c.save();c.translate(duo?index?261:95:w*.5,210);
   c.beginPath();c.ellipse(0,1,44,7,0,0,Math.PI*2);c.fillStyle='#06132b66';c.fill();
   drawPlayer(c,{role:selection[index],side,back:side===1,time:t/1000+index*1.5,vx:0,vz:0,jump:0,
    swing:0,shot:'clear',pose:'idle',handX:55,handY:-142});
   c.restore();
  });
  if(!still)requestAnimationFrame(paint);
 }
 paint(0);
 return ()=>{if(still)paint(0)};
}

// A multiplayer client chooses its own side only. A shared screen can set
// both roles, including the practice partner, before play starts.
export async function choose(form,{sides,ids=[],local,force=false}){
 const wrap=form.querySelector('.role-select'),btn=form.querySelector('[type=submit]');
 btn.disabled=true;
 const players=await roster(force);
 if(!form.isConnected||!form.closest('dialog[open]'))return;
 const duo=sides.length===2;
 const selection=[];
 for(const side of sides){
  const wanted=players.find(p=>p.id&&p.id===ids[side])||players[side]||players[0];
  selection.push(!selection.includes(wanted)?wanted:players.find(p=>!selection.includes(p))||wanted);
 }
 wrap.innerHTML=`<div class="role-stage">
 <canvas aria-hidden="true"></canvas>
 <div class="role-slots"></div></div>
 <div class="role-grid" role="group" aria-label="选手大厅"></div>`;
 if(players===fallback){
  const label=document.createElement('p');
  label.className='role-fallback small';
  label.innerHTML='未获取到选手，可用默认角色开赛。 <button type="button">重新加载</button>';
  label.querySelector('button').onclick=()=>{
   wrap.textContent='正在读取选手…';
   choose(form,{sides,ids,local,force:true});
  };
  wrap.append(label);
 }
 const repaint=preview(wrap.querySelector('canvas'),selection,sides);
 let active=0,first=true;
 const slots=sides.map((side,i)=>{
  const el=document.createElement('button');el.type='button';
  el.className=side?'red':'blue';
  el.innerHTML='<small></small><strong></strong>';
  el.querySelector('small').textContent=side?(duo&&!local?'陪练':'橙方'):'蓝方';
  el.disabled=!duo;
  el.onclick=()=>{active=i;first=false;refresh()};
  wrap.querySelector('.role-slots').append(el);
  return el;
 });
 const items=players.map(p=>{
  const el=document.createElement('button');el.type='button';el.className='role-tile';
  el.innerHTML='<span></span><b></b><i aria-hidden="true"></i>';
  el.setAttribute('aria-label',p.name);
  el.querySelector('b').textContent=p.name;
  if(p.face)el.firstElementChild.append(p.face);
  else el.firstElementChild.textContent=Array.from(p.name)[0];
  el.onclick=()=>{
   if(duo&&p===selection[1-active])selection[1-active]=selection[active];
   selection[active]=p;
   if(first&&local)active=1;
   first=false;
   refresh();
  };
  wrap.querySelector('.role-grid').append(el);
  return el;
 });
 function refresh(){
  repaint();
  slots.forEach((el,i)=>{
   el.querySelector('strong').textContent=selection[i].name;
   el.setAttribute('aria-pressed',String(i===active));
  });
  items.forEach((el,i)=>{
   const index=selection.indexOf(players[i]),side=sides[index];
   el.classList.toggle('blue',side===0);el.classList.toggle('red',side===1);
   el.setAttribute('aria-pressed',String(index!==-1));
   el.lastElementChild.textContent=index<0?'':side===1?'2P':'1P';
  });
  if(form.elements.nickname)form.elements.nickname.placeholder=selection[0].name;
 }
 refresh();
 btn.disabled=false;
 form.getRoles=()=>selection.slice();
}
