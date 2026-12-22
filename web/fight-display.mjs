// Native fullscreen and landscape lock are optional. A denied or unresolved
// request must never delay joining the room or starting the local countdown.
let owned=false,unlock=null,serial=0;
const touch=()=>window.matchMedia?.('(pointer:coarse)').matches||window.navigator?.maxTouchPoints>0;
const compact=(w,h)=>Math.min(w,h)<=(touch()?820:600);
const full=()=>document.fullscreenElement||document.webkitFullscreenElement||
 document.webkitCurrentFullScreenElement||(document.webkitIsFullScreen&&document.documentElement);
function releaseLock(){
 serial++;
 try{unlock?.()}catch{}
 unlock=null;
}
async function exit(){
 const webkit=document.webkitExitFullscreen||document.webkitCancelFullScreen;
 const quit=document.fullscreenElement?document.exitFullscreen||webkit:webkit||document.exitFullscreen;
 try{await quit?.call(document)}catch{}
}
async function expand(){
 const token=++serial,root=document.documentElement;
 const standard=document.fullscreenEnabled!==false&&root.requestFullscreen;
 const webkit=document.webkitFullscreenEnabled!==false&&(root.webkitRequestFullscreen||root.webkitRequestFullScreen);
 if(!full()&&(standard||webkit)){
  try{
   // Start the request in the original click handler, before any await.
   if(standard)await root.requestFullscreen({navigationUI:'hide'});
   else await webkit.call(root);
   if(token!==serial){
    if(!owned&&full()===root)await exit();
    return;
   }
   owned=true;
  }catch{}
 }
 if(token!==serial||!touch())return;
 const screen=window.screen,orientation=screen?.orientation;
 const lock=screen?.lockOrientation||screen?.webkitLockOrientation;
 const free=screen?.unlockOrientation||screen?.webkitUnlockOrientation;
 try{
  let release;
  if(orientation?.lock&&orientation.unlock){
   await orientation.lock('landscape');
   release=()=>orientation.unlock();
  }else if(lock&&free){
   if(lock.call(screen,'landscape')===false)return;
   release=()=>free.call(screen);
  }else return;
  if(token===serial)unlock=release;
  else if(!unlock)release();
 }catch{}
}
export async function beginWide(){
 if(touch()&&compact(window.innerWidth,window.innerHeight))void expand();
 return true;
}
export function leaveWide(){
 releaseLock();
 if(owned&&full()===document.documentElement)void exit();
 owned=false;
}
export async function toggleWide(){
 // An explicit exit may also close fullscreen entered by the user. Leaving
 // the match automatically only closes fullscreen requested by this game.
 releaseLock();
 owned=false;
 if(full())await exit();
 else await expand();
}

export function watchRotation(parent,online,release){
 const {body}=document,viewport=window.visualViewport;
 const dispose=[];
 let previous='';
 function listen(target,name,fn,options){
  if(!target?.addEventListener)return;
  target.addEventListener(name,fn,options);
  dispose.push(()=>target.removeEventListener(name,fn,options));
 }
 function clear(){
  body.classList.remove('ft-mobile','ft-turned');
  body.style.removeProperty('--ft-width');
  body.style.removeProperty('--ft-height');
 }
 function fit(){
  // The chat panel fits its keyboard independently. Do not swivel the
  // arena when a keyboard temporarily reduces only the visual viewport.
  if(online&&document.activeElement?.matches?.('input,textarea,[contenteditable=true]'))return;
  const view=viewport?.scale>1?null:viewport;
  const width=Math.floor(view?.width||window.innerWidth);
  const height=Math.floor(view?.height||window.innerHeight);
  if(!(width>0&&height>0))return;
  const mobile=compact(width,height),turned=mobile&&width<height;
  const layout=mobile?width+'x'+height:'desktop';
  if(layout===previous)return;
  // Address bars can resize the visual viewport during a two-thumb input.
  // Drop contacts only when the axes or the control layout actually switch.
  if(!previous||mobile!==body.classList.contains('ft-mobile')||
     turned!==body.classList.contains('ft-turned'))release();
  previous=layout;
  if(!mobile){clear();return}
  // Logical viewport before #ft-screen rotates clockwise around (0,0).
  // A logical (x,y) then appears at physical (width-y,x), in CSS pixels.
  body.style.setProperty('--ft-width',(turned?height:width)+'px');
  body.style.setProperty('--ft-height',(turned?width:height)+'px');
  body.classList.add('ft-mobile');
  body.classList.toggle('ft-turned',turned);
 }
 function fullscreenChanged(){
  if(!full()){owned=false;releaseLock()}
  fit();
 }
 // Some embedded browsers still try to zoom after rapid taps. Only the
 // arena and its controls consume direct touch input. Keep native
 // clicks, scrolling and text editing in the surrounding UI untouched.
 function preventZoom(event){
  if(body.classList.contains('ft-mobile')&&event.cancelable)event.preventDefault();
 }
 for(const type of ['touchstart','touchend','gesturestart','dblclick']){
  listen(parent,type,preventZoom,{capture:true,passive:false});
 }
 listen(window,'resize',fit);
 listen(window,'orientationchange',fit);
 listen(window.screen?.orientation,'change',fit);
 listen(viewport,'resize',fit);
 if(online)listen(document,'focusout',fit);
 listen(document,'fullscreenchange',fullscreenChanged);
 listen(document,'webkitfullscreenchange',fullscreenChanged);
 fit();
 return {destroy(){for(const remove of dispose)remove();clear()}};
}
