import {cutinTicks,styles} from './fight-engine.mjs';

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

export function introHUD(stage,g,tone,still){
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
 function update(s,frame){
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
 return {update,portraits:cards.map(card=>card.firstElementChild)};
}
