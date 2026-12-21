// The list is private to this browser. Only a selected message enters the room.
const key='newtop.chess.phrases.v1';
export const defaults=[
 '快点呀，我等的花都谢了！',
 '你的棋打的太烂了！',
 '这步棋，你是认真的吗？',
 '手下留情，给条活路！',
 '这招够狠，佩服！',
 '别急，容我再想想。',
 '承让了，再来一局？',
 '下棋可以输，气势不能输！'
];
export const validPhrase=s=>typeof s==='string'&&s.trim().length>0&&s.length<=100&&!/[<>\x00-\x1f\x7f]/.test(s);
export function phrases(storage){
 try{
  const items=JSON.parse((storage||localStorage).getItem(key));
  if(Array.isArray(items)&&items.every(validPhrase))return items;
 }catch{}
 return defaults.slice();
}
const pencil='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l5 5m-16 11 5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L4 16z"/></svg>';
const sendIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-7 18-3-7-8-3zm8 3L21 3"/></svg>';

export function openPhrases({box,closeSheet,alertText},send){
 let items=phrases();
 const root=document.querySelector('#sheet-body');
 const pick=selector=>root.querySelector(selector);
 function save(next){
  try{localStorage.setItem(key,JSON.stringify(next))}
  catch{alertText('浏览器无法保存快捷语，请允许本地存储。');return}
  items=next;
  list(false);
 }
 function edit(index,manage){
  const fresh=index===-1;
  box('phrase-edit',fresh?'新增快捷语':'编辑快捷语',`<form class="q-edit">
   <label>内容<input name="phrase" maxlength="100" placeholder="输入常用语" required autocomplete="off"></label>
   <div class="q-edit-info"><span>保存在当前浏览器</span><output></output></div>
   <button class="primary" type="submit">保存</button>
   <div class="q-edit-nav"><button type="button" class="minor q-back">返回</button>
    ${fresh?'':'<button type="button" class="minor q-remove">删除这条</button>'}
   </div>
  </form>`);
  const form=pick('form'),input=form.elements.phrase;
  const count=()=>{pick('output').textContent=input.value.length+' / 100'};
  input.value=fresh?'':items[index];
  count();input.focus();input.oninput=count;
  pick('.q-back').onclick=()=>list(manage);
  if(!fresh){
   const remove=pick('.q-remove');
   remove.onclick=()=>{
    remove.textContent='确认删除';
    remove.onclick=()=>save(items.filter((_,i)=>i!==index));
   };
  }
  form.onsubmit=e=>{
   e.preventDefault();
   const text=input.value.trim();
   if(!validPhrase(text)){alertText('请输入 1 至 100 个字符，不能包含尖括号。');return}
   if(items.some((item,i)=>i!==index&&item===text)){alertText('已有这条快捷语。');return}
   const next=items.slice();
   if(fresh)next.unshift(text);else next[index]=text;
   save(next);
  };
 }
 function list(manage){
  box('phrases','快捷语',`<div class="q-actions">
   <span>${manage?'点选编辑':'点选发送'}</span>
   <button type="button" class="q-manage">${manage?'完成':'管理'}</button>
   <button type="button" class="q-add">＋ 新增</button>
  </div><div class="q-lines" role="group" aria-label="常用语"></div>`);
  pick('.q-manage').onclick=()=>list(!manage);
  pick('.q-add').onclick=()=>edit(-1,manage);
  const lines=pick('.q-lines');
  if(!items.length)lines.textContent='还没有快捷语，点击新增。';
  items.forEach((text,i)=>{
   const b=document.createElement('button');
   b.type='button';b.innerHTML='<span></span>'+(manage?pencil:sendIcon);
   b.firstElementChild.textContent=text;
   b.onclick=()=>{
    if(manage){edit(i,true);return}
    if(send(text))closeSheet();
    else alertText('上一条消息正在发送，请稍候。');
   };
   lines.append(b);
  });
 }
 list(false);
}
