import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shortGuide} from './web/pool-table.mjs';
import {contactPoint,shotName} from './web/pool-spin.mjs';
import {initial,guide,R} from './web/pool-engine.mjs';

const html=readFileSync(new URL('./web/games.html',import.meta.url),'utf8');
const ui=readFileSync(new URL('./web/games.mjs',import.meta.url),'utf8');
const symbols=new Set([...html.matchAll(/<symbol id="([^"]+)"/g)].map(m=>m[1]));
const choices=[...ui.matchAll(/button\('([^']+)',icon\('([^']+)'\)\+'([^']+)','choice'\)/g)];
assert.ok(choices.some(([,id,icon,label])=>label==='加入房间'&&ui.includes("querySelector('#"+id+"').onclick")));
for(const [,id,icon] of choices){
 assert.ok(symbols.has(icon),icon+' missing');
 assert.equal(symbols.has(id),false,'button and symbol share an ID: '+id);
}
console.log('PASS 游戏模式按钮与图标编号独立');

const {balls}=initial();
const far=shortGuide(balls,balls[0],0);
assert.ok(guide(balls,balls[0],0).distance>9*R);
assert.equal(far.id,null);assert.equal(far.exit,null);
assert.equal(far.end[0]-balls[0][0],9*R);
const near=Array(16).fill(null);
near[0]=[120,200];near[1]=[220,200];
const hit=shortGuide(near,near[0],0);
assert.equal(hit.id,1);
assert.deepEqual(hit.end,[220-2*R,200]);
assert.deepEqual(hit.exit,[220+4.5*R,200]);
near[3]=[260,200];
assert.equal(shortGuide(near,near[0],0).exit[0],260-2*R);
console.log('PASS 远球不画虚球，近球出射线在短距离或碰撞前截止');

for(let i=0;i<7200;i++){
 const a=i/3600*Math.PI;
 const {spinX:x,spinY:y}=contactPoint(2*Math.cos(a),2*Math.sin(a));
 assert.ok(x*x+y*y<=1&&x*x+y*y>.9995);
}
assert.deepEqual(contactPoint(.015,-.03),{spinX:0,spinY:0});
assert.equal(shotName(contactPoint(0,0)),'中杆');
assert.equal(shotName(contactPoint(.5,.4)),'右高塞');
assert.equal(shotName(contactPoint(-.4,-.66)),'左低塞');
assert.equal(shotName(contactPoint(0,-1)),'低杆');
console.log('PASS 白球击点方向、回中与边缘约束');
console.log('Verified 3 game UI groups.');
