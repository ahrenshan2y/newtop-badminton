// The play clock keeps running while the panel is open. Only input focus changes.
export function createChat({send,release}){
 const options=document.querySelector('header .options');
 const trigger=document.createElement('button');
 trigger.id='duel-chat-trigger';
 trigger.type='button';
 trigger.hidden=true;
 trigger.title='局内聊天 (Enter)';
 trigger.setAttribute('aria-label','局内聊天');
 trigger.setAttribute('aria-controls','duel-chat');
 trigger.setAttribute('aria-expanded','false');
 trigger.setAttribute('aria-keyshortcuts','Enter');
 trigger.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-8l-5 4v-4zM7 9h10M7 13h6"/></svg><span>聊天</span>`;
 options.prepend(trigger);

 const panel=document.createElement('section');
 panel.id='duel-chat';
 panel.hidden=true;
 panel.setAttribute('aria-label','局内聊天');
 panel.innerHTML=`<div class="dc-heading">
   <strong>局内聊天</strong><span class="dc-opponent" dir="auto"></span>
   <button type="button" aria-label="收起聊天" title="收起聊天 (Esc)"><svg aria-hidden="true"><use href="#close"/></svg></button>
  </div>
  <div class="dc-log" role="log" aria-label="聊天记录" aria-live="polite" aria-relevant="additions" tabindex="0"></div>
  <div class="dc-quick" aria-label="快捷回复">
   <button type="button">好球！</button><button type="button">稍等一下</button><button type="button">再来一局</button>
  </div>
  <form autocomplete="off">
   <input type="text" aria-label="聊天消息" dir="auto" enterkeyhint="send" maxlength="100" placeholder="说点什么…" autocomplete="off">
   <button type="submit" aria-label="发送" title="发送 (Enter)" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-7 18-3-7-8-3zm8 3L21 3"/></svg></button>
  </form>
  <div class="dc-error" hidden role="alert"></div>`;
 const preview=document.createElement('button');
 preview.id='duel-chat-preview';
 preview.hidden=true;
 preview.type='button';
 preview.setAttribute('aria-live','polite');
 preview.innerHTML='<strong dir="auto"></strong><span dir="auto"></span>';
 document.body.append(panel,preview);
 const el=selector=>panel.querySelector(selector);
 const log=el('.dc-log'),input=el('input'),submit=el('form button'),error=el('.dc-error');
 const replies=panel.querySelectorAll('.dc-quick button');
 let docked=null,player=null,first=true,room=0,edit=0,busy=false,retry=null,timer;
 let composing=false,endedAt=-Infinity;
 const seen=new Set();

 function read(){
  clearTimeout(timer);
  preview.hidden=true;
  trigger.removeAttribute('data-unread');
  trigger.removeAttribute('aria-description');
 }
 function refresh(){
  submit.disabled=busy||!input.value.trim();
  for(const button of replies)button.disabled=busy;
  panel.setAttribute('aria-busy',String(busy));
 }
 // Some phones resize only the visual viewport when the keyboard opens.
 const viewport=window.visualViewport;
 function fit(){
  if(!viewport)return;
  panel.style.setProperty('--dc-visible',viewport.height+'px');
  panel.style.setProperty('--dc-offset',viewport.offsetTop+'px');
  panel.toggleAttribute('data-compact',viewport.height<324);
 }
 function close(){
  if(docked){if(panel.contains(document.activeElement))document.activeElement.blur();return}
  if(panel.hidden)return;
  edit++;
  viewport?.removeEventListener('resize',fit);
  viewport?.removeEventListener('scroll',fit);
  if(panel.contains(document.activeElement))document.activeElement.blur();
  panel.hidden=true;
  composing=false;
  trigger.setAttribute('aria-expanded','false');
 }
 function toggle(){
  if(docked){input.focus();return}
  if(!panel.hidden){close();return}
  if(player===null)return;
  read();
  fit();
  viewport?.addEventListener('resize',fit);
  viewport?.addEventListener('scroll',fit);
  panel.hidden=false;
  trigger.setAttribute('aria-expanded','true');
  log.scrollTop=log.scrollHeight;
  input.focus({preventScroll:true});
  if(document.activeElement!==input)release();
 }
 function dock(container,config){
  docked=config;
  container.append(panel);
  panel.hidden=false;
  trigger.hidden=true;
  options.classList.remove('dc-enabled');
  el('.dc-heading button').hidden=true;
  el('.dc-opponent').textContent=config.label;
  for(const [index,button] of [...replies].entries())button.textContent=config.quick[index];
  log.scrollTop=log.scrollHeight;
  return text=>{
   if(busy||docked!==config||panel.hidden)return false;
   post(text,false);
   return true;
  };
 }
 function stop(){
  room++;
  if(docked){
   docked=null;
   el('.q-speaker')?.remove();
   el('.q-presets')?.remove();
   document.body.append(panel);
   el('.dc-heading button').hidden=false;
   for(const [index,button] of [...replies].entries())button.textContent=['好球！','稍等一下','再来一局'][index];
  }
  close();
  read();
  trigger.hidden=true;
  options.classList.remove('dc-enabled');
  player=null;
  first=true;
  retry=null;
  busy=false;
  composing=false;
  endedAt=-Infinity;
  input.value='';
  error.hidden=true;
  error.textContent='';
  log.replaceChildren();
  preview.querySelector('span').textContent='';
  preview.querySelector('strong').textContent='';
  el('.dc-opponent').textContent='';
  seen.clear();
 }
 function start(names,side,rematch=false){
  if(!rematch)stop();
  player=side;
  const peer=names[1-side];
  el('.dc-opponent').textContent=peer;
  preview.querySelector('strong').textContent=peer;
  for(const element of [panel,preview])element.dataset.peer=side===0?'red':'blue';
  trigger.hidden=false;
  options.classList.add('dc-enabled');
  refresh();
 }
 function appendMessage({text,side,ts}){
  const row=document.createElement('div'),bubble=document.createElement('span');
  row.className='dc-message'+(side===player?' dc-mine':'');
  row.setAttribute('aria-label',side===player?'我':'对方');
  bubble.dir='auto';
  bubble.textContent=text;
  if(Number.isFinite(ts))bubble.title=new Date(ts).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  row.append(bubble);
  docked?.decorate(row,side);
  log.append(row);
  if(log.childElementCount>20)log.firstElementChild.remove();
 }
 function sync(messages=[]){
  if(player===null)return;
  const pending=messages.filter(m=>!seen.has(m.id));
  const history=first;
  first=false;
  if(!pending.length)return;
  const follow=panel.hidden||log.scrollHeight-log.scrollTop-log.clientHeight<32;
  let incoming;
  for(const m of pending){
   if(seen.has(m.id))continue;
   seen.add(m.id);
   if(seen.size>80)seen.delete(seen.values().next().value);
   appendMessage(m);
   if(m.side!==player)incoming=m;
  }
  if(follow&&!panel.hidden)log.scrollTop=log.scrollHeight;
  if(incoming&&!history&&panel.hidden){
   trigger.setAttribute('data-unread','');
   trigger.setAttribute('aria-description','有新消息');
   preview.querySelector('span').textContent=incoming.text;
   preview.hidden=false;
   clearTimeout(timer);
   timer=setTimeout(()=>{preview.hidden=true},3800);
  }
 }

 // Retrying a failed submission reuses its ID, including after a lost response.
 async function post(text,typed){
  if(busy||player===null||!text||panel.hidden)return;
  const key=room,version=edit;
  const id=retry?.text===text?retry.id:crypto.randomUUID();
  busy=true;
  error.hidden=true;
  refresh();
  try{
   await send(text,id);
   if(key!==room)return;
   retry=null;
   if(typed&&input.value.trim()===text)input.value='';
   if(docked)log.scrollTop=log.scrollHeight;
   if(version===edit&&!docked)close();
  }catch(e){
   if(key!==room)return;
   retry={text,id};
   error.textContent=e.message||'发送失败，请重试';
   error.hidden=false;
  }finally{
   if(key===room){busy=false;refresh()}
  }
 }
 trigger.onclick=toggle;
 preview.onclick=toggle;
 el('.dc-heading button').onclick=close;
 for(const button of replies)button.onclick=()=>post(button.textContent,false);
 input.onfocus=()=>release();
 input.oninput=()=>{edit++;error.hidden=true;refresh()};
 input.oncompositionstart=()=>{composing=true};
 input.oncompositionend=()=>{composing=false;endedAt=performance.now()};
 const ime=()=>composing||performance.now()-endedAt<40;
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.isComposing||e.keyCode===229||composing)return;
  if(ime()&&e.key==='Enter'){e.preventDefault();return}
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key==='Enter'&&e.target===input){
   e.preventDefault();
   if(!e.repeat)post(input.value.trim(),true);
  }
 });
 el('form').onsubmit=e=>{
  e.preventDefault();
  if(!ime())post(input.value.trim(),true);
 };
 function outside(e){
  if(!docked&&!panel.hidden&&!panel.contains(e.target)&&!trigger.contains(e.target))close();
 }
 document.addEventListener('pointerdown',outside,true);
 document.addEventListener('focusin',outside);
 return {start,sync,stop,toggle,close,dock,isOpen:()=>!panel.hidden&&(!docked||panel.contains(document.activeElement))};
}
