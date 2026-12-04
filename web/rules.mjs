export function createRulesUI(ui){
 const {state,escape:e,pageHeading,btn,commit,toast,render,canEdit}=ui;
 let draft=null,base='';
 function page(){
  const current=state().rulesText;if(draft===null)base=current;
  const text=draft??current,changed=draft!==null&&current!==base&&current!==draft;
  return pageHeading('场地与规则','场地尺寸、赛制与发球说明，可由大家共同编辑。')+`<details class="panel court-reference"><summary>球场尺寸示意 <span>13.40 × 6.10 m · 单打宽 5.18 m</span></summary>${courtDiagram()}</details><section class="panel rules-editor"><div class="rules-editor-head"><div><h2>赛事规则文字区</h2><p>直接修改下方文字，保存后会同步给所有同事。</p></div><span class="badge gray">共享编辑</span></div><div class="rules-scoring-note">比赛计分：7 分起胜 · 须领先 2 分 · 12 分封顶 · 三局两胜。修改说明文字不会改变比分校验。</div>${changed?'<p class="rules-conflict" role="status">其他人已更新规则。你的草稿仍保留，请复制需要的内容，再载入最新文本合并。</p>':''}<label class="sr-only" for="rules-text">规则内容</label><textarea id="rules-text" maxlength="20000" spellcheck="false" aria-describedby="rules-edit-help">${e(text)}</textarea><div class="rules-editor-foot"><div><span id="rules-count">${text.length} / 20000 字</span><p id="rules-edit-help">${draft!==null?'当前有未保存的编辑。':'文字已载入，可直接编辑。'} 保存前的修改仅保留在当前页面。</p></div><div class="actions">${btn(draft!==null?'放弃草稿 / 载入最新文本':'载入最新文本','rules-reload')}${btn('保存规则并同步','rules-save','primary',canEdit()?'':'disabled')}</div></div></section>`;
 }
 function input(text){draft=text;const count=document.querySelector('#rules-count');if(count)count.textContent=text.length+' / 20000 字';const help=document.querySelector('#rules-edit-help');if(help)help.textContent='当前有未保存的编辑。保存前的修改仅保留在当前页面。';}
 function save(){
  const text=draft??state().rulesText;
  if(text===state().rulesText){draft=null;render();toast('规则内容未改变。');return;}
  if(state().rulesText!==base){toast('其他人已更新规则，请保留草稿内容，载入最新文本后再合并保存。');render();return;}
  commit('更新赛事规则文字',()=>{state().rulesText=text;},()=>{draft=null;base=state().rulesText;render();});
 }
 function reload(){draft=null;base=state().rulesText;render();}
 return {page,input,save,reload};
}
function courtDiagram(){return `<div class="court-diagram"><svg viewBox="0 0 820 440" role="img" aria-labelledby="court-title court-desc"><title id="court-title">羽毛球场地尺寸</title><desc id="court-desc">全长13.40米，双打宽6.10米，单打宽5.18米；短发球线距网1.98米，双打后发球线距底线0.76米。球网居中。</desc><defs><marker id="court-tick" markerWidth="7" markerHeight="9" refX="3.5" refY="4.5"><path d="M3.5 0v9" stroke="currentColor"/></marker></defs><rect x="90" y="75" width="640" height="291" fill="#f2f3f4" stroke="#24272c" stroke-width="2"/><rect x="90" y="97" width="640" height="247" fill="white" stroke="#747b83"/><g stroke="#747b83"><path d="M126.3 75v291M693.7 75v291M315.4 75v291M504.6 75v291M90 220.5h225.4M504.6 220.5H730"/></g><path d="M410 66v309" stroke="#202428" stroke-width="3" stroke-dasharray="5 3"/><g fill="#25282d" font-size="16" font-family="inherit" text-anchor="middle"><text x="410" y="33">全长 13.40 m</text><text x="252" y="403">半场 6.70 m</text><text x="568" y="403">半场 6.70 m</text><text transform="translate(41 221) rotate(-90)">双打 6.10 m</text><text transform="translate(780 221) rotate(90)">单打 5.18 m</text><text x="410" y="425">球网中央 1.524 m · 网柱 1.55 m</text><text x="362.7" y="168" font-size="14">1.98 m</text><text x="108" y="198" font-size="13" transform="rotate(-90 108 198)">0.76 m</text></g><g stroke="#7c8289" marker-start="url(#court-tick)" marker-end="url(#court-tick)"><path d="M90 47H730M90 384H410M410 384H730M58 75V366M761 97V344M315.4 178H410"/></g></svg><p>示意图用于辨认界线；界线宽 40 mm，线本身属于有效区域。实际布场以 BWF 场地图为准。</p></div>`;}
