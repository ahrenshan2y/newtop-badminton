import assert from 'node:assert/strict';
import {initialState,validateImport,validateScores,validateLiveScores,setResult,setChallengeResult,participants,playerRankings,CURRENT_SCORE_RULE,LEGACY_SCORE_RULE,scoreRuleForEdit} from './web/engine.mjs';
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name);}
test('延长局可以保存进行中，7:6尚未结束，12:11可以结束',()=>{
 for(const pair of [[6,6],[7,6],[7,7],[8,7],[10,10],[11,10],[11,11]])assert.deepEqual(validateLiveScores([[7,4],pair]),[[7,4],pair]);
 assert.throws(()=>validateScores([[7,4],[7,6]]));
 assert.equal(validateScores([[7,4],[12,11]]).side,0);
 for(const pair of [[8,5],[12,9],[12,12],[13,11]])assert.throws(()=>validateLiveScores([pair]));
 assert.throws(()=>validateLiveScores([[7,6],[7,4]]));
 assert.throws(()=>validateLiveScores([['',''],[7,4]]));
 assert.throws(()=>validateLiveScores([[8,6],[12,11]]));
 assert.throws(()=>validateScores([[12,11],[11,12],[12,11],[1,0]]));
});
test('旧7:6历史赛果无损保留，积分和已记录局数不变',()=>{
 const state=initialState(),s=state.seasons[1],m=s.matches[4];
 setResult(s,m,participants(s,m)[0],[[7,6],[7,5]],'score','done',LEGACY_SCORE_RULE);
 const before=playerRankings(state);state.schemaVersion=5;delete m.scoreRule;
 validateImport(state);assert.equal(m.scoreRule,LEGACY_SCORE_RULE);assert.deepEqual(m.sets,[[7,6],[7,5]]);assert.deepEqual(playerRankings(state),before);
 assert.equal(scoreRuleForEdit(m,[['7','6'],['7','5'],['','']]),LEGACY_SCORE_RULE);
 assert.equal(scoreRuleForEdit(m,[['8','6'],['7','5'],['','']]),CURRENT_SCORE_RULE);
 setResult(s,m,m.winner,[[8,6],[7,5]]);assert.equal(m.scoreRule,CURRENT_SCORE_RULE);assert.deepEqual(playerRankings(state),before);validateImport(state);
});
test('旧挑战赛与进行中的7分封顶记录使用各自历史规则',()=>{
 const state=initialState(),[a,b]=state.players,c={id:'legacy-challenge',title:'旧记录',a:a.id,b:b.id};
 setChallengeResult(state,c,a.id,[[7,6],[6,7],[7,0]],'score',LEGACY_SCORE_RULE);state.challenges.push(c);
 const s=state.seasons[1],m=s.matches[4];setResult(s,m,null,[[7,6],[4,4]],'score','live',LEGACY_SCORE_RULE);
 const before=playerRankings(state);state.schemaVersion=5;delete c.scoreRule;delete m.scoreRule;
 validateImport(state);assert.equal(c.scoreRule,LEGACY_SCORE_RULE);assert.equal(m.scoreRule,LEGACY_SCORE_RULE);assert.deepEqual(playerRankings(state),before);
});
test('新赛季与挑战赛采用新制，不能借7:6提前晋级',()=>{
 const state=validateImport(initialState()),s=state.seasons[1],m=s.matches[4],winner=participants(s,m)[0];
 assert.throws(()=>setResult(s,m,winner,[[7,6],[7,5]]));
 setResult(s,m,winner,[[12,11],[10,12],[8,6]]);validateImport(state);assert.equal(m.scoreRule,CURRENT_SCORE_RULE);
 const [a,b]=state.players,c={id:'new-challenge',title:'延长赛',a:a.id,b:b.id};
 assert.throws(()=>setChallengeResult(state,c,a.id,[[7,6],[7,5]],'score'));
 setChallengeResult(state,c,a.id,[[12,11],[11,9]],'score');state.challenges.push(c);validateImport(state);
});
test('共享规则文字支持换行与空文本，不接受非文字或超长文本',()=>{
 const s=initialState();s.rulesText='自定义说明\n7分制\n';assert.equal(validateImport(s).rulesText,'自定义说明\n7分制\n');
 s.rulesText='';assert.equal(validateImport(s).rulesText,'');
 for(const text of [null,{},'a'.repeat(20001)]){s.rulesText=text;assert.throws(()=>validateImport(s));}
 delete s.rulesText;assert.ok(validateImport(s).rulesText.includes('13.40'));
});
console.log(`Verified ${n} rule and migration groups.`);
