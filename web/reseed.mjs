import {firstRoundOrder,shuffledFirstRound,previewFirstRound,reseedFirstRound,participants} from './engine.mjs';
export function createReseedUI(ui){
 const {$,escape:e,btn,modal,error,toast,commit,canEdit,connectionNotice}=ui;
 return function open(){
  if(!canEdit()){connectionNotice();return;}
  const state=ui.state(),s=state.seasons.find(x=>x.id===state.active);if(!s)return;
  if(s.archived){toast('请先在赛事设置中解锁这个赛季。');return;}
  const baseline=JSON.stringify(s),original=firstRoundOrder(s),first=s.matches.filter(m=>m.round===0).sort((a,b)=>a.index-b.index);
  let order=[...original],preview=null;
  const teamLabel=id=>{const t=s.teams.find(t=>t.id===id),p=state.players.find(p=>p.confirmed&&p.aliases[s.id]===id);return p?p.name+' · '+t.name:t?.name||'轮空';};
  modal('调整首轮对阵',s.title+' · 保留原赛季、队名和选手身份',`<p class="reseed-intro">只想更换几位选手的首轮对手，可以直接选择位置，系统会自动交换两人的位置。也可以随机打乱全部参赛队伍。</p><div class="reseed-toolbar"><button class="button" id="reseed-random">随机打乱</button><button class="button" id="reseed-restore">恢复当前对阵</button><span>调整后先预览，再保存到现有赛季。</span></div><div id="reseed-pairings" class="reseed-pairings"></div><section id="reseed-preview" class="reseed-preview" aria-live="polite"></section>`,btn('取消','close')+'<button class="button primary" id="reseed-save" disabled>确认调整并同步</button>');
  function renderRows(){let cursor=0;$('#reseed-pairings').innerHTML=first.map((m,i)=>{
   const positions=[cursor++,...(m.b===null?[]:[cursor++])],changed=positions.some(index=>order[index]!==original[index]);
   return `<fieldset class="reseed-match ${changed?'is-changed':''}"><legend>首轮第 ${i+1} 场${changed?' · 已调整':''}<span>${m.method==='bye'?'轮空':m.status==='done'?'已有赛果':m.status==='live'?'进行中':'待开始'}</span></legend><div class="reseed-slots">${[0,1].map(side=>{const position=positions[side];return (side?'<span class="reseed-vs">VS</span>':'')+(position===undefined?'<div class="reseed-bye">轮空</div>':`<label for="reseed-slot-${position}"><span>${side?'选手 B':'选手 A'}</span><select id="reseed-slot-${position}" data-reseed-slot="${position}">${s.teams.map(t=>`<option value="${e(t.id)}" ${order[position]===t.id?'selected':''}>${e(teamLabel(t.id))}</option>`).join('')}</select></label>`);}).join('')}</div>${changed?`<p class="reseed-previous">原对阵：${participants(s,m).map(id=>e(teamLabel(id))).join(' / ')}</p>`:''}${m.slots?.some(Boolean)?'<p class="reseed-previous">原首轮使用自定义对手来源；改动该场时会恢复为这里指定的参赛队伍。</p>':''}</fieldset>`;
  }).join('');}
  function updateSave(){const reset=preview?.clearedResults.length;$('#reseed-save').disabled=!preview?.changedMatches.length||!!reset&&!$('#reseed-confirm-reset')?.checked;}
  function renderPreview(){
   try{preview=previewFirstRound(s,order);$('#modal-error').textContent='';}catch(err){preview=null;error(err.message);updateSave();return;}
   if(!preview.changedMatches.length){$('#reseed-preview').innerHTML='<h3>当前对阵尚未改变</h3><p>选择其他选手交换位置，或点击“随机打乱”。</p>';updateSave();return;}
   const cleared=preview.clearedResults;
   $('#reseed-preview').innerHTML=`<h3>调整预览</h3><p>${preview.changedMatches.length} 场首轮对阵改变。相关后续晋级位置会自动更新，其他比赛保留。</p>${cleared.length?`<div class="reseed-impact"><strong>以下 ${cleared.length} 场已记录赛果将被清除</strong><ul>${cleared.map(item=>`<li>${e(item.label)} · ${item.status==='live'?'进行中':'已记录胜负'}</li>`).join('')}</ul><label class="reseed-reset-check"><input type="checkbox" id="reseed-confirm-reset"><span>我已确认清除上述受影响赛果，相关积分与荣誉将重新计算。</span></label></div>`:'<p class="reseed-safe">没有已记录赛果受到影响，可直接保存。</p>'}`;
   if(cleared.length)$('#reseed-confirm-reset').onchange=updateSave;updateSave();
  }
  const refresh=()=>{renderRows();renderPreview();};
  $('#reseed-pairings').onchange=ev=>{const field=ev.target.closest('[data-reseed-slot]');if(!field)return;const position=Number(field.dataset.reseedSlot),other=order.indexOf(field.value);if(other<0)return;[order[position],order[other]]=[order[other],order[position]];refresh();};
  $('#reseed-random').onclick=()=>{order=shuffledFirstRound(s);refresh();};
  $('#reseed-restore').onclick=()=>{order=[...original];refresh();};
  $('#reseed-save').onclick=()=>{
   if(!preview?.changedMatches.length)return;
   const current=ui.state().seasons.find(x=>x.id===s.id),allowReset=!!$('#reseed-confirm-reset')?.checked;
   if(!current||JSON.stringify(current)!==baseline){error('赛季资料已更新，请关闭后重新打开首轮调整。');return;}
   if(preview.clearedResults.length&&!allowReset){error('请先确认受影响的已记录赛果。');return;}
   const chosen=[...order];commit('调整 '+s.title+' 首轮对阵（'+preview.changedMatches.length+' 场）',()=>reseedFirstRound(current,chosen,allowReset),()=>{$('#modal').close();ui.navigate('bracket');});
  };
  refresh();
 };
}
