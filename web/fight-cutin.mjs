import {cutinTicks,styles,formTicks,formNames} from './fight-engine.mjs';

// The same simulation frame drives the camera, nameplate and sound on both
// seats. A snapshot received mid-intro goes directly to the right point.
const tones=['#ffe08b','#bdedbd','#ffc38b','#79e5fd','#ff9844','#a0e9ff','#dda4ee','#ffba7a','#ffe996'];
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function introFrame(s,sub=0,still=false){
 if(!s.cutin||s.phase!=='fight')return null;
 const {sides,left}=s.cutin;
 const age=(cutinTicks-left+sub)/cutinTicks;
 const enter=1-Math.pow(1-Math.min(1,age/.27),3);
 const exit=smooth((age-.72)/.28);
 const side=sides[0],both=sides.length===2;
 return {side,both,right:!both&&s.players[side].dir<0,age,
  zoom:still?0:enter*(1-exit),alpha:smooth(age/.115)*(1-smooth((age-.79)/.21))};
}

// The form reveal runs in parallel with combat. An immediate finisher
// takes over the screen without replaying the reveal when its cut ends.
export function formFrame(s,p,sub=0,still=false){
 if(s.phase!=='fight'||s.cutin||!p.form||!p.ultimateReady)return null;
 const age=formTicks-p.form+sub;
 if(age<0||age>=60)return null;
 const alpha=smooth((age+1)/7)*(1-smooth((age-46)/14));
 return {age,still,alpha,slide:still?0:(1-smooth(age/12))*9};
}
function announcement(stage,id,side){
 const plate=document.createElement('div');
 plate.className='ft-awake';
 plate.setAttribute('role','status');
 plate.hidden=true;
 plate.style.setProperty('--ink',tones[id]);
 plate.innerHTML='<i>必杀状态</i><b></b>';
 plate.lastElementChild.textContent=formNames[id];
 stage.querySelector('.ft-p'+side).append(plate);
 return frame=>{
  if(!frame){if(!plate.hidden)plate.hidden=true;return}
  plate.hidden=false;
  plate.style.opacity=frame.alpha.toFixed(3);
  plate.style.transform='translateX('+((side?1:-1)*frame.slide).toFixed(2)+'cqw)';
  plate.style.setProperty('--glint',frame.still?'120%':(frame.age*4-26).toFixed(1)+'%');
 };
}

export function introHUD(stage,g,tone,still){
 const plates=g.styles.map((id,i)=>announcement(stage,id,i));
 const flashes=[null,null];
 const el=document.createElement('div');
 el.className='ft-cut';el.hidden=true;el.setAttribute('role','status');
 const cards=g.styles.map((id,i)=>{
  const card=document.createElement('div');
  card.className='ft-cut-card';
  card.style.setProperty('--ink',tones[id]);
  card.innerHTML='<div class="ft-cut-face"></div><div class="ft-cut-type"><span><i>必杀</i><b></b></span><strong></strong></div>';
  card.querySelector('b').textContent=g.names[i];
  card.querySelector('strong').textContent=styles[id].moves[2].name;
  el.append(card);return card;
 });
 stage.append(el);
 let last='',stamp=-100;
 function update(s,frame,sub=0){
  for(let i=0;i<2;i++){
   const flash=formFrame(s,s.players[i],sub,still);
   if(flash||flashes[i])plates[i](flash);
   flashes[i]=flash;
  }
  if(!frame){
   if(last){last='';el.hidden=true;stage.classList.remove('cutting')}
   return;
  }
  const {side,both,right,age,alpha}=frame;
  const key=side+':'+right+':'+both;
  if(last!==key){
   last=key;
   el.classList.toggle('dual',both);
   el.classList.toggle('mirror',right);
   for(let i=0;i<2;i++)cards[i].hidden=!both&&i!==side;
   el.hidden=false;stage.classList.add('cutting');
   const start=s.tick-cutinTicks+s.cutin.left;
   if(start>stamp+cutinTicks/2){
    stamp=start;
    tone(112,38,.36,.19);
    tone(245,466,.18,.04,.05);
   }
  }
  const slide=still?0:Math.pow(Math.max(0,1-age/.26),3)*22-Math.pow(Math.max(0,(age-.82)/.18),2)*6;
  el.style.setProperty('--offset',slide.toFixed(2)+'cqw');
  el.style.setProperty('--sweep',((still?.7:Math.min(1,age*1.6))*150-45).toFixed(1)+'%');
  el.style.opacity=alpha.toFixed(3);
 }
 return {update,flashes,portraits:cards.map(card=>card.firstElementChild)};
}
