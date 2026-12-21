import * as T from './three.mjs';
import {frames} from './fight-frames.mjs';

// Each profile uses the unmodified, right-facing portrait in the existing
// action atlas. A flat cheek keeps the nose, glasses and hairline legible.
// Bounds are relative to the first cell. The lower contour meets the collar.
const profiles=[
 [124,179,134,137,45,158,56,60],
 [96,153,100,103,50,123,61,64],
 [85,148,94,100,53,124,65,68],
 [92,154,96,103,54,130,66,69],
 [72,137,86,90,53,115,62,64],
 [87,142,92,96,49,116,63,66],
 [102,156,109,113,47,135,57,62],
 [72,140,89,97,51,119,61,65],
 [101,156,111,115,53,137,62,66]
];
export function sidePortrait(id,root){
 let panel;
 function create(sheet){
  const [sx,sy]=frames[id][0];
  const [left,right,heel,nape,y0,chin,y1,y2]=profiles[id];
  const width=sheet.naturalWidth,height=sheet.naturalHeight;
  const geometry=new T.BufferGeometry(),xyz=[],uv=[],indices=[];
  const base=(nape+chin)*.5,k=29.4/(y1-(id===8?10:3));
  const outline=[[left,0],[right,0],[right,y0-1],[chin+10,y1-1],
   [chin,y1],[base+3,y2+4],[nape,y0+10],[heel,y0],[left,y0-3]];
  const points=outline.map(point=>new T.Vector2(...point));
  for(const [x,y] of outline){
   xyz.push((x-base)*k,(y1-y)*k-10,0);
   uv.push((x+sx)/width,1-(y+sy)/height);
  }
  for(const tri of T.ShapeUtils.triangulateShape(points,[]))indices.push(...tri);
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const texture=new T.Texture(sheet);
  texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;
  texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map:texture,alphaTest:.47,side:T.DoubleSide});
  panel=new T.Mesh(geometry,mat);
  root.add(panel);
 }
 return (head,p,sheet,preview)=>{
  if(!panel&&sheet&&sheet.naturalWidth)create(sheet);
  // Freely rotating previews need a complete head, as do the armored forms.
  const show=!!panel&&!preview&&!p.form;
  head.visible=!show;
  if(!panel)return;
  panel.visible=show;
  if(!show)return;
  panel.position.copy(head.position);
  panel.position.z+=4;
  panel.rotation.z=head.rotation.z*.82-head.rotation.x*.74;
 };
}
