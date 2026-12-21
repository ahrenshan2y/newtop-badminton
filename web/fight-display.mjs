// Keep the room join and the local countdown behind the rotation prompt.
// The prompt also works on phones without the fullscreen/orientation APIs.
const portrait='(orientation:portrait) and (max-width:600px), (orientation:portrait) and (pointer:coarse) and (max-width:780px)';
export const rotateHint=`<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-45 32 32)"><rect x="20" y="10" width="24" height="44" rx="4"/><path d="M29 49h6"/></g><path d="M35 6a26 26 0 0 1 23 23m-6-5 6 6 4-7M29 58A26 26 0 0 1 6 35m6 5-6-6-4 7"/></svg><strong>请横屏对战</strong><small>关闭竖屏锁定，横过手机</small>`;
let fullscreen=false,locked=false,serial=0;
async function expand(){
 if(!(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints))return;
 const token=++serial;
 if(!document.fullscreenElement&&document.fullscreenEnabled){
  try{
   await document.documentElement.requestFullscreen();
   if(token!==serial){if(document.fullscreenElement)await document.exitFullscreen();return}
   fullscreen=true;
  }catch{}
 }
 if(token!==serial||!screen.orientation?.lock)return;
 try{
  await screen.orientation.lock('landscape');
  if(token===serial)locked=true;else screen.orientation.unlock();
 }catch{}
}
export function leaveWide(){
 serial++;
 if(locked){try{screen.orientation.unlock()}catch{}locked=false}
 if(fullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 fullscreen=false;
}
export async function beginWide(){
 const mobile=matchMedia('(max-width:600px), (max-height:590px), (pointer:coarse) and (max-height:780px), (pointer:coarse) and (max-width:780px)');
 if(!mobile.matches)return true;
 const upright=matchMedia(portrait);
 void expand();
 if(!upright.matches)return true;
 const prompt=document.createElement('dialog');
 prompt.className='ft-rotate';
 prompt.setAttribute('aria-label','横屏对战');
 prompt.innerHTML=rotateHint+'<button type="button" class="secondary">返回选人</button>';
 document.body.append(prompt);
 return new Promise(resolve=>{
  function finish(ok){
   upright.removeEventListener('change',rotated);
   prompt.close();prompt.remove();
   if(!ok)leaveWide();
   resolve(ok);
  }
  function rotated(){if(!upright.matches)finish(true)}
  prompt.querySelector('button').onclick=()=>finish(false);
  prompt.oncancel=e=>{e.preventDefault();finish(false)};
  upright.addEventListener('change',rotated);
  prompt.showModal();rotated();
 });
}
export function watchRotation(parent,online,release){
 const upright=matchMedia(portrait);
 const cue=document.createElement('div');
 cue.className='ft-rotate';
 cue.innerHTML=rotateHint+(online?'<small>联机对战仍在继续</small>':'');
 parent.append(cue);
 function update(){
  release();
  cue.hidden=!upright.matches;
  if(upright.matches)window.scrollTo(0,0);
 }
 update();upright.addEventListener('change',update);
 return {upright,destroy:()=>{upright.removeEventListener('change',update);cue.remove()}};
}
