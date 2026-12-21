import {initial,play,computer,legalMoves,glyphs} from './chess-engine.mjs';
export {initial,play,computer};

export const rules=[
 '红方先行。点选棋子，再点绿色落子位或带红圈的对方棋子。也可以直接拖动。棋谱旁可翻转棋盘。',
 '双人对局可申请悔棋。对方同意后退回到你上次落子前，若对方已经回棋，会一并撤回。继续走棋会取消申请。',
 '车走直线，炮走直线且吃子时必须隔一个棋子。马走日字，贴在马前进方向的棋子会蹩腿。',
 '相或象斜走两格，不可塞象眼、不可过河。仕或士斜走一格，将帅直走一格，都不能出九宫。',
 '兵卒每次向前一步，过河后也能横走一步。将帅不可照面，被将军必须应将。',
 '将死或困毙对方获胜。休闲局中，三次重复局面判和，单方连续长将判负。双方仅剩将帅及士象，或连续 60 回合无人吃子，判和。'
];

const W=900,H=1000,STEP=96,X=66,Y=68;
const red=c=>c===c.toUpperCase();
const center=i=>[X+i%9*STEP,Y+Math.floor(i/9)*STEP];
const face='"Songti SC","STSong","Source Han Serif SC","SimSun","Noto Serif CJK SC",SC,serif';
function stops(gradient,colors){
 colors.forEach(([at,color])=>gradient.addColorStop(at,color));
 return gradient;
}
function rect(c,x,y,w,h,r,fill,border,line=1){
 c.beginPath();c.roundRect(x,y,w,h,r);
 if(fill){c.fillStyle=fill;c.fill()}
 if(border){c.strokeStyle=border;c.lineWidth=line;c.stroke()}
}
function orb(c,x,y,r,fill,border,line=1){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);
 if(fill){c.fillStyle=fill;c.fill()}
 if(border){c.strokeStyle=border;c.lineWidth=line;c.stroke()}
}
function drawBoard(c){
 // All timber lines are deterministic so a resize never changes the grain.
 let seed=812;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 c.clearRect(0,0,W,H);
 const frame=stops(c.createLinearGradient(0,0,W,H),[
  [0,'#dfa05d'],[.05,'#69371e'],[.31,'#412011'],[.6,'#a46035'],[1,'#37170e']]);
 rect(c,1,1,W-2,H-2,27,frame,'#9b6136',2);
 rect(c,6,6,W-12,H-12,22,null,'#f8cb89',1.8);
 rect(c,10,10,W-20,H-20,19,'#432110','#36190c',2);
 const timber=stops(c.createLinearGradient(0,0,W,H),[
  [0,'#e1a563'],[.26,'#f5c780'],[.54,'#f3c27b'],[.8,'#eeb671'],[1,'#d58f46']]);
 rect(c,15,15,W-30,H-30,14,timber,'#f3bc75',1.8);
 c.save();c.clip();
 const glow=c.createRadialGradient(330,350,24,405,460,655);
 glow.addColorStop(0,'#fff6d645');glow.addColorStop(.71,'#fff0c109');glow.addColorStop(1,'#7c340327');
 c.fillStyle=glow;c.fillRect(0,0,W,H);
 for(let i=0;i<1900;i++){
  const y=rand()*1090-45,phase=rand()*3,amp=1+rand()*2;
  c.beginPath();
  for(let x=0;x<=W;x+=10){
   const h=Math.sin(x*.007+y*.027)*7+Math.sin(x*.021+y*.08)*2.5;
   const v=y+h+Math.sin(x*.031+phase)*amp+rand();
   if(x)c.lineTo(x,v);else c.moveTo(x,v);
  }
  c.strokeStyle=rand()<.52?'#6a270817':'#fff0bd31';c.lineWidth=.2+rand()*1.7;c.stroke();
 }
 c.restore();
 const ink='#643411';
 rect(c,X-8,Y-8,STEP*8+16,STEP*9+16,1,null,ink,4);
 c.beginPath();
 const line=(x,y,u,v)=>{c.moveTo(X+x*STEP,Y+y*STEP);c.lineTo(X+u*STEP,Y+v*STEP)};
 for(let y=0;y<10;y++)line(0,y,8,y);
 for(let x=0;x<9;x++){
  if(x===0||x===8)line(x,0,x,9);
  else{line(x,0,x,4);line(x,5,x,9)}
 }
 for(const y of [0,7]){line(3,y,5,y+2);line(5,y,3,y+2)}
 for(const y of [2,3,6,7]){
  for(const x of (y===2||y===7?[1,7]:[0,2,4,6,8])){
   for(const a of [-1,1])for(const b of [-1,1]){
    if(x+a<0||x+a>8)continue;
    const u=X+x*STEP+7*a,v=Y+y*STEP+7*b;
    c.moveTo(u+14*a,v);c.lineTo(u,v);c.lineTo(u,v+14*b);
   }
  }
 }
 c.strokeStyle=ink;c.lineWidth=2.5;c.lineCap='square';c.stroke();
 c.fillStyle='#653515';c.textAlign='center';c.textBaseline='middle';
 c.font='700 51px '+face;
 for(const [x,text] of [[1,'楚'],[2.15,'河'],[5.85,'汉'],[7,'界']])c.fillText(text,X+x*STEP,H/2+3);
}
function stone(c,piece){
 const ink=red(piece)?'#ad2419':'#1c2430';
 orb(c,0,4,42,'#58301a');
 orb(c,0,2,42,stops(c.createLinearGradient(-40,0,40,0),
  [[0,'#743e21'],[.19,'#c2864c'],[.65,'#955326'],[1,'#502511']]));
 orb(c,0,-1.5,41.5,stops(c.createLinearGradient(-20,-40,15,44),
  [[0,'#fff8d2'],[.45,'#fbdf9d'],[.88,'#e3ac60'],[1,'#bb7734']]),'#9f632d',1.25);
 orb(c,0,-2,38.5,null,'#fff4c4',1.8);
 orb(c,0,-1.7,35.9,null,ink,2.1);
 orb(c,0,-1,32.4,stops(c.createLinearGradient(-24,-30,18,28),
  [[0,'#e6ae65'],[.22,'#ffdea1'],[1,'#ffedbc']]),ink,1.3);
 c.textAlign='center';c.textBaseline='middle';c.font='800 49px '+face;
 c.fillStyle='#ffffe5';c.fillText(glyphs[piece],0,2.5,52);
 c.fillStyle=ink;c.fillText(glyphs[piece],0,1,52);
}

