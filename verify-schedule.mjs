import assert from 'node:assert/strict';import fs from 'node:fs';import {initialState,validateImport,participants,firstRoundLoser,allSeasonMatches,setResult,configureLosers,configureOpponents,additionalMatch,matchLevels,playerRankings,confirmedRankings,makeSeason,ensureLosers,thirdPlaceMatch} from './web/engine.mjs';import {renderSchedule} from './web/board.mjs';
let n=0;const test=(name,fn)=>{fn();console.log('PASS '+name);n++;};
test('旧共享数据无损迁移，保留复活赛胜负与所有选手',()=>{const old=initialState(),s=old.seasons[1],legacy=structuredClone(s.losers.matches[0]),players=structuredClone(old.players);legacy.a=participants(s,legacy)[0];legacy.b=participants(s,legacy)[1];legacy.round=-1;delete legacy.branch;delete legacy.sources;s.extras=[legacy];delete s.losers;delete old.seasons[0].losers;validateImport(old);assert.equal(s.extras.length,0);assert.equal(s.losers.matches.length,3);assert.equal(s.losers.matches[0].id,'S2-revival-1');assert.equal(s.losers.matches[0].winner,'S2-t0');assert.deepEqual(old.players,players);assert.deepEqual(participants(s,s.losers.matches[1]),['S2-t2','S2-t7']);});
test('四名八强赛负者均进入败者组一次',()=>{const s=initialState().seasons[1];const entries=s.losers.matches.filter(m=>!m.round).flatMap(m=>participants(s,m));assert.equal(entries.length,4);assert.equal(new Set(entries).size,4);assert.deepEqual(new Set(entries),new Set(s.matches.filter(m=>!m.round).map(m=>firstRoundLoser(s,m.index))));});
test('败者组可改对阵，改变来源只清理受影响赛果',()=>{const d=initialState(),s=d.seasons[1];configureLosers(s,[0,1,2,3]);assert.equal(s.losers.matches[0].winner,null);assert.deepEqual(participants(s,s.losers.matches[0]),['S2-t0','S2-t2']);assert.ok(s.matches[0].winner);assert.throws(()=>configureLosers(s,[0,0,2,3]));validateImport(d);});
test('败者组决赛胜者可手动放入主赛第二轮指定位置',()=>{const d=initialState(),s=d.seasons[1],[a,b,f]=s.losers.matches;setResult(s,b,participants(s,b)[0],[[7,4],[7,5]]);setResult(s,f,a.winner,[[7,4],[7,5]]);const target=s.matches[4];configureOpponents(s,target,[null,{type:'winner',matchId:f.id}]);assert.deepEqual(participants(s,target),['S2-t1','S2-t0']);const levels=matchLevels(s);assert.ok(levels.get(target.id)>levels.get(f.id));setResult(s,target,'S2-t0',[[4,7],[5,7]]);assert.equal(playerRankings(d).find(p=>p.name==='猩猩').points,3);validateImport(d);});
test('改变败者组胜者会清理重新接入的主赛及其积分',()=>{const d=initialState(),s=d.seasons[1],[a,b,f]=s.losers.matches;setResult(s,b,participants(s,b)[0],[[7,4],[7,5]]);setResult(s,f,a.winner,[[7,4],[7,5]]);const target=s.matches[4];configureOpponents(s,target,[null,{type:'winner',matchId:f.id}]);setResult(s,target,'S2-t0',[[4,7],[5,7]]);setResult(s,f,b.winner,[[4,7],[5,7]]);assert.equal(target.winner,null);assert.equal(target.sets.length,0);assert.equal(playerRankings(d).find(p=>p.name==='猩猩').points,1);});
test('循环晋级来源会被拒绝',()=>{const s=initialState().seasons[1],f=s.losers.matches[2],m=s.matches[4];configureOpponents(s,m,[null,{type:'winner',matchId:f.id}]);assert.throws(()=>configureOpponents(s,f,[{type:'winner',matchId:m.id},null]),/循环/);assert.equal(f.slots,undefined);});
test('可新增晋级赛并设为总决赛',()=>{const d=initialState(),s=d.seasons[1];const m=additionalMatch(s,'new-final','最终晋级赛',[{type:'winner',matchId:s.matches.at(-1).id},{type:'winner',matchId:s.losers.matches.at(-1).id}],true);assert.equal(s.championMatchId,m.id);assert.ok(matchLevels(s).get(m.id)>matchLevels(s).get(s.losers.matches.at(-1).id));validateImport(d);});
test('图片与说明可进入共享备份，拒绝无效图片',()=>{const d=initialState();d.seasons[1].referenceImage='data:image/jpeg;base64,QQ==';d.seasons[1].referenceUpdatedAt=new Date().toISOString();validateImport(d);assert.ok(JSON.parse(JSON.stringify(d)).seasons[1].referenceImage);d.seasons[1].referenceImage='javascript:alert(1)';assert.throws(()=>validateImport(d));});
test('上下赛程渲染主赛与败者组，原图入口已移除',()=>{const s=initialState().seasons[1],e=x=>String(x??''),html=renderSchedule(s,{escape:e,icon:()=>'',btn:(t,a)=>`<button data-action="${a}">${t}</button>`,named:(s,id,f='待定')=>s.teams.find(t=>t.id===id)?.name||f,teamIcon:()=>''});for(const text of ['schedule-stage','败者组','主赛','调整对手','new-playoff'])assert.ok(html.includes(text),text);assert.ok(!html.includes('reference-edit'));assert.ok(!html.includes('reference.jpg'));assert.equal((html.match(/data-node=/g)||[]).length,allSeasonMatches(s).length);});
test('待确认赛季名不作为16位正式选手；确认及跨赛季合并后自动汇总',()=>{const d=initialState(),[s1,s2]=d.seasons;assert.equal(confirmedRankings(d).length,0);setResult(s1,s1.matches[0],s1.teams[1].id,[[4,7],[5,7]]);setResult(s2,s2.matches[0],s2.teams[1].id,[[4,7],[5,7]]);assert.equal(confirmedRankings(d).length,0);const p=d.players.find(p=>p.name==='瑞安'),other=d.players.find(p=>p.name==='海报');p.confirmed=true;assert.equal(confirmedRankings(d).length,1);assert.equal(confirmedRankings(d)[0].points,1);Object.assign(p.aliases,other.aliases);d.players=d.players.filter(x=>x!==other);assert.equal(confirmedRankings(d).length,1);assert.equal(confirmedRankings(d)[0].points,2);assert.equal(confirmedRankings(d,[s2])[0].points,1);});

