import {allSeasonMatches, participants, dependencies, matchLevels, matchRoundName, validGame} from './engine.mjs';

export function sourceLabel(s, m, side) {
 const override = m.slots?.[side];
 if (override?.type === 'team') return '指定战队';
 if (['winner', 'loser'].includes(override?.type)) {
  const parent = allSeasonMatches(s).find(x => x.id === override.matchId);
  return parent ? matchRoundName(s, parent) + (override.type === 'loser' ? '负者' : '胜者') : '待指定';
 }
 if (m.branch === 'losers' && !m.round) {
  const source = m.sources?.[side];
  return source === null ? '轮空' : `主赛 M${String(source + 1).padStart(2, '0')} 负者`;
 }
 if (m.round > 0) return '上轮胜者';
 return m.branch === 'custom' ? '待指定对手' : '首轮对阵';
}

function stageRows(s, all) {
 const levels = matchLevels(s), rows = [], positions = new Map();
 for (const m of all) (rows[levels.get(m.id)] ||= []).push(m);
 function center(m) {
  const sources = dependencies(s, m);
  if (!sources.length) return (m.index + .5) / (s.size / 2);
  return sources.reduce((n, d) => n + (positions.get(d.match.id) ?? .5), 0) / sources.length;
 }
 rows.forEach(row => {
  row.sort((a,b) => center(a)-center(b) || Number(a.branch==='losers')-Number(b.branch==='losers') || a.index-b.index);
  row.forEach((m, i) => positions.set(m.id, (i + .5) / row.length));
 });
 return rows;
}

function status(m, ready) {
 if (m.status === 'live') return '进行中';
 if (m.status !== 'done') return ready ? '待开始' : '等待晋级';
 if (m.method === 'bye') return '轮空晋级';
 return m.sets.length ? '已完赛' : '已判胜';
}

export function matchCode(s,m) {
 const [prefix,list] = m.branch==='losers' ? ['L',s.losers.matches] : m.branch==='custom' ? ['P',s.extras] : ['M',s.matches];
 return prefix+String(list.indexOf(m)+1).padStart(2,'0');
}

export function slotLabel(s,m,side) {
 const dep=dependencies(s,m).find(d=>d.side===side);
 if (dep) return matchCode(s,dep.match)+(dep.kind==='loser'?' 负者':' 胜者');
 if (m.method==='bye'||(m.branch==='losers' && m.sources?.[side]===null)) return '轮空';
 return '待定';
}

function matchCard(s,m,{escape:e,icon,named,teamIcon}) {
 const ids=participants(s,m), ready=ids.every(Boolean)&&ids[0]!==ids[1], wins=[0,0];
 for (const pair of m.sets) if (validGame(...pair,m.scoreRule)) wins[pair[0]>pair[1]?0:1]++;
 const group=m.branch==='losers'?'losers':m.branch==='custom'?'custom':'main';
 const code=matchCode(s,m), key=e(m.id);
 const fullTitle=matchRoundName(s,m);
 const round=group==='custom'?fullTitle:fullTitle.replace(/^主赛 · /,'').replace(/^败者组 · /,'败者组').replace(/^8强赛$/,'八强');
 const fixture=[m.court,String(m.time||'').replace('T',' ')].filter(Boolean).join(' · ');
 function team(id,i) {
  const won=!!m.winner&&m.winner===id;
  const name=e(id?named(s,id):slotLabel(s,m,i));
  const result=won?'已胜出':m.winner?'改为胜者':'设为胜者';
  const hint=won?'本场胜者':s.archived?'解锁赛季并指定胜者':m.winner?'更改本场胜者':'选择本场胜者';
  const score=m.sets.length?`<button class="score" data-match="${key}" aria-label="${name} 局分 ${wins[i]}">${wins[i]}</button>`:'';
  const decide=ready||won?`<button class="quick-win ${won?'selected':''}" data-action="quick-winner" data-id="${key}" data-winner="${e(id)}" aria-label="${result}：${name}" title="${hint} · ${name}" ${!ready||won||m.method==='bye'?'disabled':''}>${icon('trophy')}</button>`:'';
  return `<div class="team-row ${id?'':'vacant'} ${m.winner?won?'winner':'loser':''}">
   ${id?teamIcon(s,id):`<span class="team-icon">${icon('users')}</span>`}
   <button class="name team-name-button" data-match="${key}" title="${name} · ${e(sourceLabel(s,m,i))}">${name}${m.sets.length?`<small>${e(m.sets.map(pair=>pair[i]).join('  ·  '))}</small>`:''}</button>
   ${score}${decide}
  </div>`;
 }
 const editable=m.round>0||group==='custom';
 const adjust=editable?'调整对手与晋级来源':group==='losers'?'调整败者组对阵':'';
 const scoreLabel=s.archived||m.sets.length?'比分':'录分';
 return `<div class="graph-node ${group}" data-node="${key}">
  <div class="match-card ${m.winner?'completed':''} ${m.status==='live'?'live-card':''}" id="card-${key}">
   <div class="match-meta">
    <button class="match-open" data-match="${key}" aria-label="${code} ${e(fullTitle)}，${status(m,ready)}，查看赛果" title="${e(fullTitle)} · ${status(m,ready)}">
     <b>${code}</b><span>${e(round)}</span>
    </button>
    ${m.status==='live'?'<span class="live-badge">进行中</span>':''}
    <div class="match-tools presentation-hide">
     ${adjust?`<button class="edit-slot" data-action="${editable?'opponents':'loser-pairings'}" data-id="${key}" title="${adjust}" aria-label="${code} ${adjust}">${icon('swap')}</button>`:''}
     ${ready?`<button class="record-score" data-match="${key}" aria-label="${code} ${s.archived?'查看比分':'录入比分'}" title="查看或录入比分">${icon(s.archived?'grid':'edit')}${scoreLabel}</button>`:''}
    </div>
   </div>
   ${fixture?`<span class="fixture-time">${e(fixture)}</span>`:''}
   ${ids.map(team).join('')}
  </div>
 </div>`;
}

