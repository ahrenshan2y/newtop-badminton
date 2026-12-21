import {avatar} from './chess-players.mjs';

// Chess uses the existing chat transport and editor, fixed beside the board.
export function dockChess(g,chat){
 const stack=document.querySelector('.xq-stack');
 const local=g.mode==='local',solo=g.mode==='solo';
 chat.dock(stack,{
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
 const reply= /稍等|等一|稍后/.test(text)?'好，慢慢来。':
  /你好|指教|您好|哈[啰喽]|hello/i.test(text)?'你好！一起切磋一下。':
  /好棋|厉害|漂亮/.test(text)?'过奖了！':
  /悔棋|怎么走|提示/.test(text)?'点一下棋子，可以看到能走的位置。':
  g.state.check?'留意将军，先解围。':'收到，继续对弈吧。';
 g.response=setTimeout(()=>{
  if(!g.gone)chat.sync([{id:id+'-reply',side:1,text:reply,ts:Date.now()}]);
 },550);
}
