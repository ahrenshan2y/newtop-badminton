import assert from 'node:assert/strict';
import {beginWide,leaveWide,toggleWide,watchRotation} from './web/fight-display.mjs';
import {bindStick} from './web/fight-stick.mjs';

// No DOM, device permission, browser timers or real fullscreen changes.
const classes=new Set(),props=new Map();
const body={
 classList:{add:name=>classes.add(name),remove:(...names)=>names.forEach(n=>classes.delete(n)),
  toggle:(n,on)=>on?classes.add(n):classes.delete(n),contains:name=>classes.has(name)},
 style:{setProperty:(name,value)=>props.set(name,value),removeProperty:name=>props.delete(name)}
};
const root={},viewport=Object.assign(new EventTarget(),{width:390,height:844,scale:1});
const orientation=new EventTarget();
globalThis.window=Object.assign(new EventTarget(),{innerWidth:390,innerHeight:844,
 navigator:{maxTouchPoints:5},screen:{orientation},visualViewport:viewport});
globalThis.document=Object.assign(new EventTarget(),{body,documentElement:root});
const dimensions=()=>[props.get('--ft-width'),props.get('--ft-height')];
const resize=(width,height)=>{
 Object.assign(viewport,{width,height});viewport.dispatchEvent(new Event('resize'));
};
const settle=()=>new Promise(resolve=>setImmediate(resolve));

assert.equal(await beginWide(),true);
let releases=0;
const surface=new EventTarget();
const watcher=watchRotation(surface,true,()=>releases++);
const native=(node,type)=>node.dispatchEvent(new Event(type,{cancelable:true}));
function checkTaps(){
 for(const type of ['touchstart','touchend','touchstart','touchend','dblclick','gesturestart']){
  assert.equal(native(surface,type),false,type);
  assert.equal(native(document,type),true,type);
 }
 for(const type of ['pointerdown','pointermove','pointerup','click'])assert.equal(native(surface,type),true,type);
}
assert.ok(classes.has('ft-mobile')&&classes.has('ft-turned'));
assert.deepEqual(dimensions(),['844px','390px']);
const events=new Map(),button={ownerDocument:document,dataset:{side:'1'},style:body.style,
 classList:{add(){},remove(){}},getBoundingClientRect:()=>({left:10,top:40,width:120,height:120}),
 setPointerCapture(){},hasPointerCapture:()=>false};
let keys=0;
bindStick(button,(_,name,listener)=>events.set(name,listener),()=>false,(_,side,mask)=>{
 if(mask)assert.equal(side,1);
 keys=mask||0;
});
function point(type,dx=0,dy=0){
 events.get(type)({pointerId:5,button:0,clientX:70+dx,clientY:100+dy,preventDefault(){}});
}
point('pointerdown',0,46);
checkTaps();
assert.equal(keys,2);
for(const [dx,dy,mask] of [[0,46,2],[0,-46,1],[46,0,4],[-46,0,512],[36,36,6],[-36,-36,513]]){
 point('pointermove',dx,dy);assert.equal(keys,mask);
}
point('pointerup');assert.equal(keys,0);
const before=releases;
document.activeElement={matches:()=>true};
resize(390,300);
assert.deepEqual(dimensions(),['844px','390px']);
assert.equal(releases,before);
document.activeElement=null;
resize(844,390);
assert.ok(classes.has('ft-mobile')&&!classes.has('ft-turned'));
assert.ok(releases>before);
checkTaps();
point('pointerdown',45,0);assert.equal(keys,2);point('pointerup');
resize(390,785);assert.deepEqual(dimensions(),['785px','390px']);
assert.ok(classes.has('ft-turned'));
resize(1440,960);
assert.equal(native(surface,'touchend'),true);
resize(390,785);
watcher.destroy();leaveWide();
classes.add('ft-mobile');
for(const type of ['touchstart','touchend','gesturestart','dblclick'])assert.equal(native(surface,type),true,type);
classes.delete('ft-mobile');
console.log('PASS 手机格斗连点阻止缩放，保留摇杆、多指操作与局外默认手势');
resize(844,390);window.dispatchEvent(new Event('resize'));
assert.equal(props.size,0);assert.equal(classes.size,0);
console.log('PASS 无全屏接口即刻开局，网页横屏和原生方向切换，摇杆逆旋转与聊天键盘');

let entered=0,exited=0,locked=0,unlocked=0;
root.requestFullscreen=async()=>{entered++;document.fullscreenElement=root};
document.exitFullscreen=async()=>{exited++;document.fullscreenElement=null};
orientation.lock=async value=>{assert.equal(value,'landscape');locked++};
orientation.unlock=()=>unlocked++;
await beginWide();await settle();
assert.deepEqual([entered,locked],[1,1]);
await toggleWide();assert.deepEqual([exited,unlocked],[1,1]);
await toggleWide();assert.deepEqual([entered,locked],[2,2]);
leaveWide();assert.deepEqual([exited,unlocked],[2,2]);
document.fullscreenElement=root;
await beginWide();await settle();leaveWide();
assert.equal(exited,2);assert.equal(document.fullscreenElement,root);
document.fullscreenElement=null;
console.log('PASS 全屏按钮退出和恢复，离开对局保留外部全屏');

let finish;
root.requestFullscreen=()=>new Promise(resolve=>{finish=resolve});
assert.equal(await beginWide(),true);
leaveWide();document.fullscreenElement=root;finish();await settle();
assert.equal(document.fullscreenElement,null);assert.equal(exited,3);
root.requestFullscreen=async()=>{throw Error('fullscreen denied')};
orientation.lock=async()=>{throw Error('landscape denied')};
assert.equal(await beginWide(),true);await settle();
resize(375,667);
const fallback=watchRotation(null,false,()=>{});
assert.deepEqual(dimensions(),['667px','375px']);
fallback.destroy();leaveWide();
console.log('PASS 权限被拒仍能对战，已离开时释放迟到的全屏请求');

delete root.requestFullscreen;
delete orientation.lock;
root.webkitRequestFullscreen=()=>{document.webkitFullscreenElement=root};
document.webkitExitFullscreen=()=>{document.webkitFullscreenElement=null};
window.screen.webkitLockOrientation=value=>{locked++;return value==='landscape'};
window.screen.webkitUnlockOrientation=()=>unlocked++;
const count=locked;
await beginWide();await settle();
assert.equal(document.webkitFullscreenElement,root);
assert.equal(locked,count+1);
leaveWide();
assert.equal(document.webkitFullscreenElement,null);assert.equal(locked,unlocked);
console.log('PASS WebKit 全屏与横屏锁定均独立清理');
