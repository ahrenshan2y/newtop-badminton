import assert from 'node:assert/strict';
import {initial,play,computer,mount,rules} from './web/chess.mjs';
import {inCheck,legalMoves} from './web/chess-engine.mjs';
import {phrases,validPhrase} from './web/chess-phrases.mjs';
let tests=0;
function test(name,check){check();tests++;console.log('PASS '+name)}
function position(pieces,turn=0){
 const cells=Array(90).fill('.');
 for(const [sq,c] of Object.entries({3:'k',85:'K',...pieces}))cells[sq]=c;
 const board=cells.join(''),check=inCheck(board,turn);
 return {...initial(),turn,board,check,seen:[turn+(check?'!':'-')+board]};
}
function choices(state,from){return legalMoves(state,from).map(a=>a.to).sort((a,b)=>a-b)}
function count(state,depth){
 const moves=legalMoves(state);
 if(depth===1)return moves.length;
 return moves.reduce((n,a)=>n+count(play(state,a),depth-1),0);
}
function advance(state,pairs){
 for(const [from,to] of pairs)state=play(state,{from,to});
 return state;
}
test('中国象棋开局、合法着法树、序列化和记谱',()=>{
 const s=initial(),before=JSON.stringify(s);
 assert.equal(typeof mount,'function');assert.ok(rules.length);
 assert.equal(s.board.length,90);
 assert.equal(s.turn,0);assert.equal(s.winner,null);
 assert.deepEqual([1,2,3].map(d=>count(s,d)),[44,1920,79666]);
 const t=advance(s,[[64,67],[7,24]]);
 assert.deepEqual(t.history,['炮八平五','马８进７']);
 assert.equal(t.turn,0);assert.equal(t.ply,2);
 assert.deepEqual(JSON.parse(JSON.stringify(t)),t);
 assert.equal(before,JSON.stringify(s));
});
test('不可越界、抢走、送将或移动空位',()=>{
 for(const a of [null,{},[],{from:64,to:'67'},{from:64,to:64},{from:64,to:67.5},
   {from:64,to:90},{from:2,to:18},{from:-1,to:0},{from:40,to:39},{from:81,to:82}]){
  assert.throws(()=>play(initial(),a));
 }
 const pinned=position({3:'.',4:'k',40:'R'});
 assert.equal(pinned.check,false);
 assert.throws(()=>play(pinned,{from:40,to:39}));
 assert.ok(choices(pinned,40).includes(31));
 assert.ok(inCheck(position({3:'.',4:'k'}).board,0));
});
test('将士不出宫、象不过河、塞象眼、蹩马腿',()=>{
 assert.deepEqual(choices(position({}),85),[76,86]);
 assert.deepEqual(choices(position({76:'A'}),76),[66,68,84,86]);
 assert.deepEqual(choices(position({47:'B',55:'N'}),47),[67]);
 assert.deepEqual(choices(position({40:'N',31:'R'}),40),[29,33,47,51,57,59]);
 assert.ok(position({66:'n'}).check);
 assert.equal(position({66:'n',75:'B'}).check,false);
});
test('隔子打炮、兵卒过河、不得后退',()=>{
 const shots=choices(position({64:'C',46:'P',19:'r',10:'c'}),64);
 assert.ok(shots.includes(55)&&shots.includes(19));
 for(const b of [46,37,10])assert.ok(!shots.includes(b));
 assert.equal(position({49:'c',67:'B'}).check,true);
 assert.equal(position({49:'c'}).check,false);
 assert.deepEqual(choices(position({47:'P'}),47),[38]);
 assert.deepEqual(choices(position({38:'P'}),38),[29,37,39]);
 assert.deepEqual(choices(position({37:'p'},1),37),[46]);
 assert.deepEqual(choices(position({46:'p'},1),46),[45,47,55]);
});
test('应将、将死、困毙与终局禁止再走',()=>{
 const forced=position({76:'r',75:'R',48:'P'});
 assert.ok(forced.check);assert.deepEqual(choices(forced,48),[]);
 assert.ok(choices(forced,75).includes(76));
 const mate=position({3:'.',4:'k',12:'R',14:'R',22:'P'});
 const outcome=play(mate,{from:22,to:13});
 assert.ok(outcome.check);assert.equal(outcome.winner,0);assert.match(outcome.message,/将死/);
 assert.equal(computer(outcome),null);assert.deepEqual(legalMoves(outcome),[]);
 assert.throws(()=>play(outcome,{from:4,to:13}));
 const stale=play(position({3:'.',4:'k',11:'R',14:'R',49:'P'}),{from:11,to:12});
 assert.equal(stale.winner,0);assert.equal(stale.check,false);assert.match(stale.message,/困毙/);
 assert.equal(play(mate,computer(mate)).winner,0);
});
test('三次重复判和、单方长将判负、自然限着与无进攻子力',()=>{
 const loop=[[82,63],[1,18],[63,82],[18,1]];
 assert.equal(advance(initial(),[...loop,...loop]).winner,'draw');
 const chase=[[13,12],[3,4],[12,13],[4,3]];
 const t=advance(position({13:'R',49:'P'}),[...chase,...chase]);
 assert.equal(t.winner,1);assert.match(t.message,/长将/);
 assert.equal(play({...initial(),quiet:119},{from:64,to:67}).winner,'draw');
 assert.equal(play(position({84:'A'}),{from:84,to:76}).winner,'draw');
});
test('电脑红黑双方回合着法合法且不篡改原局面',()=>{
 let state=initial();
 for(let i=0;i<5;i++){
  const before=JSON.stringify(state);
  const a=computer(state);
  assert.equal(JSON.stringify(state),before);
  assert.ok(JSON.stringify(a).length<600);
  state=play(state,a);
 }
});
test('快捷语与聊天输入规则一致，常用语只从当前浏览器读取',()=>{
 const stock=phrases({getItem(){throw Error('disabled')}});
 assert.ok(stock.every(validPhrase));
 assert.ok(stock.some(text=>text.includes('等的花都谢了')));
 assert.ok(stock.some(text=>text.includes('太烂了')));
 for(const text of [' ',null,1,'<script>','x\ny','落'.repeat(101)])assert.equal(validPhrase(text),false);
 assert.ok(validPhrase('落'.repeat(100)));
 const read=data=>phrases({getItem:()=>data});
 assert.deepEqual(read(JSON.stringify(['好棋！'])),['好棋！']);
 assert.deepEqual(read('[]'),[]);
 for(const bad of ['{','[null]','{}','["<img>"]'])assert.deepEqual(read(bad),stock);
});
console.log('Verified '+tests+' xiangqi groups.');
