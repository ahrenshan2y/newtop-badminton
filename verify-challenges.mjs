import assert from 'node:assert/strict';
import {initialState,validateImport,setChallengeResult,confirmedRankings,challengeRankings} from './web/engine.mjs';
const state=validateImport(initialState());state.players.forEach(p=>p.confirmed=true);
const [a,b]=state.players,graph=JSON.stringify(state.seasons),before=new Map(confirmedRankings(state).map(p=>[p.id,p.points]));
const points=id=>confirmedRankings(state).find(p=>p.id===id).points;
const c={id:'challenge-test',title:'个人挑战赛',a:a.id,b:b.id};state.challenges.push(c);let checks=0;
function test(name,fn){fn();checks++;console.log('PASS '+name);}
test('待开始的独立挑战不加分，不改变正式赛程',()=>{setChallengeResult(state,c,null);validateImport(state);assert.equal(points(a.id),before.get(a.id));assert.equal(JSON.stringify(state.seasons),graph);});
test('直接判胜+1，失败不扣分，生涯汇总但赛季榜不变',()=>{const seasonBefore=confirmedRankings(state,[state.seasons[0]]);setChallengeResult(state,c,a.id);assert.equal(points(a.id),before.get(a.id)+1);assert.equal(points(b.id),before.get(b.id));assert.deepEqual(confirmedRankings(state,[state.seasons[0]]),seasonBefore);assert.equal(challengeRankings(state).find(p=>p.id===a.id).points,1);});
test('反复保存与补录2:1、2:0均只计一次，支持7:6',()=>{setChallengeResult(state,c,a.id);setChallengeResult(state,c,a.id,[[7,6],[4,7],[7,3]],'score');validateImport(state);assert.equal(points(a.id),before.get(a.id)+1);setChallengeResult(state,c,a.id,[[7,0],[7,3]],'score');assert.equal(points(a.id),before.get(a.id)+1);});
test('更正胜者转移积分，撤销和删除只撤回本场奖励',()=>{setChallengeResult(state,c,b.id);assert.equal(points(a.id),before.get(a.id));assert.equal(points(b.id),before.get(b.id)+1);setChallengeResult(state,c,null);assert.equal(points(b.id),before.get(b.id));setChallengeResult(state,c,a.id);state.challenges=[];assert.equal(points(a.id),before.get(a.id));});
test('备份拒绝同人对阵、失效选手和比分胜者矛盾',()=>{state.challenges=[c];for(const patch of [{b:a.id},{a:'missing'},{method:'score',sets:[[7,0],[7,1]],winner:b.id}]){const bad=structuredClone(state);Object.assign(bad.challenges[0],patch);assert.throws(()=>validateImport(bad));}assert.throws(()=>setChallengeResult(state,c,b.id,[[7,0],[7,1]],'score'));});
test('无赛季战队的选手也能挑战，旧备份无损补齐空记录',()=>{state.players.push({id:'solo',name:'独立选手',aliases:{},confirmed:true});c.b='solo';setChallengeResult(state,c,'solo');assert.equal(points('solo'),1);const old=structuredClone(state);delete old.challenges;old.schemaVersion=3;assert.equal(validateImport(old).challenges.length,0);assert.equal(old.schemaVersion,5);assert.equal(JSON.stringify(state.seasons),graph);});
console.log(`Verified ${checks} personal-challenge groups.`);
