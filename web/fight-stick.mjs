// Track each contact on its original control. On touch screens use the
// native identifiers: embedded browsers can cancel pointer capture when a
// second finger lands. Ignore the duplicate pointer stream for those touches.
function bindContact(el,listen,down,up,move){
 const view=el.ownerDocument?.defaultView;
 const native=view&&'ontouchstart' in view;
 const active=new Set();
 function begin(id,point){
  if(active.has(id)||!down(id,point))return;
  active.add(id);
  if(typeof id==='number'){
   try{el.setPointerCapture?.(id)}catch{} // Window still receives the release.
  }
 }
 function end(id){
  if(!active.delete(id))return;
  up(id);
  if(typeof id==='number'&&el.hasPointerCapture?.(id))el.releasePointerCapture(id);
 }
 if(native){
  const each=fn=>e=>{
   if(e.cancelable)e.preventDefault();
   for(const t of e.changedTouches){
    if(t.target!==el&&!el.contains(t.target))continue;
    fn('touch:'+t.identifier,t);
   }
  };
  listen(el,'touchstart',each(begin));
  if(move)listen(el,'touchmove',each(move));
  for(const type of ['touchend','touchcancel'])listen(el,type,each(end));
 }
 listen(el,'pointerdown',e=>{
  if(e.button!==0||native&&e.pointerType==='touch')return;
  e.preventDefault();begin(e.pointerId,e);
 });
 if(move)listen(el,'pointermove',e=>{if(active.has(e.pointerId))move(e.pointerId,e)});
 for(const type of ['pointerup','pointercancel'])listen(view||el,type,e=>end(e.pointerId));
 listen(el,'lostpointercapture',e=>{
  if(!e.target||e.target===el&&!el.hasPointerCapture?.(e.pointerId))end(e.pointerId);
 });
 listen(el,'contextmenu',e=>e.preventDefault());
 return ()=>active.forEach(end);
}

export function bindStrike(el,listen,blocked,set){
 const press=id=>{
  if(el.disabled||blocked())return false;
  set(id,Number(el.dataset.side),Number(el.dataset.bit));
  return true;
 };
 listen(el,'click',e=>{
  if(!e.detail&&!e.pointerType&&press(el))set(el);
 });
 return bindContact(el,listen,press,id=>set(id));
}

// Keep a quick directional tap but not its opposite if the thumb reversed
// between animation frames or during an outstanding network request.
export function mergePress(pending,before,after){
 if(after&3)pending&=~(3&~after);
 return pending|(after&~before);
}

// A stick owns one finger. The second hand and the other seat can tap
// independently, even when the first finger has slid well outside the pad.
export function bindStick(el,listen,blocked,set){
 const side=Number(el.dataset.side);
 let finger=null,cx,cy,radius,turned,mask=0;
 function track(id,e){
  if(id!==finger)return;
  if(blocked()){reset();return}
  // Pointer coordinates and the captured centre are in viewport pixels.
  // Undo the screen's clockwise quarter-turn before moving the local knob
  // or choosing directions. A rotation releases captured fingers.
  const dx=e.clientX-cx,dy=e.clientY-cy;
  const x=turned?dy:dx,y=turned?-dx:dy,r=Math.hypot(x,y);
  const k=Math.min(1,radius*.57/(r||1));
  el.style.setProperty('--dx',x*k+'px');
  el.style.setProperty('--dy',y*k+'px');
  // Slightly wider horizontal sector prevents accidental jumps. A little
  // hysteresis at each boundary avoids repeated presses from thumb jitter.
  let bits=0;
  if(r>radius*(mask?.15:.23)){
   if(Math.abs(x)>r*(mask&3?.32:.43))bits|=x<0?1:2;
   if(Math.abs(y)>r*(mask&516?.48:.625))bits|=y<0?4:512;
  }
  if(bits!==mask){
   mask=bits;
   el.dataset.dir=[1,2,4,512].filter(bit=>mask&bit).join(' ');
   set(finger,side,mask);
  }
 }
 function lift(id){
  if(id!==finger)return;
  finger=null;
  el.style.removeProperty('--dx');el.style.removeProperty('--dy');
  el.classList.remove('dragging');el.dataset.dir='';
  if(mask){mask=0;set(id)}
 }
 const reset=bindContact(el,listen,(id,e)=>{
  if(finger!==null||blocked())return false;
  const box=el.getBoundingClientRect();
  if(!box.width||!box.height)return false;
  turned=el.ownerDocument?.body.classList.contains('ft-turned');
  cx=box.left+box.width/2;cy=box.top+box.height/2;radius=Math.min(box.width,box.height)/2;
  finger=id;el.classList.add('dragging');
  track(id,e);return true;
 },lift,track);
 return reset;
}
