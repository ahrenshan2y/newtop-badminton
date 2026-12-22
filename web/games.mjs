import {directMenu} from './fight-pair.mjs';
import {API_BASE} from './config.mjs';
import {createChat} from './duel-chat.mjs';
import {localRoles,onlineRole,refreshFaces} from './chess-players.mjs';
import {dockChess,localChat} from './chess-room.mjs';
import {roster} from './duel-roles.mjs';
import * as fight from './fight.mjs';
import {beginWide,leaveWide,toggleWide} from './fight-display.mjs';
import {chooseFighters} from './fight-picker.mjs';
import * as pool from './pool.mjs';
import * as chess from './chess.mjs';
import {drawPoolPoster} from './pool-art.mjs';
import {drawChessPoster} from './chess-art.mjs';

const games={pool,chess,fight},titles={fight:'巅峰对决',pool:'中式八球',chess:'中国象棋'};
const $=q=>document.querySelector(q);
const sheet=$('#sheet'),content=$('#sheet-body'),surface=$('#surface');
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const button=(id,label,style='primary')=>`<button type="button" class="${style}" id="${id}">${label}</button>`;
const chat=createChat({send:sendChat,release:()=>current?.view?.release?.()});
let current=null,modal='',timer,audio=null,sound=true;
const say=(node,text)=>{if(node.textContent!==text)node.textContent=text};
function toast(text){
 const t=$('#toast');t.hidden=false;t.textContent=text;
 clearTimeout(timer);timer=setTimeout(()=>{t.hidden=true},2600);
}
function alertText(text){
 if(!sheet.open){toast(text);return}
 $('#sheet-error').textContent=text;$('#sheet-error').hidden=!text;
}
let cancelPair;
function closeSheet(){
 cancelPair?.();cancelPair=null;
 modal='';sheet.close();content.replaceChildren();
}
function box(id,title,html,closable=true){
 current?.view?.release?.();
 chat.close();modal=id;
 $('#sheet-title').textContent=title;
 content.innerHTML=html;$('#dismiss').hidden=!closable;
 $('#sheet-error').hidden=true;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
function dismiss(){
 if($('#dismiss').hidden)return;
 closeSheet();
 if(!current)showHall();
}
$('#dismiss').onclick=dismiss;
sheet.oncancel=e=>{e.preventDefault();dismiss()};
function confirmAction(title,text,label,action){
 box('confirm',title,'<p></p>'+button('confirm-action',label)+button('stay','取消','secondary'));
 content.querySelector('p').textContent=text;
 $('#stay').onclick=closeSheet;
 $('#confirm-action').onclick=()=>{closeSheet();action()};
}
function startAudio(){
 if(!sound)return;
 try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume()}catch{}
}
document.addEventListener('pointerdown',startAudio,{passive:true});
document.addEventListener('keydown',startAudio);
function tone(freq,end,duration,volume=.075,delay=0){
 if(!sound||!audio)return;
 const t=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
 osc.type='triangle';osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration);
 gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
 osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration);
}
let lastHit=0;
surface.addEventListener('game-sound',({detail})=>{
 if(detail==='pocket'){tone(245,65,.27,.15);tone(165,67,.12,.08,.08);return}
 if(performance.now()-lastHit<38)return;
 lastHit=performance.now();
 if(detail==='rail')tone(278,115,.09,.08);
 else{tone(1450,350,.045,.12);tone(580,274,.07,.07)}
});
$('#sound').onclick=()=>{
 sound=!sound;startAudio();tone(490,560,.15);
 $('#sound').innerHTML=icon(sound?'loud':'quiet');
 $('#sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');
};
const canExpand=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled||document.documentElement.webkitRequestFullscreen);
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=async()=>{
 if(current?.kind==='fight')return toggleWide();
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('浏览器暂不支持全屏')}
};
function rules(kind,back=false){
 const lines=kind==='fight'?fight.guide(current):games[kind].rules;
 box('rules',titles[kind]+'玩法',lines.map(line=>'<p>'+line+'</p>').join('')+button('ok','知道了'));
 $('#ok').onclick=()=>back?select(kind):closeSheet();
}
$('#guide').onclick=()=>rules(current.kind);
function path(kind,code){
 const u=new URL(location.href);u.search='';u.hash='';
 if(kind)u.searchParams.set('game',kind);
 if(code)u.searchParams.set('room',code);
 return u.href;
}
function showHall(){
 leaveWide();
 $('#full').hidden=!document.fullscreenEnabled;
 const g=current;
 current=null;
 if(g){g.gone=true;g.peer?.stop();clearTimeout(g.response);clearTimeout(g.ai);clearTimeout(g.poll);g.view?.destroy();chat.stop()}
 closeSheet();surface.replaceChildren();
 $('#hall').hidden=$('#bracket').hidden=$('.brand-home').hidden=false;
 $('#table').hidden=$('#leave-game').hidden=$('.options').hidden=$('#game-title').hidden=true;
 document.body.removeAttribute('data-game');
 document.title='游戏大厅 · NEWTOP';
 history.replaceState(null,'',path());
}
function select(kind){
 if(kind==='chess'&&navigator.onLine!==false)roster();
 document.body.dataset.game=kind;
 history.replaceState(null,'',path(kind));
 box('choose',titles[kind],`<div class="choice-grid">
  ${button('solo',icon('bot')+'单人练习','choice')}
  ${button('local',icon('pair')+'同屏双人','choice')}
  ${button('create',icon('online')+'创建房间','choice')}
  ${button('room-join',icon('join')+'加入房间','choice')}
 </div>${kind==='fight'&&isSecureContext&&'RTCPeerConnection' in window?button('phone-pair',icon('pair')+'双手机直连 · 无需电脑','primary'):''}${button('how',icon('help')+'玩法说明','minor')}`);
 const local=mode=>kind!=='pool'?chooseSeats(mode,kind):startLocal(kind,mode);
 $('#solo').onclick=()=>local('solo');
 $('#local').onclick=()=>local('local');
 $('#create').onclick=()=>roomForm(kind,'create');
 content.querySelector('#room-join').onclick=()=>roomForm(kind,'join');
 $('#how').onclick=()=>rules(kind,true);
 const phone=$('#phone-pair');
 if(phone)phone.onclick=()=>{
  cancelPair?.();
  const directURL=new URL(path('fight'));directURL.searchParams.set('direct','1');
  history.replaceState(null,'',directURL.href);
  cancelPair=directMenu({box,content,arenaPicker,arenas,select,play:playDirect,error:alertText});
 };
}
for(const btn of document.querySelectorAll('.poster[data-game]'))btn.onclick=()=>select(btn.dataset.game);
const arenas={roof:'城市天台',forest:'竹林飞瀑',beach:'落日海滩'};
function arenaPicker(){
 const row=document.createElement('div');
 row.className='fp-arenas';
 row.setAttribute('role','group');row.setAttribute('aria-label','选择场地');
 const pick=content.querySelector('.fp-pick');
 pick.after(row);
 let selected='roof';
 try{const saved=localStorage.getItem('fight-arena');if(Object.hasOwn(arenas,saved))selected=saved}catch{}
 function preview(){
  pick.dataset.arena=selected;
  for(const btn of row.children)btn.setAttribute('aria-pressed',String(btn.dataset.arena===selected));
 }
 for(const [id,name] of Object.entries(arenas)){
  const btn=document.createElement('button');
  btn.type='button';btn.dataset.arena=id;btn.textContent=name;
  btn.onclick=()=>{
   selected=id;preview();
   try{localStorage.setItem('fight-arena',id)}catch{}
  };
  row.append(btn);
 }
 preview();
 return ()=>selected;
}
function chooseSeats(mode,kind){
 const title=mode==='solo'?'选择选手与陪练':'选择双方选手';
 if(kind==='fight'){
  box('roles',title,'<div class="fp-pick"></div><div class="fp-bottom">'+button('back-modes','其他模式','minor')+button('start-fight','开始格斗')+'</div>');
  const arena=arenaPicker(),start=$('#start-fight'),read=chooseFighters(content.querySelector('.fp-pick'),start,mode);
  start.onclick=async()=>{const selected=read();if(selected&&await beginWide()&&start.isConnected)startLocal(kind,mode,{...selected,arena:arena()})};
 }else{
  box('roles',title,'<div class="q-choice"><div class="q-slots"></div><div class="q-grid">正在读取选手…</div>'+
   button('start-chess','开始对局')+button('back-modes','其他模式','minor')+'</div>');
  localRoles(content.querySelector('.q-choice'),mode,roles=>startLocal(kind,mode,roles));
 }
 $('#back-modes').onclick=()=>select(kind);
}
async function playDirect(peer,side,roles){
 const g=current=gameState('fight','online');
 Object.assign(g,{peer,side,roles,code:'手机直连'});
 peer.onend=()=>{if(current===g)remoteEnded(g,'手机连接已断开，请重新配对')};
 try{
  const data=await peer.request('sync',{});
  if(g!==current)return;
  await receive(g,data);poll(g);
 }catch{if(g===current)remoteEnded(g,'无法同步对局，请重新配对')}
}
function gameState(kind,mode){
 return {kind,mode,game:games[kind],online:mode==='online',side:0,rev:-1,
  restartBy:null,undoBy:null,undoDepth:0,speaker:0,history:[],animating:false,writing:false,view:null,state:null,phase:'',chatStarted:false};
}
function active(g){
 return g.state?.winner===null&&(g.mode==='local'||g.state.turn===g.side);
}
function opts(g){
 return {mode:g.mode,names:g.names,side:g.side,active:active(g)};
}
function mount(g){
 closeSheet();clearTimeout(timer);$('#toast').hidden=true;
 document.body.dataset.game=g.kind;
 $('#hall').hidden=$('#bracket').hidden=$('.brand-home').hidden=true;
 $('#table').hidden=$('#leave-game').hidden=$('.options').hidden=$('#game-title').hidden=false;
 $('#game-title').textContent=titles[g.kind];
 document.title=titles[g.kind]+' · NEWTOP';
 window.scrollTo(0,0);
 $('#play-mode').hidden=g.online;$('#room-id').hidden=!g.online;
 $('#play-mode').textContent=g.mode==='solo'?'单人练习':'同屏双人';
 if(g.online){
  $('#room-id').disabled=!!g.peer;
  $('#room-id').innerHTML=g.peer?'手机直连':g.code+icon('copy');
 }
 if(g.kind==='fight'){
  $('#full').hidden=!canExpand;
  g.view=fight.mount(surface,g,{
   tone,getAudio:()=>sound?audio:null,blocked:()=>sheet.open||chat.isOpen(),poke:()=>poll(g,true),
   finish:state=>{
    if(current!==g||g.online||g.phase==='over')return;
    g.state=state;g.phase='over';refresh(g);result(g);
   }
  });
 }else g.view=g.game.mount(surface,action=>submitMove(g,action));
 if(g.kind==='chess'){
  refreshFaces(g);
  chat.start(g.names,g.side);g.chatStarted=true;
  dockChess(g,chat,{box,closeSheet,alertText});
 }else if(g.online){
  chat.start(g.names,g.side);g.chatStarted=true;
 }
}
function refresh(g){
 if(g.kind==='fight'){
  const done=g.phase==='over';
  $('#fight-pause').hidden=done||g.online;
  $('#undo').hidden=$('#reset-game').hidden=true;
  $('#resign').hidden=done||g.mode==='local';$('#resign').disabled=g.writing;
  $('#final').hidden=!done;
  say($('#feedback'),g.offline?'正在重连…':done?'对局结束':g.online?(g.side?'你是蓝方 · 2P':'你是红方 · 1P'):g.mode==='local'?'同屏双人':'单人练习');
  return;
 }
 const s=g.state,finished=s.winner!==null,poolGame=g.kind==='pool',locked=g.animating||g.writing;
 const tags=poolGame?s.groups.map(group=>group==='solid'?'全色':group==='stripe'?'花色':'未分色'):['红方','黑方'];
 document.querySelectorAll('.seat').forEach((el,i)=>{
  const mine=g.online&&i===g.side;
  el.classList.toggle('acting',finished?s.winner===i:s.turn===i);
  if(poolGame)say(el.querySelector('i'),['A','B'][i]);
  say(el.querySelector('b'),g.names[i]);
  const label=mine?'你':!poolGame&&g.mode==='solo'&&g.roles?.[i]?(i?'电脑':'你'):'';
  say(el.querySelector('small'),!poolGame&&tags[i]===g.names[i]?'':(label?label+' · ':'')+tags[i]);
 });
 const who=g.mode==='local'?(poolGame?(s.turn?'乙方':'甲方'):tags[s.turn]):s.turn===g.side?'你':g.online?'对方':'电脑';
 say($('#turn'),g.offline?'正在重连':locked?(g.animating?(poolGame?'击球中':'落子中'):'同步中'):finished?'对局结束':who+(poolGame?'出杆':'走棋'));
 say($('#feedback'),g.animating?'':s.message||(poolGame?'拖动瞄准，调整力度后出杆':'红方先行'));
 const undo=$('#undo'),reset=$('#reset-game');
 undo.hidden=finished||poolGame&&g.online;
 reset.hidden=finished||(poolGame?g.online:g.mode==='solo');
 say(undo.querySelector('span'),poolGame?'撤回一杆':g.mode==='solo'?'悔棋':proposalLabel(g,'undo'));
 say(reset,poolGame?'重新开始':proposalLabel(g,'restart'));
 undo.classList.toggle('q-pending',g.undoBy!==null);
 reset.classList.toggle('q-pending',g.restartBy!==null);
 $('#resign').hidden=finished;
 $('#final').hidden=!finished;
 undo.disabled=locked||g.restartBy!==null||(g.online?g.undoBy===null&&g.undoDepth<undoCount(s,g.side):!g.history.length);
 reset.disabled=locked||g.undoBy!==null;
 $('#resign').disabled=locked;
}
async function present(g,state,action=null){
 if(g.kind==='fight'){
  g.state=state;
  if(!g.view){g.styles=state.players.map(p=>p.style);mount(g)}
  if(state.winner!==null)g.phase='over';
  g.view.update(state,action);
  refresh(g);
  if(g.phase==='over')result(g);
  return;
 }
 const animating=!!action&&!!g.state;
 g.animating=animating;
 if(!g.view)mount(g);
 if(animating)refresh(g);
 g.state=state;
 if(g.mode==='local'&&g.kind==='chess'){
  g.speaker=state.turn;g.refreshSpeaker?.();
 }
 if(animating&&g.kind==='chess'){
  tone(725,240,.085,.12);tone(362,127,.13,.11,.015);
 }
 try{await g.view.update(state,opts(g),action)}
 finally{g.animating=false}
 if(current!==g)return;
 refresh(g);
 if(state.winner!==null){
  tone(490,490,.27);tone(620,620,.24,.08,.12);tone(740,740,.35,.08,.24);
  result(g);return;
 }
 if(g.mode==='solo'&&!active(g))scheduleAI(g);
}
function scheduleAI(g){
 clearTimeout(g.ai);
 g.ai=setTimeout(()=>{
  if(current!==g||active(g)||g.state.winner!==null)return;
  if(sheet.open||g.animating||document.hidden){scheduleAI(g);return}
  submitMove(g,g.game.computer(g.state),true);
 },g.kind==='pool'?720:450);
}
async function submitMove(g,action,ai=false){
 if(current!==g||g.animating||g.writing||g.state.winner!==null||(!ai&&!active(g)))return;
 if(g.online){await writeRoom(g,'play',{action});return}
 let next;
 try{next=g.game.play(g.state,action)}
 catch(e){toast(e.message);await g.view.update(g.state,opts(g),null);return}
 if(!ai){g.history.push(g.state);if(g.history.length>100)g.history.shift()}
 await present(g,next,action);
}
function startLocal(kind,mode,roles){
 const g=current=gameState(kind,mode);
 g.names=mode==='solo'?['你','电脑']:kind==='pool'?['甲方','乙方']:['红方','黑方'];
 if(roles)Object.assign(g,roles);
 g.phase='playing';present(g,g.game.initial(g.styles));
}
function restart(g,approved=false){
 if(g!==current||g.online||g.animating)return;
 if(g.kind==='chess'&&(g.mode==='local'?!approved:g.state.winner===null))return;
 clearTimeout(g.ai);clearTimeout(g.response);closeSheet();
 g.history=[];
 if(g.kind!=='chess'){g.phase='playing';g.view.destroy();g.view=null;g.state=null}
 present(g,g.game.initial(g.styles));
}
// On one device, explicitly hand over to the opposite colour for confirmation.
function sharedConsent(g,action,done){
 const from=g.state.turn,sides=['红方','黑方'];
 const opener=sides[from],peer=sides[1-from];
 confirmAction(opener+'申请'+action+'？','需要'+peer+'确认。','发起申请',()=>{
  if(current!==g)return;
  box('handoff','请'+peer+'确认','<p></p>'+button('keep-game','拒绝','secondary')+button('agree-game','同意'+action));
  content.querySelector('p').textContent=opener+'申请'+action+'，请交给'+peer+'选手操作。';
  $('#keep-game').onclick=closeSheet;
  $('#agree-game').onclick=()=>{closeSheet();if(current===g)done()};
 });
}
const colours=['红方','黑方'];
const proposalNames={restart:'重开',undo:'悔棋'};
// If the opponent has already replied, rewind that reply as well.
const undoCount=(state,side)=>state.turn===side?2:1;
function proposalLabel(g,op){
 const owner=g[op+'By'];
 return owner===null?'申请'+proposalNames[op]:owner===g.side?'撤回申请':'回应'+proposalNames[op];
}
function showUndoMoves(state,side){
 const count=undoCount(state,side);
 const list=document.createElement('div');
 list.className='q-takeback';
 for(const [i,move] of state.history.slice(-count).entries()){
  const row=document.createElement('div'),actor=(side+i)%2;
  row.dataset.side=actor;
  const label=document.createElement('span'),notation=document.createElement('strong');
  label.textContent='第 '+(state.ply-count+i+1)+' 手 · '+colours[actor];
  notation.textContent=move;
  row.append(label,notation);list.append(row);
 }
 content.querySelector('p').after(list);
}
function localUndo(g){
 const state=g.state;
 const options=[1,2].filter(n=>n<=g.history.length);
 box('undo-local','申请悔棋','<p>选择要撤回的着法，交给另一方确认。</p>'+
  options.map(n=>button('back-'+n,'','secondary')).join('')+button('stay','取消','minor'));
 $('#stay').onclick=closeSheet;
 for(const count of options){
  const side=g.history.at(-count).turn,peer=colours[1-side];
  const choice=$('#back-'+count);
  choice.textContent=colours[side]+' · '+state.history.at(-count)+'　退 '+count+' 手';
  choice.onclick=()=>{
   box('handoff','请'+peer+'确认','<p></p>'+button('keep-game','拒绝','secondary')+button('agree-game','同意悔棋'));
   content.querySelector('p').textContent=colours[side]+'申请退回 '+count+' 手，退回后由'+colours[side]+'重走。';
   showUndoMoves(state,side);
   $('#keep-game').onclick=closeSheet;
   $('#agree-game').onclick=()=>{
    closeSheet();
    if(current!==g||state!==g.state)return;
    const [before]=g.history.splice(-count);
    present(g,before);
    toast('已退回 '+count+' 手，轮到'+colours[side]);
   };
  };
 }
}
function proposal(g,op){
 if(g!==current||!g.online||g.kind!=='chess'||g.phase!=='playing'||g.writing||g.animating)return;
 const rev=g.rev,owner=g[op+'By'],label=proposalNames[op];
 const decide=decision=>{
  if(current!==g||g.rev!==rev||g.phase!=='playing')return;
  closeSheet();writeRoom(g,op,{decision});
 };
 if(owner===g.side)return decide('cancel');
 const answering=owner!==null;
 const side=owner??g.side;
 const count=undoCount(g.state,side);
 const detail=op==='undo'?'退回 '+count+' 手，由'+colours[side]+'重走。':'清空棋谱，保留聊天。';
 if(answering){
  box('proposal','对方申请'+label,'<p></p>'+button('decline','拒绝','secondary')+button('accept','同意'+label));
  content.querySelector('p').textContent=g.names[side]+' 申请'+label+'。同意后'+detail;
  $('#decline').onclick=()=>decide('decline');
  $('#accept').onclick=()=>decide('accept');
 }else{
  box('proposal','申请'+label+'？','<p></p>'+button('confirm-action','发起申请')+button('stay','取消','secondary'));
  content.querySelector('p').textContent='对方同意后'+detail+'继续走棋将取消申请。';
  $('#stay').onclick=closeSheet;
  $('#confirm-action').onclick=()=>decide('offer');
 }
 if(op==='undo')showUndoMoves(g.state,side);
}
$('#reset-game').onclick=()=>{
 const g=current;
 if(!g||g.animating||g.writing||g.state.winner!==null)return;
 if(g.kind==='pool'){
  if(!g.online)confirmAction('重新开始？','本局进度将清除。','重新开始',()=>restart(g));
  return;
 }
 if(g.mode==='local')return sharedConsent(g,'重开',()=>restart(g,true));
 proposal(g,'restart');
};
$('#undo').onclick=()=>{
 const g=current;
 if(!g||g.animating||g.writing||g.state.winner!==null)return;
 if(g.online)return proposal(g,'undo');
 if(!g.history.length)return;
 if(g.mode==='local'&&g.kind==='chess')return localUndo(g);
 clearTimeout(g.ai);present(g,g.history.pop());
};
$('#resign').onclick=()=>{
 const g=current,side=g.mode==='local'?g.state.turn:g.side;
 confirmAction('确认认输？',g.names[side]+' 认输后本局结束。','认输',()=>{
  if(current!==g||g.state.winner!==null)return;
  if(g.online)writeRoom(g,'resign');
  else{
   clearTimeout(g.ai);
   const state={...g.state,message:g.names[side]+' 认输',winner:1-side};
   if(g.kind==='fight')state.phase='over';
   present(g,state);
  }
 });
};
function result(g){
 const s=g.state;
 const again=!g.online?'再来一局':g.again[g.side]?'等待对方确认':g.again[1-g.side]?'接受再战':'再来一局';
 box('result','对局结束','<p class="result"></p><p class="muted"></p>'+button('again-game',again)+button('home','返回游戏大厅','secondary')+button('review','查看终局','minor'));
 content.querySelector('.result').textContent=s.winner===-1?'平局':s.winner==='draw'?'和棋':g.names[s.winner]+' 获胜';
 content.querySelector('.muted').textContent=s.message||(g.kind==='fight'?s.wins.join('  :  '):'');
 if(g.kind==='fight'&&!g.online){
  const change=document.createElement('button');change.className='secondary';change.textContent='更换选手';
  $('#home').before(change);
  change.onclick=()=>{showHall();document.body.dataset.game=g.kind;history.replaceState(null,'',path(g.kind));chooseSeats(g.mode,g.kind)};
 }
 $('#again-game').disabled=!!g.again?.[g.side];
 $('#again-game').onclick=()=>g.online?writeRoom(g,'again'):g.kind==='chess'&&g.mode==='local'?sharedConsent(g,'再战',()=>restart(g,true)):restart(g);
 $('#review').onclick=closeSheet;
 $('#home').onclick=leave;
}
$('#final').onclick=()=>result(current);
$('#leave-game').onclick=()=>{
 if(current.state.winner!==null){leave();return}
 confirmAction('退出对局？',current.online?'退出后房间将关闭。':'本局进度不会保存。','退出对局',leave);
};

