import {API_BASE} from './config.mjs';
import {freshMatch,playLocal,shotName,servePoint,flightOf,timing,strike,sparring} from './duel-model.mjs';
import {createCourt} from './duel-court.mjs';

const $=q=>document.querySelector(q);
const court=createCourt($('canvas')),dialog=$('#dialog'),controls=$('#controls'),prompt=$('#prompt');
const kinds=Object.keys(shotName),letters=['ASD','JKL'],teams=['蓝方','橙方'];
const action=(text,id,primary=true)=>`<button class="dialog-action ${primary?'primary':''}" id="${id}">${text}</button>`;
let game=null,fb=null,sound=true,modal='',tick=0;
function audio(){
 if(!sound)return;
 try{fb??=new (window.AudioContext||window.webkitAudioContext)();if(fb.state==='suspended')fb.resume()}catch{}
}
function note(freq,end,len,gain=.085,delay=0){
 if(!sound||!fb)return;
 const osc=fb.createOscillator(),vol=fb.createGain(),t=fb.currentTime+delay;
 osc.type='triangle';osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+len);
 vol.gain.setValueAtTime(gain,t);vol.gain.exponentialRampToValueAtTime(.0001,t+len);
 osc.connect(vol).connect(fb.destination);osc.start(t);osc.stop(t+len);
}
function ping(type){
 if(type==='miss'){[523,659,784].forEach((n,i)=>note(n,n,.32,.085,i*.085));return}
 const hard=type==='smash';note(hard?1290:870,98,.12,hard?.26:.18);note(210,46,.18,.12);
}
document.addEventListener('pointerdown',audio,{passive:true});
$('#sound').onclick=()=>{
 sound=!sound;audio();note(790,500,.16);
 $('#sound use').setAttribute('href',sound?'#loud':'#quiet');
 $('#sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');
};
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
};

