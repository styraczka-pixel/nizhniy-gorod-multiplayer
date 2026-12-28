/** Original, deterministic static-mesh compiler. Face UVs are projected in metres.
 * Work is merged per material and spatial sector instead of a draw call per bolt. */
import * as T from 'three';
export const vec=(x,y,z)=>[x,y,z], plus=(a,b)=>a.map((v,i)=>v+b[i]), minus=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,k)=>a.map(v=>v*k);
export const unit=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
export function random(seed=48284){let n=seed>>>0;return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}}
export const combine=(c,n)=>Array.isArray(c)?[c[0]*n,c[1]*n,c[2]*n]:[c*n,c*n,c*n];
const TRGB=new Map();
export function tint(s,n=1){if(typeof s==='number' && s<=2)return [s*n,s*n,s*n];if(Array.isArray(s))return combine(s,n);if(!TRGB.has(s))TRGB.set(s,new T.Color(s).toArray());return combine(TRGB.get(s),n);}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export class Kit {
 constructor(mats,{sector=true}={}){this.mats=mats;this.batch=new Map();this.sector=sector;this.layer='world';this.drawn=0;}
 _buf(m,x,z){let sx=this.sector?(x<-23?-1:x>23?1:0):0,sz=this.sector?(z<-17?-1:z>17?1:0):0,tag=this.layer+'|'+m+'|'+sx+':'+sz;
  let b=this.batch.get(tag);if(!b){b={m,p:[],n:[],uv:[],c:[],idx:[],layer:this.layer,tag};this.batch.set(tag,b)}return b;}
 face(m,pts,c=1,uv,ns){
  const n=unit(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0])));if(Math.hypot(...n)<.1) return;
  const x=pts.reduce((a,v)=>a+v[0],0)/pts.length, z=pts.reduce((a,v)=>a+v[2],0)/pts.length, b=this._buf(m,x,z),i=b.p.length/3,scale=this.mats[m]?.userData.tile||3.2;
  const major=Math.abs(n[1])>.60?1:Math.abs(n[0])>Math.abs(n[2])?0:2, vc=typeof c==='number'||typeof c==='string'?tint(c):c;
  for(let j=0;j<pts.length;j++){
   const p=pts[j],normal=ns?ns[j]:n;
   const shade=this.layer==='world'||this.layer==='fine'?
    (p[1]<-.1?.83:1)*((Math.abs(p[0])<21.99 && Math.abs(p[2])<14.99)?(.83+.12*clamp((p[1]+.3)/8,0,1)):1)*
    (n[1]<-.6?.81:1):1;
   b.p.push(...p);b.n.push(...normal);b.uv.push(...(uv?uv[j]:major===1?[p[0]/scale,-p[2]/scale]:major===0?[-p[2]/scale,p[1]/scale]:[p[0]/scale,p[1]/scale]));
   const nearFloor=(!uv&&Math.abs(n[1])<.56&&p[1]>=0&&p[1]<.3)?.81:1;
   b.c.push(vc[0]*shade*nearFloor,vc[1]*shade*nearFloor,vc[2]*shade*nearFloor);
  }
  for(let j=1;j<pts.length-1;j++)b.idx.push(i,i+j,i+j+1);this.drawn+=pts.length-2;
 }
 box(x,y,z,w,h,d,m,c=1){
  const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;if(w<=.001||h<=.001||d<=.001)return;
  const a=[x0,y0,z0],b=[x1,y0,z0],cc=[x1,y1,z0],dd=[x0,y1,z0],e=[x0,y0,z1],f=[x1,y0,z1],g=[x1,y1,z1],hh=[x0,y1,z1];
  this.face(m,[b,a,dd,cc],c);this.face(m,[e,f,g,hh],c);this.face(m,[a,e,hh,dd],c);this.face(m,[f,b,cc,g],c);this.face(m,[dd,hh,g,cc],c);this.face(m,[e,a,b,f],c);
 }
 beam(a,b,w,h,m,c=1){
  const d=unit(minus(b,a)),u=mul(unit(Math.abs(d[1])>.97?cross(d,[1,0,0]):cross(d,[0,1,0])),w*.5),v=mul(unit(cross(d,u)),h*.5);
  const corners=p=>[plus(plus(p,u),v),plus(minus(p,u),v),minus(minus(p,u),v),plus(minus(p,v),u)];
  const p=corners(a),q=corners(b);for(let n=0;n<4;n++)this.face(m,[p[n],p[(n+1)%4],q[(n+1)%4],q[n]],c);
  this.face(m,p.slice().reverse(),c);this.face(m,q,c);
 }
 cyl(a,b,r,rt,m,sides=12,c=1,cap=true){
  const axis=minus(b,a),len=Math.hypot(...axis);if(len<.001)return;
  const d=unit(axis),u=unit(Math.abs(d[1])>.96?cross(d,[1,0,0]):cross(d,[0,1,0])),v=cross(d,u);const lo=[],hi=[],norm=[];
  for(let j=0;j<sides;j++){let t=j*2*Math.PI/sides,R=plus(mul(u,Math.cos(t)),mul(v,Math.sin(t)));lo.push(plus(a,mul(R,r)));hi.push(plus(b,mul(R,rt)));norm.push(unit(plus(R,mul(d,(r-rt)/len))))}
  const tile=this.mats[m]?.userData.tile||2.5;
  for(let j=0;j<sides;j++){let k=(j+1)%sides,s=2*Math.PI*r/tile, t0=s*j/sides,t1=s*(j+1)/sides;this.face(m,[lo[j],lo[k],hi[k],hi[j]],c,[[t0,0],[t1,0],[t1,len/tile],[t0,len/tile]],[norm[j],norm[k],norm[k],norm[j]]);}
  if(cap){this.face(m,lo.slice().reverse(),c);this.face(m,hi,c)}
 }
 ring(center,axis,r,t,m,c=1,sides=16){ // economical connected tube; e.g. handwheel
  const d=unit(axis),u=unit(Math.abs(d[1])>.95?cross(d,[1,0,0]):cross(d,[0,1,0])),v=cross(d,u),pts=[];
  for(let j=0;j<sides;j++){let a=2*Math.PI*j/sides;pts.push(plus(center,plus(mul(u,Math.cos(a)*r),mul(v,Math.sin(a)*r))))}
  for(let j=0;j<sides;j++)this.cyl(pts[j],pts[(j+1)%sides],t,t,m,5,c,false);return pts;
 }
 oval(x,y,z,rx,ry,rz,m,c=1,sides=9,rings=5,jitter=0,seed=1){
  const r=random(seed),amp=Array.from({length:sides},()=>1+(r()-.5)*jitter),p=[],n=[];
  for(let k=0;k<=rings;k++){p[k]=[];n[k]=[];const lat=-Math.PI*.499+Math.PI*.998*k/rings;for(let j=0;j<sides;j++){
   const lon=j*Math.PI*2/sides,cx=Math.cos(lon)*Math.cos(lat),cy=Math.sin(lat),cz=Math.sin(lon)*Math.cos(lat);
   p[k][j]=[x+cx*rx*amp[j],y+cy*ry,z+cz*rz*amp[j]];n[k][j]=unit([cx/rx,cy/ry,cz/rz]);
  }}
  for(let k=0;k<rings;k++)for(let j=0;j<sides;j++){let v=(j+1)%sides;this.face(m,[p[k][j],p[k+1][j],p[k+1][v],p[k][v]],c,null,[n[k][j],n[k+1][j],n[k+1][v],n[k][v]]);}
 }
 card(m,x,y,z,w,h,a,c=1,lean=0,bot=true){const vx=Math.cos(a)*w*.5,vz=Math.sin(a)*w*.5,ly=bot?y:y-h/2,hy=ly+h,
  dx=-Math.sin(a)*lean,dz=Math.cos(a)*lean;
  this.face(m,[[x-vx,ly,z-vz],[x+vx,ly,z+vz],[x+vx+dx,hy,z+vz+dz],[x-vx+dx,hy,z-vz+dz]],c,[[0,0],[1,0],[1,1],[0,1]]);
 }
 flush(group){
  const created=[];
  for(const b of this.batch.values()){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3));geo.setIndex(b.idx);geo.computeBoundingSphere();geo.computeBoundingBox();
   const mat=this.mats[b.m];if(!mat)throw Error('Missing world material '+b.m);
   if(['grass','shrub'].includes(b.m)){geo.boundingSphere.radius+=.09;geo.boundingBox.expandByScalar(.09);}
   const mesh=new T.Mesh(geo,mat);mesh.name='Works07 / '+b.tag;mesh.castShadow=mat.userData.casts!==false;mesh.receiveShadow=mat.userData.receives!==false;mesh.renderOrder=mat.userData.order||0;mesh.userData.layer=b.layer;mesh.userData.mat=b.m;group.add(mesh);created.push(mesh);
  }this.batch.clear();return created;
 }
}
