import fs from 'node:fs';let board=fs.readFileSync('web/board.mjs','utf8');const cStart=board.indexOf(' const matchCard='),cEnd=board.indexOf('\n return `<div class="panel schedule-panel">',cStart);if(cStart<0||cEnd<0)throw Error('Missing card renderer');board=board.slice(0,cStart)+fs.readFileSync('card-render.fragment','utf8')+board.slice(cEnd);fs.writeFileSync('web/board.mjs',board);
let app=fs.readFileSync('web/app.mjs','utf8');function exact(a,b){if(!app.includes(a))throw Error('Missing '+a.slice(0,90));app=app.replace(a,b);}
exact('allSeasonMatches,matchRoundName,dependencies}', 'allSeasonMatches,matchRoundName,dependencies,confirmedRankings}');
exact(",['matches','calendar','比赛管理']",'');exact('matches:matchesPage,','');
const mStart=app.indexOf('\nfunction matchesPage('),mEnd=app.indexOf('\nfunction playersPage(',mStart);if(mStart<0||mEnd<0)throw Error('Missing module');app=app.slice(0,mStart)+app.slice(mEnd);
const oldCardStart=app.indexOf('\nfunction matchCard('),oldCardEnd=app.indexOf('\nfunction board(',oldCardStart);if(oldCardStart>=0)app=app.slice(0,oldCardStart)+app.slice(oldCardEnd);
app=app.replaceAll('data-view="matches"','data-view="bracket"').replace('全部比赛 ${icon(\'calendar\')}','全部赛程 ${icon(\'calendar\')}').replaceAll('aria-label="管理比赛"','aria-label="录入比分"').replace(' · 比赛管理',' · 比分与赛果');
app=app.replaceAll('playerRankings(state,[s])','confirmedRankings(state,[s])').replaceAll('playerRankings(state,ss)','confirmedRankings(state,ss)');
app=app.replace('playerRankings(state).slice(0,3)','confirmedRankings(state).slice(0,3)');
const marker="function readSets(){";exact(marker,fs.readFileSync('winner-handler.fragment','utf8')+'\n'+marker);
exact("case'edit-match':editMatch(id);break;","case'edit-match':editMatch(id);break;\n case'quick-winner':chooseWinner(id,b.dataset.winner);break;");
const caseStart=app.indexOf(" case'manual-winner':"),caseEnd=app.indexOf("\n case'new-player':",caseStart);if(caseStart<0||caseEnd<0)throw Error('Missing winner action');app=app.slice(0,caseStart)+" case'manual-winner':chooseWinner(id,b.dataset.winner);break;"+app.slice(caseEnd);
exact("filter='all',",'');app=app.replace("filter='all';",'').replace("if(b.dataset.filter){filter=b.dataset.filter;render();return;}",'');
exact("function rankingPage(){const ss=rankScope==='all'?state.seasons:[season()],ranks=confirmedRankings(state,ss),missing=", "function rankingPage(){const ss=rankScope==='all'?state.seasons:[season()],ranks=confirmedRankings(state,ss),missing=");
exact('积分跟随选手身份，自动汇总不同赛季的战队成绩。','积分榜仅展示已完善并保存的选手档案，跨赛季战队身份合并后自动汇总。');
exact('${seasonTabs()}</div><div class="panel table-wrap"><table><thead><tr><th>排名</th>', '${seasonTabs()}</div><p class="ranking-count">已确认参赛选手 ${ranks.length} 人 · 待确认档案 ${state.players.filter(p=>!p.confirmed).length} 份</p><div class="panel table-wrap"><table><thead><tr><th>排名</th>');
exact("</td></tr>`).join('')}</tbody></table></div><div class=\"note-box\"><strong>计分规则", "</td></tr>`).join('')||'<tr><td colspan=\"7\"><div class=\"empty\">积分榜等待选手身份确认。<br>请先完善选手档案，并合并同一人在不同赛季的战队身份。<br><button class=\"button small\" data-view=\"players\" style=\"margin-top:15px\">去完善选手档案</button></div></td></tr>'}</tbody></table></div><div class=\"note-box\"><strong>计分规则");
exact("</div>`).join('')}</div><p class=\"note-mini\">每赢一局 +1 分。无局分的历史赛果暂不计分，补录后自动汇总。</p>", "</div>`).join('')||'<div class=\"empty\">请先完善选手档案，确认身份后自动生成积分榜。</div>'}</div><p class=\"note-mini\">每赢一局 +1 分。未确认的初始档案不进入排名。</p>");
fs.writeFileSync('web/app.mjs',app);console.log('Added direct winner selection; removed match management; confirmed profiles drive official rankings.');
