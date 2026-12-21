// The pad always faces the shooter, independent of the screen and aim direction.
export function contactPoint(x,y){
 const radius=Math.hypot(x,y);
 if(radius<.045)return {spinX:0,spinY:0};
 // Truncate toward the centre to keep rounded values inside the legal circle.
 const component=v=>Math.trunc(v/Math.max(1,radius)*10000)/10000||0;
 return {spinX:component(x),spinY:component(y)};
}
export function shotName({spinX:x,spinY:y}){
 if(!x&&!y)return '中杆';
 const side=Math.abs(x)>.12*Math.abs(y)?(x>0?'右':'左'):'';
 const height=Math.abs(y)>.12*Math.abs(x)?(y>0?'高':'低'):'';
 return side?side+height+'塞':height+'杆';
}
function paint(el,p){
 el.style.setProperty('--hit-x',50+38*p.spinX+'%');
 el.style.setProperty('--hit-y',50-38*p.spinY+'%');
}
export function spinControl(root,redraw){
 const trigger=root.querySelector('.pool-spin');
 const dialog=document.createElement('dialog');
 dialog.className='spin-panel';
 dialog.setAttribute('aria-labelledby','spin-title');
 dialog.innerHTML=`<div class="spin-top">
  <h2 id="spin-title">加塞</h2>
  <button type="button" class="spin-close" aria-label="取消加塞设置"><svg><use href="#close"/></svg></button>
 </div>
 <div class="spin-zone">
  <button type="button" class="spin-high" data-at="0,0.8">高杆</button>
  <button type="button" class="spin-left" data-at="-0.8,0">左塞</button>
  <div class="spin-ball spin-pad" role="group" tabindex="0" aria-label="白球击点" aria-describedby="spin-tip">
   <div class="spin-cross"></div><i></i>
  </div>
  <button type="button" class="spin-right" data-at="0.8,0">右塞</button>
  <button type="button" class="spin-low" data-at="0,-0.8">低杆</button>
 </div>
 <div class="spin-info">
  <output aria-live="polite"></output>
  <p id="spin-tip">拖动红点选击点，离中心越远旋转越强</p>
  <div class="spin-buttons"><button type="button" class="spin-zero">回中</button><button type="button" class="spin-apply">确定</button></div>
 </div>`;
 root.append(dialog);
 const $=q=>dialog.querySelector(q);
 const pad=$('.spin-pad'),readout=$('output');
 let current=contactPoint(0,0),draft=current,pointer=null;
 function set(value){
  current=value;
  paint(trigger,current);
  const title=shotName(current);
  trigger.querySelector('b').textContent=current.spinX||current.spinY?title:'加塞';
  trigger.classList.toggle('has-spin',!!(current.spinX||current.spinY));
  trigger.title='加塞 · '+title;
 }
 function preview(x,y){
  draft=contactPoint(x,y);
  const amount=Math.round(Math.hypot(draft.spinX,draft.spinY)*100);
  readout.textContent=shotName(draft)+' · '+amount+'%';
  paint(pad,draft);
 }
 function adjust(e){
  if(e.pointerId!==pointer)return;
  const r=pad.getBoundingClientRect();
  preview((e.clientX-r.left-r.width/2)/(.38*r.width),(r.top+r.height/2-e.clientY)/(.38*r.height));
 }
 pad.onpointerdown=e=>{
  if(e.button!==0||pointer!==null)return;
  e.preventDefault();pointer=e.pointerId;
  pad.focus({preventScroll:true});pad.setPointerCapture(pointer);
  adjust(e);
 };
 pad.onpointermove=adjust;
 pad.onpointerup=e=>{if(pointer===e.pointerId){adjust(e);pointer=null}};
 pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===pointer)pointer=null};
 pad.oncontextmenu=e=>e.preventDefault();
 for(const button of dialog.querySelectorAll('[data-at]')){
  button.onclick=()=>preview(...button.dataset.at.split(',').map(Number));
 }
 $('.spin-zero').onclick=()=>preview(0,0);
 $('.spin-close').onclick=()=>dialog.close();
 function confirm(){
  if(!dialog.open||trigger.disabled)return;
  set(draft);dialog.close();redraw();
 }
 $('.spin-apply').onclick=confirm;
 dialog.onkeydown=e=>{
  const delta=e.shiftKey?.02:.1;
  const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
  const y=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
  if(x||y)preview(draft.spinX+x*delta,draft.spinY+y*delta);
  else if(e.key==='Home')preview(0,0);
  else if(e.target===pad&&(e.key==='Enter'||e.code==='Space'))confirm();
  else return;
  e.preventDefault();e.stopPropagation();
 };
 trigger.onclick=()=>{
  pointer=null;
  preview(current.spinX,current.spinY);dialog.showModal();pad.focus({preventScroll:true});
 };
 set(current);
 return {
  shot:()=>current.spinX||current.spinY?{...current}:{},
  show:({spinX=0,spinY=0}={})=>set({spinX,spinY}),
  enable(allowed){trigger.disabled=!allowed;if(!allowed&&dialog.open)dialog.close()},
  destroy(){if(dialog.open)dialog.close();dialog.remove()}
 };
}
