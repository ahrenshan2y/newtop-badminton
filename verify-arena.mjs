import assert from 'node:assert/strict';
import {initialState,validateImport} from './web/engine.mjs';
import {createPlayerLobby} from './web/lobby.mjs';
import {previewGames} from './web/motion.mjs';

const state=validateImport(initialState());
const players=state.players.slice(0,2);
for(const p of players)p.confirmed=true;
const view=createPlayerLobby({escape:String,btn:(n,a)=>'<button data-action="'+a+'">'+n+'</button>',icon:()=>'',state:()=>state,selected:()=>'',ready:()=>true});
const before=JSON.stringify(state);
const home=view.lobby();
assert.equal((home.match(/data-action="lobby-hall">进入赛事大厅/g)||[]).length,state.players.filter(p=>p.confirmed).length);
assert.match(home,/data-action="lobby-bracket">赛程看板/);
assert.match(home,/class="lobby-photo-stage" data-pick-player=/);
assert.doesNotMatch(home,/data-action="lobby-hall"[^>]*data-pick-player/);
assert.equal(JSON.stringify(state),before);
console.log('PASS 赛事大厅、看板与海报档案入口彼此独立');
const cases=[
 [[['7','3'],['7','9'],['12','11']],[2,1],[0,1,0]],
 [[['6','7'],['7','1'],['','']],[0,0],[null,null,null]],
 [[['7',''],['3','7'],['','']],[0,0],[null,null,null]],
 [[['7','1'],['8','6'],['0','7']],[2,0],[0,0,null]],
 [[['5','7'],['11','12'],['','']],[0,2],[1,1,null]],
 [[['6','6'],['',''],['','']],[0,0],[null,null,null]]
];
for(const [raw,wins,sides] of cases)assert.deepEqual(previewGames(raw,null),{wins,sides});
console.log('PASS 录分预览只累计有效局，处理决胜局、封顶、空白与未完成局');
const old={scoreRule:'seven-cap7',sets:[[7,6],[7,4]]};
assert.deepEqual(previewGames([['7','6'],['7','4'],['','']],old).wins,[2,0]);
assert.deepEqual(previewGames([['7','6'],['7','3'],['','']],old).wins,[0,0]);
console.log('PASS 旧局分展示与修改后的新赛制校验一致');
console.log('Verified 3 arena groups.');
