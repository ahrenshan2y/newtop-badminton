// A stick owns one finger. The second hand and the other seat can tap
// independently, even when the first finger has slid well outside the pad.
export function bindStick(el,listen,blocked,set){
 const side=Number(el.dataset.side);
 let finger=null,cx,cy,radius,mask=0;
 function track(e){
  if(e.pointerId!==finger)return;
  if(blocked()){reset();return}
  const x=e.clientX-cx,y=e.clientY-cy,r=Math.hypot(x,y);
  const k=Math.min(1,radius*.57/(r||1));
  el.style.setProperty('--dx',x*k+'px');
  el.style.setProperty('--dy',y*k+'px');
  // Slightly wider horizontal sector prevents accidental jumps. A little
  // hysteresis at each boundary avoids repeated presses from thumb jitter.
  let bits=0;
  if(r>radius*(mask?.15:.23)){
   if(Math.abs(x)>r*(mask&3?.32:.43))bits|=x<0?1:2;
   if(Math.abs(y)>r*(mask&516?.39:.51))bits|=y<0?4:512;
  }
  if(bits!==mask){
   mask=bits;
   el.dataset.dir=[1,2,4,512].filter(bit=>mask&bit).join(' ');
   set(finger,side,mask);
  }
 }
 function reset(){
  if(finger===null)return;
  const id=finger;finger=null;
  el.style.removeProperty('--dx');el.style.removeProperty('--dy');
  el.classList.remove('dragging');el.dataset.dir='';
  if(el.hasPointerCapture(id))el.releasePointerCapture(id);
  if(mask){mask=0;set(id)}
 }
 listen(el,'pointerdown',e=>{
  if(finger!==null||e.button!==0||blocked())return;
  e.preventDefault();
  const box=el.getBoundingClientRect();
  if(!box.width||!box.height)return;
  cx=box.left+box.width/2;cy=box.top+box.height/2;radius=box.width/2;
  el.setPointerCapture(e.pointerId);
  finger=e.pointerId;el.classList.add('dragging');
  track(e);
 });
 listen(el,'pointermove',track);
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  listen(el,type,e=>{if(e.pointerId===finger)reset()});
 }
 listen(el,'contextmenu',e=>e.preventDefault());
 return reset;
}
