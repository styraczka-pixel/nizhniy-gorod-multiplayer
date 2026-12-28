import {SOLIDS,WALL_BAYS,STAIRS,RAILS} from '../../shared/world-layout.js';
import {random,unit,minus,mul,plus,mix} from './mesh.js';
const pi=Math.PI;
export function architecture(k){
 const r=random(700781),b=(...p)=>k.box(...p),beam=(...p)=>k.beam(...p),f=(...p)=>k.face(...p),cy=(...p)=>k.cyl(...p);
 for(const q of SOLIDS){
  if(q.render===false) continue;
  let sx=q.maxX-q.minX,sy=q.maxY-q.minY,sz=q.maxZ-q.minZ,x=(q.minX+q.maxX)/2,y=(q.minY+q.maxY)/2,z=(q.minZ+q.maxZ)/2;
  b(x,y,z,sx,sy,sz,q.mat,.89+r()*.17);
  if(q.kind==='column'&&sy>6){
   b(x,.19,z,sx+.20,.39,sz+.20,'wetConcrete');
   b(x,7.94,z,sx+.21,.34,sz+.25,'concrete');
   if(x>-20&&x<20&&z>-14&&z<14){b(x,1.02,z,sx+.014,1.62,sz+.014,'paint',.80);b(x,1.86,z,sx+.016,.092,sz+.016,'ochre',.95);}
  }
 }
 for(const s of WALL_BAYS){
  const {axis,k:o,a,b:z,type,face}=s,dir=face==='S'||face==='E'?1:-1,w=z-a,u=(z+a)/2,dx=axis==='x';
  const P=(u,y,v)=>dx?[u,y,o+dir*v]:[o+dir*v,y,u];
  const box=(u,y,v,w,h,d,m,c=1)=>{const p=P(u,y,v);b(...p,dx?w:d,h,dx?d:w,m,c)};
  const Q=(u0,y0,u1,y1,v,m,c=1,uv=false)=>{
   const p=[P(u0,y0,v),P(u1,y0,v),P(u1,y1,v),P(u0,y1,v)];const coords=[[0,0],[1,0],[1,1],[0,1]];
   // Preserve physical lettering orientation on each exterior and the opposing
   // interior surface. Reversing polygon normals alone mirrors text.
   if((face==='N'||face==='E')!==(v<0))for(const t of coords)t[0]=1-t[0];
   if(face==='N'||face==='E'){p.reverse();coords.reverse();}
   f(m,p,c,uv?coords:undefined);
  };
  if(type==='window'){
   const sy=(dx?2.08:2.36)+.18,ey=7.76,nx=5,ny=3,lo=a+.32,hi=z-.32,wi=hi-lo,dv=(ey-sy)/ny,du=wi/nx;
   // Deep reveals, structural angle and thinner glazing bars. Most holes are
   // left open; glass survives toward jambs instead of random opaque wallpaper.
   box(u,sy+.06,.03,wi,.15,.28,'steel',.92);box(u,ey-.06,.04,wi,.17,.27,'iron',.88);
   for(let j=0;j<=nx;j++)box(lo+j*du,(ey+sy)/2,.035,j===0||j===nx?.15:.074,ey-sy,.15,'paint',.76);
   for(let j=1;j<ny;j++)box(u,sy+j*dv,.03,wi,.09,.13,'paint',.78);
   for(let j=0;j<nx;j++)for(let v=0;v<ny;v++){
    const xx=lo+j*du+.055,yy=sy+v*dv+.052,ww=du-.11,hh=dv-.10,chance=r();
    if(chance<.16){Q(xx,yy,xx+ww,yy+hh,-.015,'glass',.68+r()*.36);continue;}
    if(chance<.52){
     const flip=r()>.5,sx=flip?xx+ww:xx,dr=flip?-1:1,top=r()>.4,sy1=top?yy+hh:yy,dd=top?-1:1;
     const pts=[P(sx,sy1,-.024),P(sx+dr*ww*(.40+r()*.55),sy1,-.024),P(sx+dr*ww*.37,sy1+dd*hh*.15,-.024),P(sx+dr*ww*.30,sy1+dd*hh*.40,-.024),P(sx+dr*ww*.14,sy1+dd*hh*.26,-.024),P(sx,sy1+dd*hh*(.38+r()*.45),-.024)];f('glass',pts,.75+r()*.28);
    }
   }
   if(s.id==='S0')Q(a+.47,.17,z-.52,1.77,.237,'wall-tag',.88,true);
   if((s.id==='S2'||s.id==='E1'||s.id==='N6')){ // planks remain on only three windows
    beam(P(lo+.17,sy+.3,.245),P(hi-.2,sy+1.23,.245),.20,.12,'wood',.95);
    beam(P(lo+.21,sy+.89,.245),P(hi-.14,sy+1.67,.245),.14,.11,'wood',.86);
   }
   // Glazing lintel and its rain-streak path.
   Q(a+.15,sy-1.65,z-.16,sy-.04,.230,'leak',.92,true);
   if(r()<.6)Q(a+.14,.01,z-.36,1.74,.232,'moss',.83,true);
  }else if(type==='breach'){
   // Angular torn masonry and exposed reinforcement sit only in the upper
   // opening and its immediate edges, clear of the actual walkable aperture.
   const aa=s.openA,bb=s.openB,y=s.entryHeight;
   for(let j=0;j<13;j++){const t=j/13,ua=aa+(bb-aa)*t,ub=aa+(bb-aa)*(j+1)/13,ch=(j<2||j>10)?.34+r()*.44:.11+r()*.28;
    const p0=P(ua,y+.015,.211),p1=P(ub,y+.015,.211),p2=P(ub-.09,y-ch,.211),p3=P(ua+.035,y-ch*.54,.211);f('brick',[p0,p1,p2,p3],.90);
    if(j%3===0)cy(P(ua+.07,y-.02,.13),P(ua+.11,y-ch-.39-r()*.35,.12+r()*.13),.016,.014,'steel',5,.89);
   }
   for(let j=0;j<7;j++){
    const side=j%2,uu=side?bb:aa,sg=side?-1:1,y0=1+j*.53;cy(P(uu-sg*.06,y0,.1),P(uu+sg*(.17+r()*.22),y0-(.02+r()*.20),.1),.012,.013,'steel',5,.8);
   }
  }else if(type==='gate'){
   const aa=s.openA,bb=s.openB,hh=s.entryHeight;
   for(const v of [aa,bb])box(v,hh/2,.27,.15,hh,.23,'iron');
   box(u,hh+.14,.34,bb-aa+.35,.36,.43,'sheet',.86);
   // Remaining ribbed steel shutter rolls form a distinct opening silhouette.
   for(let j=0;j<4;j++)box(u,hh-.10-j*.104,.10,bb-aa-.19,.092,.16,'paint',.76+j*.06);
   if(face==='S'){
    box(u,hh+1.05,.247,6.0,1.56,.12,'iron',.88);Q(u-2.95,hh+.33,u+2.95,hh+1.78,.317,'works-sign',1,true);
    for(const v of [aa+.36,bb-.36]){
     beam(P(v,hh+.72,.37),P(v,hh+.10,2.63),.14,.17,'steel');beam(P(v,hh-.58,.27),P(v,hh+.13,2.17),.09,.11,'iron');
    }
    const p=[P(aa-.19,hh+.55,.32),P(bb+.21,hh+.55,.32),P(bb+.21,hh+.15,2.70),P(aa-.19,hh+.15,2.72)];
    f('sheet',p,.80);beam(P(aa-.2,hh+.15,2.72),P(bb+.24,hh+.15,2.72),.14,.15,'steel',.9);
   }
  }else if(type==='service'){
   for(const v of [s.openA,s.openB])box(v,1.48,.24,.135,2.96,.14,'iron',.72);box(u,2.94,.235,s.openB-s.openA+.2,.14,.16,'iron');
   Q(s.openB+.22,1.13,s.openB+1.08,1.65,.23,'warning',.84,true);
  }else if(type==='panel'){
   if(face==='S'){
    Q(a+.59,2.65,z-.58,7.15,.208,'mark07',.96,true);
    Q(a+.11,.12,z-.17,5.84,.216,'leak',.84,true);
   }else if(face==='E'){
    Q(a+.26,3.2,z-.23,5.08,.207,'mark04',.83,true);Q(a+.28,.02,z-.14,3.96,.214,'moss',.75,true);
   }else {Q(a+.34,2.85,z-.32,4.02,.224,'sector-sign',.81,true);Q(a+.10,1.06,z-.06,6.47,.219,'rust-drip',.82,true);}
  }
  // Old wayfinding stripe at the base of surviving, solid walls.
  if(type==='window'||type==='panel'){
   if(r()<.88)Q(a+.30,1.00,z-.30,1.115,.231,'line',.61+r()*.17);
   Q(a+.23,7.55,z-.24,8.31,.221,'rust-drip',.82,true);
  }
  // The sheltered interior has separate runoff and oxidized rain stain
  // decals, offset just from the actual brick face; no flat decals in free air.
  if(type==='window'){
   const sy=(dx?2.08:2.36)+.18;
   Q(a+.13,.09,z-.27,sy-.08,-.228,'moss',.69,true);
   if(r()<.78)Q(a+.33,.09,z-.31,sy-.40,-.231,'leak',.76,true);
   Q(a+.22,7.84,z-.19,8.29,-.217,'rust-drip',.82,true);
  }else if(type==='panel'){
   Q(a+.20,.16,z-.22,6.65,-.224,'leak',.76,true);
   Q(a+.57,1.24,z-.55,2.38,-.228,'sector-sign',.91,true);
  }
  if(r()<.48){
   // Industrial gutter with clamps on the nearest pillar.
   const v=a+.34;cy(P(v,.13,.42),P(v,8.48,.42),.070,.070,'steel',9,.86);
   for(const y of [.44,2.85,5.45,7.95])box(v,y,.40,.20,.10,.12,'iron');
  }
 }
 // Three asymmetric sawtooth northlights, with entire roof panels missing in
 // contiguous islands. Dirt and corrugation follow roof pitch, not stretched UV.
 for(let iz=0;iz<3;iz++){
  const z0=-15+iz*10,zridge=z0+7.82,zend=z0+10,lo=8.98,hi=11.26;
  for(let ix=0;ix<14;ix++){
   const x0=-22.25+ix*3.18,x1=x0+3.18;const hole=(iz===2&&ix>=4&&ix<=7)||(iz===1&&(ix===7||ix===8||ix===12))||(iz===0&&(ix===2||ix===3||ix===10));
   if(!hole){const torn=(ix+iz*3)%9===2;
    const p=[[x0,lo,z0],[x0,hi,zridge],[x1-(torn?.38:0),hi,zridge],[x1,hi-(torn?.43:0),zridge-(torn?1.46:0)],[x1,lo,z0]];
    const uv=p.map(v=>[v[0]/3.4,(v[2]-z0)/3.4]);
    f('sheet',p,.79+r()*.24,uv);
   }else if((ix+iz)%3===0){
    const j0=x0+.12,j1=x1-.30,p=[[j0,lo,z0],[j0,lo+.61,z0+2.04],[j0+.65,lo+.49,z0+1.60],[j0+1.15,lo+.67,z0+2.13],[j1,lo+.32,z0+1.14],[j1,lo,z0]];
    f('sheet',p,.94);
   }
   if(ix%3!==1){const p=[[x0,hi-.03,zridge],[x0,lo+.13,zend],[x1,lo+.13,zend],[x1,hi-.03,zridge]];f('glass',p,.73+r()*.16);}
   beam([x0,hi,zridge],[x0,lo+.05,zend],.08,.11,'iron',.81);
   if(ix%2===0){beam([x0,lo,z0],[x0,hi,zridge],.10,.14,'steel',.87);beam([x0,8.73,z0],[x0,8.73,zend],.11,.16,'iron',.78);beam([x0,8.75,z0+3.0],[x0,hi-.07,zridge],.065,.085,'iron',.79);}
  }
  for(const [y,z] of [[lo,z0],[hi,zridge],[lo,zend]])beam([-22.35,y,z],[22.35,y,z],.17,.23,'steel',.85);
 }
 // Overhead travelling crane and weathered rail girders. Crane location relates
 // visually to the pumps below; this is a fixed industrial set piece.
 for(const x of [-14.45,14.85]){
  beam([x,7.53,-14.5],[x,7.53,14.4],.17,.42,'iron');beam([x,7.31,-14.5],[x,7.31,14.4],.42,.09,'steel');
  for(const z of [-8.15,5.55]){beam([x,6.85,z],[x,7.42,z+1.25],.14,.16,'iron');beam([x,6.85,z],[x,7.42,z-1.28],.14,.16,'iron');}
 }
 for(const z of [1.73,3.22]){
  b(.20,7.73,z,30.05,.43,.20,'ochre',1.18);b(.2,7.45,z,30.1,.125,.53,'ochre');b(.2,7.99,z,30.1,.097,.44,'ochre');
  for(let i=0;i<16;i++){const x=-14.62+i*1.86;beam([x,7.50,z+.105],[x+.34,7.94,z+.105],.056,.065,'iron',.8);}
 }
 for(let x=-13.6;x<15;x+=2.5)beam([x,7.72,1.64],[x,7.72,3.30],.11,.12,'steel');
 b(-4.66,7.25,2.49,2.48,.48,1.53,'iron');cy([-5.45,7.00,2.49],[-3.85,7.0,2.49],.24,.24,'paint',12);
 for(const x of [-4.94,-4.39])cy([x,7.0,2.49],[x,4.69,2.49],.022,.022,'cable',6);
 b(-4.665,4.60,2.49,.73,.32,.28,'ochre');k.ring([-4.67,4.29,2.49],[0,0,1],.21,.055,'iron',1,12);
 // Overhead trusses read from below; diagonals, not floating crossing sticks.
 for(const z of [-14.58,-7.65,.05,7.55,14.65]){
  beam([-21.85,8.36,z],[21.85,8.36,z],.17,.16,'iron',.98);beam([-21.85,8.88,z],[21.85,8.88,z],.15,.15,'iron',1.06);
  for(let i=0;i<15;i++){let x=-21.85+i*2.914;beam([x,i%2?8.85:8.39,z],[x+2.914,i%2?8.39:8.85,z],.065,.072,'steel',.97);}
 }
 function railSeg(p,q,down=.90,paint=true){
  cy(p,q,.055,.055,paint?'ochre':'steel',7,.94);
  let ll=Math.hypot(...minus(q,p)),n=Math.max(1,Math.ceil(ll/2.0));
  for(let j=0;j<=n;j++){let v=mix(p,q,j/n);cy([v[0],v[1]-down,v[2]],v,.041,.045,'iron',7);b(v[0],v[1]-down+.026,v[2],.155,.053,.155,'steel');}
  const a=[p[0],p[1]-down*.47,p[2]],e=[q[0],q[1]-down*.47,q[2]];cy(a,e,.028,.028,'steel',7);
 }
 for(const q of RAILS){const p=q.axis==='x'?[q.a,q.y+q.h,q.k]:[q.k,q.y+q.h,q.a],t=q.axis==='x'?[q.b,q.y+q.h,q.k]:[q.k,q.y+q.h,q.b];railSeg(p,t,q.h);}
 for(const s of STAIRS){
  const {x1,x2,z1,z2,y,y2,axis}=s,ax=axis==='x',sw=ax?z2-z1:x2-x1,span=ax?x2-x1:z2-z1;
  const P=(u,v,h)=>ax?[x1+u,h,z1+v]:[x1+v,h,z1+u];
  if(s.isRamp){
   const ps=[P(0,0,y),P(span,0,y2),P(span,sw,y2),P(0,sw,y)];if(ax)ps.reverse();f('wetConcrete',ps,1);
   for(let j=0;j<23;j++){const a=span*(j+.5)/23,h=y+(y2-y)*a/span;beam(P(a,.12,h+.014),P(a,sw-.12,h+.014),.044,.027,'concrete',.74);}
   continue;
  }
  const n=24;
  for(let j=0;j<n;j++){
   const ll=span/n,yy=y+(y2-y)*(j+.5)/n,xx=ax?x1+ll*(j+.5):(x1+x2)/2,zz=ax?(z1+z2)/2:z1+ll*(j+.5);
   b(xx,yy-.045,zz,ax?ll+.012:sw,.097,ax?sw:ll+.012,'tread',.96);
   if(j%6===0)b(xx,yy+.005,zz,ax?.040:sw,.014,ax?sw:.04,'ochre',1.15);
  }
  for(const side of [.10,sw-.10]){
   beam(P(0,side,y-.16),P(span,side,y2-.16),.14,.31,'steel',.88);
   railSeg(P(0,side,y+.91),P(span,side,y2+.91),.90,true);
  }
 }
 // Long fluorescent-era lamp housings hang at safe ceiling clearance from
 // surviving beams. Half are broken; sockets and cables remain as geometry.
 for(const x of [-10.2,-4.8,5.5,11.1])for(const z of [-8.0,6.2]){
  const h=7.13+(r()-.5)*.11;
  for(const a of [-.61,.61])cy([x+a,h+.09,z],[x+a,8.48,z],.017,.017,'cable',6,.79);
  b(x,h,z,1.73,.19,.38,'iron',.81);b(x,h-.087,z,1.58,.034,.31,'sheet',.86);
  for(const a of [-.59,.59])b(x+a,h-.10,z,.10,.079,.26,'paint',.79);
  if(r()<.66){cy([x-.57,h-.145,z-.078],[x+.57,h-.145,z-.078],.029,.029,'lamp',9,.88);if(r()<.6)cy([x-.57,h-.145,z+.078],[x+.54,h-.145,z+.078],.029,.029,'lamp',9,.73);}
  else beam([x-.48,h-.17,z+.08],[x+.58,h-.31,z+.19],.034,.029,'cable',.81);
 }
 for(const x of [-19.5,-12.1,3.8,10.6,17.4]){
  const z=-14.12,hh=5.72;
  cy([x,hh,z],[x+.19,7.67,z],.10,.10,'paint',10,.84);
  b(x,7.70,z+.02,.31,.16,.32,'steel',.83);
  b(x+.19,5.89,z-.01,.34,.19,.31,'iron',.87);
  cy([x-.13,5.53,z+.04],[x+.53,5.53,z+.04],.093,.093,'steel',10,.79);
 }
 // Fractured edge islands remain inside the original structural silhouette
 // (above heads/below walking surface); exposed rod tips are decorative.
 for(const [x,z,axis,width,normal] of [[-5.3,-9.41,'x',2.45,1],[9.2,-9.41,'x',1.8,1],[-21.45,9.95,'z',1.04,1],[6.4,-1.34,'x',1.24,-1]]){
  const n=9;
  for(let i=0;i<n;i++){const u=(i+.5-n*.5)*width/n,du=width/n*.51,yy=3.97+r()*.13;
   const P=(d,y,v)=>axis==='x'?[x+d,y,z+v*normal]:[x+v*normal,y,z+d];
   f('concrete',[P(u-du,4.14,.005),P(u+du,4.14,.005),P(u+du,yy,.045),P(u-du,yy+.035,.038)],.72+r()*.19);
   if(i%2===0)cy(P(u,yy+.033,.012),P(u+.08,yy-.045,.081),.013,.013,'steel',5,.93);
  }
 }
 // Webs, flange caps and lower diagonals below suspended galleries.
 for(const [x0,x1,z] of [[-21.58,21.58,-9.44],[-16.1,16.2,-1.30],[-16.1,16.2,.76]]){
  beam([x0,3.89,z],[x1,3.89,z],.16,.33,'steel',.90);beam([x0,3.71,z],[x1,3.71,z],.38,.08,'iron');
 }
 for(const x of [-20.95,20.95])for(const z of [-6.4,1.8,8.6]){
  const dr=x>0?-1:1;beam([x,2.11,z],[x+dr*3.1,3.95,z],.17,.19,'iron',.86);}
 // High pipe rack and cellar utilities; pipe collars and flanged joints convey scale.
 for(let j=0;j<3;j++){
  const x=-20.8+j*.42,y=3.0+j*.14,ry=.13-j*.021;cy([x,y,-13.6],[x,y,13.2],ry,ry,'paint',12,.81+j*.095);
  for(let z=-12;z<14;z+=3.8)cy([x,y,z-.065],[x,y,z+.065],ry+.035,ry+.035,'steel',12,.94);
 }
 for(let i=0;i<3;i++){const y=-1.60+i*.40,r0=.115+.03*i;cy([3.35,y,-12.1],[17.71,y,-12.1],r0,r0,'paint',10,.90);for(const x of [4.1,7.1,10.2,13.3,16.8])cy([x-.055,y,-12.1],[x+.055,y,-12.1],r0+.037,r0+.037,'steel',9);}
 for(const p of [[5,-12.24],[16.4,-12.24]]){b(p[0],-.59,p[1],1.22,.13,.34,'iron');b(p[0],-.675,p[1],1.08,.06,.22,'lamp');}
 // Ceiling conduit and old switch wiring terminate at the real wall. The
 // deepest room's tiny warm fill is bounced rather than eye-level glare.
 for(const x of [3.38,17.58]){
  cy([x,-.43,-12.42],[x,-.43,-5.30],.065,.065,'paint',9,.79);
  for(const z of [-11.4,-8.7,-6.18])beam([x,-.58,z],[x,-.29,z],.14,.067,'iron',.84);
 }
 for(const z of [-11.45,-8.25]){
  b(7.7,-.355,z,1.24,.095,.34,'iron',.84);b(7.7,-.416,z,1.07,.041,.19,'lamp',.66);
  cy([7.24,-.355,z],[3.60,-.355,z],.018,.018,'cable',6,.89);
 }
 for(const x of [4.5,8.7,13.2,16.9]){
  const z=-12.585;k.card('leak',x,-3.18,z+.014,1.70,2.87,0,.81);
  k.card('moss',x,-3.18,z+.018,1.89,1.06,0,.87);
 }
 k.card('sector-sign',3.015,-1.89,-9.52,1.17,.54,-Math.PI*.5,.92);
 // Drain below the pump manifold; flush lid does not change player height.
 cy([12.7,-3.185,-10.65],[12.7,-3.168,-10.65],.43,.43,'iron',21,.79);
 for(let j=0;j<7;j++)b(12.7+(j-3)*.10,-3.158,-10.65,.042,.016,.57-Math.abs(j-3)*.07,'steel',.75);
 // Substation identification; signs are physical, weathered marks, not HUD elements.
 k.card('cellar-sign',12.22,1.10,-5.27,2.04,.73,0,.91);
 b(12.22,1.42,-5.31,2.1,.79,.07,'iron');b(11.25,.78,-5.31,.08,1.56,.08,'iron');b(13.18,.78,-5.31,.08,1.56,.08,'iron');
}
