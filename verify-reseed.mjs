import assert from 'node:assert/strict';
import {makeSeason,validateImport,ensureLosers,thirdPlaceMatch,allSeasonMatches,participants,setResult,firstRoundOrder,shuffledFirstRound,previewFirstRound,reseedFirstRound,playerRankings,additionalMatch,setChallengeResult} from './web/engine.mjs';
let n=0;const test=(name,fn)=>{fn();console.log('PASS '+name);n++;};
function fixture(count=8){const season=makeSeason('Cup',Array.from({length:count},(_,i)=>'战队'+i));ensureLosers(season);if(count>=4)thirdPlaceMatch(season);const state=validateImport({version:1,schemaVersion:6,seasons:[season],players:season.teams.map(t=>({id:'person-'+t.id,name:'选手'+t.id,aliases:{Cup:t.id},confirmed:true,bio:'选手简介'})),active:'Cup',logs:[],challenges:[]});return {state,season};}
const swap=(s,a,b)=>{const order=firstRoundOrder(s);[order[a],order[b]]=[order[b],order[a]];return order;};
test('预览不改变现有赛季，局部换位后保留队名、身份及固定比赛ID',()=>{
 const {state,season:s}=fixture(),before=JSON.stringify(state),order=swap(s,0,2),preview=previewFirstRound(s,order),ids=allSeasonMatches(s).map(m=>m.id),teams=JSON.stringify(s.teams),players=JSON.stringify(state.players);
 assert.equal(JSON.stringify(state),before);assert.equal(preview.changedMatches.length,2);assert.equal(preview.clearedResults.length,0);
 reseedFirstRound(s,order);assert.deepEqual(firstRoundOrder(s),order);assert.equal(JSON.stringify(s.teams),teams);assert.equal(JSON.stringify(state.players),players);assert.deepEqual(allSeasonMatches(s).map(m=>m.id),ids);assert.deepEqual(participants(s,s.matches[0]),[s.teams[2].id,s.teams[1].id]);validateImport(state);
});
test('重新抽签覆盖全部选手，无重复或遗漏，2至32队轮空保持有效',()=>{
 for(let count=2;count<=32;count++){const {state,season:s}=fixture(count),order=shuffledFirstRound(s,()=>0),byes=s.matches.filter(m=>m.method==='bye').length,loserSources=JSON.stringify(s.losers.matches.map(m=>m.sources));
  assert.equal(order.length,count);assert.equal(new Set(order).size,count);reseedFirstRound(s,order);validateImport(state);assert.equal(s.matches.filter(m=>m.method==='bye').length,byes);assert.equal(JSON.stringify(s.losers.matches.map(m=>m.sources)),loserSources);for(const m of s.matches.filter(m=>m.method==='bye'))assert.equal(m.winner,m.a);
 }
});
test('有赛果时必须明确确认，清除受影响分支并保留无关赛果',()=>{
 const {state,season:s}=fixture();for(const m of s.matches)setResult(s,m,participants(s,m)[0],[[7,3],[7,4]]);for(const m of s.losers.matches)setResult(s,m,participants(s,m)[0],[],'manual');setResult(s,s.extras[0],participants(s,s.extras[0])[0],[],'manual');
 const extra=additionalMatch(s,'standalone','独立晋级赛',[{type:'team',teamId:s.teams[4].id},{type:'team',teamId:s.teams[6].id}]);setResult(s,extra,s.teams[4].id,[],'manual');
 const before=JSON.stringify(s),order=swap(s,0,2),plan=previewFirstRound(s,order),unaffected=new Map(allSeasonMatches(s).filter(m=>!plan.affectedMatches.includes(m.id)).map(m=>[m.id,JSON.stringify(m)])),points=playerRankings(state).reduce((sum,p)=>sum+p.points,0);
 assert.ok(plan.clearedResults.length>2);assert.throws(()=>reseedFirstRound(s,order),/确认/);assert.equal(JSON.stringify(s),before);
 reseedFirstRound(s,order,true);validateImport(state);for(const m of allSeasonMatches(s)){if(plan.affectedMatches.includes(m.id)){assert.equal(m.winner,null);assert.deepEqual(m.sets,[]);assert.equal(m.status,'pending');}else assert.equal(JSON.stringify(m),unaffected.get(m.id));}
 assert.equal(playerRankings(state).reduce((sum,p)=>sum+p.points,0),points-plan.clearedResults.length);assert.equal(extra.winner,s.teams[4].id);
});
test('进行中比分也列入确认范围，未涉及的首轮进行中比分保留',()=>{
 const {state,season:s}=fixture(),[a,b,c]=s.matches;setResult(s,a,null,[[7,4],[4,4]],'score','live');setResult(s,c,null,[[6,6]],'score','live');
 const order=swap(s,0,2),plan=previewFirstRound(s,order);assert.deepEqual(plan.clearedResults.map(m=>m.id),[a.id]);assert.equal(plan.clearedResults[0].status,'live');reseedFirstRound(s,order,true);assert.equal(a.status,'pending');assert.equal(b.status,'pending');assert.deepEqual(c.sets,[[6,6]]);validateImport(state);
});
test('相同对阵不清赛果，重复遗漏或外来队伍均拒绝且不修改数据',()=>{
 const {season:s}=fixture();setResult(s,s.matches[0],s.teams[0].id,[],'manual');const before=JSON.stringify(s),order=firstRoundOrder(s);reseedFirstRound(s,order);assert.equal(JSON.stringify(s),before);
 for(const bad of [order.slice(1),[...order.slice(0,-1),order[0]],[...order.slice(0,-1),'unknown']]){assert.throws(()=>reseedFirstRound(s,bad,true));assert.equal(JSON.stringify(s),before);}
 assert.throws(()=>shuffledFirstRound(s,()=>-1));assert.equal(JSON.stringify(s),before);s.archived=true;assert.throws(()=>reseedFirstRound(s,swap(s,0,2),true),/归档/);
});
test('历史赛季、独立挑战赛和个人资料保持不变',()=>{
 const {state,season:s}=fixture(),old=makeSeason('Old',['旧甲','旧乙']);old.archived=true;state.seasons.unshift(old);const [a,b]=state.players,c={id:'challenge',title:'挑战赛',a:a.id,b:b.id};setChallengeResult(state,c,a.id);state.challenges.push(c);validateImport(state);
 const before={old:JSON.stringify(old),players:JSON.stringify(state.players),challenges:JSON.stringify(state.challenges)};reseedFirstRound(s,swap(s,0,2));validateImport(state);assert.equal(JSON.stringify(old),before.old);assert.equal(JSON.stringify(state.players),before.players);assert.equal(JSON.stringify(state.challenges),before.challenges);
});
console.log(`Verified ${n} first-round reseeding groups.`);
