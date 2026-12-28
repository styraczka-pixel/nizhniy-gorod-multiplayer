/**
 * Drydock Works 07 / «Насосна 07». Original fictional facility layout.
 * Left/right in X, up in Y, front of hall at +Z. One unit = one game metre.
 * Only this file defines static collision, floor elevations and navigable portals.
 * No external assets or runtime dependencies; shared by browser & Node.
 */
export const BOUNDS = Object.freeze({minX:-40,maxX:40,minZ:-40,maxZ:40});
export const HALL = Object.freeze({xmin:-22,xmax:22,zmin:-15,zmax:15,upperY:4.2,eaveY:8.9});
export const MENU_VIEW = Object.freeze({
  // Avatar placement is optional. Its feet must be at ground height.
  position:[26.9,3.8,31.5],target:[0.5,4.4,1.3],
  avatar:[21.1,0,26.8],avatarYaw:.72,
  overview:[37,18,35],overviewTarget:[0,4.0,-1.0]
});
export const SOLIDS=[], SURFACES=[], WALL_BAYS=[], WINDOW_FRAMES=[], PROPS=[], STAIRS=[], DOORS=[], FOLIAGE_PATCHES=[];
const EPS=.001;
function box(id,x0,x1,y0,y1,z0,z1,mat='concrete',kind='structure',sup=false,render=true) {
  const b={id,minX:x0,maxX:x1,minY:y0,maxY:y1,minZ:z0,maxZ:z1,mat,kind,render}; SOLIDS.push(b);
  if(sup) surface(id+'-top',x0,x1,z0,z1,y1,mat);
  return b;
}
function surface(id,x1,x2,z1,z2,y,mat,axis,y2) {
  const s={id,x1,x2,z1,z2,y,mat}; if(axis){s.axis=axis;s.y2=y2;} SURFACES.push(s);return s;
}
function slab(id,x0,x1,z0,z1,y,thick,mat,kind='slab') {
  return box(id,x0,x1,y-thick,y,z0,z1,mat,kind,true);
}
// True hole through the ground and the production-hall slab. The chamber under
// the north floor consequently has both a lower floor and a walkable ceiling.
slab('west-yard',-40,-22,-40,40,0,.24,'earth','ground');
slab('east-yard',22,40,-40,40,0,.24,'earth','ground');
slab('north-yard',-22,22,-40,-15,0,.24,'earth','ground');
slab('south-yard',-22,22,15,40,0,.24,'earth','ground');
slab('floor-w',-22,10,-15,15,0,.24,'floor','ground');
slab('floor-e',14,22,-15,15,0,.24,'floor','ground');
slab('floor-n',10,14,-15,-5,0,.24,'floor','ground');
slab('floor-s',10,14,5,15,0,.24,'floor','ground');
slab('pump-cellar',3,18,-12.6,-5,-3.2,.30,'wetConcrete');
surface('ramp-cellar',10,14,-5,5,-3.2,'wetConcrete','z',0);
STAIRS.push({id:'ramp-cellar',x1:10,x2:14,z1:-5,z2:5,y:-3.2,y2:0,axis:'z',isRamp:true});
box('cellar-w',2.7,3,-3.35,-.2,-12.9,-4.75,'brick','wall');
box('cellar-e',18,18.3,-3.35,-.2,-12.9,-4.75,'brick','wall');
box('cellar-n',3,18,-3.35,-.2,-12.92,-12.6,'concrete','wall');
box('cellar-sw',3,10,-3.35,-.2,-5,-4.73,'brick','wall');
box('cellar-se',14,18,-3.35,-.2,-5,-4.73,'brick','wall');
box('ramp-retain-w',9.75,10,-3.4,.02,-5,5,'wetConcrete','retaining');
box('ramp-retain-e',14,14.25,-3.4,.02,-5,5,'wetConcrete','retaining');
// Two damaged upper galleries connected through the north landing and a suspended inspection bridge.
slab('north-loft',-21.7,21.7,-14.72,-9.4,4.2,.25,'floor');
slab('west-loft',-21.7,-16.2,-9.4,10.5,4.2,.22,'tread');
slab('east-loft',16.3,21.7,-9.4,11.55,4.2,.22,'tread');
slab('inspection-bridge',-16.2,16.3,-1.35,.8,4.2,.18,'tread');
function stair(id,x1,x2,z1,z2,y,y2,axis) {
 surface(id,x1,x2,z1,z2,y,'tread',axis,y2);STAIRS.push({id,x1,x2,z1,z2,y,y2,axis,isRamp:false});
}
stair('west-stair',-11.4,-8.25,-9.4,.85,4.2,0,'z');
stair('east-stair',6.25,16.3,7.6,10.55,0,4.2,'x');
const faces=[
 ['S','x',15,[-22,-15,-8.3,-2.5,4.6,10.5,16.2,22],['window','breach','window','gate','window','panel','window']],
 ['N','x',-15,[-22,-15,-9,-3,3,9,15.5,22],['window','service','window','panel','gate','window','window']],
 ['W','z',-22,[-15,-9,-3,3,9,15],['window','panel','service','window','window']],
 ['E','z',22,[-15,-9,-3,3.9,9.3,15],['window','window','breach','panel','window']]
];
// Shared window-frame dimensions keep narrow rendered steel stiles and cross
// members in sync with game-world collision. Glass fragments are decor.
export function windowFrameSpec(bay){
 const {axis,k,a,b,face}=bay,dx=axis==='x',dir=face==='S'||face==='E'?1:-1;
 const sy=(dx?2.08:2.36)+.18,ey=7.76,nx=5,ny=3,lo=a+.32,hi=b-.32,wi=hi-lo,dv=(ey-sy)/ny,du=wi/nx;
 const pieces=[];
 function part(type,u,y,v,w,h,d,mat,tint){
  const pos=dx?[u,y,k+dir*v]:[k+dir*v,y,u];
  const size=dx?[w,h,d]:[d,h,w];
  pieces.push({id:bay.id+'-frame-'+type,pos,size,mat,tint});
 }
 part('sill', (a+b)/2,sy+.06,.03,wi,.15,.28,'steel',.92);
 part('head', (a+b)/2,ey-.06,.04,wi,.17,.27,'iron',.88);
 for(let j=0;j<=nx;j++)part('stile-'+j,lo+j*du,(ey+sy)/2,.035,j===0||j===nx?.15:.074,ey-sy,.15,'paint',.76);
 for(let j=1;j<ny;j++)part('cross-'+j,(a+b)/2,sy+j*dv,.03,wi,.09,.13,'paint',.78);
 return {sy,ey,nx,ny,lo,hi,wi,dv,du,pieces};
}
export function aabbOfPiece(p,kind='windowFrame') {
 const [x,y,z]=p.pos,[w,h,d]=p.size;
 return {id:p.id,minX:x-w*.5,maxX:x+w*.5,minY:y-h*.5,maxY:y+h*.5,minZ:z-d*.5,maxZ:z+d*.5,mat:p.mat,kind,render:false};
}
function faceBox(id,axis,k,a,b,y0,y1,t,mat,kind,support=false) {
 if(b-a<.025||y1-y0<.025)return;
 return axis==='x'?box(id,a,b,y0,y1,k-t/2,k+t/2,mat,kind,support):box(id,k-t/2,k+t/2,y0,y1,a,b,mat,kind,support);
}
for(const [face,axis,k,cuts,types] of faces){
 for(let i=0;i<types.length;i++){
  const a=cuts[i],b=cuts[i+1],type=types[i], id=face+i;
  const u=(a+b)/2, w=b-a;
  const entry=['gate','service','breach'].includes(type);
  const heightLimit= type==='gate'?5.15:type==='service'?2.86:5.72;
  const width=type==='service'?2.32:type==='gate'?w-1.10:w-1.55, wa=u-width/2,wb=u+width/2;
  WALL_BAYS.push({id,face,axis,k,a,b,type,openA:wa,openB:wb,entryHeight:heightLimit});
  if(type==='panel') faceBox(id+'-panel',axis,k,a,b,0,8.35,.40,face==='S'?'paint':'brick','wall');
  else if(entry){
   faceBox(id+'-jamb-a',axis,k,a,wa,0,8.35,.43,'brick','wall');
   faceBox(id+'-jamb-b',axis,k,wb,b,0,8.35,.43,'brick','wall');
   faceBox(id+'-lintel',axis,k,wa,wb,heightLimit,8.35,.40,type==='breach'?'brick':'concrete','wall');
   if(type==='service') DOORS.push({id:'door-'+id,x:axis==='x'?u:k,y:0,z:axis==='z'?u:k,width,height:heightLimit,axis,hinge:-1});
  }else{
   const sill=(face==='W'||face==='E')?2.36:2.08;
   faceBox(id+'-plinth',axis,k,a,b,0,sill,.43,'brick','wall',true);
   faceBox(id+'-sill',axis,k,a+.13,b-.13,sill,sill+.16,.55,'concrete','sill',true);
   faceBox(id+'-head',axis,k,a,b,7.80,8.4,.39,'brick','wall');
   const frame=windowFrameSpec(WALL_BAYS.at(-1));WINDOW_FRAMES.push(...frame.pieces);
   for(const p of frame.pieces)SOLIDS.push(aabbOfPiece(p));

  }
  faceBox(id+'-crown',axis,k,a,b,8.35,8.88,.62,'concrete','beam');
 }
 for(let i=0;i<cuts.length;i++){
  const v=cuts[i], edge=v===cuts[0]||v===cuts[cuts.length-1];
  if(edge && (face==='W'||face==='E'))continue;
  faceBox(face+'-pier-'+i,axis,k,v-.26,v+.26,0,8.85,.69,'concrete','column',true);
 }
}
for(const x of [-14.45,0,14.85]) for(const z of [-8.15,5.55]){
 box('pier'+x+':'+z,x-.34,x+.34,0,8.63,z-.41,z+.41,'concrete','column',true);
}
function prop(id,type,x,z,w,d,h,angle=0,y=0,style=0) {
 const p={id,type,x,z,w,d,h,angle,y,style};PROPS.push(p);
 const sx=Math.abs(Math.cos(angle))*w + Math.abs(Math.sin(angle))*d;
 const sz=Math.abs(Math.cos(angle))*d + Math.abs(Math.sin(angle))*w;
 box(id,x-sx/2,x+sx/2,y,y+h,z-sz/2,z+sz/2,'steel','prop',true,false);return p;
}
// Historical context: transfer pumps, intake filters, an overhead travelling crane, and a loading court.
prop('press-a','pump',-4.9,3.9,4.8,2.50,2.05);
prop('press-b','pump',-5.0,-5.7,4.7,2.48,2.03);
prop('press-c','press',6.00,-8.05,3.1,1.92,2.2);
prop('switchgear-bank','cabinet',-18.9,-11.73,3.95,.8,2.37,0,0,1);
prop('switchgear-b','cabinet',19.85,5.3,.85,2.4,2.0);
prop('cellar-switchgear','cabinet',5.35,-11.75,3.10,.83,2.08,0,-3.2,1);
prop('cellar-filter','press',15.8,-10.65,2.15,1.70,1.80,0,-3.2);
prop('upper-case','crate',-17.5,-11.60,1.8,1.3,1.28,0,4.2);
prop('upper-lockers','cabinet',17.95,-13.1,3.0,.73,1.98,0,4.2,2);
prop('stack-a','crate',10.26,13.07,2.1,1.45,1.48);
prop('stack-b','crate',8.55,13.1,1.25,1.2,.95);
prop('bunker-s','barrier',-10.3,24.9,5.5,.9,1.22);
prop('bunker-s2','barrier',-4.0,25.0,4.0,.91,1.05);
prop('bunker-n','barrier',8,-24.95,6.15,.88,1.18);
prop('bunker-n2','barrier',15.1,-24.95,4.2,.88,1.14);
prop('south-pallet','crate',15.0,25.6,2.1,1.62,1.55);
prop('south-bins','barrel-bank',13.7,22.72,2.22,1.25,1.10);
prop('yard-vehicle','truck',-24.65,22.75,3.05,7.60,2.15);
prop('east-vehicle','wagon',31.15,-7.2,2.8,6.65,1.80);
prop('east-steel','pipe-stack',28.0,7.90,2.25,5.8,1.62);
prop('north-pallet','crate',-14.65,-22.3,2.3,1.65,1.57);
prop('east-pallet','crate',27.15,-19.2,1.8,1.4,1.28);
prop('west-stack','crate',-31.4,5.2,2.05,1.42,1.47);
prop('outside-filter-a','tank',-25.75,-4.30,3.85,3.85,6.75);
prop('outside-filter-b','tank',-25.75,-9.35,3.6,3.6,6.10);
prop('stack-chimney','chimney',-25.9,-15.65,3.65,3.65,23.5);
prop('north-tow','pipe-stack',1.80,-22.4,2.75,5.00,1.48);
prop('west-box','cabinet',-25.25,9.12,2.4,.94,1.90);
prop('bay-drums','barrel-bank',-18.30,8.18,1.90,1.05,1.0);
// Fixed-order clumps: every graphics profile keeps exactly these silhouettes,
// including Potato. Supplemental individual blades are purely decorative.
for(const [x,z,r,h] of [
 [-32,27.5,4.1,1.1],[-28.5,31.35,3.9,1.0],[-13.3,32.2,3.9,.95],[.6,30.5,3.3,.77],[25.8,28.6,4.25,1.14],
 [33,19.5,3.1,1.13],[34.6,9.2,3.5,.89],[34,-16,3.4,1.14],[30,-28,3.7,1.13],[14.5,-32.2,3.95,1.06],
 [-5.7,-31.2,4.2,.99],[-21.5,-25.5,4.1,1.16],[-34,-16.2,3.22,.92],[-33.6,-3.1,3.7,.98],[-31,14,3.7,1.15],
 [-16.8,17.4,2.2,.77],[19.1,17.2,2.25,.78],[19.3,-16.5,2.4,.7],[-18.8,-16.8,2.25,.67],[22.75,11.6,1.7,.79],
 [-20.25,3.1,1.47,.65],[-1.95,-6.8,1.14,.47],[14.7,3.6,1.45,.64],[-10.6,12.9,1.27,.53],
 ]) FOLIAGE_PATCHES.push({x,z,r,h});