function box(id,title,html,closable=true){
 modal=id;$('#heading').textContent=title;$('#body').innerHTML=html;$('#error').hidden=true;
 $('#dismiss').hidden=!closable;
 if(!dialog.open)dialog.showModal();
}
function error(msg){$('#error').textContent=msg;$('#error').hidden=!msg}
function hide(){modal='';dialog.close()}
function dismiss(){
 if(modal==='waiting'){quit();return}
 if(!$('#dismiss').hidden){hide();if(!game)history.replaceState(null,'',location.pathname)}
}
dialog.oncancel=e=>{e.preventDefault();dismiss()};
$('#dismiss').onclick=dismiss;
$('#help').onclick=()=>{
 box('help','玩法说明',`<p><strong>自动跑位，手动挥拍。</strong>用高远或吊球发球。来球时，等按键亮绿再按。高远压后场，吊球落网前，跳杀要趁球还在高处。</p>
 <p><strong>电脑</strong>　A 高远 · S 吊球 · D 跳杀<br><strong>同屏</strong>　蓝方 A / S / D，橙方 J / K / L<br><strong>手机</strong>　直接点按，横屏视野更大</p>
 <p>三局两胜，7 分且领先 2 分胜出，11 平后先到 12 分获胜。小游戏单独计分。</p>
 ${game?.online?'<p class="waiting">联机对局仍在进行</p>':''}${action('知道了','ok')}`);
 $('#ok').onclick=hide;
};
function newGame(mode,token){
 return {mode,online:mode==='online',token,side:0,m:null,f:null,ms:0,cool:0,charge:null,ai:null,
  note:'',until:0,mutating:false,reading:false,lastRead:0,offline:false};
}
function buildControls(g){
 const vs=g?.mode==='local';
 document.body.classList.toggle('playing',!!g);
 $('#play').hidden=$('.hud').hidden=$('#leave').hidden=!g;
 $('.poster').hidden=$('.home-actions').hidden=!!g;
 $('#rally').hidden=$('#moment').hidden=true;
 $('#mode').textContent=g?vs?'同屏双人':g.online?'房间 '+g.m.code:'单人练习':'7 分制 · 三局两胜';
 prompt.textContent=g?'':'娱乐对局，不计入赛事积分';prompt.classList.remove('lit');
 controls.classList.toggle('vs',vs);
 controls.innerHTML=!g?'':(vs?[0,1]:[g.side]).map(side=>`<div class="bank ${side?'red':'blue'}">
  ${kinds.map((kind,i)=>`<button class="stroke" data-kind="${kind}" data-side="${side}" aria-label="${teams[side]}${shotName[kind]}"><svg><use href="#${kind}"/></svg>${shotName[kind]}<kbd>${letters[vs?side:0][i]}</kbd></button>`).join('')}</div>`).join('');
}
function scoreboard(g){
 const {m}=g;
 document.querySelectorAll('.team').forEach((item,side)=>{
  item.querySelector('strong').textContent=m.names[side];
  item.querySelector('b').textContent=m.score[side];
  const tags=[];
  if(g.mode!=='local'&&g.side===side)tags.push('你');
  if(m.phase==='serve'&&m.turn===side)tags.push('发球');
  item.querySelector('span').innerHTML=[0,1].map(n=>`<i class="${m.games[side]>n?'won':''}"></i>`).join('')+'<em>'+tags.join(' · ')+'</em>';
  item.querySelector('span').setAttribute('aria-label',m.games[side]+' 局胜');
 });
 $('.period strong').textContent=`第 ${m.round} 局`;
 $('#rally').hidden=m.rally<2;
 if(m.rally>=2)$('#rally').textContent=m.rally+' 拍';
}
function announce(g,text,ms=670){
 g.note=text;g.until=tick+ms;
}
function setState(g,m){
 if(game!==g)return;
 const old=g.m;
 if(m.phase==='closed'){home('对方已离开房间');return}
 if(m.phase==='waiting'){g.m=m;g.side=m.side;if(modal!=='waiting')waiting(g);return}
 const start=!old||old.phase==='waiting'||old.phase==='over'&&m.phase!=='over';
 g.m=m;g.side=m.side??0;g.ms=0;g.f=flightOf(m);g.charge=null;g.cool=0;g.until=0;
 if(start){hide();buildControls(g)}
 scoreboard(g);
 $('#moment').hidden=true;
 g.ai=g.mode==='solo'&&m.turn===1?sparring(g.f,m.rally):null;
 if(!start&&m.last&&old.phase!=='over'){
  ping(m.last.kind);
  if(m.last.kind==='miss'&&m.phase!=='over'){
   const newRound=m.round>old.round;
   g.cool=newRound?1930:940;
   $('#moment').textContent=m.names[m.turn]+(newRound?' 拿下第 '+old.round+' 局':' 得分');
   $('#moment').hidden=false;
  }
 }
 if(m.phase==='over')finish(g);
}
function local(mode){
 game=newGame(mode);setState(game,freshMatch(mode==='solo'?['蓝方','陪练']:teams));
}
$('#local').onclick=()=>local('local');
$('#solo').onclick=()=>local('solo');
function home(msg){
 game=null;hide();buildControls(null);history.replaceState(null,'',location.pathname);
 if(msg){box('notice',msg,action('返回','ok'));$('#ok').onclick=hide}
}
function quit(back=false){
 const g=game;
 if(g?.online){
  try{sessionStorage.removeItem('duel-'+g.m.code)}catch{}
  request(g,'leave',{},true).catch(()=>{});
 }
 home();if(back)location.href=$('#backlink').href;
}
function quitPrompt(back=false){
 box('quit','退出对局？',`<p>${game.online?'退出后房间将关闭。':'本场进度不会保存。'}</p>${action('继续对局','resume')}${action('退出对局','exit',false)}`);
 $('#resume').onclick=hide;$('#exit').onclick=()=>quit(back);
}
$('#leave').onclick=()=>quitPrompt();
$('#backlink').onclick=e=>{if(game){e.preventDefault();quitPrompt(true)}};
function finish(g){
 const m=g.m,w=m.games[0]===2?0:1;
 box('over','比赛结束',`<p class="center"><strong id="winner"></strong></p><div id="code">${m.games[0]} : ${m.games[1]}</div>
  ${action('再来一场','again')}${action('返回游戏大厅','out',false)}`,false);
 $('#winner').textContent=m.names[w]+' 获胜';
 $('#out').onclick=()=>quit();
 const btn=$('#again');
 if(g.online&&m.again[g.side]){btn.disabled=true;btn.textContent='等待对方确认'}
 else if(g.online&&m.again[1-g.side])btn.textContent='接受再战';
 btn.onclick=async()=>{
  if(!g.online){hide();local(g.mode);return}
  if(g.mutating){error('正在同步比分，请稍后再试');return}
  btn.disabled=true;
  try{const state=await request(g,'again');if(game===g&&state.rev>g.m.rev)setState(g,state)}
  catch(e){if(game===g){btn.disabled=false;error(e.message)}}
 };
}

