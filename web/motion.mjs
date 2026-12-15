import {validGame,scoreRuleForEdit} from './engine.mjs';
import {highlightAdvancement} from './board.mjs';

const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease='cubic-bezier(.16,.84,.24,1)';

export function previewGames(raw,record){
 const rule=scoreRuleForEdit(record,raw),wins=[0,0];
 let open=true;
 const sides=raw.map(pair=>{
  const [a,b]=pair.map(Number);
  if(!open||pair.some(x=>x==='')||!Number.isInteger(a)||!Number.isInteger(b)||Math.min(a,b)<0||!validGame(a,b,rule)){
   open=false;return null;
  }
  const i=a>b?0:1;
  if(++wins[i]===2)open=false;
  return i;
 });
 return {wins,sides};
}

export function mountScoreboard(dialog,record){
 const rows=[...dialog.querySelectorAll('.score-grid')],total=dialog.querySelector('.score-vs>span');
 if(!rows.length)return;
 const pairs=rows.map(row=>[...row.querySelectorAll('input')]);
 function update(){
  const raw=pairs.map(pair=>pair.map(el=>el.value));
  const {wins,sides}=previewGames(raw,record);
  pairs.forEach((pair,i)=>pair.forEach((el,j)=>el.classList.toggle('game-winner',sides[i]===j)));
  if(!total)return;
  const text=raw.some(pair=>pair.some(Boolean))?wins.join(' : '):'VS';
  if(text===total.textContent)return;
  total.textContent=text;
  total.setAttribute('aria-live','polite');
  if(!reduced())total.animate([{transform:'scale(.78)'},{transform:'scale(1.16)',offset:.5},{transform:'scale(1)'}],{duration:320,easing:ease});
 }
 update();
 for(const input of pairs.flat())input.addEventListener('input',update);
}

let previous='';
export function enterPage(main,view,season,scope){
 const key=[view,season,scope].join('/');
 const changed=previous!==key;
 const sameView=previous.split('/')[0]===view;
 previous=key;
 if(!changed||view==='lobby')return;
 if(!sameView)window.scrollTo(0,0);
 if(reduced())return;
 // Only animate on navigation. Background sync and search must stay still.
 const blocks=main.querySelectorAll(':scope > :not(.cloud-notice),.profile-information>section,.profile-photo-column,.player-card,.stat');
 for(const [index,el] of [...blocks].slice(0,24).entries()){
  el.animate([{opacity:.32,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:390,delay:Math.min(210,index*34),easing:ease,fill:'backwards'});
 }
 for(const [index,el] of [...main.querySelectorAll('tbody tr,.challenge-card')].slice(0,16).entries())
  el.animate([{opacity:.25,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],{duration:360,delay:Math.min(index*36,300),fill:'backwards',easing:ease});
 for(const el of main.querySelectorAll('.schedule-progress i,.profile-statistics strong,.stat-value,.challenge-stats b')){
  const bar=el.tagName==='I';
  el.animate([{opacity:0,transform:bar?'scaleX(0)':'translateY(9px)'},{opacity:1,transform:'none'}],{duration:620,delay:170,fill:'backwards',easing:ease});
 }
}

export function announceResult({matchId,winner,title,earned,final},toast,icon){
 if(matchId)highlightAdvancement(matchId);
 if(!winner)return;
 toast(title+' · '+winner+(earned?' +1 分':'')+' · 已同步');
 const el=document.querySelector('#toast');
 el.classList.add('result-toast');
 const mark=document.createElement('span'),copy=document.createElement('span'),label=document.createElement('small');
 mark.innerHTML=icon(final?'trophy':'check');
 label.textContent=title+' · 赛果已同步';
 copy.textContent=winner;
 copy.prepend(label);
 el.replaceChildren(mark,copy);
 if(earned){
  const point=document.createElement('b');point.textContent='+1 分';el.append(point);
 }
 if(reduced())return;
 el.animate([{opacity:0,transform:'translate(-50%,25px) scale(.93)'},{opacity:1,transform:'translate(-50%,0) scale(1)'}],{duration:390,easing:ease});
 el.querySelector('b')?.animate([{opacity:0,transform:'scale(.55)'},{opacity:1,transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:390,delay:160,fill:'backwards'});
 if(!final)return;
 for(let i=0;i<24;i++){
  const chip=document.createElement('i');
  chip.style.background=['#cbff32','#52c9ff','#ebc666','#4a73fc'][i%4];
  el.append(chip);
  const x=(i%2?-1:1)*(55+Math.random()*180),h=72+Math.random()*120;
  const burst=chip.animate([{opacity:0,transform:'translate(0,0)'},{opacity:1,offset:.12},
    {transform:'translate('+x*.7+'px,-'+h+'px) rotate(200deg)',offset:.54},
    {opacity:0,transform:'translate('+x+'px,35px) rotate(540deg)'}],{duration:800+Math.random()*520,fill:'both',easing:'ease-out'});
  burst.onfinish=()=>chip.remove();
 }
}
