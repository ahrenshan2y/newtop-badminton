// The court runs from -305 to 305 cm across and -670 to 670 cm in depth.
// Player depth is unsigned on each half. Shuttle depth is already signed.
function place(marker,x,z){
 const u=(50+x*40/305).toFixed(1),v=(68+z*58/670).toFixed(1);
 const transform=`translate(${u} ${v})`;
 if(marker.getAttribute('transform')!==transform)marker.setAttribute('transform',transform);
}

export function createRadar(court){
 const button=document.createElement('button');
 button.type='button';
 button.className='duel-radar';
 button.hidden=true;
 button.innerHTML=`
  <svg class="dr-map" viewBox="0 0 100 136" aria-hidden="true">
   <path d="M43 5h14" stroke="#add3f5" stroke-width="2.2"/>
   <rect x="10" y="10" width="80" height="116" fill="#0c435b" stroke="#bce9ff" stroke-width="1.6"/>
   <path d="M16 10h68v116H16z" fill="#138391" fill-opacity=".29"/>
   <path d="M16 10v116M84 10v116M10 17h80M10 119h80M10 51h80M10 85h80M50 10v41M50 85v41"
    stroke="#b6e5f4" stroke-opacity=".58" stroke-width="1.3"/>
   <path d="M7 68h86M7 66v4M93 66v4" stroke="#e8faff" stroke-width="2.2"/>
   ${['blue','orange'].map(team=>`
    <g style="color:var(--${team})">
     <circle r="9" fill="currentColor" fill-opacity=".22"/>
     <circle r="6.3" fill="currentColor" stroke="#021937" stroke-width="2"/>
     <circle r="4.8" stroke="#fff" stroke-opacity=".7" stroke-width="1.1"/>
    </g>`).join('')}
   <g>
    <circle r="7" fill="#ffef65" fill-opacity=".28"/>
    <circle r="4.9" fill="#ffe333" stroke="#382707" stroke-width="1.5"/>
    <circle r="2.3" fill="#fff"/>
   </g>
  </svg>
  <svg class="dr-icon" viewBox="0 0 24 24" aria-hidden="true">
   <path d="M5 2h14v20H5zM4 12h16M5 9h14M5 15h14" stroke="#c6e4ff" stroke-width="1.45"/>
   <path d="M12 2v7M12 15v7" stroke="#c6e4ff" stroke-width="1.45"/>
  </svg>`;
 const markers=button.querySelectorAll('.dr-map g'),shuttle=markers[2];
 let open=true;
 function expand(value){
  open=value;
  button.setAttribute('aria-expanded',String(open));
  button.setAttribute('aria-label',open?'收起小地图':'展开小地图');
 }
 expand(true);
 button.onclick=e=>{
  expand(!open);
  if(e.detail)button.blur(); // Return Enter to the chat shortcut after pointer input.
 };
 button.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' ')e.stopPropagation();
 };
 court.append(button);
 return (g,ball)=>{
  if(!g){button.hidden=true;return;}
  if(button.hidden)button.hidden=false;
  if(!open)return;
  const mirror=g.side===1?-1:1;
  for(const p of g.players)place(markers[p.side],p.x*mirror,p.side===g.side?p.z:-p.z);
  if(ball){
   place(shuttle,ball.x*mirror,ball.z*mirror);
   if(shuttle.hasAttribute('display'))shuttle.removeAttribute('display');
  }else if(!shuttle.hasAttribute('display'))shuttle.setAttribute('display','none');
 };
}