// One client owns each return. A new incoming shot always gets its complete
// travel time on this device. No frame-by-frame traffic or shared client clock.
async function request(g,op,data={},keepalive=false){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6800);
 let res,state;
 try{
  res=await fetch(API_BASE+'/api/duel',{method:'POST',keepalive,signal:ctrl.signal,
   headers:{'Content-Type':'application/json'},body:JSON.stringify({op,token:g.token,code:g.m?.code,...data})});
  state=await res.json();
 }catch{throw Error('暂时无法连接，请检查网络再试。')}
 finally{clearTimeout(timer)}
 if(!res.ok)throw Object.assign(Error(state.error||'请求失败，请重试。'),{status:res.status});
 return state;
}
function enter(g,m){
 game=g;
 try{sessionStorage.setItem('duel-'+m.code,g.token)}catch{}
 history.replaceState(null,'','?room='+m.code+'#play');setState(g,m);
}
function roomForm(join,code=''){
 const mode=join?'加入房间':'创建房间';
 box('entry',mode,`<form>${join?'<label>房间号<input name="code" maxlength="6" minlength="6" required placeholder="6 位房间号" autocapitalize="characters" autocomplete="off"></label>':''}
 <label>昵称<input name="name" maxlength="16" placeholder="${teams[+join]}" autocomplete="nickname"></label>
 ${action(mode,'submit')}</form>`);
 const form=$('form'),nickname=form.elements.name;
 if(join)form.elements.code.value=code;
 try{nickname.value=localStorage.getItem('duel-name')||''}catch{}
 if(!join||code)nickname.focus();
 const token=crypto.randomUUID();
 form.onsubmit=async e=>{
  e.preventDefault();
  const id=join?form.elements.code.value.trim().toUpperCase():'';
  const name=nickname.value.trim()||teams[+join];
  const g=newGame('online',token);
  const btn=$('#submit');btn.disabled=true;error('');
  try{
   const state=await request(g,join?'join':'create',{name,code:id});
   if(!form.isConnected||!dialog.open){
    g.m=state;request(g,'leave',{},true).catch(()=>{});return;
   }
   try{localStorage.setItem('duel-name',nickname.value.trim())}catch{}
   enter(g,state);
  }catch(e){if(form.isConnected){btn.disabled=false;error(e.message)}}
 };
}
function waiting(g){
 const invite=new URL(location.href);invite.hash='';
 box('waiting','邀请对手',`<div id="code">${g.m.code}</div>
 <p class="center small">发送链接或分享上方房间号</p>
 ${action('复制邀请链接','copy')}<input id="manual" readonly aria-label="邀请链接">
 <p class="waiting center">等待对手加入…</p>${action('关闭房间','out',false)}`);
 $('#out').onclick=()=>quit();
 const field=$('#manual');field.value=invite.href;field.onclick=()=>field.select();
 $('#copy').onclick=async()=>{
  const btn=$('#copy');
  try{await navigator.clipboard.writeText(invite.href);btn.textContent='已复制邀请链接'}
  catch{
   if(modal!=='waiting')return;
   field.select();btn.textContent='请复制下方链接';
  }
 };
}
$('#host').onclick=()=>roomForm(false);$('#join').onclick=()=>roomForm(true);
async function restore(){
 const code=new URL(location.href).searchParams.get('room')?.toUpperCase();
 if(!code||!/^[A-Z0-9]{6}$/.test(code))return;
 let token;
 try{token=sessionStorage.getItem('duel-'+code)}catch{}
 if(location.hash!=='#play'||!token){roomForm(true,code);return}
 box('reconnect','正在重连',action('返回','out'),false);
 $('#out').onclick=()=>home();
 const g=newGame('online',token);
 try{
  const state=await request(g,'sync',{code});
  if(modal==='reconnect')enter(g,state);
 }catch(e){
  if(modal!=='reconnect')return;
  if(e.status===403||e.status===404){home(e.message);return}
  box('retry','连接中断',action('重试','retry')+action('返回','out',false),false);
  $('#retry').onclick=restore;$('#out').onclick=()=>home();
 }
}
function terminal(g,e){
 if(g!==game)return true;
 if([403,404].includes(e.status)){home(e.message);return true}
 return false;
}
async function sync(g){
 if(g.reading||g.mutating||game!==g)return;
 g.reading=true;g.lastRead=tick;
 try{
  const state=await request(g,'sync');
  if(game!==g||g.mutating)return;
  g.offline=false;
  if(modal==='waiting'||modal==='over')error('');
  if(state.rev>g.m.rev)setState(g,state);
 }catch(e){
  if(!terminal(g,e)){g.offline=true;if(modal==='waiting'||modal==='over')error('网络中断，正在重连…')}
 }finally{g.reading=false}
}
async function transmit(g,event,rev){
 g.mutating=true;
 // Retrying the identical revision is safe if a response was lost in flight.
 while(game===g){
  try{
   const state=await request(g,'play',{event,rev});
   if(game!==g)return;
   g.offline=false;g.mutating=false;g.lastRead=0;
   if(modal==='over')error('');
   if(state.rev===g.m.rev)g.m=state;
   else setState(g,state);
   return;
  }catch(e){
   if(terminal(g,e))return;
   if(e.status===409||e.status===400){
    try{
     const state=await request(g,'sync');
     if(game!==g)return;
     g.offline=false;g.mutating=false;setState(g,state);return;
    }catch(err){if(terminal(g,err))return}
   }
   g.offline=true;
   if(modal==='over')error('网络中断，正在重连…');
   await new Promise(resolve=>setTimeout(resolve,950));
  }
 }
}
function play(g,event){
 const rev=g.m.rev;
 setState(g,playLocal(g.m,event));
 if(g.online)transmit(g,event,rev);
}
function serve(g,kind){play(g,{kind,at:0,...servePoint(g.m.turn)})}
function press(kind,side){
 const g=game;
 if(!g||dialog.open||g.mutating||g.cool>0||g.m.turn!==side||g.charge)return;
 audio();
 const btn=controls.querySelector(`[data-side="${side}"][data-kind="${kind}"]`);
 btn.classList.add('down');setTimeout(()=>btn.classList.remove('down'),112);
 if(g.m.phase==='serve'){
  if(kind==='smash'){announce(g,'发球请用高远或吊球');return}
  serve(g,kind);return;
 }
 if(!g.f)return;
 const [a,b]=timing(g.f,kind);
 if(b-a<12||g.ms>b){announce(g,kind==='smash'?'球太低，试试高远':'慢了一拍',480);return}
 if(g.ms<a-215){announce(g,'稍早，等按键亮绿',440);return}
 g.charge={kind,at:Math.max(a,Math.min(g.ms+75,b))};
}
function tap(e){
 const btn=e.target.closest('.stroke');if(!btn)return;
 e.preventDefault();press(btn.dataset.kind,+btn.dataset.side);
}
controls.onpointerdown=e=>{if(e.button===0)tap(e)};
controls.onclick=e=>{if(e.detail===0)tap(e)};
document.addEventListener('keydown',e=>{
 if(!game||dialog.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 const key=e.key.toUpperCase(),bank=game.mode==='local'&&letters[1].includes(key)?1:0;
 const i=letters[bank].indexOf(key);
 if(i>=0){e.preventDefault();press(kinds[i],game.mode==='local'?bank:game.side)}
});
function update(g,dt){
 const {m,f}=g;
 if(g.online){
  const gap=g.offline?1400:m.phase==='waiting'||m.phase==='over'?940:
   m.turn===g.side?2900:!f?g.ms<9000?480:1100:g.ms>f.duration+2000?950:g.ms<f.rise*.6?520:210;
  if(tick-g.lastRead>gap)sync(g);
 }
 if(m.phase==='waiting'||m.phase==='over'||!g.online&&dialog.open)return;
 if(g.cool>0){
  g.cool=Math.max(0,g.cool-dt);if(!g.cool)$('#moment').hidden=true;
  return;
 }
 const spectator=g.online&&m.turn!==g.side;
 g.ms+=dt*(spectator?.83:1);
 if(g.mode==='solo'&&m.turn===1&&g.ai){
  if(!f&&g.ms>=g.ai.at){serve(g,g.ai.kind);return}
  if(f&&g.ms+173>=g.ai.at)g.charge=g.ai;
 }
 if(!f||spectator)return;
 if(g.charge&&g.ms>=g.charge.at){
  const e=strike(f,g.charge.kind,g.charge.at);
  g.charge=null;
  if(e){play(g,e);return}
 }
 if(g.ms>=f.duration)play(g,{at:f.duration,kind:'miss'});
}
function paint(g){
 if(!g||g.m.phase==='waiting'){court(null,null,0,tick/1000);return}
 const {m,f,ms}=g,remote=g.online&&m.turn!==g.side;
 const mine=(g.mode==='local'||m.turn===g.side)&&!g.mutating&&!g.cool&&m.phase!=='over';
 let cue=false,high=false,low=false;
 for(const bank of controls.children){
  const turn=mine&&+bank.firstElementChild.dataset.side===m.turn;
  bank.classList.toggle('turn',turn);
  for(const btn of bank.children){
   const kind=btn.dataset.kind,[a,b]=f?timing(f,kind):[0,0];
   const ok=turn&&(f?b-a>=12&&ms>=a-215&&ms<=b:m.phase==='serve'&&kind!=='smash');
   btn.toggleAttribute('data-ready',ok);
   if(ok&&f){cue=true;if(kind==='smash')high=true;else low=true}
  }
 }
 const who=g.mode==='local'?teams[m.turn]:mine?'你':g.online?'对方':'陪练';
 const hint=high&&!low?'现在跳杀':low&&!high?'高远或吊球':'现在挥拍';
 let tip=g.offline?'正在重连…':g.cool?'准备下一球':g.mutating&&!f?'同步中…':
  m.phase==='serve'?mine?who+'发球 · 高远或吊球':who+'发球':
  remote&&f&&ms>f.duration+1850?'等待对方回球…':!mine?who+'接球':g.charge?'准备挥拍':cue?who+'接球 · '+hint:tick<g.until?g.note:'等按键亮绿再挥拍';
 if(m.phase==='serve'&&g.until>tick)tip=g.note;
 if(prompt.textContent!==tip)prompt.textContent=tip;
 prompt.classList.toggle('lit',cue);
 const flightTime=remote&&f?Math.min(ms,f.open+(f.close-f.open)*.38):ms;
 court(m,f,flightTime,tick/1000,cue,g.charge);
}
function frame(now){
 const dt=tick?Math.min(90,now-tick):0;tick=now;
 if(game)update(game,dt);
 paint(game);requestAnimationFrame(frame);
}
restore();requestAnimationFrame(frame);
