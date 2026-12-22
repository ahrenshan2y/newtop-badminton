import {savedPlayers,savePlayers,roster} from './duel-roles.mjs';
import {pair,drawCode,detect,decode,encode,transport} from './fight-direct.mjs';
import {chooseFighters} from './fight-picker.mjs';
import {fighterIndex} from './fight-engine.mjs';
import {beginWide} from './fight-display.mjs';

const version=new URL(import.meta.url).searchParams.get('v')||'dev';
const cacheId='newtop-direct-'+version;
async function installed(){
 return !!(await caches.has(cacheId)&&await (await caches.open(cacheId)).match('./ready')&&
  (await navigator.serviceWorker.getRegistration('./games.html'))?.active&&(await savedPlayers()).length>=2);
}
async function download(){
 const worker=new URL('./fight-offline.mjs',import.meta.url);
 worker.searchParams.set('v',version);
 const reg=await navigator.serviceWorker.register(worker,{scope:'./games.html',updateViaCache:'none'});
 const active=reg.installing||reg.waiting||reg.active;
 await savePlayers();
 if(active&&active.state!=='activated')await new Promise((ok,no)=>{
  const timeout=setTimeout(()=>no(Error('下载超时，请在稳定的网络下重试')),90000);
  function check(){
   if(!['activated','redundant'].includes(active.state))return;
   clearTimeout(timeout);active.removeEventListener('statechange',check);
   if(active.state==='activated')ok();else no(Error('资源未下载完整，请联网重试'));
  }
  active.addEventListener('statechange',check);check();
 });
 if(!await installed())throw Error('请刷新页面后重新下载');
}
export function directMenu({box,content,arenaPicker,arenas,select,play,error}){
 let connection,stream,interval,deadline,stopped=false;
 const $=q=>content.querySelector(q);
 function stopScan(){
  clearInterval(interval);stream?.getTracks().forEach(track=>track.stop());stream=null;
 }
 function close(){
  stopped=true;stopScan();clearTimeout(deadline);connection?.close();
 }
 const back='<button type="button" class="minor direct-back">取消配对</button>';
 function page(title,body){
  if(stopped)return;
  box('direct',title,body+back);
  $('.direct-back').onclick=()=>{close();select('fight')};
 }
 const warn=e=>{if(!stopped)error(e.message||'连接失败，请重试')};
 page('双手机直连',`<p>两台手机连同一 Wi-Fi，或一台开热点，另一台加入。无需电脑。</p>
  <button class="primary" id="peer-host">创建对战 · 1P</button>
  <button class="secondary" id="peer-guest">扫码加入 · 2P</button>
  <button class="secondary" id="peer-cache">下载离线包</button>
  <p class="peer-tip" id="peer-note">首次请两台手机分别下载游戏和选手图片，并收藏本页。配对时两人都需保持页面打开。</p>`);
 $('.direct-back').textContent='返回';
 const save=$('#peer-cache'),note=$('#peer-note');
 function success(){save.textContent='已下载 · 更新离线包';note.textContent='离线包已就绪。断网后用同一浏览器打开收藏的游戏页。'}
 installed().then(ok=>{if(ok)success()}).catch(()=>{});
 save.onclick=async()=>{
  save.disabled=true;save.textContent='正在保存游戏和选手图片…';error('');
  try{await download();success()}
  catch{save.textContent='重新下载';if(save.isConnected)error('下载未完成，请用系统浏览器联网重试，确认存储空间充足。')}
  finally{save.disabled=false}
 };
 async function start(host){
  try{
   if(!globalThis.RTCPeerConnection)throw Error('当前浏览器不支持直连，请换用系统浏览器');
   const btn=$(host?'#peer-host':'#peer-guest');
   btn.disabled=true;
   const saved=await savedPlayers().catch(()=>[]);
   const players=(saved.length?saved:await roster()).filter(p=>fighterIndex(p.id)>=0);
   if(stopped||!btn.isConnected)return;
   btn.disabled=false;
   if(players.length<2)throw Error('首次使用请先联网下载离线包');
   if(!host)return connect(false,players).catch(warn);
   page('选择双方角色和场地','<div class="fp-pick"></div><button class="primary" id="make-invite">生成邀请二维码</button>');
   const arena=arenaPicker(),submit=$('#make-invite');
   const pick=chooseFighters($('.fp-pick'),submit,'local',0,players);
   submit.onclick=()=>{
    const roles=pick();
    if(roles)connect(true,players,roles.playerIds,arena()).catch(warn);
   };
  }catch(e){warn(e)}
 }
 $('#peer-host').onclick=()=>start(true);
 $('#peer-guest').onclick=()=>start(false);
 async function connect(host,players,ids,arena){
  const pc=connection=pair(host);
  let paired=false;
  const name=id=>players.find(p=>p.id===id)?.name;
  const status='<p class="peer-tip" id="peer-status"></p>';
  async function display(text,description){
   page(host?'1 · 请 2P 扫描邀请':'2 · 请 1P 扫描回执',`<p id="seats"></p><canvas id="pair-code"></canvas>${status}
    ${host?'<button class="primary" id="scan-return">扫描 2P 的回执</button>':''}
    <details><summary>手动传递配对码</summary><textarea readonly aria-label="配对码"></textarea></details>`);
   $('#seats').textContent=name(ids[0])+'  /  '+name(ids[1])+' · '+arenas[arena];
   $('#peer-status').textContent=description;
   const field=$('textarea');field.value=text;field.onclick=()=>field.select();
   drawCode($('#pair-code'),text);
   if(host)$('#scan-return').onclick=scan;
  }
  function waitForLink(){
   deadline=setTimeout(()=>{if(!paired&&!stopped)error('连接耗时较长，请检查两台手机是否在同一网络，或换一个允许互访的热点。')},15000);
  }
  async function accept(value){
   const data=await decode(value.trim(),host);
   if(stopped)return;
   if(!host){
    ids=data.ids;arena=data.arena;
    if(ids.some(id=>!name(id)))throw Error('双方选手资料不同，请更新离线包');
   }
   await pc.accept(data.sdp);
   if(stopped)return;
   stopScan();
   if(host){
    page('正在直连',status);$('#peer-status').textContent='请两台手机保持游戏在前台。';waitForLink();
   }else{
    page('正在生成回执',status);
    const reply=await encode({offer:false,sdp:await pc.generate()});
    if(!stopped&&!paired)await display(reply,'请房主点击“扫描 2P 的回执”，再扫此码。');
   }
  }
  function scan(){
   page(host?'扫描 2P 的回执':'扫描 1P 的邀请',`<video id="peer-video" autoplay playsinline muted></video>${status}
    <button class="secondary" id="peer-camera">开启相机</button>
    <details><summary>粘贴配对码</summary><textarea aria-label="粘贴配对码"></textarea><button class="primary" id="peer-paste">确认配对码</button></details>`);
   let busy=false;
   const submit=async value=>{
    if(busy||stopped)return;
    busy=true;error('');
    try{await accept(value)}catch(e){busy=false;warn(e)}
   };
   $('#peer-paste').onclick=()=>submit($('textarea').value);
   const video=$('#peer-video'),camera=$('#peer-camera');
   camera.onclick=async()=>{
    camera.disabled=true;error('');
    try{
     const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
     if(stopped||!video.isConnected||stream){media.getTracks().forEach(t=>t.stop());return}
     stream=media;video.srcObject=media;await video.play();
     if(!video.isConnected||stopped)return;
     camera.hidden=true;
     $('#peer-status').textContent='将对方的二维码完整对准镜头。';
     interval=setInterval(()=>{
      if(busy||video.readyState<2)return;
      const text=detect(video);if(text?.startsWith('NT1'))submit(text);
     },220);
    }catch{stopScan();camera.disabled=false;if(video.isConnected)error('未能打开相机，请允许相机权限或粘贴配对码。')}
   };
   camera.click();
  }
  pc.ready.then(dc=>{
   if(stopped)return;
   paired=true;clearTimeout(deadline);stopScan();
   const side=host?0:1,names=ids.map(name);
   page('双方已连接','<p id="pair-result"></p><button class="primary" id="peer-ready">准备开战</button>');
   $('#pair-result').textContent='你是 '+(side+1)+'P · '+names[side]+' · '+arenas[arena];
   let mine=false,theirs=false;
   function check(){
    if(!mine||!theirs||stopped)return;
    connection=null;stopped=true;
    const peer=transport(pc,dc,side,ids,arena,names,()=>peer.onend?.());
    play(peer,side,ids.map(id=>players.find(p=>p.id===id)));
   }
   dc.onmessage=e=>{if(e.data==='ready'){theirs=true;check()}};
   dc.onclose=()=>{if(!stopped)error('对方已离开，请重新配对')};
   $('#peer-ready').onclick=()=>{
    if(dc.readyState!=='open')return;
    void beginWide();mine=true;dc.send('ready');
    $('#peer-ready').disabled=true;$('#peer-ready').textContent='等待对方准备…';check();
   };
  }).catch(warn);
  if(!host)return scan();
  page('正在生成邀请',status);
  const invite=await encode({offer:true,ids,arena,sdp:await pc.generate()});
  if(!stopped)await display(invite,'对方点“扫码加入”后扫此码，再由你扫描对方的回执。');
 }
 return close;
}
