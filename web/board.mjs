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

function matchCard(s, m, {escape:e, icon, named, teamIcon}) {
 const ids = participants(s, m), ready = ids.every(Boolean) && ids[0] !== ids[1], wins = [0,0];
 for (const pair of m.sets) if (validGame(...pair, m.scoreRule)) wins[pair[0] > pair[1] ? 0 : 1]++;
 const group = m.branch === 'losers' ? 'losers' : m.branch === 'custom' ? 'custom' : 'main';
 const label = m.placement === 'third' ? '名次赛' : group === 'losers' ? '败者组' : group === 'custom' ? '附加晋级赛' : '主赛';
 const [prefix, matches] = group==='main' ? ['M',s.matches] : group==='losers' ? ['L',s.losers.matches] : ['P',s.extras];
 const code = prefix + String(matches.indexOf(m) + 1).padStart(2, '0');
 const title = matchRoundName(s, m).replace(/^主赛 · |^败者组 · /,'');
 const key = e(m.id);
 const fixture = [m.court,String(m.time||'').replace('T',' ')].filter(Boolean).join(' · ');
 function team(id, i) {
  const won = !!m.winner && m.winner === id;
  const choice = won ? '已胜出' : m.winner ? '改为胜者' : '设为胜者';
  const bye = !id && (m.method === 'bye' || (m.branch==='losers' && m.sources?.[i]===null));
  const name = e(named(s,id,bye ? '轮空' : m.branch==='losers'&&!m.round ? '待首轮负者' : '待晋级选手'));
  const detail = m.sets.length ? m.sets.map(pair => pair[i]).join('  ·  ') : sourceLabel(s,m,i);
  const tip = !ready ? '双方确定后可选择胜者' : s.archived ? '点击后可解锁本赛季并指定胜者' : m.placement==='third' ? '指定胜者并确定三四名' : '指定胜者并自动晋级';
  return `<div class="team-row ${id ? '' : 'vacant'} ${m.winner ? won?'winner':'loser' : ''}">
   ${id ? teamIcon(s,id) : `<span class="team-icon">${icon('users')}</span>`}
   <button class="name team-name-button" data-match="${key}" title="${name} · ${e(sourceLabel(s,m,i))} · 查看或补录比分">${name}${bye?'':`<small>${e(detail)}</small>`}</button>
   <button class="score" data-match="${key}" aria-label="${name}局分">${m.sets.length ? wins[i] : '–'}</button>
   <button class="quick-win ${won?'selected':''}" data-action="quick-winner" data-id="${key}" data-winner="${e(id||'')}" aria-label="${won?'已胜出：':'设为胜者：'}${name}" title="${tip}" ${!ready||won||m.method==='bye'?'disabled':''}>
    <span class="win-label-full">${choice}</span><span class="win-label-short">${won?'已胜':'胜出'}</span>
   </button>
  </div>`;
 }
 const editable = m.round > 0 || m.branch === 'custom';
 const controls = editable
  ? `<button class="edit-slot" data-action="opponents" data-id="${key}">${icon('edit')} 调整对手 / 晋级来源</button>`
  : m.branch === 'losers' ? `<button class="edit-slot" data-action="loser-pairings">${icon('edit')} 调整败者组对阵</button>` : '';
 return `<div class="graph-node ${group}" data-node="${key}">
  <div class="match-card ${m.winner?'completed':''} ${m.status==='live'?'live-card':''}" id="card-${key}">
   <div class="match-meta">
    <button class="match-open" data-match="${key}" aria-label="${code} 录入比分" title="${e(title)} · 比分 / 赛果">
     <b>${code}</b><span>${label} · ${e(title)}</span>
    </button>
    <span class="${m.status==='live'?'live-badge':'result-badge'}">${status(m,ready)}</span>
   </div>
   ${fixture ? `<span class="fixture-time">${e(fixture)}</span>` : ''}
   ${ids.map(team).join('')}
   <div class="match-links">
    <button data-match="${key}" title="查看或录入比分">${icon('grid')}比分</button>
    ${controls}
   </div>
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
 return `<div class="panel schedule-panel">
  <div class="board-toolbar">
   <div class="actions"><span class="badge">${e(s.title)}</span><span class="schedule-format">7 分制 · 领先 2 分 · 12 分封顶 · 三局两胜</span></div>
   <div class="actions presentation-hide">${btn('调整败者组','loser-pairings','small')}${btn(icon('plus')+'新增晋级赛','new-playoff','small')}${third?btn('新增三四名决赛','new-third-place','small'):''}</div>
  </div>
  <div class="schedule-honour">
   <div class="podium-team">${icon('trophy')}<div><small>${s.championMatchId?'总决赛冠军':'主赛冠军'}</small><strong>${champion?e(named(s,champion)):'冠军待定'}</strong></div></div>
   ${other ? `<div class="podium-team">${icon('flag')}<div><small>败者组冠军</small><strong>${other.winner?e(named(s,other.winner)):'待决出'}</strong></div></div>`:''}
   <div class="schedule-progress"><small>比赛进度 <b>${done} / ${games.length} 场</b></small><div><i style="width:${100*done/(games.length||1)}%"></i></div></div>
  </div>
  <div class="schedule-legend">
   <span><i class="main-line"></i>主赛</span><span><i class="loser-line"></i>败者组</span><span><i class="return-line"></i>名次赛与自定义路线</span>
   <small>从下往上晋级 · 点击对阵录分</small>
  </div>
  <div class="schedule-scroll" tabindex="0" role="region" aria-label="上下晋级图，可左右滚动查看全部对阵">
   <div class="schedule-graph" data-season-id="${e(s.id)}" style="--columns:${columns}">
    ${rows.map((row,i)=>`<section class="schedule-stage" aria-label="阶段 ${i+1}"><div class="stage-nodes">${row.map(m=>matchCard(s,m,ui)).join('')}</div></section>`).reverse().join('')}
   </div>
  </div>
  <div class="bracket-foot"><span>调整对手可指定战队，或接入其他场次的胜者、负者。</span><span>改变来源会清除相关后续赛果与积分。</span></div>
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
