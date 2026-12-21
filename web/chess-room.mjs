import {openPhrases} from './chess-phrases.mjs';
import {avatar} from './chess-players.mjs';

// Chess uses the existing chat transport and editor, fixed beside the board.
export function dockChess(g,chat,dialogs){
 const stack=document.querySelector('.xq-stack');
 const local=g.mode==='local',solo=g.mode==='solo';
 const sendPhrase=chat.dock(stack,{
  label:local?'':solo?'电脑陪练':'房间内可见',
  quick:['好棋！','稍等一下','请多指教'],
  decorate(row,side){
   const el=document.createElement('i');
   el.className='q-message-pic';el.dataset.side=side;
   el.title=g.names[side];
   avatar(el,g.roles?.[side],g.names[side],solo&&side===1);
   row.prepend(el);
   row.setAttribute('aria-label',g.names[side]);
  }
 });
 const panel=stack.querySelector('#duel-chat');
 if(local){
  const sender=document.createElement('button');
  sender.className='q-speaker';sender.type='button';
  sender.title='切换发言方';
  const refresh=()=>{
   sender.textContent=(g.speaker?'黑方':'红方')+'发言 ⇄';
   sender.setAttribute('aria-label',sender.textContent+'，切换发言方');
   sender.dataset.side=g.speaker;
  };
  sender.onclick=()=>{g.speaker=1-g.speaker;refresh()};
  panel.querySelector('.dc-heading').append(sender);
  g.refreshSpeaker=refresh;refresh();
 }
 const templates=document.createElement('button');
 templates.type='button';templates.className='q-presets';
 templates.setAttribute('aria-haspopup','dialog');
 templates.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-8z"/></svg>快捷语';
 templates.onclick=()=>openPhrases(dialogs,sendPhrase);
 panel.querySelector('.dc-heading').append(templates);
 if(solo&&!g.greeted){
  g.greeted=true;
  chat.sync([{id:'welcome',side:1,text:'请多指教，你执红先行。'}]);
 }
}
export function localChat(g,chat,text,id){
 const side=g.mode==='solo'?0:g.speaker;
 chat.sync([{id,side,text,ts:Date.now()}]);
 if(g.mode!=='solo')return;
 clearTimeout(g.response);
 const reply= /太烂|气势|认真的吗/.test(text)?'别急，胜负还没分呢！':
  /快点|花都谢/.test(text)?'来了来了，接招吧！':
  /手下留情/.test(text)?'先礼后兵，请接招。':
  /稍等|等一|稍后/.test(text)?'好，慢慢来。':
  /你好|指教|您好|哈[啰喽]|hello/i.test(text)?'你好！一起切磋一下。':
  /好棋|厉害|漂亮|佩服/.test(text)?'过奖了！':
  /悔棋/.test(text)?'点下方的「悔棋」，就能重走上一步。':
  /怎么走|提示/.test(text)?'点一下棋子，可以看到能走的位置。':
  g.state.check?'留意将军，先解围。':'收到，继续对弈吧。';
 g.response=setTimeout(()=>{
  if(!g.gone)chat.sync([{id:id+'-reply',side:1,text:reply,ts:Date.now()}]);
 },550);
}
