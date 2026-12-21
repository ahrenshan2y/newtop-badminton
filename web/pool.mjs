import {initial,play,computer,simulate,targets,lineUp,legalSpot,W,H,R} from './pool-engine.mjs';
import {spinControl} from './pool-spin.mjs';
import {makeTable,ballColor} from './pool-table.mjs';
export {initial,play,computer};
export const rules=[
 '点击或拖动台面瞄准。近距离显示接触点和目标球短线，红色表示先碰错球。',
 '调节力度，再按「出杆」。也可从白球向后拉，同时调整方向与力度。键盘左右微调，上下调力度，空格出杆。',
 '点「加塞」，拖动白球上的红点，或用方向键微调。上方高杆跟进，下方低杆回拉，左右塞改变碰库反弹。可组合使用，每杆后自动回中。',
 '休闲规则。首个合法进球决定全色或花色，开球也可分色。打进本方球可连杆，未进本方球则换手。',
 '白球落袋、未撞球、先碰错球或碰球后既未进球又未碰库，均判对方自由球。点击空位摆球，也可保留原位。',
 '清完本方球后，另起一杆打进黑八获胜。提前进黑八或进黑八时犯规判负，无需指定球袋。'
];
const labels={solid:'全色',stripe:'花色',black:'黑八'};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));

