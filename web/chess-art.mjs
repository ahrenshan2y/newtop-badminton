// Macro view of a lacquered xiangqi piece carved from boxwood.
export function drawChessPoster(canvas){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 let seed=13;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function shade(g,colors){
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 }
 const lin=(x,y,u,v,...stops)=>shade(c.createLinearGradient(x,y,u,v),stops);
 const rad=(x,y,r,...stops)=>shade(c.createRadialGradient(x,y,0,x,y,r),stops);
 function ellipse(x,y,rx,ry,fill,border,line=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(border){c.strokeStyle=border;c.lineWidth=line;c.stroke()}
 }
 function wood(len,width,count){
  c.save();
  const texture=document.createElement('canvas');
  texture.width=2*len;texture.height=2*width;
  const g=texture.getContext('2d');
  for(let i=0;i<count;i++){
   const y=rand()*width*2,amp=rand()*2.2;
   g.beginPath();
   for(let x=0;x<=2*len+22;x+=20){
    const t=y+Math.sin(y*.062+x*.019)*amp+Math.sin(y*.032+x*.009)*5+rand();
    g.lineTo(x,t);
   }
   g.strokeStyle=rand()<.52?'#4c10080e':'#ffefb91c';g.lineWidth=.2+rand()*1.7;g.stroke();
  }
  c.drawImage(texture,-len,-width);c.restore();
 }
 function blurred(px,fn){
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;
  const dest=layer.getContext('2d');
  fn();
  dest.drawImage(canvas,0,0,w,h);
  c.save();c.filter='blur('+px+'px)';c.drawImage(layer,0,0);c.restore();
 }
 function stone(x,y,r,label,red,angle){
  c.save();c.translate(x,y);c.scale(r/260,r/260);
  c.save();c.translate(55,123);c.scale(1.3,.73);
  ellipse(0,0,360,360,rad(0,0,360,'#140501ef','#140501ea','#140501c0','#14050100'));
  c.restore();
  ellipse(0,112,267,186,'#230901cc');
  const edge=lin(-260,0,260,0,'#a5561c','#f5bc63','#a65a25','#6a2b11','#3c1106','#753615');
  c.fillStyle=edge;c.fillRect(-260,0,520,89);ellipse(0,89,260,178,edge);
  c.save();c.clip();c.fillStyle=lin(0,168,0,270,'#30130600','#39120619','#20040691');c.fillRect(-262,130,524,149);
  for(let i=0;i<600;i++){
   const a=rand()*Math.PI,k=Math.sin(a);
   c.fillStyle=rand()<.5?'#ffdd8621':'#250d042b';
   c.fillRect(Math.cos(a)*260,165*k,rand()*2,90);
  }
  c.restore();
  for(const [dy,col,size] of [[85,'#400f08aa',5],[79,'#ed9f5466',2],[64,'#3a100888',2],[10,'#4e170888',3]]){
   c.beginPath();c.ellipse(0,dy,259,178,0,0,Math.PI);
   c.strokeStyle=col;c.lineWidth=size;c.stroke();
  }
  c.scale(1,.70);c.rotate(angle);
  const gold=lin(-120,-230,90,260,'#fff8c8','#f0b050','#ae6320','#572708');
  ellipse(0,0,260,260,gold);
  ellipse(0,-8,257,257,lin(-160,-205,185,173,'#fff5b9','#eab562','#c47c34','#894117'),'#fff2ad',2);
  c.save();c.clip();wood(270,270,1120);c.restore();
  const ink=red?'#9c140b':'#1c1312';
  ellipse(0,-6,232,232,null,'#ffec99',12);
  ellipse(0,-8,232,232,null,ink,10);
  ellipse(0,-7,214,214,null,'#ffdb85',8);
  ellipse(0,-9,214,214,null,ink,6);
  ellipse(0,-9,204,204,rad(-100,-135,350,'#fff4c353','#ffa34016','#62200154'));
  c.font='900 311px STKaiti,KaiTi,SimSun,"Noto Serif CJK SC",SC,serif';
  c.textAlign='center';c.textBaseline='middle';
  for(const [off,col] of [[5,'#ffeb96'],[-5,'#561307'],[0,red?lin(-30,-146,35,135,'#dd3413','#9e1b08','#700800'):'#211516']]){
   c.fillStyle=col;c.fillText(label,0,-6+off,345);
  }
  c.restore();
 }
 c.fillStyle=lin(0,0,0,h,'#431813','#d98a40','#7a351a','#42180d');c.fillRect(0,0,w,h);
 c.save();c.translate(411,590);c.scale(1,.7);c.rotate(-.27);
 wood(850,970,1200);
 c.beginPath();
 for(let i=-2;i<3;i++){c.moveTo(i*560,-1250);c.lineTo(i*560,1250);c.moveTo(-1240,i*560);c.lineTo(1240,i*560)}
 c.moveTo(-560,-560);c.lineTo(560,560);c.moveTo(-560,560);c.lineTo(560,-560);
 c.strokeStyle='#411811bd';c.lineWidth=7;c.stroke();c.restore();
 blurred(12,()=>{
  stone(77,44,154,'士',false,-.17);
  stone(656,174,197,'将',false,-.45);
 });
 c.fillStyle=lin(0,0,w,470,'#1c05080a','#1c050839','#15060b7b');c.fillRect(0,0,w,h);
 stone(398,461,274,'帅',true,-.23);
 c.save();c.filter='blur(12px)';c.fillStyle='#451507';ellipse(150,1000,378,194,'#7c3611');c.restore();
 c.fillStyle=rad(390,457,592,'#fff2b000','#ffb46700','#35100530','#240708c9');c.fillRect(0,0,w,h);
 c.fillStyle=rad(26,202,475,'#ffcb6877','#ffab3640','#fd9b3900');c.fillRect(0,0,w,h);
 for(let i=0;i<80;i++){
  const x=rand()*845,y=rand()*804,r=rand()*3;
  if((x-405)**2+(y-480)**2<75600)continue;
  ellipse(x,y,r,r,'#ffd58293');
 }
}