// Rail geometry and collision are shared at every quality level. Open spans
// and spaces between actual members remain genuine openings.
export const RAILS=[], RAIL_MEMBERS=[];
function vMix(a,b,x){return a.map((v,i)=>v+(b[i]-v)*x);}
export function railMemberSpec(id,p,q,down=.90,paint=true){
 const out=[],length=Math.hypot(...q.map((v,i)=>v-p[i])),n=Math.max(1,Math.ceil(length/2.0));
 const add=(name,a,b,r0,r1,mat)=>out.push({id:id+'-'+name,a,b,r0,r1,mat,type:'cyl'});
 add('head',p,q,.055,.055,paint?'ochre':'steel');
 for(let i=0;i<=n;i++){const v=vMix(p,q,i/n),u=[v[0],v[1]-down,v[2]];add('post-'+i,u,v,.041,.045,'iron');
  out.push({id:id+'-shoe-'+i,pos:[v[0],v[1]-down+.026,v[2]],size:[.155,.053,.155],mat:'steel',type:'box'});
 }
 add('lower',[p[0],p[1]-down*.47,p[2]],[q[0],q[1]-down*.47,q[2]],.028,.028,'steel');
 return out;
}
function railCollision(m){
 if(m.type==='box'){SOLIDS.push(aabbOfPiece(m,'railMember'));return;}
 const dy=Math.abs(m.a[1]-m.b[1]),len=Math.hypot(...m.a.map((v,i)=>m.b[i]-v)),r=Math.max(m.r0,m.r1);
 // Horizontal rail members have an exact single AABB, vertical posts a single
 // thin upright. Inclined members use short AABB segments so their collision
 // follows the visually sloped tubes instead of becoming a large invisible wall.
 const sloped=dy>.018&&Math.abs(len-dy)>.018,n=sloped?Math.max(1,Math.ceil(dy/.105)):1;
 for(let j=0;j<n;j++){
  const a=vMix(m.a,m.b,j/n),b=vMix(m.a,m.b,(j+1)/n),v=m.b.map((x,i)=>x-m.a[i]),l=Math.hypot(...v)||1;
  // Cylindrical cap extends only radially, perpendicular to its direction.
  const pad=v.map(v=>r*Math.sqrt(Math.max(0,1-(v/l)**2)));
  SOLIDS.push({id:m.id+'-seg-'+j,minX:Math.min(a[0],b[0])-pad[0],maxX:Math.max(a[0],b[0])+pad[0],
   minY:Math.min(a[1],b[1])-pad[1],maxY:Math.max(a[1],b[1])+pad[1],
   minZ:Math.min(a[2],b[2])-pad[2],maxZ:Math.max(a[2],b[2])+pad[2],mat:m.mat,kind:'railMember',render:false});
 }
}
function addRailMembers(id,p,q,down,paint=true){
 const members=railMemberSpec(id,p,q,down,paint);RAIL_MEMBERS.push(...members);
 for(const m of members)railCollision(m);
}
function rail(id,axis,k,a,b,y,h=.95){
 const q={id,axis,k,a,b,y,h};RAILS.push(q);
 const p=axis==='x'?[a,y+h,k]:[k,y+h,a],v=axis==='x'?[b,y+h,k]:[k,y+h,b];
 addRailMembers(id,p,v,h,true);
}
rail('north-ledg1','x',-9.43,-16.04,-11.61,4.2);rail('north-ledg2','x',-9.43,-8.05,-.8,4.2);rail('north-ledg3','x',-9.43,2.1,16.0,4.2);
rail('west-ledg1','z',-16.23,-8.83,-1.65,4.2);rail('west-ledg2','z',-16.23,1.22,5.32,4.2);rail('west-ledg3','z',-16.23,6.6,10.3,4.2);rail('west-end','x',10.46,-21.4,-16.31,4.2);
rail('east-ledg1','z',16.34,-8.93,-1.62,4.2);rail('east-ledg2','z',16.34,1.17,6.95,4.2);rail('east-end','x',11.52,16.45,21.5,4.2);
for(const [i,a,b] of [[0,-16,-8],[1,-6.6,3.6],[2,4.78,16.1]])rail('bridge-n-'+i,'x',-1.31,a,b,4.2);
for(const [i,a,b] of [[0,-16,-3.9],[1,-2.5,7.3],[2,8.48,16.1]])rail('bridge-s-'+i,'x',.76,a,b,4.2);
rail('cellar-edge-w','z',9.84,-4.75,4.40,0,.92);rail('cellar-edge-e','z',14.15,-4.75,4.40,0,.92);rail('cellar-edge-end','x',-5.06,9.86,14.12,0,.92);
for(const s of STAIRS){
 if(s.isRamp)continue;
 const {x1,x2,z1,z2,y,y2,axis}=s,ax=axis==='x',sw=ax?z2-z1:x2-x1,span=ax?x2-x1:z2-z1;
 const P=(u,v,h)=>ax?[x1+u,h,z1+v]:[x1+v,h,z1+u];
 for(const [i,side] of [.10,sw-.10].entries())addRailMembers(s.id+'-side-'+i,P(0,side,y+.91),P(span,side,y2+.91),.90,true);
}

