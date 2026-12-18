import assert from 'node:assert/strict';
import {attachInput,padHTML} from './web/duel-input.mjs';

// Keep timing deterministic without a browser, real timers or a network.
let now=1000,dialog=false,chatting=false,game,checks=0;
globalThis.performance={now:()=>now};
globalThis.window=new EventTarget();
globalThis.document=Object.assign(new EventTarget(),{closest:()=>null,querySelector:()=>dialog});
const button={classList:{add(){},remove(){}},style:{setProperty(){},removeProperty(){}},querySelector:()=>({})};
const controls=Object.assign(new EventTarget(),{querySelector:()=>button,querySelectorAll:()=>[]});
const shots=[];
const input=attachInput(controls,()=>game,(...args)=>shots.push(args),{
 isOpen:()=>chatting,close(){chatting=false},toggle(){chatting=!chatting;input.release()}
});
function key(code,down=true,repeat=false){
 // Num Lock off still delivers the same physical code.
 const nav={1:'End',2:'ArrowDown',3:'PageDown',7:'Home',8:'ArrowUp',9:'PageUp'};
 const value=code.startsWith('Numpad')?nav[code.at(-1)]:code.replace(/^(Digit|Key)/,'');
 document.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code,key:value,repeat}));
}
function tap(code){key(code);now+=80;key(code,false)}
function test(name,check){check();checks++;console.log('PASS '+name)}

for(const [mode,side] of [['solo',0],['online',0],['online',1],['local',0],['local',1]]){
 test(`${mode} ${side} 移动、两排数字键、蓄力选边与屏幕提示一致`,()=>{
  input.release();
  const vs=mode==='local',orange=vs&&side===1,numbers=orange?'789':'123';
  game={mode,side:vs?0:side,online:mode==='online',m:{turn:side,phase:'rally',rev:1}};
  const html=padHTML(vs,side);
  assert.equal([...html.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(m=>m[1]).join(''),numbers);
  assert.ok(html.replace(/<[^>]*>/g,'').includes(orange?'↑←↓→':'WASD'));
  const direction=orange?['ArrowUp','ArrowLeft','ArrowDown','ArrowRight']:['KeyW','KeyA','KeyS','KeyD'];
  for(const [i,[x,y]] of [[0,-1],[-1,0],[0,1],[1,0]].entries()){
   key(direction[i]);assert.deepEqual(input.axis(side,vs),{x,y});
   if(vs)assert.deepEqual(input.axis(1-side,vs),{x:0,y:0});
   now+=100;key(direction[i],false);assert.deepEqual(input.axis(side,vs),{x:0,y:0});
  }
  for(const letter of 'FGHJKL')tap('Key'+letter);
  if(vs)for(const number of orange?'123':'789')tap('Digit'+number);
  assert.equal(shots.length,0);
  for(const row of ['Digit','Numpad'])for(const [i,kind] of ['clear','drop','smash'].entries()){
   const code=row+numbers[i],dx=i-1;
   key(code);key(code,true,true);
   if(dx)tap(direction[dx<0?1:3]);
   now+=dx?700:130;
   assert.equal(shots.length,0);
   key(code,false);
   assert.deepEqual(shots.splice(0),[[kind,side,dx?100:20,dx]]);
  }
 });
}
test('休息倒数中不能蓄力或挥拍，跨过倒数松键不补发，重新按键恢复',()=>{
 input.release();
 game={mode:'solo',side:0,cool:1500,m:{turn:0,phase:'serve',rev:2}};
 tap('Digit2');assert.equal(shots.length,0);
 key('Numpad1');assert.equal(input.current(),null);
 now+=1500;game.cool=0;
 key('Numpad1',true,true);key('Numpad1',false);
 assert.equal(shots.length,0);
 key('Numpad1');now+=130;key('Numpad1',false);
 assert.deepEqual(shots.splice(0),[['clear',0,20,0]]);
});
test('聊天取消蓄力，弹窗和聊天内的按键不会移动或发球',()=>{
 game={mode:'online',online:true,side:0,m:{turn:0,phase:'serve',rev:2}};
 key('Digit1');key('Enter');key('Digit1',false);assert.ok(chatting);
 for(const inDialog of [false,true]){
  dialog=inDialog;
  key('KeyW');assert.deepEqual(input.axis(0,false),{x:0,y:0});key('KeyW',false);
  tap('Digit1');tap('Numpad2');assert.equal(shots.length,0);
  if(chatting)key('Escape');
 }
 dialog=false;tap('Digit2');assert.equal(shots.length,1);
});
console.log('Verified '+checks+' keyboard input groups.');
