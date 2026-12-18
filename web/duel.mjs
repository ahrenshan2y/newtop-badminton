import {choose,roster,assignRoles} from './duel-roles.mjs';
import {API_BASE} from './config.mjs';
import {freshMatch,playLocal,sparring,sign,shotName} from './duel-model.mjs';
import {makePlayers,walk,approach,mark,flight3D,aimFor,position,serveFrom,returnFrom,opportunity} from './duel-movement.mjs';
import {createChat} from './duel-chat.mjs';
import {padHTML,attachInput} from './duel-input.mjs';
import {receiveCue,smashClosed,pointBreak,breakNotice} from './duel-assist.mjs';
import {createCourt} from './duel-court.mjs';

roster();
const $=q=>document.querySelector(q);
const court=createCourt($('.court>canvas')),dialog=$('#dialog'),controls=$('#controls'),prompt=$('#prompt');
const receive=$('#receive'),moment=$('#moment'),countdown=$('#countdown');
const touch=matchMedia('(pointer:coarse)');
const assistKey='duel-receive-assist';
let assisted=true;
try{assisted=localStorage.getItem(assistKey)!=='off'}catch{}
const teams=['蓝方','橙方'];
const action=(text,id,primary=true)=>`<button class="dialog-action ${primary?'primary':''}" id="${id}">${text}</button>`;
let game=null,fb=null,sound=true,modal='',tick=0;
const chat=createChat({send:sendChat,release:()=>input.release()});
const input=attachInput(controls,()=>game,press,chat);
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
 chat.close();input.release();
 dialog.classList.toggle('picking',id==='select'||id==='reselect');
 modal=id;$('#heading').textContent=title;$('#body').innerHTML=html;$('#error').hidden=true;
 $('#dismiss').hidden=!closable;
 if(!dialog.open)dialog.showModal();
}
function error(msg){$('#error').textContent=msg;$('#error').hidden=!msg}
function hide(){modal='';dialog.close();$('#body').replaceChildren()}
function dismiss(){
 if(modal==='waiting'){quit();return}
 if(modal==='reselect'&&game){finish(game);return}
 if(!$('#dismiss').hidden){hide();if(!game)history.replaceState(null,'',location.pathname)}
}
dialog.oncancel=e=>{e.preventDefault();dismiss()};
$('#dismiss').onclick=dismiss;
$('#help').onclick=()=>{
 box('help','玩法说明',`<p><strong>W</strong> 前进　<strong>S</strong> 后退　<strong>A</strong> 左移　<strong>D</strong> 右移<br><strong>1</strong> 高远　<strong>2</strong> 吊球　<strong>3</strong> 扣杀</p>
 <div class="assist-setting">
  <button type="button" id="assistToggle" aria-pressed="${assisted}">接球辅助<span aria-hidden="true"></span></button>
  <p>跟箭头跑位，按亮绿的球种。已蓄力时，看到「松开出拍」就松手。辅助开启后最多可提前 0.23 秒松手。</p>
 </div>
 <p>主键盘和小键盘均可。按住数字键蓄力，松开挥拍。按得越久越远，650 毫秒蓄满。发球用 1 或 2，高点击球可用 3 扣杀。</p>
 <p>蓄力时点按 A 或 D 选边。比如按住 2，轻点 A，再迅速松开 2，就能吊到左前场。</p>
 <p><strong>同屏双人</strong><br>蓝方用 WASD 移动，1 / 2 / 3 击球。<br>橙方用方向键移动，7 高远、8 吊球、9 扣杀。双方方向以屏幕为准。</p>
 <p><strong>看影子跑位。</strong>球下的虚线连着球影，右上小地图的黄点表示球的当前位置，点一下可收起。</p>
 <p><strong>手机</strong>　摇杆移动、选边，长按球种蓄力。<br><strong>联机</strong>　Enter 聊天，Esc 收起。聊天时比赛继续。</p>
 <p class="small">三局两胜，7 分且领先 2 分胜出，12 分封顶。小游戏单独计分。</p>
 ${action('知道了','ok')}`);
 const toggle=$('#assistToggle');
 toggle.onclick=()=>{
  assisted=!assisted;
  toggle.setAttribute('aria-pressed',String(assisted));
  try{localStorage.setItem(assistKey,assisted?'on':'off')}catch{}
 };
 $('#ok').onclick=hide;
};
function newGame(mode,token){
 return {mode,online:mode==='online',token,side:0,m:null,f:null,ms:0,cool:0,charge:null,ai:null,
  players:makePlayers(),sent:null,chatStamp:0,chatSeen:0,
  note:'',until:0,mutating:false,reading:false,lastRead:0,offline:false};
}
function buildControls(g){
 const vs=g?.mode==='local';
 document.body.classList.toggle('playing',!!g);
 $('#play').hidden=$('.hud').hidden=$('#leave').hidden=!g;
 $('.poster').hidden=$('.home-actions').hidden=!!g;
 $('#rally').hidden=moment.hidden=receive.hidden=true;
 $('#mode').textContent=g?vs?'同屏双人':g.online?'房间 '+g.m.code:'单人练习':'7 分制 · 三局两胜';
 prompt.textContent=g?'':'娱乐对局，不计入赛事积分';
 controls.classList.toggle('vs',vs);
 controls.innerHTML=!g?'':(vs?[0,1]:[g.side]).map(side=>padHTML(vs,side)).join('');
 $('.court>canvas').setAttribute('aria-label',g?vs?'蓝方 WASD 移动、123 击球，橙方方向键移动、789 击球':teams[g.side]+'在近场，WASD 移动、123 击球':'羽球对决');
}
function displayRoles(g){
 document.querySelectorAll('.team').forEach((item,side)=>{
  const photo=item.querySelector('canvas'),face=g.roles[side].face;
  photo.hidden=!face;
  if(face)photo.getContext('2d').drawImage(face,0,0,96,96);
 });
}
function scoreboard(g){
 const {m}=g;
 document.querySelectorAll('.team').forEach((item,side)=>{
  const label=item.querySelector('strong');
  label.textContent=label.title=m.names[side];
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
 input.cancel();g.recover=0;g.whiff=null;
 if(m.phase==='closed'){home('对方已离开房间');return}
 if(m.phase==='waiting'){g.m=m;g.side=m.side;if(modal!=='waiting')waiting(g);return}
 const start=!old||old.phase==='waiting'||old.phase==='over'&&m.phase!=='over';
 // Let the shuttle settle where it actually hit before resetting the court.
 const rest=pointBreak(old,m);
 g.landing=rest&&g.f
  ?{m:old,f:g.f,mode:g.mode,side:g.side,roles:g.roles,players:g.players}:null;
 g.m=m;g.side=m.side??0;g.ms=0;g.f=flight3D(m);g.charge=null;g.cool=0;g.until=0;
 if(start){
  hide();input.release();buildControls(g);
  g.roles=assignRoles(g.online?null:g.picks,m);
  displayRoles(g);
  if(g.online){
   chat.start(m.names,g.side,old?.phase==='over');
   roster().then(players=>{
    if(game!==g||g.m.playerIds?.join()!==m.playerIds?.join())return;
    g.roles=assignRoles(players,m);displayRoles(g);
   });
  }
 }
 if(start||m.phase==='serve'&&old?.phase==='rally'){
  g.players=makePlayers();g.sent=null;
  if(m.positions)g.players.forEach((p,i)=>{
   const a=m.positions[i];if(!a)return;
   p.stamp=a.ts;
   if(!old||old.phase==='waiting')Object.assign(p,{x:a.x,z:a.z});
  });
 }
 if(g.online){
  const other=g.players[1-g.side],e=m.last;
  if(g.f&&e.side===other.side&&Number.isFinite(e.px)&&Number.isFinite(e.pz)){
   other.x=e.px;other.z=e.pz;other.remote=null;other.stamp=m.positions?.[other.side]?.ts||0;
  }
  if(!old||old.phase==='waiting')activity(g,m);
 }
 scoreboard(g);
 moment.hidden=true;
 g.ai=g.mode==='solo'&&m.turn===1?sparring(g.f,m.rally):null;
 if(g.ai){
  const opposite=g.players[0].x>=0?-1:1;
  g.ai.aim=(Math.random()<.67?opposite:-opposite)*Math.round(75+Math.random()*152);
  g.ai.power=Math.round(12+Math.random()*88);
 }
 if(!start&&m.last&&old.phase!=='over'){
  ping(m.last.kind);
  if(rest){
   g.cool=g.breakLength=rest.duration;
   g.next=rest.next;
   $('#scorer').textContent=rest.title;
   moment.hidden=false;
  }
 }
 if(m.phase==='over'&&modal!=='reselect')finish(g);
}
$('#local').onclick=()=>selectRoles('local');
$('#solo').onclick=()=>selectRoles('solo');
function home(msg){
 input.release();chat.stop();game=null;hide();buildControls(null);history.replaceState(null,'',location.pathname);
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
 btn.onclick=()=>{
  if(g.mutating){error('正在同步比分，请稍后再试');return}
  selectRoles(g.mode,'',g);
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
function selectRoles(mode,code='',previous){
 const join=mode==='join',local=mode==='local',online=join||mode==='host'||mode==='online';
 const sides=online?[previous?.side??Number(join)]:[0,1];
 const label=previous?'确认再战':join?'加入房间':online?'创建房间':'开始对局';
 const title=local?'双人选角':online?'选择你的角色':'选择角色与陪练';
 const invite=join?'<label>房间号<input name="code" maxlength="6" minlength="6" required placeholder="6 位房间号" autocapitalize="characters" autocomplete="off"></label>':'';
 const fields=online?'<div class="role-fields">'+invite+'<label>昵称（可选）<input name="nickname" maxlength="16" autocomplete="off"></label></div>':'';
 box(previous?'reselect':'select',title,'<form><div class="role-select">正在读取选手…</div>'+fields+
  '<button class="dialog-action primary" type="submit" disabled>'+label+'</button></form>');
 const form=$('#body form'),btn=form.querySelector('button[type=submit]');
 if(join)form.elements.code.value=code;
 if(online&&previous?.nickname)form.elements.nickname.value=previous.nickname;
 choose(form,{sides,ids:previous?.m.playerIds,local});
 const token=online&&!previous?crypto.randomUUID():null;
 form.onsubmit=async e=>{
  e.preventDefault();
  if(btn.disabled||!form.getRoles)return;
  const picks=form.getRoles(),playerIds=picks.map(r=>r.id??null);
  if(!online){
   game=newGame(mode);game.picks=picks;
   setState(game,{...freshMatch(picks.map(r=>r.name)),playerIds});
   return;
  }
  const g=previous||newGame('online',token);
  const nickname=form.elements.nickname.value.trim();
  const data={name:nickname||picks[0].name,playerId:picks[0].id};
  if(join)data.code=form.elements.code.value.trim().toUpperCase();
  btn.disabled=true;error('');
  if(previous){g.mutating=true;$('#dismiss').hidden=true}
  try{
   const state=await request(g,previous?'again':join?'join':'create',data);
   if(previous)g.mutating=false;
   if(!form.isConnected||!dialog.open){
    if(!previous){g.m=state;request(g,'leave',{},true).catch(()=>{})}
    return;
   }
   g.nickname=nickname;
   if(previous){
    modal='over';
    accept(g,state);
    if(form.isConnected)finish(g);
   }else enter(g,state);
  }catch(e){
   if(previous)g.mutating=false;
   if(form.isConnected){btn.disabled=false;$('#dismiss').hidden=false;error(e.message)}
  }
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
$('#host').onclick=()=>selectRoles('host');$('#join').onclick=()=>selectRoles('join');
async function restore(){
 const code=new URL(location.href).searchParams.get('room')?.toUpperCase();
 if(!code||!/^[A-Z0-9]{6}$/.test(code))return;
 let token;
 try{token=sessionStorage.getItem('duel-'+code)}catch{}
 if(location.hash!=='#play'||!token){selectRoles('join',code);return}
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
  const pos=changedPosition(g);
  const state=await request(g,'sync',pos?{pos}:{});
  if(game!==g)return;
  if(pos)g.sent=pos;
  if(g.mutating){activity(g,state);return}
  g.offline=false;
  if(modal==='waiting'||modal==='over')error('');
  accept(g,state);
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
   activity(g,state);
   if(state.rev===g.m.rev)g.m=state;
   else setState(g,state);
   return;
  }catch(e){
   if(terminal(g,e))return;
   if(e.status===409||e.status===400){
    try{
     const state=await request(g,'sync');
     if(game!==g)return;
     g.offline=false;g.mutating=false;setState(g,state);activity(g,state);return;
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

// Motion snapshots and messages can arrive between two strokes. Neither must
// reset the trajectory, replay a point, or steal another player's turn.
function activity(g,state){
 if(!g.online||!g.m||g.m.phase==='waiting'||state.phase==='waiting')return;
 const chatlog=state.chat||[],tail=chatlog.at(-1);
 if(tail&&(tail.ts>g.chatStamp||tail.ts===g.chatStamp&&chatlog.length>g.chatSeen)){
  chat.sync(chatlog);g.chatStamp=tail.ts;g.chatSeen=chatlog.length;
 }else if(!tail&&!g.chatStamp)chat.sync([]);
 const p=g.players[1-g.side],pos=state.positions?.[p.side];
 if(pos&&pos.ts>p.stamp&&state.rev>=g.m.rev){
  p.stamp=pos.ts;
  p.remote=pos;
 }
}
function accept(g,state){
 if(state.rev>g.m.rev&&!g.mutating)setState(g,state);
 if(game===g)activity(g,state);
}
function changedPosition(g){
 if(!g.m||!['serve','rally'].includes(g.m.phase)||g.cool>0)return null;
 const pos=position(g.players[g.side]);
 return g.sent&&pos.x===g.sent.x&&pos.z===g.sent.z?null:pos;
}
async function sendChat(text,id){
 const g=game;
 if(!g?.online)throw Error('房间已关闭');
 try{
  const state=await request(g,'chat',{text,id});
  if(game===g)accept(g,state);
 }catch(e){if(!terminal(g,e))throw e}
}
function serve(g,kind,aim,power){
 play(g,serveFrom(g.players[g.m.turn],kind,aim,power));
}
function press(kind,side,power,dx){
 const g=game;
 if(!g||dialog.open||g.mutating||g.cool>0||g.m.turn!==side||g.charge||g.ms<g.recover)return;
 audio();
 const btn=controls.querySelector('[data-side="'+side+'"][data-kind="'+kind+'"]');
 btn.classList.add('down');setTimeout(()=>btn.classList.remove('down'),112);
 const player=g.players[side];
 const aim=aimFor(player,g.m.rally,dx*sign(g.side));
 if(g.m.phase==='serve'){
  if(kind==='smash'){announce(g,'发球请用高远或吊球');return}
  serve(g,kind,aim,power);return;
 }
 if(!g.f)return;
 const {at,ready}=opportunity(player,g.f,kind,g.ms,assisted);
 // A low shuttle cannot be smashed. Let the player release that key
 // and switch to a legal shot while the incoming flight is still live.
 if(assisted&&kind==='smash'&&smashClosed(g.f,g.ms))return;
 if(!ready){
  // An unsuccessful swing still needs time to recover.
  g.recover=g.ms+255;
  g.whiff={kind,side,at:g.ms,dx};
  note(330,76,.14,.045);
  return;
 }
 g.charge={kind,at,aim,power};
}
function movePlayers(g,dt){
 for(const p of g.players){
  const swinging=g.charge&&p.side===g.m.turn||g.f?.side===p.side&&g.ms<135;
  if(g.mode==='solo'&&p.side===1){
   const goal=g.m.turn===1&&g.f?mark(g.f):{x:-65,z:361};
   approach(p,swinging?p:goal,dt,.9);continue;
  }
  if(g.online&&p.side!==g.side){
   approach(p,swinging?p:p.remote||p,dt);continue;
  }
  const axis=input.axis(p.side,g.mode==='local');
  input.show(p.side,axis.x,axis.y);
  walk(p,swinging?0:axis.x,swinging?0:axis.y,dt,g.side);
 }
}
function update(g,dt){
 const {m,f}=g;
 if(g.online){
  const gap=g.offline?1400:m.phase==='waiting'||m.phase==='over'?940:
   changedPosition(g)?185:chat.isOpen()?375:m.turn===g.side?745:
   !f?490:g.ms>f.duration+2000?630:230;
  if(tick-g.lastRead>gap)sync(g);
 }
 if(m.phase==='waiting'||m.phase==='over'||!g.online&&dialog.open)return;
 if(g.cool>0){
  g.cool=Math.max(0,g.cool-dt);
  if(g.breakLength-g.cool>=650)g.landing=null;
  if(!g.cool)moment.hidden=true;
  return;
 }
 const spectator=g.online&&m.turn!==g.side;
 g.ms+=dt*(spectator?.83:1);
 movePlayers(g,dt);
 if(g.mode==='solo'&&m.turn===1&&g.ai){
  if(!f&&g.ms>=g.ai.at){serve(g,g.ai.kind,g.ai.aim,g.ai.power);return}
  if(f&&!g.charge&&g.ms+162>=g.ai.at&&g.ms<f.duration){
   const at=Math.max(g.ai.at,Math.ceil(g.ms));
   const chance=opportunity(g.players[1],f,g.ai.kind,at-78);
   if(chance.reach&&at===chance.at)g.charge={...g.ai,at};
  }
 }
 if(!f||spectator)return;
 if(g.charge&&g.ms>=g.charge.at){
  const event=returnFrom(g.players[m.turn],f,g.charge);
  g.charge=null;
  if(event){play(g,event);return}
 }
 if(g.ms>=f.duration)play(g,{at:f.duration,kind:'miss'});
}
function cueTip(cue,hold,far){
 const {ready,dx,dy,label,hit,arrow}=cue;
 if(hit){
  if(hold)return label;
  const keys=far?['7','8','9']:['1','2','3'];
  const choices=Object.entries(shotName).flatMap(([kind,shot],i)=>
   ready[kind]?[touch.matches?shot:keys[i]+' '+shot]:[]);
  return choices.join('  /  ');
 }
 if(arrow){
  const keys=(dy<0?'W':dy>0?'S':'')+(dx<0?'A':dx>0?'D':'');
  return far||touch.matches?label:arrow+' 按 '+keys+' 移动';
 }
 return label==='准备'?'站位合适 · 等球种亮绿':label==='等球'?'保持蓄力 · 等绿灯':label;
}
function paint(g){
 if(!g||g.m.phase==='waiting'){court(null,0,tick/1000);return}
 const {m,f,ms}=g,remote=g.online&&m.turn!==g.side;
 const mine=(g.mode==='local'||m.turn===g.side)&&!g.mutating&&!g.cool&&m.phase!=='over';
 input.meter();
 const hold=input.current();
 const cue=assisted&&mine&&f&&!g.charge&&ms>=g.recover&&!dialog.open&&!chat.isOpen()
  ?receiveCue(g.players[m.turn],f,ms,g.side,hold?.kind):null;
 if(cue){
  if(receive.hidden)receive.hidden=false;
  if(receive.textContent!==cue.label)receive.textContent=cue.label;
  receive.classList.toggle('hit',cue.hit);
 }else if(!receive.hidden)receive.hidden=true;
 for(const bank of controls.children){
  const turn=mine&&+bank.firstElementChild.dataset.side===m.turn;
  bank.classList.toggle('turn',turn);
  for(const btn of bank.children){
   const kind=btn.dataset.kind;
   if(kind)btn.classList.toggle('available',!!(turn&&cue?.ready[kind]));
  }
 }
 const who=g.mode==='local'?teams[m.turn]:mine?'你':g.online?'对方':'陪练';
 let tip=g.offline?'正在重连…':g.mutating&&!f?'同步中…':
  m.phase==='serve'?mine?who+'发球 · 按住蓄力，松开击球':who+'发球':
  remote&&f&&ms>f.duration+1850?'等待对方回球…':who+'接球';
 if(m.phase==='serve'&&g.until>tick)tip=g.note;
 if(hold)tip='轻点左右选边 · 松开出拍';
 if(cue)tip=cueTip(cue,hold,g.mode==='local'&&m.turn===1);
 if(g.cool){
  const server=g.mode==='local'?teams[m.turn]:m.turn===g.side?'你':g.online?'对方':'陪练';
  const notice=breakNotice(g.next,g.cool,server);
  const {seconds}=notice;
  if(countdown.textContent!==seconds)countdown.textContent=seconds;
  moment.style.setProperty('--remaining',g.cool/g.breakLength);
  if(!g.offline)tip=notice.tip;
 }
 if(prompt.textContent!==tip)prompt.textContent=tip;
 const flightTime=remote&&f?Math.min(ms,f.open+(f.close-f.open)*.38):ms;
 if(g.landing)court(g.landing,g.landing.f.duration,tick/1000,null);
 else court(g,flightTime,tick/1000,hold,cue?receive:null);
}
function frame(now){
 const dt=tick?Math.min(90,now-tick):0;tick=now;
 if(game)update(game,dt);
 paint(game);requestAnimationFrame(frame);
}
restore();requestAnimationFrame(frame);