export function mount(root,send){
 root.innerHTML=`<div class="pool-app">
  <canvas class="pool-board" tabindex="0" aria-label="中式八球台面。点击或拖动瞄准，方向键微调，空格出杆"></canvas>
  <div class="pool-bar">
   <div class="pool-status">
    <strong class="pool-goal"></strong>
    <div class="pool-stars"></div>
    <span class="pool-hint"></span>
    <button class="pool-place" type="button" hidden>摆白球</button>
   </div>
   <div class="pool-actions">
    <button class="pool-spin" type="button" aria-label="加塞" aria-haspopup="dialog">
     <span class="spin-ball" aria-hidden="true"><i></i></span><b>加塞</b>
    </button>
    <label class="pool-power">力度
     <input type="range" min="1" max="100" step="1" value="94" aria-label="出杆力度">
     <output>94%</output>
    </label>
    <button type="button" class="pool-fire">
     <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2 19 13 9l2 2L5 22z" fill="currentColor"/><circle cx="18" cy="6" r="4" fill="currentColor"/></svg>
     <span>出杆</span>
    </button>
   </div>
  </div>
 </div>`;
 const $=s=>root.querySelector(s),app=$('.pool-app'),canvas=$('canvas'),table=makeTable(canvas);
 const slider=$('input'),meter=$('output'),fire=$('.pool-fire'),placeBtn=$('.pool-place');
 const goal=$('.pool-goal'),stars=$('.pool-stars'),hint=$('.pool-hint');
 const mq=matchMedia('(max-width:620px) and (orientation:portrait)');
 let state=null,active=false,destroyed=false,drag=null,placing=false,invalid=false;
 let angle=0,power=94,origin,animation=null,drawn=null;
 const spin=spinControl(app,draw);
 const sound=detail=>root.dispatchEvent(new CustomEvent('game-sound',{detail}));

 function draw(){
  if(!state||destroyed)return;
  if(drawn){table.draw(state,drawn);return}
  const balls=[origin,...state.balls.slice(1)];
  table.draw(state,balls,{aim:active&&!placing,angle,power,place:placing,invalid,...spin.shot()});
 }
 function size(){
  table.resize(mq.matches);
  draw();
 }
 function setPower(value){
  power=clamp(Math.round(value),1,100);
  slider.value=power;meter.textContent=power+'%';slider.style.setProperty('--strength',power+'%');
 }
 function status(){
  fire.disabled=slider.disabled=!active;
  spin.enable(active);
  placeBtn.hidden=!active||!state.free;
  placeBtn.textContent=placing?'原位击球':'摆白球';
  fire.querySelector('span').textContent=placing?'确认球位':'出杆';
  canvas.classList.toggle('aiming',active);
  const legal=targets(state),black=legal[0]===8,own=state.groups[state.turn];
  goal.textContent=state.winner!==null?'本局结束':black?'黑八':own?labels[own]:!state.stroke?'开球':'未分色';
  stars.replaceChildren();
  if(state.winner===null&&(black||own))for(const id of legal){
   const el=document.createElement('span');
   el.textContent=id;el.className=id>8?'striped':'';
   el.style.setProperty('--paint',ballColor(id));stars.append(el);
  }
  hint.textContent=state.winner!==null?'':animation?'击球中':!active?'等待出杆':
   placing?'点空位摆球':own?state.run?state.run+' 连杆':'':!state.stroke?'点台面瞄准':'首球分色';
 }
 function finishPlacement(){
  placing=false;invalid=false;
  angle=lineUp(state,origin);status();draw();
 }
 function shoot(){
  if(!active||destroyed||animation)return;
  if(placing){finishPlacement();return}
  const shot={angle,power,...spin.shot()};
  if(state.free){shot.x=origin[0];shot.y=origin[1]}
  drag=null;active=false;status();
  send(shot);
 }
 placeBtn.onclick=()=>{
  if(!active||!state.free)return;
  if(placing){origin=state.balls[0].slice();finishPlacement();return}
  placing=true;status();draw();
 };
 fire.onclick=shoot;
 slider.oninput=()=>{setPower(+slider.value);draw()};
 canvas.onkeydown=e=>{
  if(!active)return;
  if(e.code==='Space'||e.key==='Enter'){
   e.preventDefault();if(!e.repeat)shoot();return;
  }
  const sign=e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')angle=wrap(angle+sign*(e.shiftKey?.0018:.007));
  else if(e.key==='ArrowDown'||e.key==='ArrowUp')setPower(power+sign*(e.shiftKey?1:3));
  else return;
  e.preventDefault();draw();
 };
 function adjust(e){
  if(!active||drag?.id!==e.pointerId)return;
  const [x,y]=table.coords(e);
  if(drag.move){
   const a=clamp(x,R,W-R),b=clamp(y,R,H-R);
   invalid=!legalSpot(state.balls,a,b);
   if(!invalid)origin=[a,b];
   hint.textContent=invalid?'请选择空位':'松开摆球';
  }else{
   const dx=x-origin[0],dy=y-origin[1],d=Math.hypot(dx,dy);
   if(d<6)return;
   angle=drag.pull?Math.atan2(-dy,-dx):Math.atan2(dy,dx);
   if(drag.pull)setPower(d*.54);
  }
  draw();
 }
 canvas.onpointerdown=e=>{
  if(!active||drag||e.button!==0)return;
  e.preventDefault();
  canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  const [x,y]=table.coords(e),near=Math.hypot(x-origin[0],y-origin[1])<R*1.35;
  drag={id:e.pointerId,move:placing,pull:!placing&&near};
  if(!drag.pull)adjust(e);
 };
 canvas.onpointermove=adjust;
 canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  adjust(e);drag=null;
  if(placing&&!invalid)finishPlacement();
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;invalid=false;status();draw();
 };
 canvas.oncontextmenu=e=>e.preventDefault();
 function cancel(){
  if(!animation)return;
  cancelAnimationFrame(animation.id);
  animation.resolve();animation=null;drawn=null;
 }
 function replay(action){
  const frames=[];
  simulate(state,action,frames);
  return new Promise(resolve=>{
   const start=performance.now(),windup=120;
   let sounds=0,hit=false;
   function step(now){
    const t=Math.max(0,now-start),index=Math.floor((t-windup)*.06);
    if(index>=frames.length){drawn=null;animation=null;resolve();return}
    drawn=frames[Math.max(index,0)];
    if(index<0){
     table.draw(state,drawn,{aim:true,...action,impact:1+action.power*.7*(1-t/windup)**2});
    }else{
     if(!hit){sound('hit');hit=true}
     while(sounds<frames.sounds.length&&frames.sounds[sounds][0]<=index){
      sound(frames.sounds[sounds++][1]);
     }
     table.draw(state,drawn);
    }
    animation.id=requestAnimationFrame(step);
   }
   animation={id:requestAnimationFrame(step),resolve};
   status();
  });
 }
 let serial=0;
 async function update(next,opts,action){
  const n=++serial;
  cancel();active=false;drag=null;invalid=false;placing=false;
  const changed=state?.stroke!==next.stroke||state?.turn!==next.turn;
  if(action&&state&&next.stroke===state.stroke+1){
   spin.show(action);
   await replay(action);
   if(destroyed||n!==serial)return;
  }
  state=next;
  active=opts.active&&state.winner===null;
  if(changed||!origin){
   origin=state.balls[0]?.slice()||null;
   angle=origin?lineUp(state,origin):0;
   spin.show();
   setPower(state.stroke?52:94);
  }
  placing=active&&state.free;
  status();draw();
 }
 mq.addEventListener('change',size);size();
 return {update,destroy(){
  destroyed=true;serial++;cancel();spin.destroy();mq.removeEventListener('change',size);app.remove();
 }};
}
