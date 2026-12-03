import {playerMedals,playerLoserTitles} from './engine.mjs';
export function renderHonors(state,p,escape,detail=false){
 const awards=[...playerMedals(state,p),...playerLoserTitles(state,p)],types=[['gold','金牌'],['silver','银牌'],['bronze','铜牌'],['loser-star','败者组冠军']];
 const medal='<svg viewBox="0 0 24 28" aria-hidden="true"><path class="medal-ribbon" d="M5 1h5l4 10-5 2z M14 1h5l-4 12-5-2z"/><circle cx="12" cy="17" r="9"/><circle cx="12" cy="17" r="6.5" class="medal-ring"/><path class="medal-star" d="m12 12 1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"/></svg>',star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4-4.7-4.6 6.5-.9z"/></svg>';
 if(!awards.length)return detail?'<p class="medal-empty">暂无赛季荣誉，相关决赛完赛后自动更新。</p>':'';
 return '<div class="medal-badges">'+types.map(([metal,label])=>{const list=awards.filter(m=>m.metal===metal);return list.length?'<span class="medal-count '+metal+'" title="'+escape(list.map(m=>m.seasonTitle+' · '+m.teamName).join(' / '))+'">'+(metal==='loser-star'?star:medal)+'<span>'+label+'</span><b>×'+list.length+'</b></span>':'';}).join('')+'</div>'+(detail?'<div class="medal-history">'+awards.map(m=>'<span><b>'+escape(m.seasonTitle)+'</b> '+escape(m.label)+' · '+escape(m.teamName)+'</span>').join('')+'</div>':'');
}
