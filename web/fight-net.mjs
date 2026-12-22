import {step} from './fight-engine.mjs';

const frame=1000/60;
export const horizon=36;
// Local input changes have a serial independent of server ticks. A response
// confirms only the prefix sampled by that request, never subsequent touches.
export function fightLink(side){
 let serial=0,history=[],rtt=0,jitter=0,previous=0,results=[];
 function input(mask,taps,at=performance.now()){
  history.push({id:++serial,mask,taps,at});
  if(history.length>80)history.shift();
 }
 function sample(ms){
  if(ms>0){
   jitter=previous?jitter*.75+Math.abs(ms-previous)*.25:0;
   rtt=rtt?rtt*.75+ms*.25:ms;
   previous=ms;
  }
  results.push(ms>0?0:1);
  if(results.length>20)results.shift();
 }
 function restore(snapshot,packet,now=performance.now()){
  const state=structuredClone(snapshot);
  const remote=packet.inputs.slice(),edges=packet.taps.slice();
  const ack=packet.cursor??0;
  history=history.filter(e=>e.id>ack&&now-e.at<600);
  if(state.phase==='over')history=[];
  // Bound catch-up even on background-tab resumes and large RTT spikes.
  const half=packet.latency??rtt/2;
  const lead=Math.min(18,Math.max(0,Math.round((half*.65+rtt*.175)/frame)));
  const start=now-lead*frame;
  let index=0;
  for(let f=0;f<lead&&state.phase!=='over';f++){
   const keys=remote.slice();
   // Keep the first tick of accepted edges distinct from a later press.
   if(f||!edges[side]){
    while(index<history.length&&history[index].at<start+(f+1)*frame){
     const e=history[index++];
     keys[side]=remote[side]=e.mask;
     edges[side]|=e.taps;
     if(e.taps&&index<history.length&&history[index].at<start)break;
    }
   }
   for(let i=0;i<2;i++){
    state.players[i].keys&=~edges[i];
    keys[i]|=edges[i];edges[i]=0;
   }
   step(state,keys);
  }
  for(;index<history.length;index++)edges[side]|=history[index].taps;
  return {state,remote,edges};
 }
 return {input,restore,sample,cursor:()=>serial,clear(){history=[]},
  quality(){
   const failed=results.reduce((a,b)=>a+b,0);
   return {ms:Math.round(rtt),jitter:Math.round(jitter),failed,total:results.length,
    weak:rtt>180||jitter>65||results.slice(-3).includes(1)};
  }};
}