// Rooms are isolated from the tournament. Clients submit shots, moves or held controls.
// The Worker returns the adjudicated state and the action to animate.
const roomKey=(kind,code)=>'table-'+kind+'-'+code;
async function request(g,op,extra={},ctrl=new AbortController()){
 if(g.peer)return g.peer.request(op,extra);
 let response,data;
 const timeout=setTimeout(()=>ctrl.abort(),g.kind==='fight'&&op==='sync'&&extra.seq?2400:8500);
 try{
  response=await fetch(API_BASE+'/api/table',{
   method:'POST',headers:{'Content-Type':'application/json'},keepalive:op==='leave',
   body:JSON.stringify({kind:g.kind,code:g.code,token:g.token,op,...extra}),signal:ctrl.signal
  });
  data=await response.json();
 }catch{throw Error('暂时无法连接，请检查网络。')}
 finally{clearTimeout(timeout)}
 if(!response.ok)throw Object.assign(Error(data.error||'请求未完成'),{status:response.status});
 if(data.kind!==g.kind)throw Error('房间与游戏不匹配。');
 return data;
}
function forget(g){
 try{sessionStorage.removeItem(roomKey(g.kind,g.code))}catch{}
}
function leave(){
 const g=current;
 if(g?.online&&!g.peer){
  forget(g);request(g,'leave').catch(()=>{});
 }
 showHall();
}
function roomForm(kind,op,invite=''){
 const joining=op==='join',combat=kind==='fight';
 const label=joining?'加入房间':'创建房间';
 document.body.dataset.game=kind;
 box('room-form',titles[kind]+' · '+label,`<form>
  ${joining?'<label>房间号<input name="code" maxlength="6" minlength="6" placeholder="6 位房间号" autocapitalize="characters" autocomplete="off" required></label>':''}
  ${combat?'<div class="fp-pick"></div>':'<label>昵称<input name="nickname" list="players" placeholder="输入昵称或选择选手" maxlength="20" required autocomplete="off"></label>'}
  ${kind==='chess'?'<div class="q-room-pick"><span>选手头像</span><div class="q-grid">正在读取选手…</div></div>':kind==='pool'?'<datalist id="players"></datalist>':''}
  ${combat?'<div class="fp-bottom">'+button('other-mode','其他模式','minor'):''}
  <button class="primary" type="submit">${label}</button>${combat?'</div>':button('other-mode','其他模式','minor')}
 </form>`);
 const form=content.querySelector('form'),submit=form.querySelector('button[type=submit]');
 if(joining){
  const code=form.elements.code;
  code.value=invite;
  code.oninput=()=>{code.value=code.value.toUpperCase();alertText('')};
  code.onpaste=e=>{
   const text=e.clipboardData?.getData('text')?.trim()||'';
   const raw=text.match(/[?&]room=([a-z0-9]{6})(?:[&#]|$)/i)?.[1]||text;
   if(/^[a-z0-9]{6}$/i.test(raw)){e.preventDefault();code.value=raw.toUpperCase();alertText('')}
  };
  if(!invite)code.focus();
 }
 if(!combat)try{form.elements.nickname.value=localStorage.getItem('table-name')||''}catch{}
 $('#other-mode').onclick=()=>select(kind);
 const arena=combat&&!joining?arenaPicker():null;
 const fighters=combat?chooseFighters(form.querySelector('.fp-pick'),submit,'online',joining?1:0):null;
 const selected=kind==='chess'?onlineRole(form):null;
 if(kind==='pool')roster().then(players=>{
  if(form.isConnected)for(const p of players)if(p.id)form.querySelector('datalist').append(new Option(p.name,p.name));
 });
 form.onsubmit=async e=>{
  e.preventDefault();if(submit.disabled)return;
  const role=fighters?.()?.roles[0];
  const name=combat?role?.name?.trim():form.elements.nickname.value.trim();
  if(!name){alertText(combat?'请选择选手':'请先填写昵称');return}
  const g=gameState(kind,'online');g.token=crypto.randomUUID();
  if(joining){
   g.code=form.elements.code.value.trim().toUpperCase();
   if(!/^[A-Z0-9]{6}$/.test(g.code)){alertText('请输入 6 位字母或数字房间号');return}
  }
  if(combat&&(!await beginWide()||!form.isConnected))return;
  submit.disabled=true;submit.textContent='连接中…';alertText('');
  try{
   const data=await request(g,op,{name,playerId:combat?role.id:selected?.(),...(arena?{arena:arena()}:{})});
   g.code=data.code;
   if(!form.isConnected){request(g,'leave').catch(()=>{});return}
   if(!combat)try{localStorage.setItem('table-name',name)}catch{}
   await enter(g,data);
  }catch(err){
   if(!form.isConnected)return;
   if(combat)leaveWide();
   submit.disabled=false;submit.textContent=label;alertText(err.message);
  }
 };
}
async function copyInvite(){
 const g=current,url=path(g.kind,g.code);
 try{await navigator.clipboard.writeText(url);
  if(current!==g)return;
  if(modal==='waiting')$('#invite').textContent='已复制邀请链接';else toast('已复制邀请链接');
 }catch{
  if(current!==g)return;
  if(modal!=='waiting')box('invite','邀请链接','<input id="copy-field" readonly aria-label="邀请链接">'+button('close-invite','知道了'));
  const field=$('#copy-field');field.hidden=false;field.value=url;field.select();
  if($('#close-invite'))$('#close-invite').onclick=closeSheet;
 }
}
$('#room-id').onclick=copyInvite;
function waiting(g){
 box('waiting',(g.kind==='fight'?arenas[g.arena]:titles[g.kind])+' · 邀请对手',`<p class="room-number"></p>
  <p class="muted">分享房间号或邀请链接，等待对方加入</p>
  ${button('invite',icon('copy')+'复制邀请链接')}
  <input id="copy-field" readonly aria-label="邀请链接" hidden>
  ${button('cancel-room','关闭房间','secondary')}`,false);
 content.querySelector('.room-number').textContent=g.code;
 $('#invite').onclick=copyInvite;$('#cancel-room').onclick=leave;
}
async function enter(g,data){
 current=g;
 try{sessionStorage.setItem(roomKey(g.kind,g.code),g.token)}catch{}
 history.replaceState(null,'',path(g.kind,g.code)+'#play');
 await receive(g,data);poll(g);
}
function remoteEnded(g,message){
 if(current!==g)return;
 forget(g);showHall();toast(message);
}
function terminal(g,err){
 if([403,404].includes(err.status)){remoteEnded(g,err.message);return true}
 return current!==g;
}
async function receive(g,data,decision){
 if(current!==g||data.rev<g.rev)return;
 if(data.phase==='closed'){remoteEnded(g,'房间已关闭');return}
 if(g.offline){g.offline=false;if(g.view)refresh(g);if(modal==='waiting')alertText('')}
 if(g.chatStarted)chat.sync(data.chat);
 if(g.rev===data.rev||g.animating||g.writing)return;
 const previous=g.phase,sequential=g.rev+1===data.rev;
 const xq=g.kind==='chess';
 const wasUndo=g.undoBy,wasRestart=g.restartBy;
 if(g.kind==='fight'){
  g.playerIds=data.playerIds;
  g.arena=Object.hasOwn(arenas,data.arena)?data.arena:'roof';
 }
 if(xq){
  if(modal==='proposal')closeSheet();
  g.restartBy=data.restartBy??null;
  g.undoBy=data.undoBy??null;
  g.undoDepth=data.undoDepth??0;
  g.playerIds=data.playerIds;
 }
 Object.assign(g,{side:data.side,rev:data.rev,names:data.names,phase:data.phase,again:data.again});
 if(g.phase==='waiting'){waiting(g);return}
 if(previous==='over'&&g.phase==='over'){
  if(modal==='result')result(g);
  return;
 }
 if(previous==='over'){
  closeSheet();g.state=null;
  if(!xq){g.view?.destroy();g.view=null}
 }
 // Negotiation alone should leave the selected piece, drag and log intact.
 const samePosition=xq&&g.state&&g.state.ply===data.state.ply&&g.state.board===data.state.board&&g.state.turn===data.state.turn;
 if(xq&&previous==='playing'&&g.phase==='playing'){
  if(wasUndo!==null&&g.undoBy===null){
   const steps=g.state.ply-data.state.ply;
   if(steps>0)toast('已退回 '+steps+' 手，轮到'+colours[data.state.turn]);
   else if(!samePosition)toast('棋局已更新，悔棋申请失效');
   else if(decision==='cancel')toast('已撤回悔棋申请');
   else if(decision==='decline')toast('已拒绝悔棋');
   else toast(wasUndo===g.side?'对方拒绝了悔棋申请':'对方撤回了悔棋申请');
  }else if(wasRestart!==null&&g.restartBy===null&&samePosition){
   toast('重开申请已结束，继续对局');
  }else if(data.state.ply===0&&g.state.ply>0)toast('双方已同意，重新开局');
 }
 const animation=g.kind==='fight'?data:sequential&&previous==='playing'?data.action:null;
 if(samePosition&&previous==='playing'&&g.phase==='playing')refresh(g);
 else await present(g,data.state,animation);
 if(g===current){
  chat.sync(data.chat);
  if(xq&&g.phase==='playing'&&g.rev===data.rev){
   const op=g.undoBy!==null?'undo':g.restartBy!==null?'restart':null;
   if(!op)return;
   if(g[op+'By']===g.side)toast('已申请'+proposalNames[op]+'，等待对方确认');
   else if(!sheet.open)proposal(g,op);
   else toast('对方申请'+proposalNames[op]);
  }
 }
}
// A tap is removed from the local queue when sampled. On an early network
// failure retry the exact frame once. The room deduplicates by sequence,
// so a lost response cannot cause a second cast or consume newer touches.
async function syncFight(g){
 const view=g.view,packet=view.packet(),cursor=view.cursor();
 const send=async()=>{
  const start=performance.now(),ctrl=new AbortController();
  if(!packet.taps)g.heartbeat=ctrl;
  try{
   const data=await request(g,'sync',packet,ctrl);
   const elapsed=performance.now()-start;
   if(g.view===view&&current===g)view.sample(elapsed);
   data.latency=elapsed*.5;data.cursor=cursor;
   return data;
  }catch(err){
   if(ctrl.signal.reason==='input')return null;
   if(g.view===view&&current===g)view.sample(0);
   throw err;
  }finally{if(g.heartbeat===ctrl)g.heartbeat=null}
 };
 try{return await send()}
 catch(err){
  if(current!==g||g.writing||g.phase!=='playing'||document.hidden||
    !(packet.taps&~(1|2|512))||performance.now()-g.lastSync>420||
    (err.status&&err.status!==409&&err.status<500))throw err;
  return send();
 }
}
function poll(g,immediate=false){
 if(current!==g)return;
 if(g.kind==='fight'&&g.phase==='playing'){
  if(g.writing||immediate&&g.offline)return;
  if(g.reading){
   // An empty heartbeat may be overtaken by a fresh command. Never
   // overtake a tap: the server ignores lower sequence numbers.
   if(immediate&&g.heartbeat&&g.view.dirty()&&!g.offline&&!document.hidden){
    g.heartbeat.abort('input');
   }
   return;
  }
  clearTimeout(g.poll);
  const gap=document.hidden?1800:g.offline?Math.min(1800,300*2**Math.min(3,g.failures||0)):g.peer?(immediate||g.view.dirty()?17:36):(immediate||g.view.dirty())?32:g.quality?.weak?90:125;
  const wait=g.offline?gap:Math.max(16,gap-(performance.now()-(g.lastSync||0)));
  g.retryAt=g.offline?performance.now()+wait:0;
  g.poll=setTimeout(async()=>{
   if(current!==g||g.writing||g.reading)return;
   g.reading=true;g.retryAt=0;g.lastSync=performance.now();
   try{
    const data=await syncFight(g);
    if(!data)return;
    g.failures=0;
    await receive(g,data);
   }catch(err){
    if(terminal(g,err))return;
    g.failures=(g.failures||0)+1;
    g.offline=true;g.view?.release();refresh(g);
   }finally{
    g.reading=false;poll(g);
   }
  },wait);
  return;
 }
 clearTimeout(g.poll);
 const wait=document.hidden?2600:g.offline?1800:g.peer?240:g.phase==='waiting'||g.phase==='over'?1050:chat.isOpen()?540:active(g)?1150:520;
 g.poll=setTimeout(async()=>{
  if(current!==g)return;
  if(!g.writing&&!g.animating){
   try{await receive(g,await request(g,'sync'))}
   catch(err){
    if(terminal(g,err))return;
    g.offline=true;
    if(g.view)refresh(g);else alertText('网络中断，正在重连…');
   }
  }
  poll(g);
 },wait);
}
window.addEventListener('online',()=>{
 if(current?.online&&current.kind==='fight'&&current.phase==='playing'){
  current.offline=false;current.failures=0;current.lastSync=0;poll(current,true);
 }
});
async function writeRoom(g,op,details={}){
 if(current!==g||g.writing||g.animating)return;
 g.writing=true;
 const submitted=g.state;
 const negotiating=op==='restart'||op==='undo';
 if(negotiating)g.view.setBusy(true);
 refresh(g);
 if(op==='again'&&$('#again-game'))$('#again-game').disabled=true;
 try{
  const data=await request(g,op,{rev:g.rev,...details});
  g.writing=false;await receive(g,data,details.decision);
 }catch(err){
  if(terminal(g,err))return;
  g.writing=false;
  // A move may already have reached the server. Reconcile before re-enabling input.
  const rev=g.rev;
  try{await receive(g,await request(g,'sync'))}
  catch(syncError){if(terminal(g,syncError))return;g.offline=true}
  if(current===g&&op==='play'&&submitted===g.state){
   await g.view.update(g.state,opts(g),null);
  }
  if(current===g&&g.rev===rev){
   if(op==='again')result(g);
   alertText(err.message);
  }
 }finally{
  g.writing=false;
  if(current===g){if(negotiating)g.view.setBusy(false);refresh(g);poll(g)}
 }
}
async function sendChat(text,id){
 const g=current;
 if(g&&!g.online&&g.kind==='chess')return localChat(g,chat,text,id);
 if(!g?.online)throw Error('当前没有联机房间');
 const data=await request(g,'chat',{text,id});
 await receive(g,data);
}
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.repeat&&!e.isComposing&&!sheet.open&&current?.chatStarted
    &&!e.target.closest('button,input,textarea,canvas,[contenteditable=true]')){
  e.preventDefault();chat.toggle();
 }
});
async function openPage(){
 const params=new URLSearchParams(location.search);
 const kind=params.get('game'),code=(params.get('room')||'').trim().toUpperCase();
 if(!Object.hasOwn(games,kind))return;
 if(!code){
  select(kind);
  if(kind==='fight'&&params.get('direct')==='1')$('#phone-pair')?.click();
  return;
 }
 let token;
 try{token=sessionStorage.getItem(roomKey(kind,code))}catch{}
 if(!token||location.hash!=='#play'){roomForm(kind,'join',code);return}
 const g=gameState(kind,'online');g.token=token;g.code=code;
 document.body.dataset.game=kind;
 box('restore','正在重连','<p>正在读取对局…</p>',false);
 try{await enter(g,await request(g,'sync'))}
 catch(err){
  if([403,404].includes(err.status)){forget(g);showHall();toast(err.message);return}
  box('recover','连接中断',button('retry','重试')+button('cancel','返回游戏大厅','secondary'),false);
  $('#retry').onclick=openPage;$('#cancel').onclick=showHall;
 }
}
drawPoolPoster($('.pool canvas'));
drawChessPoster($('.chess canvas'));
openPage();
