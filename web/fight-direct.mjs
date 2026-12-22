import {initial,step,fighterIndex} from './fight-engine.mjs';
import {QR,read} from './fight-qr.mjs';

// No signaling service, STUN or relay. Both descriptions travel via QR.
export function pair(host){
 const pc=new RTCPeerConnection({iceServers:[]});
 let channel,closed=false;
 let opened,failed;
 const ready=new Promise((ok,no)=>{opened=ok;failed=no});
 ready.catch(()=>{});
 function attach(dc){
  if(channel){dc.close();return}
  channel=dc;
  dc.onopen=()=>opened(dc);
  dc.onclose=()=>failed(Error('连接已关闭，请重新配对'));
 }
 if(host)attach(pc.createDataChannel('newtop-fight-1'));
 else pc.ondatachannel=e=>attach(e.channel);
 pc.onconnectionstatechange=()=>{
  if(pc.connectionState==='failed'){failed(Error('直连失败，请检查热点是否允许设备互访'));channel?.close()}
 };
 async function generate(){
  await pc.setLocalDescription(host?await pc.createOffer():await pc.createAnswer());
  if(pc.iceGatheringState!=='complete')await new Promise(ok=>{
   const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);ok()};
   const check=()=>{if(pc.iceGatheringState==='complete')done()};
   const timer=setTimeout(done,4000);
   pc.addEventListener('icegatheringstatechange',check);
  });
  const sdp=pc.localDescription?.sdp;
  if(closed||!sdp?.includes('a=candidate:'))throw Error('没有可用的本地连接，请连接 Wi-Fi 或热点后重试');
  return sdp;
 }
 return {ready,generate,accept:sdp=>pc.setRemoteDescription({type:host?'answer':'offer',sdp}),
  close(){closed=true;channel?.close();pc.close()}};
}
async function convert(bytes,stream){
 const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader();
 const result=[];
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(result.length+value.length>16384)throw Error('配对信息过长');
   result.push(...value);
  }
  return new Uint8Array(result);
 }finally{reader.cancel().catch(()=>{})}
}
export async function encode(data){
 let bytes=new TextEncoder().encode(JSON.stringify(data));
 const gzip=typeof CompressionStream!=='undefined';
 if(gzip)bytes=await convert(bytes,new CompressionStream('gzip'));
 return (gzip?'NT1Z':'NT1U')+btoa(String.fromCharCode(...bytes));
}
export async function decode(text,host){
 if(!/^NT1[ZU]/.test(text)||text.length>5000)throw Error('请扫描游戏内的配对码');
 let bytes=Uint8Array.from(atob(text.slice(4)),x=>x.charCodeAt(0));
 if(text[3]==='Z')bytes=await convert(bytes,new DecompressionStream('gzip'));
 const data=JSON.parse(new TextDecoder().decode(bytes));
 if(!data||typeof data.sdp!=='string'||data.offer!==!host||!/^m=application /m.test(data.sdp)||
    /^m=(?!application )/m.test(data.sdp)||!data.sdp.includes('a=candidate:'))throw Error('请检查两台手机的配对顺序');
 if(!host&&(!Array.isArray(data.ids)||data.ids.length!==2||data.ids.some(id=>fighterIndex(id)<0)||
    data.ids[0]===data.ids[1]||!['roof','forest','beach'].includes(data.arena)))throw Error('场地或选手无效');
 return data;
}
export function drawCode(canvas,text){
 const qr=new QR(-1,1);
 qr.addData(text);qr.make();
 const size=qr.getModuleCount(),unit=6;
 canvas.height=canvas.width=(size+8)*unit;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
 for(let i=0;i<size;i++)for(let j=0;j<size;j++)if(qr.isDark(i,j))ctx.fillRect((j+4)*unit,(i+4)*unit,unit,unit);
}
export function detect(frame){
 const scale=Math.min(1,1000/Math.max(frame.videoWidth||frame.width,frame.videoHeight||frame.height));
 const c=document.createElement('canvas');
 c.width=Math.floor((frame.videoWidth||frame.width)*scale);c.height=Math.floor((frame.videoHeight||frame.height)*scale);
 if(!c.width||!c.height)return;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(frame,0,0,c.width,c.height);
 return read(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:'dontInvert'})?.data;
}

