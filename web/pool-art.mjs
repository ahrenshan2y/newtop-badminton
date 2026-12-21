// A one-off, layered macro view. The distant balls and the cue are on
// separate focal planes, with the narrow band of sharp felt under the eight.
export function drawPoolPoster(canvas){
 const w=840,h=1120,tau=2*Math.PI;
 canvas.width=w;canvas.height=h;
 let c=canvas.getContext('2d'),seed=9183517;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grad=(g,colors)=>{
  colors.forEach((v,i)=>Array.isArray(v)?g.addColorStop(...v):g.addColorStop(i/(colors.length-1),v));
  return g;
 };
 const lin=(x,y,a,b,...colors)=>grad(c.createLinearGradient(x,y,a,b),colors);
 const rad=(x,y,r,...colors)=>grad(c.createRadialGradient(x,y,0,x,y,r),colors);
 function oval(x,y,a,b,color,angle=0){
  c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fillStyle=color;c.fill();
 }
 function path(color,draw){
  c.beginPath();draw();c.fillStyle=color;c.fill();
 }
 function wash(x,y,a,b,color,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(a,b);
  oval(0,0,1,1,rad(0,0,1,color,color+'00'));c.restore();
 }
 const layer=canvas.ownerDocument?.createElement('canvas')||new canvas.constructor(w,h);
 layer.width=w;layer.height=h;
 function defocus(blur,draw){
  const dst=c;c=layer.getContext('2d');c.clearRect(0,0,w,h);
  draw();c=dst;
  c.save();c.filter='blur('+blur+'px)';c.drawImage(layer,0,0);c.restore();
 }
 c.fillStyle=lin(0,90,175,1120,'#021f27','#03817d','#0dad99','#074e4e','#042c36');
 c.fillRect(0,0,w,h);
 wash(250,567,800,550,'#24c7aa',-.25);
 // Back rail, reflected strip lights and distant specular highlights.
 defocus(13,()=>{
  c.save();c.rotate(-.08);
  c.fillStyle=lin(0,0,0,310,'#000714','#031823','#041c21','#013d41','#017170','#013438');
  c.fillRect(-60,-30,1030,294);
  c.fillStyle=lin(0,135,0,187,'#092024','#7bab95','#2b4d43','#020d13');
  c.fillRect(-40,125,1050,58);
  c.fillStyle='#39d0b1';c.fillRect(-40,200,1050,8);
  for(let i=0;i<32;i++){
   const r=6+rnd()*24;
   c.globalAlpha=.16+rnd()*.71;
   oval(rnd()*900,rnd()*130,r,r,rnd()<.48?'#74fff0':'#ffce87');
  }
  c.restore();
 });
 // A tile of tiny horizontal fibres recedes out of focus towards both rails.
 const nap=c.createImageData(224,160);
 for(let i=0;i<nap.data.length;i+=4){
  const bright=rnd()>.48;
  nap.data[i]=bright?166:0;nap.data[i+1]=bright?255:24;nap.data[i+2]=bright?232:30;
  nap.data[i+3]=rnd()**2*(bright?48:68);
 }
 const tile=canvas.ownerDocument?.createElement('canvas')||new canvas.constructor(224,160);
 tile.width=224;tile.height=160;tile.getContext('2d').putImageData(nap,0,0);
 c.save();c.translate(-60,10);c.rotate(-.081);c.scale(1.38,.84);
 c.fillStyle=c.createPattern(tile,'repeat');
 for(let y=330;y<1430;y+=12){
  c.globalAlpha=Math.max(0,1-Math.abs(y-848)/480);
  c.fillRect(-120,y,1000,12);
 }
 c.restore();

 function shadow(x,y,r){
  c.save();c.translate(x,y+r*.91);c.scale(r,r);
  c.globalAlpha=.68;wash(.47,-.02,1.56,.36,'#001017',.093);
  c.globalAlpha=.85;wash(.1,.025,.92,.19,'#000711');
  c.globalAlpha=.99;wash(.02,.066,.5,.1,'#000307');
  wash(.01,.08,.28,.05,'#000307');
  c.restore();
 }
 function distant(x,y,r,colors,number,tilt){
  shadow(x,y,r);
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(r,r);
  oval(0,0,1,1,rad(-.41,-.5,1.56,...colors));
  oval(.18,.1,.414,.43,'#fffae7');
  c.font='700 100px Arial,sans-serif';c.textAlign='center';c.fillStyle='#130b07';
  c.save();c.scale(.008,.008);c.fillText(number,22,47);c.restore();
  c.fillStyle='#ffffffda';c.fillRect(-.52,-.72,.38,.115);
  oval(-.63,-.43,.05,.106,'#fff5df',.45);
  c.restore();
 }
 defocus(13,()=>{
  distant(46,235,177,['#ffedbc','#ffc136','#ca6d01','#571800'],'1',-.24);
  distant(810,201,156,['#ffdabb','#ff5434','#b51210','#410916'],'3',.31);
 });
 // A slant of light on a maple shaft with ivory ferrule and blue chalk.
 defocus(5,()=>{
  c.save();c.translate(153,570);c.rotate(2.19);
  c.globalAlpha=.44;c.fillStyle='#001d1f';c.fillRect(47,-48,728,38);c.globalAlpha=1;
  c.fillStyle=lin(0,-57,0,57,'#422312','#9e5e37','#fbd399','#ffe0ac','#daa569','#915528','#392314');
  path(c.fillStyle,()=>{c.moveTo(100,-33);c.lineTo(760,-59);c.lineTo(760,59);c.lineTo(100,33)});
  for(let i=0;i<58;i++){
   c.fillStyle=i%2?'#49261133':'#fff0c428';
   c.fillRect(110+rnd()*180,rnd()*72-36,390+rnd()*290,1.2);
  }
  c.fillStyle=lin(0,-33,0,33,'#694f36','#fff6da','#e1d3ac','#756148');
  c.fillRect(17,-33,95,66);
  c.fillStyle='#251919';c.fillRect(5,-33,14,66);
  oval(5,0,8,33,'#76afc5');c.restore();
 });
 const x=447,y=465,r=268;
 shadow(x,y,r);
 c.save();c.translate(x,y);c.scale(r,r);
 oval(0,0,1,1,rad(-.38,-.55,1.54,'#5b727f','#1e303e','#0b121e','#01040c','#020812'));
 c.clip();
 // Curved edge falloff and low-angle reflections of cloth and nearby balls.
 oval(0,0,1,1,rad(0,-.045,1.04,'#00000000',[.7,'#00010242'],[.93,'#020a11be'],'#799a9d'));
 c.save();c.globalAlpha=.75;
 wash(.08,.84,1.03,.19,'#097c71',-.12);
 wash(-.7,.67,.5,.102,'#32a09d',.54);
 wash(.76,.52,.45,.087,'#14837c',-.83);
 wash(-.94,-.02,.094,.36,'#d39038',.07);
 wash(.925,-.211,.076,.24,'#cb3c1e',.31);
 c.restore();
 path(lin(.1,.51,.1,.95,'#04131900','#010707bc'),()=>{
  c.moveTo(-1,.37);c.bezierCurveTo(-.77,.68,-.19,1,.28,.8);c.quadraticCurveTo(.75,.63,.94,.38);
  c.lineTo(.9,1.3);c.lineTo(-1,1.3);
 });
 // The ivory medallion and the eight are under the same glossy clearcoat.
 c.save();c.translate(.11,.01);c.rotate(-.235);c.scale(.988,1);
 oval(0,0,.427,.427,'#151c21');
 oval(0,0,.42,.42,rad(-.18,-.21,.68,'#fffef1','#f5f3e5','#d8ddd5','#9eb7b4'));
 c.fillStyle=lin(0,-.34,0,.34,'#1c2026','#04060b','#0a0c11');
 c.beginPath();
 const loop=(v,a,b)=>{c.moveTo(a,v);c.ellipse(0,v,a,b,0,0,tau)};
 loop(-.129,.179,.154);loop(.119,.201,.174);
 c.fill('nonzero');
 // Polished openings in the top and bottom counters of the digit.
 oval(0,-.129,.078,.073,'#f9f8ec');oval(0,.119,.092,.087,'#e1e4dc');
 c.restore();
 // Arced window panes on the dome. A diffused bloom surrounds the sharp
 // reflection, and a row of smaller pin lights runs across the far side.
 c.save();c.globalAlpha=.49;
 wash(-.31,-.6,.65,.274,'#c7e9ff',-.39);
 wash(.51,-.654,.45,.14,'#579aba',.42);c.restore();
 c.save();c.globalAlpha=.31;
 path(lin(-.74,-.45,.19,.05,'#abcdea','#cde9ff5e','#afd4df00'),()=>{
  c.moveTo(-.89,-.116);c.bezierCurveTo(-.49,-.41,.03,-.33,.68,-.21);
  c.lineTo(.64,-.08);c.bezierCurveTo(.12,-.17,-.41,-.29,-.89,-.116);
 });
 c.restore();
 const pane=lin(-.71,-.41,.03,-.74,'#b3d4de','#ffffff','#f7fcff','#c4d9e7');
 for(let i=0;i<4;i++){
  const a=-.716+i*.17,b=a+.157;
  const top=u=>-.773+.57*(u+.045)**2;
  const base=u=>top(u)+.131-.066*u;
  path(pane,()=>{
   c.moveTo(a,top(a));c.quadraticCurveTo((a+b)/2,top((a+b)/2)-.005,b,top(b));
   c.lineTo(b+.042,base(b));c.quadraticCurveTo((a+b)/2+.035,base((a+b)/2)-.005,a+.032,base(a));
  });
 }
 for(let j=0;j<7;j++){
  const u=.29+.087*j,v=-Math.sqrt(.83**2-u*u);
  c.save();c.globalAlpha=.82-j*.075;
  oval(u,v,.034,.011,'#e9ffff',Math.atan2(u,-v));
  wash(u,v,.094,.066,'#8bdcf9');c.restore();
 }
 oval(-.723,-.305,.021,.046,'#f3ffff',.36);
 oval(-.755,-.224,.011,.022,'#e9ffff',.36);
 c.save();c.globalAlpha=.5;
 for(let i=0;i<42;i++){
  const u=rnd()*.68-.79,v=rnd()*.51-.79;
  oval(u,v,.0009+rnd()*.0019,.0009,'#def4ff',u+v);
 }
 c.restore();
 path(lin(-1,0,1,0,'#bbfaff','#ffffff85','#73ffff4d'),()=>{
  c.moveTo(-.972,-.23);c.bezierCurveTo(-.87,-.79,-.127,-1.255,.548,-.84);
  c.bezierCurveTo(-.094,-1.209,-.842,-.775,-.972,-.23);
 });
 c.restore();
 // A foreground ball catches warm spill just outside the focal plane.
 defocus(21,()=>{
  const g=rad(790,659,482,'#efffff','#e7e5d7','#9ea8a3','#486660','#142b2e');
  oval(1009,970,364,364,g);
  oval(802,737,53,18,'#ffffffcd',-.53);
 });
 c.fillStyle=rad(418,486,708,'#000f1900',[.52,'#000f1900'],'#00101bc4');
 c.fillRect(0,0,w,h);
}
