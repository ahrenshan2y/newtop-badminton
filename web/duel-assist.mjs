import {clamp,sign,timing} from './duel-model.mjs';
import {opportunity,shuttleAt} from './duel-movement.mjs';

export const smashClosed=(f,ms)=>f.fall-f.rise<12||ms>f.fall;
const arrows=[['↖','↑','↗'],['←','','→'],['↙','↓','↘']];

// The cue and the player's release share the same contact test, including
// the small early-release buffer. Never use a landing marker or move a player.
export function receiveCue(p,f,ms,viewer,heldKind=null){
 if(!f||ms>Math.max(f.close,f.fall))return null;
 const ready={
  clear:opportunity(p,f,'clear',ms,true).ready,
  drop:opportunity(p,f,'drop',ms,true).ready,
  smash:opportunity(p,f,'smash',ms,true).ready
 };
 const hit=heldKind?ready[heldKind]:Object.values(ready).some(Boolean);
 const result={ready,hit,dx:0,dy:0};
 if(hit){
  result.label=heldKind?'松开出拍':ready.clear||ready.drop?'可击球':'可扣杀';
  return result;
 }
 const low=heldKind==='smash'&&smashClosed(f,ms);
 const [a,b]=timing(f,low?'clear':heldKind);
 if(b-a<12||ms>b)return null;
 // Direct footwork toward the middle of the playable arc. Close to the
 // end, follow the remaining contact range instead of a spot already passed.
 const q=shuttleAt(f,clamp(Math.max(ms+78,(a+b)/2),a,b));
 const x=(q.x-p.x)*sign(viewer)/127;
 const y=(Math.abs(q.z)+28-p.z)*(p.side===viewer?1:-1)/146;
 if(Math.hypot(x,y)>.78){
  result.dx=Math.abs(x)>.45?Math.sign(x):0;
  result.dy=Math.abs(y)>.45?Math.sign(y):0;
  result.arrow=arrows[result.dy+1][result.dx+1];
  result.label=result.arrow+' 移动';
 }else result.label=heldKind?'等球':'准备';
 if(low&&!result.arrow)result.label='换高远或吊球';
 return result;
}

export function pointBreak(old,m){
 if(m.phase!=='serve'||m.last?.kind!=='miss'||old?.phase!=='rally')return null;
 const newRound=m.round>old.round;
 return {
  duration:newRound?5000:1500,
  next:newRound?'第 '+m.round+' 局':'下一球',
  title:m.names[m.turn]+(newRound?' 拿下第 '+old.round+' 局':' 得分')
 };
}
export function breakNotice(next,remaining,server){
 const seconds=Math.ceil(remaining/500)/2+' 秒';
 return {seconds,tip:next+' · '+seconds+'后由'+server+'发球'};
}