export function renderSchedule(s,ui) {
 const {escape:e,icon,btn,named}=ui;
 const all=allSeasonMatches(s), rows=stageRows(s,all), columns=Math.max(...rows.map(r=>r.length));
 const champion = (all.find(m=>m.id===s.championMatchId)||s.matches.at(-1))?.winner;
 const other = s.losers?.matches.at(-1);
 const games = all.filter(m=>m.method!=='bye' && !(m.sources?.[1]===null && !m.slots?.[1]));
 const done = games.filter(m=>m.status==='done').length;
 const third = s.size>=4&&!s.extras.some(m=>m.placement==='third'||m.title==='三四名决赛');
 const hasLosers=!!other;
 return `<div class="panel schedule-panel">
  <div class="board-toolbar">
   <div class="schedule-legend">
    <span><i class="main-line"></i>主赛</span>
    ${hasLosers?'<span><i class="loser-line"></i>败者组</span>':''}
    ${s.extras.length?`<span><i class="return-line"></i>${s.extras.some(m=>m.placement!=='third')?'附加赛':'名次赛'}</span>`:''}
   </div>
   <div class="actions presentation-hide">${hasLosers?btn('调整败者组','loser-pairings','small'):''}${btn(icon('plus')+'晋级赛','new-playoff','small')}${third?btn(icon('plus')+'季军赛','new-third-place','small'):''}</div>
  </div>
  <div class="schedule-honour">
   <div class="schedule-progress${s.archived?' archived':''}"><span>${s.archived?'已归档':'已完赛'}</span><div><i style="width:${100*done/(games.length||1)}%"></i></div><b>${done} / ${games.length} 场</b></div>
   ${champion?`<div class="podium-team">${icon('trophy')}冠军 <strong>${e(named(s,champion))}</strong></div>`:''}
   ${other?.winner?`<div class="podium-team">${icon('flag')}败者组冠军 <strong>${e(named(s,other.winner))}</strong></div>`:''}
   <div class="board-key presentation-hide"><span>${icon('trophy')}选胜者</span><span>${icon('swap')}换对手</span></div>
  </div>
  <div class="schedule-scroll" tabindex="0" role="region" aria-label="上下晋级图，可左右滚动查看全部对阵">
   <div class="schedule-graph" data-season-id="${e(s.id)}" style="--columns:${columns}">
    ${rows.map((row,i)=>`<section class="schedule-stage" aria-label="阶段 ${i+1}"><div class="stage-nodes">${row.map(m=>matchCard(s,m,ui)).join('')}</div></section>`).reverse().join('')}
   </div>
  </div>
 </div>`;
}

const offsets = new Map();
const wires = new WeakMap();