export const TREES=[
 [-32.0,26.8,8.7,.32],[-35.55,9.25,8.95,.36],[-34,-19.8,10.1,.39],[-17.9,-27.8,8.15,.28],
 [10.9,-33.5,8.80,.32],[32,-23.9,10.85,.41],[36.2,.95,9.15,.34],[33.5,23.75,8.75,.34],[-12.6,34.9,7.90,.32],
 [-38.4,-34.5,10.2,.42],[36.9,34.6,10.9,.45]
];
for(let i=0;i<TREES.length;i++){const [x,z,h,r]=TREES[i];box('alder-'+i,x-r,x+r,0,h*.64,z-r,z+r,'bark','trunk',false,false);}
export const PUDDLES=[[7.4,21.3,3.39,1.22],[-7.5,19.65,2.4,.84],[-29.0,3.7,2.2,.95],[26.5,-14,2.4,.84],[13.2,-19.3,2.13,.91],
 [-2.5,-2.86,1.65,.84],[3.2,4.46,1.58,.72],[8.00,-9.6,1.65,.79,-3.2]];
export const MUD_PATCHES=[[-26.65,16.9,2.44,1.05],[32.15,-12.1,2.91,1.24],[-21.45,-22.87,2.2,1.0]];
export const GLASS_PATCHES=[[-18.15,13.85,1.22,.63],[20.75,12.35,.67,1.0],[-18.2,-13.9,1.10,.64]];
export function indoorAt(x,z,footY=0){
 if(footY<-.55)return 1;
 return Math.max(0,Math.min(1,Math.min(23.2-Math.abs(x),16.2-Math.abs(z))/2.7));
}
export function doorCollider(d,open=false){
 if(open||!d)return null;
 const hx=d.axis==='x'?d.width/2:.095,hz=d.axis==='z'?d.width/2:.095;
 return {id:d.id,minX:d.x-hx,maxX:d.x+hx,minY:d.y,maxY:d.y+d.height,minZ:d.z-hz,maxZ:d.z+hz,mat:'paint',kind:'door'};
}
export function surfaceY(s,x,z){return !s.axis?s.y:s.y+(s.y2-s.y)*(s.axis==='x'?(x-s.x1)/(s.x2-s.x1):(z-s.z1)/(s.z2-s.z1));}
const surfaceGrid=new Map(), solidGrid=new Map(), CELL=6;
const gridIx=v=>Math.floor((v+42)/CELL), key=(x,z)=>x+32*z;
function insert(grid, r, minX,maxX,minZ,maxZ){
 for(let a=gridIx(minX-.001);a<=gridIx(maxX+.001);a++)for(let b=gridIx(minZ-.001);b<=gridIx(maxZ+.001);b++){
  const k=key(a,b);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(r);
 }
}
for(const s of SURFACES)insert(surfaceGrid,s,s.x1,s.x2,s.z1,s.z2);
for(const s of SOLIDS)insert(solidGrid,s,s.minX,s.maxX,s.minZ,s.maxZ);
export function findSurface(x,z,maxY=Infinity) {
 let best=null, y=-Infinity;
 for(const s of surfaceGrid.get(key(gridIx(x),gridIx(z)))||[]){
  if(x<s.x1-EPS||x>s.x2+EPS||z<s.z1-EPS||z>s.z2+EPS)continue;
  let h=surfaceY(s,x,z);
  if(h<=maxY+EPS && h>y+.00001){y=h;best=s}
 } return best;
}
export function floorHeightAt(x,z,maxFootY=Infinity) {const s=findSurface(x,z,maxFootY);return s?surfaceY(s,x,z):-Infinity;}
export function materialAt(x,z,footY=.3){
 if(!Number.isFinite(x+z+footY))return 'soil';
 const s=findSurface(x,z,footY+.15);if(!s)return 'soil';
 for(const [a,b,w,d] of GLASS_PATCHES)if(Math.abs(footY)<.18&&((x-a)/w)**2+((z-b)/d)**2<1)return 'glass';
 for(const [a,b,w,d] of MUD_PATCHES)if(Math.abs(footY)<.25&&((x-a)/w)**2+((z-b)/d)**2<.87)return 'mud';
 for(const [a,b,w,d,y=0] of PUDDLES)if(Math.abs(y-footY)<.27&&((x-a)/w)**2+((z-b)/d)**2<.77)return 'water';
 for(const p of FOLIAGE_PATCHES)if(Math.abs(footY)<.25&&(x-p.x)**2+(z-p.z)**2<p.r*p.r*.57)return 'grass';
 if(s.mat==='earth')return (Math.abs(x)<20.7&&z>15&&z<32.3)||(Math.abs(z)<18.8&&x>22&&x<30.7)||(x>-13&&x<20&&z<-15&&z>-24.5)?'concrete':'soil';
 return s.mat==='tread'||s.mat==='steel'?'metal':'concrete';
}
export const SPAWNS=[
 {x:23.0,y:0,z:30.3,yaw:.61},{x:-26.9,y:0,z:-25.6,yaw:-2.40},
 {x:-27.8,y:0,z:24.6,yaw:-.89},{x:26.3,y:0,z:-27.6,yaw:2.34},
 {x:1.55,y:0,z:33.7,yaw:.04},{x:-4.8,y:0,z:-28.5,yaw:-3.0}
];
export const SPAWN_PAIRS=[[0,1],[2,3],[4,5]];
const n=(x,z,y=0)=>({x,y,z,links:[]});
export const NAV_POINTS=[
 n(1,28),n(1,17.3),n(1,11.9),n(1,2.7),n(1,-5.2),n(1,-11.8),n(6,-13),n(6,-17.5),n(6,-27.5),                // 0..8
 n(-12,29),n(-21,23),n(-27.7,19),n(-28.5,11.3),n(-28.6,.6),n(-29.5,-11.5),n(-29,-21),n(-22.2,-28.3), // 9..16
 n(17.5,29.8),n(25.5,22),n(25.75,14.85),n(25.6,1),n(26,-10.9),n(24,-22.2),n(20,-27.5),                    // 17..23
 n(-11.56,17.75),n(-11.55,11.7),n(-11.55,3.0),n(-16.5,.4),n(-20,.40),n(-16.5,-5.85),                   // 24..29
 n(-12,-12.4),n(-12,-17.1),n(-10,-25.0),n(20,.3),n(17,2.5),n(12,6.3),n(12,-5.55,-3.2),n(10.55,-9.0,-3.2),//30..37
 n(7.10,-7.8,-3.2),n(-9.8,.85),n(-9.8,-9.42,4.2),n(-9.8,-12.1,4.2),n(-18.5,-10.05,4.2),n(-18.5,-.3,4.2), //38..43
 n(-18.5,6.0,4.2),n(0,-.3,4.2),n(18.9,-.3,4.2),n(18.9,8.95,4.2),n(16.34,8.95,4.2),n(6.23,8.95),               //44..49
 n(10.05,-11.8,4.2),n(18.7,-9.9,4.2),n(-5.4,11.8),n(-16,10.2),n(-15.65,-11.2),n(6.4,-4.4),               //50..55
 n(12,1.25,-1.2),n(-35,-.8),n(33,-1),n(2,34.4),n(2,-32.2),n(12,8.94,2.4),n(-9.8,-4.31,2.11),             //56..62
 n(4.03,-22.6),n(4.04,-26.2),n(-21,27.74),n(-27.82,27.82),n(-14.55,25.15),n(-14.17,23.1),n(15.8,6.35),n(3.42,-7.40),n(3.43,-10.25), //63..71
 n(5.15,8.95),n(5.15,6.30),n(-9.8,1.95) //72..74 stair-end approach, clear of the actual side rails
];
export const NAV_EDGES=[];
const chain = (...p)=> {for(let j=1;j<p.length;j++){let i=p[j-1],k=p[j];NAV_EDGES.push([i,k]);NAV_POINTS[i].links.push(k);NAV_POINTS[k].links.push(i);}};
chain(0,1,2,3,4,5,6,7,63,64,8);chain(0,9,10,65,66,11,12,13,14,15,16,32,8,23,22,21,20,19,18,17,0);
chain(9,67,68,24,25,26,27,28,13);chain(25,52,2,49,72,73,35,69,34,33,20);chain(26,39,74,3);chain(27,29,54,30,31,32);
chain(5,30);chain(4,55,70,71,6);chain(35,56,36,37,38);chain(39,62,40,41,42,43,44);chain(43,45,46,47,48,61,49);
chain(41,50,51,46);chain(10,24);chain(26,53,25);chain(57,13);chain(58,20);chain(59,0);chain(60,8);
