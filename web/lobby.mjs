import {playerRankings} from './engine.mjs';
import {renderHonors} from './honors.mjs';
export function currentLobbySeason(state){return state.seasons.findLast(s=>!s.archived)||state.seasons.at(-1)||null;}
export function lobbySeasonIdentity(state,player){
 const current=currentLobbySeason(state),seasons=[...(current?[current]:[]),...state.seasons.slice().reverse().filter(s=>s!==current)];
 for(const season of seasons){const team=season.teams.find(t=>t.id===player.aliases?.[season.id]);if(team)return {title:season.title,name:team.name};}
 return {title:current?.title||'',name:'尚无参赛战队'};
}
export function createPlayerLobby(ui){
 const {escape:e,btn,icon}=ui,state=()=>ui.state();
 const image=(p,cls='',eager=false)=>p.portrait?`<img class="${cls}" src="${e(p.portrait)}" alt="${e(p.name)}的参赛照片" loading="${eager?'eager':'lazy'}" decoding="async">`:`<div class="portrait-placeholder ${cls}"><svg viewBox="0 0 120 160" aria-hidden="true"><circle cx="60" cy="47" r="24"/><path d="M16 150v-27a44 44 0 0 1 88 0v27"/></svg><span>上传参赛照片</span></div>`;
 const shield='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 2 9 3v6q0 7-9 11Q3 18 3 11V5z"/><path d="m8 13 4-5v7l4-5"/></svg>';
 const pad=n=>String(n).padStart(2,'0');
 let cleanup=()=>{},activeId=null,autoPlaying=true,observedSelection=ui.selected()||'';
 function lobby(){
  const s=state(),players=s.players.filter(p=>p.confirmed),ranks=playerRankings(s),current=currentLobbySeason(s),seasonRanks=current?playerRankings(s,[current]):[];
  const stage=(p,i)=>{
   const identity=lobbySeasonIdentity(s,p),description=[p.location,p.discipline].filter(Boolean).join(' · ');
   const stats=[['生涯积分',ranks.find(x=>x.id===p.id)?.points||0],['本季积分',seasonRanks.find(x=>x.id===p.id)?.points||0],['参赛赛季',Object.keys(p.aliases).length]];
   return `<article class="lobby-slide" data-slide-player="${e(p.id)}" aria-label="${e(p.name)}">
    <div class="lobby-player-choice">
     <div class="lobby-slide-copy">
      <div class="lobby-player-kicker"><i class="speed-mark" aria-hidden="true"></i> PLAYER SPOTLIGHT <span>选手聚焦</span></div>
      <h1 class="${/[\u3400-\u9fff]/.test(p.name)?'cjk':''}"><span>${e(p.name)}</span></h1>
      <div class="lobby-current-team">${shield}<strong>${e(identity.name)}</strong><span>${e(identity.title)}</span>${description?`<span>${e(description)}</span>`:''}</div>
      <div class="lobby-slide-honors">${renderHonors(s,p,e)}</div>
      <div class="lobby-career">${stats.map(([label,value])=>`<div><b class="lobby-value">${value}</b><span>${label}</span></div>`).join('')}</div>
      <button class="lobby-hall-cta" data-action="lobby-hall">${icon('trophy')}进入赛事大厅</button>
     </div>
     <button class="lobby-photo-stage" data-pick-player="${e(p.id)}" aria-label="查看 ${e(p.name)} 的个人档案">
      <div class="flight-lines" aria-hidden="true">
       <svg viewBox="0 0 900 720" fill="none" stroke="currentColor">
        <ellipse cx="451" cy="360" rx="440" ry="192" transform="rotate(-32 451 360)"/>
        <ellipse cx="451" cy="360" rx="418" ry="211" transform="rotate(-32 451 360)" stroke-dasharray="2 7"/>
        <path class="flight-glow" d="M95 606C23 460 570 71 785 113" pathLength="100"/>
        <path d="M125 625C200 698 695 469 826 202" opacity=".55"/>
       </svg>
      </div>
      <div class="lobby-photo-float"><div class="lobby-slide-photo">${image(p,'',i===0)}<i class="photo-sheen"></i></div></div>
      <div class="shuttle-flight" aria-hidden="true"><img src="shuttle.png" alt=""></div>
     </button>
    </div>
   </article>`;
  };
  return `<section class="immersive-lobby" aria-label="NEWTOP 参赛选手展示大厅">
   <div class="arena-backdrop" aria-hidden="true"></div>
   <div class="lobby-masthead">
    <div class="lobby-brand"><img src="newtop-logo.jpg" alt=""><b>NEWTOP</b><div>牛刀铺国际羽毛球锦标赛<small>INTERNATIONAL BADMINTON CHAMPIONSHIP</small></div></div>
    <div class="lobby-live">${current?`<span class="season-status ${current.archived?'archived':''}">${e(current.title)} · ${current.archived?'已完结':'进行中'}</span>`:''}${btn(icon('bracket')+'赛程看板','lobby-bracket','lobby-board-link')}</div>
   </div>
   <div class="lobby-reel" tabindex="0" aria-label="上下滚动浏览选手">${players.map(stage).join('')||`<div class="lobby-empty"><h1>NEWTOP</h1><p>${ui.ready()?'暂无已确认选手，请先完善选手档案。':'正在加载参赛选手…'}</p>${ui.ready()?btn('管理选手资料','lobby-players'):'<div class="loading-track"></div>'}</div>`}</div>
   ${players.length?`<aside class="lobby-stage-controls" aria-label="展示控制">
    <button data-lobby-step="-1" aria-label="展示上一位选手" title="上一位">${icon('chevron')}</button>
    <span id="lobby-current" aria-live="off"><b>01</b><i></i>${pad(players.length)}</span>
    <button data-lobby-step="1" aria-label="展示下一位选手" title="下一位">${icon('chevron')}</button>
   </aside>
   <div class="lobby-bottom-bar">
    <button class="lobby-playback" data-lobby-play aria-label="暂停自动展示"><span class="play-ring"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" pathLength="100"/></svg><i></i></span><span class="play-caption">暂停轮播</span></button>
    <nav class="lobby-filmstrip" aria-label="选择展示选手">${players.map((p,i)=>`<button class="${/[\u3400-\u9fff]/.test(p.name)?'han-thumb':''}" data-lobby-slide="${e(p.id)}" aria-label="展示 ${e(p.name)}" title="${e(p.name)}" ${i===0?'aria-current="true"':''}><span class="lobby-thumb-image">${p.portrait?`<img src="${e(p.portrait)}" alt="" decoding="async">`:`<span>${e(p.name.slice(0,1))}</span>`}</span><b>${e(p.name)}</b></button>`).join('')}</nav>
    <button class="lobby-gallery-toggle" data-lobby-gallery-open aria-label="全部选手" aria-haspopup="dialog">${icon('grid')}全部选手</button>
   </div>`:''}
   <dialog id="lobby-gallery" class="lobby-gallery" aria-labelledby="lobby-gallery-title">
    <div class="lobby-gallery-head"><div><small>PLAYER ROSTER</small><h2 id="lobby-gallery-title">全部参赛选手</h2></div><button data-lobby-gallery-close aria-label="关闭选手总览">${icon('close')}</button></div>
    <div class="lobby-gallery-grid">${players.map((p,i)=>{const identity=lobbySeasonIdentity(s,p);return `<button data-pick-player="${e(p.id)}" aria-label="选择选手 ${e(p.name)}，进入个人档案" style="--order:${Math.min(i,9)}"><div>${image(p)}</div><span><b>${e(p.name)}</b><small>${e(identity.title)} · ${e(identity.name)}</small></span></button>`;}).join('')}</div>
   </dialog>
  </section>`;
 }
 function mount(enabled){
  cleanup();cleanup=()=>{};const selected=ui.selected()||'';if(selected!==observedSelection){activeId=selected;observedSelection=selected;}if(!enabled)return;
  const root=document.querySelector('.lobby-reel'),scene=document.querySelector('.immersive-lobby');if(!root||!scene)return;
  const slides=[...root.querySelectorAll('.lobby-slide')],play=scene.querySelector('[data-lobby-play]'),gallery=scene.querySelector('#lobby-gallery'),restoreId=activeId;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)'),fine=window.matchMedia('(hover: hover) and (pointer: fine)');
  let reduced=motion.matches,playing=autoPlaying&&!reduced,pointerFrame=0,pointerX=0,pointerY=0;
  const lowPower=navigator.hardwareConcurrency>0&&navigator.hardwareConcurrency<=4;scene.classList.toggle('lobby-light-effects',lowPower);
  if(!slides.length||!play)return;
  const thumbs=[...scene.querySelectorAll('[data-lobby-slide]')];
  let timer=0,progress=null,current=null;
  const resetClock=()=>{
   clearTimeout(timer);progress?.cancel();
   if(!playing||document.hidden||slides.length<2||gallery?.open)return;
   if(!reduced)progress=play.querySelector('circle').animate([{strokeDashoffset:100},{strokeDashoffset:0}],{duration:7000,fill:'forwards'});
   timer=setTimeout(()=>step(1),7000);
  };
  const updatePlay=()=>{
   play.querySelector('.play-caption').textContent=playing?'暂停轮播':'自动轮播';
   play.setAttribute('aria-label',playing?'暂停自动展示':'播放自动展示');
   play.setAttribute('aria-pressed',String(playing));
   resetClock();
  };
  const pause=()=>{if(!playing)return;playing=false;autoPlaying=false;updatePlay();};
  const jump=(id,smooth=true)=>{
   const slide=slides.find(x=>x.dataset.slidePlayer===id);
   if(!slide)return;
   const near=Math.abs(root.scrollTop-slide.offsetTop)<=root.clientHeight*1.1;
   root.scrollTo({top:slide.offsetTop,behavior:smooth&&near&&!reduced?'smooth':'instant'});
  };
  const step=amount=>{
   const index=Math.max(0,slides.indexOf(current));
   jump(slides[(index+amount+slides.length)%slides.length].dataset.slidePlayer);
   if(playing)resetClock();
  };
  const activate=slide=>{
   if(current===slide)return;
   current?.classList.remove('is-visible');current=slide;slide.classList.add('is-visible');
   for(const item of slides){
    item.setAttribute('aria-hidden',String(item!==slide));
    for(const button of item.querySelectorAll('button'))button.tabIndex=item===slide?0:-1;
   }
   activeId=slide.dataset.slidePlayer;
   const index=slides.indexOf(slide);
   scene.querySelector('#lobby-current b').textContent=pad(index+1);
   for(const thumb of thumbs){
    if(thumb.dataset.lobbySlide!==activeId){thumb.removeAttribute('aria-current');continue;}
    thumb.setAttribute('aria-current','true');
    const strip=thumb.parentElement;
    if(thumb.offsetLeft<strip.scrollLeft||thumb.offsetLeft+thumb.offsetWidth>strip.scrollLeft+strip.clientWidth)
     strip.scrollTo({left:thumb.offsetLeft-strip.clientWidth/2+thumb.offsetWidth/2,behavior:reduced?'instant':'smooth'});
   }
   resetClock();
  };
  const observe=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting&&entry.intersectionRatio>=.5)activate(entry.target);
  },{root,threshold:[.5]});
  const fitNames=()=>{
   for(const title of root.querySelectorAll('h1>span')){
    title.style.fontSize='';
    if(!title.parentElement.clientWidth)continue;
    const ratio=title.parentElement.clientWidth/title.scrollWidth;
    if(ratio<1)title.style.fontSize=Math.max(.31,ratio*.98)+'em';
   }
  };
  updatePlay();fitNames();
  if(restoreId)jump(restoreId,false);
  activate(slides.find(x=>x.dataset.slidePlayer===restoreId)||slides[0]);
  slides.forEach(x=>observe.observe(x));
  document.fonts.ready.then(()=>{if(scene.isConnected)fitNames();});
  const onClick=ev=>{
   const dot=ev.target.closest('[data-lobby-slide]'),direction=ev.target.closest('[data-lobby-step]');
   if(dot){pause();jump(dot.dataset.lobbySlide);}
   if(direction){pause();step(Number(direction.dataset.lobbyStep));}
   if(ev.target.closest('[data-lobby-play]')){playing=!playing;autoPlaying=playing;updatePlay();}
   if(ev.target.closest('[data-lobby-gallery-open]')){pause();gallery?.showModal();}
   if(ev.target.closest('[data-lobby-gallery-close]')||ev.target===gallery)gallery?.close();
  };
  const onKey=ev=>{
   if(gallery?.open||ev.altKey||ev.metaKey||ev.ctrlKey)return;
   if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(ev.key)){
    ev.preventDefault();pause();
    if(ev.key==='Home'||ev.key==='End')jump(slides.at(ev.key==='Home'?0:-1).dataset.slidePlayer);
    else step(['ArrowDown','PageDown'].includes(ev.key)?1:-1);
    if(ev.target.closest('.lobby-player-choice'))root.focus({preventScroll:true});
   }
  };
  const applyPointer=()=>{pointerFrame=0;scene.style.setProperty('--pointer-x',pointerX.toFixed(3));scene.style.setProperty('--pointer-y',pointerY.toFixed(3));};
  const move=ev=>{if(reduced||!fine.matches||lowPower)return;const rect=scene.getBoundingClientRect();pointerX=Math.max(-1,Math.min(1,2*(ev.clientX-rect.left)/rect.width-1));pointerY=Math.max(-1,Math.min(1,2*(ev.clientY-rect.top)/rect.height-1));if(!pointerFrame)pointerFrame=requestAnimationFrame(applyPointer);};
  const resetPointer=()=>{pointerX=pointerY=0;if(!pointerFrame)pointerFrame=requestAnimationFrame(applyPointer);};
  const motionChange=()=>{reduced=motion.matches;if(reduced){pause();resetPointer();}};
  const events=new AbortController(),listen=(el,name,fn,passive=false)=>el.addEventListener(name,fn,{signal:events.signal,passive});
  listen(scene,'click',onClick);listen(root,'wheel',pause,true);listen(root,'focusin',ev=>{if(ev.target.matches(':focus-visible'))pause();});listen(root,'touchstart',pause,true);
  listen(document,'keydown',onKey);listen(document,'visibilitychange',resetClock);
  listen(window,'resize',fitNames);listen(scene,'pointermove',move,true);listen(scene,'pointerleave',resetPointer);
  listen(motion,'change',motionChange);
  cleanup=()=>{events.abort();clearTimeout(timer);progress?.cancel();cancelAnimationFrame(pointerFrame);observe.disconnect();};
 }

 function profile(id){const s=state(),p=s.players.find(p=>p.id===id);if(!p)return `<div class="panel empty">该选手档案暂不可用。${btn('重新选择选手','lobby-home')}</div>`;const rank=playerRankings(s).find(x=>x.id===p.id)||{points:0,matchWins:0,games:0};return `<div class="profile-heading"><div class="profile-personal-identity">${ui.avatar(p)}<div><div class="eyebrow">NEWTOP · PLAYER PROFILE</div><h1>${e(p.name)}</h1><p>${e([lobbySeasonIdentity(s,p).title,lobbySeasonIdentity(s,p).name,p.discipline].filter(Boolean).join("　·　"))}</p></div></div><div class="actions">${btn('选择其他选手','lobby-home')}${btn('上传个人照片','upload-personal-photo','',`data-id="${e(p.id)}"`)}${btn(icon('edit')+'编辑个人资料','edit-player','primary',`data-id="${e(p.id)}"`)}</div></div><div class="personal-profile"><div class="profile-photo-column"><h2>参赛照片</h2><div class="profile-portrait">${image(p)}</div><button class="button primary profile-photo-button" data-action="upload-portrait" data-id="${e(p.id)}">${icon('upload')}${p.portrait?'更换参赛照片':'上传参赛照片'}</button>${p.portrait?btn('移除参赛照片','remove-portrait','small',`data-id="${e(p.id)}"`):''}<p>JPG / PNG / WebP · 最大 8 MB<br>建议使用高清正方形参赛照<br>与个人照片分开保存</p></div><div class="profile-information"><div class="panel profile-statistics"><div><strong>${rank.points}</strong><span>累计积分</span></div><div><strong>${rank.matchWins}</strong><span>胜出场次</span></div><div><strong>${Object.keys(p.aliases).length}</strong><span>参赛赛季</span></div></div><section class="panel profile-info-section"><h2>赛季荣誉</h2>${renderHonors(s,p,e,true)}</section><section class="panel profile-info-section"><h2>选手信息</h2><dl class="profile-facts"><div><dt>地区 / 籍贯</dt><dd>${e(p.location||'待填写')}</dd></div><div><dt>擅长项目</dt><dd>${e(p.discipline||'待填写')}</dd></div><div><dt>惯用手</dt><dd>${e(p.hand||'待填写')}</dd></div></dl><p class="profile-bio">${e(p.bio||'还没有个人简介，点击“编辑个人资料”介绍一下自己。').replace(/\n/g,'<br>')}</p></section><section class="panel profile-info-section"><h2>我的赛季战队</h2><p class="profile-section-note">每个赛季使用独立队名，成绩与荣誉始终归属于同一位选手。</p>${s.seasons.map(season=>{const t=season.teams.find(t=>t.id===p.aliases[season.id]);return `<div class="profile-season-row"><span>${e(season.title)}</span><strong>${e(t?.name||'未参加 / 未绑定')}</strong>${t?btn('修改队名','rename-my-team','small',`data-id="${e(p.id)}" data-sid="${e(season.id)}"`):''}</div>`;}).join('')}</section></div></div>`;}
 return {lobby,profile,mount};
}
export async function compressPortrait(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选择 JPG、PNG 或 WebP 图片。');if(file.size>8*1024*1024)throw Error('参赛照片不能超过 8 MB。');const bitmap=await createImageBitmap(file),scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();let quality=.82,data=canvas.toDataURL('image/jpeg',quality);while(data.length>100000&&quality>.32){quality-=.1;data=canvas.toDataURL('image/jpeg',quality);}if(data.length>180000)throw Error('照片压缩后仍过大，请选择背景简单或尺寸较小的图片。');return data;}
export async function compressPersonalPhoto(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选择 JPG、PNG 或 WebP 图片。');if(file.size>8*1024*1024)throw Error('个人照片不能超过 8 MB。');const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d'),side=Math.min(bitmap.width,bitmap.height);ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,256,256);bitmap.close();return canvas.toDataURL('image/jpeg',.82);}