// Walk each direction separately so sharing a final doesn't highlight unrelated siblings.
function trace(graph, node) {
 const {nodes, edges} = wires.get(graph);
 const active = new Set(node ? [node] : []);
 for (const [from,to] of [['source','target'],['target','source']]) {
  const branch = new Set(node ? [node] : []);
  for (const item of branch) {
   for (const edge of edges) if (edge[from] === item) {
    branch.add(edge[to]);
    active.add(edge[to]);
   }
  }
 }
 graph.classList.toggle('tracing', !!node);
 for (const item of nodes.values()) item.classList.toggle('linked',active.has(item));
 for (const edge of edges) edge.line.classList.toggle('linked',active.has(edge.source)&&active.has(edge.target));
}

function bindGraph(graph) {
 const scroller = graph.parentElement, key = graph.dataset.seasonId;
 scroller.scrollLeft = offsets.get(key) || 0;
 scroller.addEventListener('scroll', () => offsets.set(key, scroller.scrollLeft), {passive:true});
 const update = event => {
  const node = event.target.closest('[data-node]');
  if (node !== event.relatedTarget?.closest?.('[data-node]')) trace(graph,node);
 };
 graph.addEventListener('pointerover',update);
 graph.addEventListener('pointerleave',()=>trace(graph,null));
 graph.addEventListener('focusin',update);
 graph.addEventListener('focusout',event=>trace(graph,event.relatedTarget?.closest?.('[data-node]')||null));
}

function svg(tag, attrs) {
 const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
 for (const [name,val] of Object.entries(attrs)) el.setAttribute(name,val);
 return el;
}

export function drawScheduleConnectors(s, root=document) {
 for (const graph of root.querySelectorAll('.schedule-graph')) {
  if (!wires.has(graph)) bindGraph(graph);
  graph.querySelector('.schedule-connectors')?.remove();
  const base=graph.getBoundingClientRect(), edges=[];
  const nodes=new Map([...graph.querySelectorAll('[data-node]')].map(n=>[n.dataset.node,n]));
  const layer=svg('svg',{class:'schedule-connectors',width:'100%',height:'100%',fill:'none',
   viewBox:`0 0 ${base.width} ${base.height}`,preserveAspectRatio:'none','aria-hidden':'true'});
  for (const m of allSeasonMatches(s)) {
   const target=nodes.get(m.id);
   if (!target) continue;
   const tr=target.getBoundingClientRect();
   for (const dep of dependencies(s,m)) {
    const source=nodes.get(dep.match.id);
    if (!source) continue;
    const fr=source.getBoundingClientRect();
    const type=m.slots?.[dep.side]||m.branch==='custom'?'custom':m.branch==='losers'?'losers':'main';
    const x1=fr.left+fr.width*(dep.kind==='loser' ? .625 : .375)-base.left;
    const x2=tr.left+tr.width*(dep.side ? .675 : .325)-base.left;
    const y1=fr.top-base.top, y2=tr.bottom-base.top+4;
    const mid=y1-(y1-y2)*(type==='main' ? .32 : type==='losers' ? .63 : .76);
    // Keep custom jumps across several tiers clear of intervening matches.
    const inset=dep.side ? 4 : 9;
    const rail=x1+x2>base.width ? base.width-inset : inset;
    const d=y1-y2>110
     ? `M${x1} ${y1}v-24H${rail}V${y2+25}H${x2}V${y2}`
     : `M${x1} ${y1} C${x1} ${mid} ${x1} ${mid} ${(x1+x2)/2} ${mid} S${x2} ${mid} ${x2} ${y2}`;
    const line=svg('g',{class:`route ${type}`});
    line.append(svg('path',{d,class:'wire'}),svg('path',{d,class:'spark',pathLength:100}),
      svg('path',{class:'tip',d:`M${x2-4} ${y2+3}l4 -6 4 6Z`}));
    edges.push({source,target,line,side:dep.side});
    layer.append(line);
   }
  }
  graph.prepend(layer);
  wires.set(graph,{nodes,edges});
  trace(graph,graph.querySelector('[data-node]:focus-within, [data-node]:hover'));
 }
}

export function highlightAdvancement(matchId) {
 requestAnimationFrame(()=>{
  for (const graph of document.querySelectorAll('.schedule-graph')) {
   const data=wires.get(graph), current=data?.nodes.get(matchId);
   if (!current) continue;
   const touched=[current];
   if (current.querySelector('.winner')) {
    for (const route of data.edges) if (route.source===current) {
     touched.push(route.line,route.target.querySelectorAll('.team-row')[route.side]);
    }
   }
   for (const element of touched) element.classList.add('advancing');
   setTimeout(()=>{ for (const element of touched) element.classList.remove('advancing'); },2000);
  }
 });
}