function drawMark(c,x,y,color){
 c.save();c.translate(x,y);
 c.strokeStyle=color;c.lineWidth=5;c.lineCap='round';
 for(let i=0;i<4;i++){
  c.beginPath();c.arc(0,0,44,.39,1.18);c.stroke();c.rotate(Math.PI/2);
 }
 c.restore();
}
const flipIcon='<svg viewBox="0 0 24 24" width="18" height="18" stroke-width="1.8" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10a8 8 0 0 1 14.5-2L20 10m0-5v5h-5M20 14A8 8 0 0 1 5.5 16L4 14m0 5v-5h5"/></svg>';
const bookIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/></svg>';

export function mount(root,send){
 root.innerHTML=`<div class="xq-wrap"><div class="xq-layout">
  <div class="xq-field">
   <canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas>
   <div class="xq-cells" role="group" aria-label="中国象棋棋盘"></div>
  </div>
  <div class="xq-rail"><div class="xq-stack"><div class="xq-panel">
   <div class="xq-caption"><strong>${bookIcon} 棋谱</strong><span class="xq-length"></span></div>
   <div class="xq-log" tabindex="0" role="region" aria-label="对局棋谱"></div>
   <p class="xq-note" role="status"></p>
   <div class="xq-tools">
    <button class="xq-toggle" type="button" aria-expanded="false">${bookIcon} <span>棋谱</span></button>
    <button class="xq-flip" type="button">${flipIcon} 翻转棋盘</button>
   </div>
  </div></div></div>
 </div></div>`;
 const pick=selector=>root.querySelector(selector);
 const field=pick('.xq-field'),cells=pick('.xq-cells'),note=pick('.xq-note');
 const panel=pick('.xq-panel'),log=pick('.xq-log'),toggle=pick('.xq-toggle'),flip=pick('.xq-flip');
 const [wood,c]=Array.from(field.querySelectorAll('canvas'),canvas=>{
  const ratio=1.5;
  canvas.width=W*ratio;canvas.height=H*ratio;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  return ctx;
 });
 const sprites={};
 let state=null,opts=null,selection=null,available=[],drag=null,hover=-1;
 let rotated=false,focusAt=85,locked=false,disposed=false,cancelMotion=null;
 const orient=i=>rotated?89-i:i;
 const pos=i=>center(orient(i));
 const own=i=>i>=0&&state.board[i]!=='.'&&red(state.board[i])===(state.turn===0);
 const able=()=>!disposed&&state&&opts.active&&!locked&&state.winner==null;
 function prepare(){
  drawBoard(wood);
  for(const p of Object.keys(glyphs)){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=165;
   const context=canvas.getContext('2d');context.scale(1.5,1.5);context.translate(55,55);
   context.shadowColor='#49241075';context.shadowOffsetY=6;context.shadowBlur=6;
   orb(context,0,2,41,'#72431a');context.shadowColor='transparent';
   stone(context,p);sprites[p]=canvas;
  }
 }
 function paintPiece(p,x,y,lift=0){
  if(lift){c.save();c.shadowColor='#40190066';c.shadowBlur=6*lift;c.shadowOffsetY=12*lift}
  const r=55+lift*3;
  c.drawImage(sprites[p],x-r,y-r-lift*7,r*2,r*2);
  if(lift)c.restore();
 }
 function draw(flight=null){
  if(!state||disposed)return;
  c.clearRect(0,0,W,H);
  if(state.last&&!flight){
   const [x,y]=pos(state.last.from);
   orb(c,x,y,23,'#78361f45','#7f3015',3);
   orb(c,x,y,7,'#863717');
  }
  if(selection!==null){
   const [x,y]=pos(selection);
   orb(c,x,y,47,'#00665b','#fff5d5',2);
  }
  for(let i=0;i<90;i++){
   const p=state.board[i];
   if(p==='.'||flight?.to===i||drag?.moving&&i===selection)continue;
   const [x,y]=pos(i);
   paintPiece(p,x,y,selection===i?1:0);
   if(state.check&&p===(state.turn?'k':'K'))drawMark(c,x,y,'#df210c');
   else if(!flight&&state.last?.to===i&&selection!==i)drawMark(c,x,y,'#006659');
  }
  for(const i of available){
   const [x,y]=pos(i);
   if(state.board[i]!=='.')drawMark(c,x,y,'#c12215');
   else orb(c,x,y,13,'#00675f','#fffad8',3);
   if(hover===i)orb(c,x,y,45,null,'#fff9d8',5);
  }
  if(drag?.moving)paintPiece(state.board[selection],drag.x,drag.y,1);
  if(flight){
   const [x,y]=pos(flight.from),[u,v]=pos(flight.to),t=flight.t,rate=t*(2-t);
   if(flight.captured!=='.'&&t<.84)paintPiece(flight.captured,u,v);
   paintPiece(state.board[flight.to],x+(u-x)*rate,y+(v-y)*rate,Math.sin(Math.PI*t));
  }
 }

 const keys=Array.from({length:90},(_,i)=>{
  const button=document.createElement('button'),[x,y]=center(i);
  button.type='button';button.tabIndex=-1;button.dataset.at=i;
  button.style.left=(x-STEP/2)*100/W+'%';button.style.top=(y-STEP/2)*100/H+'%';
  cells.appendChild(button);return button;
 });
 function focus(i){
  keys[focusAt].tabIndex=-1;focusAt=i;keys[i].tabIndex=0;
 }
 function updateKeys(){
  keys.forEach((button,j)=>{
   const at=orient(j),p=state.board[at];
   const point=(fileName(at))+'，'+(p==='.'?'空位':(red(p)?'红':'黑')+glyphs[p]);
   const valid=able()&&(own(at)||available.includes(at));
   button.setAttribute('aria-label',point+(available.includes(at)?'，可落子':''));
   button.setAttribute('aria-pressed',String(at===selection));
   button.setAttribute('aria-disabled',String(!valid));
  });
  const won=state.winner;
  note.classList.toggle('xq-alert',!!state.check&&won==null);
  note.textContent=won!=null?state.message:
   selection!==null?available.length?'绿点可走，红圈可吃':'此子暂时无法移动':
   state.check?'将军，请应将':able()?'点选棋子或拖动落子':'等待对方行棋';
 }
 function fileName(i){return '第'+(Math.floor(i/9)+1)+'行，第'+(i%9+1)+'列'}
 function refreshLog(){
  if(!state)return;
  const rows=new Map();
  state.history.forEach((text,i)=>{
   const ply=state.ply-state.history.length+i;
   const n=Math.floor(ply/2)+1;
   if(!rows.has(n))rows.set(n,['','']);
   rows.get(n)[ply%2]=text;
  });
  pick('.xq-length').textContent=state.ply+' 手';
  log.replaceChildren();
  if(!rows.size){
   const empty=document.createElement('div');empty.className='xq-empty';
   empty.innerHTML='<i>棋</i><span>走子后自动记谱</span>';
   log.appendChild(empty);
  }
  for(const [n,pair] of rows){
   const row=document.createElement('div');row.className='xq-row';
   for(const text of [n,...pair]){
    const cell=document.createElement('span');cell.textContent=text;row.appendChild(cell);
   }
   log.appendChild(row);
  }
  log.scrollTop=log.scrollHeight;
 }
 function clear(){
  selection=null;available=[];drag=null;hover=-1;
 }
 function select(at){
  clear();
  if(own(at)){
   selection=at;
   available=legalMoves(state,at).map(move=>move.to);
  }
  updateKeys();draw();
 }
 function choose(at){
  if(!able())return;
  if(available.includes(at)){
   const action={from:selection,to:at};
   locked=true;clear();draw();updateKeys();
   send(action);
  }else if(selection===at)select(-1);
  else if(own(at))select(at);
  else if(selection!==null)note.textContent='请选择标记位置';
 }
 function point(e){
  const box=field.getBoundingClientRect();
  const x=(e.clientX-box.left)*W/box.width,y=(e.clientY-box.top)*H/box.height;
  const u=Math.round((x-X)/STEP),v=Math.round((y-Y)/STEP);
  return {x,y,at:u>=0&&u<9&&v>=0&&v<10?orient(v*9+u):-1};
 }
 cells.onpointerdown=e=>{
  if(!able()||drag||e.button!==0)return;
  const {x,y,at}=point(e);
  if(at<0)return;
  e.preventDefault();
  focus(orient(at));
  const self=own(at),toggle=self&&selection===at;
  if(self&&!toggle)select(at);
  cells.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x,y,at,self,toggle,moving:false};
 };
 cells.onpointermove=e=>{
  if(!able())return;
  const {x,y,at}=point(e);
  if(drag&&drag.id===e.pointerId&&drag.self){
   if(Math.hypot(x-drag.x,y-drag.y)>11)drag.moving=true;
   if(drag.moving){drag.x=x;drag.y=y;hover=at;draw()}
  }else if(hover!==at&&available.length){hover=at;draw()}
 };
 cells.onpointerup=e=>{
  if(!able()||!drag||drag.id!==e.pointerId)return;
  const d=drag,{at}=point(e);
  drag=null;hover=-1;
  if(d.self&&at===d.at&&!d.toggle||at<0||d.moving&&!available.includes(at))draw();
  else if(at===d.at||d.self)choose(at);
 };
 cells.onlostpointercapture=cells.onpointercancel=e=>{
  if(drag?.id===e.pointerId){drag=null;hover=-1;draw()}
 };
 cells.onclick=e=>{
  if(e.detail===0&&e.target.dataset.at!=null)choose(orient(+e.target.dataset.at));
 };
 cells.onkeydown=e=>{
  if(e.key==='Escape'){select(-1);return}
  const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!move)return;
  e.preventDefault();
  const x=focusAt%9+move[0],y=Math.floor(focusAt/9)+move[1];
  if(x>=0&&x<9&&y>=0&&y<10){focus(y*9+x);keys[focusAt].focus({preventScroll:true})}
 };
 flip.onclick=()=>{
  if(!state||cancelMotion||drag)return;
  rotated=!rotated;
  focus(89-focusAt);updateKeys();draw();
 };
 toggle.onclick=()=>{
  const open=panel.classList.toggle('xq-expanded');
  toggle.setAttribute('aria-expanded',String(open));
  toggle.querySelector('span').textContent=open?'收起棋谱':'棋谱';
  if(open)log.scrollTop=log.scrollHeight;
 };
 prepare();
 document.fonts?.ready.then(()=>{if(!disposed&&!cancelMotion){prepare();draw()}});
 function update(next,options,action){
  if(disposed)return;
  const previous=state;
  cancelMotion?.();
  if(!previous)rotated=options.mode==='online'&&options.side===1;
  if(!previous)focus(options.side===1?orient(4):85);
  clear();state=next;opts=options;locked=false;
  refreshLog();
  if(!action||!previous||!state.last||previous.ply+1!==state.ply||
    matchMedia('(prefers-reduced-motion: reduce)').matches){
   updateKeys();draw();return;
  }
  locked=true;flip.disabled=true;
  const {from,to}=state.last,captured=previous.board[to];
  const startTime=performance.now();
  return new Promise(resolve=>{
   let raf;
   function stop(){
    cancelAnimationFrame(raf);
    cancelMotion=null;locked=false;flip.disabled=false;
    resolve();
   }
   cancelMotion=stop;
   function frame(now){
    const t=Math.max(0,(now-startTime)/220);
    if(t>=1){stop();updateKeys();draw();return}
    draw({from,to,captured,t});
    raf=requestAnimationFrame(frame);
   }
   raf=requestAnimationFrame(frame);
  });
 }
 function destroy(){disposed=true;cancelMotion?.();root.replaceChildren()}
 function setBusy(value){
  locked=value;
  if(!value&&state&&!cancelMotion){updateKeys();draw()}
 }
 return {update,destroy,setBusy};
}