function compactFixture(){
 const s=makeSeason('Cup',Array.from('甲乙丙丁戊己庚辛'));
 ensureLosers(s);
 thirdPlaceMatch(s);
 return s;
}
function matchMarkup(s,m){
 const html=renderSchedule(s,{escape:String,icon:()=>'',btn:()=>'',teamIcon:()=>'',named:(s,id)=>s.teams.find(t=>t.id===id).name});
 const card=html.split('data-node="'+m.id+'"')[1]?.split('data-node=')[0];
 assert.ok(card,'找不到场次 '+m.id);
 return card;
}
const visibleText=html=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const buttonsWith=(card,attr)=>[...card.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]).filter(tag=>tag.includes(attr));

test('待定签位直接显示对应场次的胜者或负者，未齐人时不提供判胜',()=>{
 const s=compactFixture(),semi=matchMarkup(s,s.matches[4]);
 assert.match(visibleText(semi),/M01 胜者 M02 胜者/);
 assert.match(visibleText(matchMarkup(s,s.losers.matches[0])),/M01 负者 M03 负者/);
 const bronze=visibleText(matchMarkup(s,s.extras[0]));
 assert.ok(bronze.includes('M05 负者')&&bronze.includes('M06 负者'));
 assert.doesNotMatch(semi,/data-action="quick-winner"|class="record-score"/);
 configureOpponents(s,s.matches[4],[null,{type:'winner',matchId:s.losers.matches[2].id}]);
 assert.match(visibleText(matchMarkup(s,s.matches[4])),/M01 胜者 L03 胜者/);
});
test('换对手、调整败者组与双方判胜各自保留独立操作',()=>{
 const s=compactFixture(),m=s.matches[0];
 for(const [match,action] of [[s.matches[4],'opponents'],[s.losers.matches[0],'loser-pairings']]){
  const adjust=buttonsWith(matchMarkup(s,match),'data-action="'+action+'"');
  assert.equal(adjust.length,1);
  assert.doesNotMatch(adjust[0],/disabled|data-match=/);
  if(action==='opponents')assert.ok(adjust[0].includes('data-id="'+match.id+'"'));
 }
 const buttons=buttonsWith(matchMarkup(s,m),'data-action="quick-winner"');
 assert.equal(buttons.length,2);
 participants(s,m).forEach((id,i)=>{
  assert.ok(buttons[i].includes('data-id="'+m.id+'"')&&buttons[i].includes('data-winner="'+id+'"'));
  assert.doesNotMatch(buttons[i],/disabled|data-match=/);
 });
});
test('简版卡片隐藏重复说明，保留每局比分、总局分与录分入口',()=>{
 const s=compactFixture(),m=s.matches[0];
 setResult(s,m,m.a,[[7,3],[7,9],[12,11]]);
 const card=matchMarkup(s,m),text=visibleText(card);
 assert.doesNotMatch(text,/首轮对阵|上轮胜者|已完赛|已胜出|设为胜者|改为胜者/);
 assert.match(text,/甲 7 · 7 · 12 2 乙 3 · 9 · 11 1/);
 const links=buttonsWith(card,'data-match="'+m.id+'"');
 for(const [cls,count] of [['record-score',1],['team-name-button',2],['score',2]]){
  assert.equal(links.filter(tag=>tag.match(/class="([^"]*)"/)?.[1].split(/\s+/).includes(cls)).length,count,cls);
 }
});

console.log(`Verified ${n} schedule groups.`);