// Host is the single simulation clock. Both clients use the same local
// prediction, correction and one-shot input handling as internet matches.
export function match(ids,arena){
 let state,again,at,inputs,taps,expires,seq,rev=0;
 const chat=[];
 function reset(now){
  state=initial(ids.map(fighterIndex));again=[false,false];at=now;
  inputs=[0,0];taps=[0,0];expires=[0,0];seq=[-1,-1];
 }
 return (side,op,p={},now=performance.now())=>{
  if(!state)reset(now);
  at=Math.max(at,now-250);
  if(op==='chat'&&typeof p.text==='string'&&typeof p.id==='string'&&!chat.some(m=>m.id===p.id)){
   chat.push({id:p.id.slice(0,64),text:p.text.slice(0,100),ts:Date.now(),side});
   if(chat.length>20)chat.shift();
  }
  while(state.phase!=='over'&&now-at>=1000/60){
   const keys=inputs.map((held,i)=>{
    if(at>=expires[i])held=inputs[i]=taps[i]=0;
    state.players[i].keys&=~taps[i];
    return held|taps[i];
   });
   taps.fill(0);step(state,keys);at+=1000/60;
  }
  if(op==='sync'&&Number.isSafeInteger(p.seq)&&p.seq>seq[side]&&state.phase!=='over'){
   const mask=p.mask&515;
   taps[side]|=(p.taps&20479)|(mask&~inputs[side]);inputs[side]=mask;
   expires[side]=now+500;seq[side]=p.seq;
  }
  if(op==='resign'&&state.phase!=='over'){
   state.phase='over';state.winner=state.roundWinner=1-side;state.wins[1-side]=2;
   state.cutin=null;state.hitstop=0;state.shots=[];
  }
  if(op==='again'&&state.phase==='over'){
   again[side]=true;if(again[1-side])reset(now);
  }
  return structuredClone({state,side,inputs,taps,arena,again,chat,playerIds:ids,kind:'fight',rev:++rev,
   phase:state.phase==='over'?'over':'playing'});
 };
}
export function transport(pc,dc,side,ids,arena,names,disconnected){
 const pending=new Map(),run=side?null:match(ids,arena);
 let next=0,live=true;
 const send=data=>dc.send(JSON.stringify(data));
 function stop(){
  if(!live)return;
  live=false;
  for(const entry of pending.values())entry.fail();
  pc.close();
 }
 dc.onclose=()=>{if(live){stop();disconnected()}};
 dc.onmessage=event=>{
  if(!live||typeof event.data!=='string'||event.data.length>65536)return;
  try{
   const {id,op,extra,data}=JSON.parse(event.data);
   if(!Number.isSafeInteger(id))return;
   if(!side){
    if(['sync','resign','again','chat'].includes(op)&&extra&&typeof extra==='object')
     send({id,data:run(1,op,extra)});
   }else if(data?.kind==='fight'&&data.side===1)pending.get(id)?.ok(data);
  }catch{stop();disconnected()}
 };
 return {stop,async request(op,extra){
  if(!live||dc.readyState!=='open')throw Error('手机已断开');
  if(op==='leave'){stop();return}
  const data=!side?run(0,op,extra):await new Promise((resolve,reject)=>{
   const id=++next;
   const clear=()=>{pending.delete(id);clearTimeout(timer)};
   const fail=()=>{clear();reject(Error('等待对方恢复连接'))};
   const timer=setTimeout(fail,1800);
   pending.set(id,{ok(value){clear();resolve(value)},fail});
   try{send({id,op,extra})}catch{fail()}
  });
  return {...data,names,arena,playerIds:ids};
 }};
}
