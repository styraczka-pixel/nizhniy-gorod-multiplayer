import {FOLIAGE_PATCHES,TREES,PUDDLES,GLASS_PATCHES,MUD_PATCHES} from '../../shared/world-layout.js';
import {random,plus,mul,minus,mix} from './mesh.js';
const TAU=Math.PI*2;
export function landscape(k){
 const r=random(215441),B=(...p)=>k.box(...p), F=(...p)=>k.face(...p),C=(...p)=>k.cyl(...p),beam=(...p)=>k.beam(...p);
 function wetArea(mat,x,y,z,w,d,n=15,amp=.16,tint=1,angle=0){
  const pts=[];for(let i=0;i<n;i++){let a=TAU*(i+r()*.24)/n,rt=1+(r()-.5)*amp,dx=Math.cos(a)*w*rt,dz=Math.sin(a)*d*rt,xx=x+dx*Math.cos(angle)-dz*Math.sin(angle),zz=z+dx*Math.sin(angle)+dz*Math.cos(angle);pts.push([xx,y,zz]);}
  for(let i=0;i<n;i++)F(mat,[[x,y,z],pts[(i+1)%n],pts[i]],tint);
 }
 // Broken asphalt footprint, with irregular soil intrusions at the margins.
 function apron(x0,x1,z0,z1,id){
  const v=[],w=x1-x0,d=z1-z0;for(let j=0;j<=12;j++){let t=j/12;v.push([x0+w*t,.009,z0+((j===0||j===12)?0:r()*.66)]);}
  for(let j=1;j<=7;j++){let t=j/7;v.push([x1-r()*.62,.009,z0+t*d]);}
  for(let j=1;j<=12;j++){let t=j/12;v.push([x1-t*w,.009,z1-r()*.63]);}
  for(let j=1;j<7;j++){let t=j/7;v.push([x0+r()*.46,.009,z1-t*d]);}
  for(let j=0;j<v.length;j++)F('asphalt',[[(x0+x1)/2,.009,(z0+z1)/2],v[(j+1)%v.length],v[j]],.88+.12*r());
 }
 apron(-20.75,20.80,14.95,32.35);apron(21.99,30.70,-18.95,18.75);apron(-13.1,20.65,-24.6,-14.99);
 // Original loading-yard markings, almost worn away. Perimeter approach areas
 // remain soil and dry grass; two inset dormant tram rails align to the bay.
 for(const x of [-.04,3.54]){
  for(let z=15.29;z<33.7;z+=.90){
   if(r()<.1)continue;B(x,.022,z,.081,.037,.89,'steel',.77+r()*.16);
  }
  for(const z of [16.4,19.2,22.0,24.8,27.6,30.4])B(x,.026,z,.17,.029,.067,'iron');
 }
 for(const x of [-11.5,-5.7,7.1,11.2,15.4]){
  for(let i=0;i<9;i++)if(r()>.19)B(x,.021,19.1+i*.43,.065,.012,.20+r()*.22,'line',.61+r()*.14);
 }
 for(let x=-15.3;x<17.3;x+=.38)if(r()>.27)B(x,.019,29.3,.19+r()*.19,.014,.08,'line',.57+r()*.15);
 for(const [x,z,r0] of [[4.92,16.22,.43],[-13.23,22.2,.39],[25.35,-4.75,.39],[8.22,-16.88,.38],[-7.14,8.0,.38]]){
  C([x,.011,z],[x,.034,z],r0,r0,'iron',19,.82);C([x,.034,z],[x,.042,z],r0*.90,r0*.90,'tread',19,.82);
  for(const xo of [-.16,.16])B(x+xo,.045,z,.035,.01,.16,'iron',.31);
 }
 for(let i=0;i<28;i++){const x=-2.50+i*.25;B(x,.032,15.45,.16,.016,.28,'iron',.61);B(x,.048,15.45,.029,.018,.295,'steel',.83);}
 const stain=(x,z,w,d,y=0)=>F('wet-rim',[[x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d]],.91,[[0,0],[0,1],[1,1],[1,0]]);
 for(const [x,z,w,d,y=0] of PUDDLES){
  stain(x,z,w*1.37,d*1.55,y+.011);
  wetArea('water',x,y+.024,z,w,d,31,.27,.87);
 }
 for(const [x,z,w,d] of MUD_PATCHES){stain(x,z,w*1.18,d*1.17,.014);wetArea('mud',x,.018,z,w* .76,d*.86,20,.42,.90);wetArea('water',x+.19,.024,z-.09,w*.44,d*.49,22,.29,.85);}
 for(const [x,z,w,d] of GLASS_PATCHES){
  for(let j=0;j<23;j++){const a=r()*TAU,rho=Math.sqrt(r()),cx=x+Math.cos(a)*w*rho,cz=z+Math.sin(a)*d*rho,s=.06+r()*.105,yy=.015+r()*.008;
   F('shard',[[cx,yy,cz],[cx+s*r(),yy+.006,cz+s*.55],[cx+s*.71,yy+.018,cz-s*.35]],.71+r()*.35);}
 }
 // Low rolling topography behind perimeter. Terrain at all playable foot
 // positions stays exactly aligned with authoritative shared support.
 for(let iz=-5;iz<=5;iz++){
  for(let ix=-5;ix<=5;ix++){
   const x0=ix*18,z0=iz*18;if(x0>=-36&&x0<=18&&z0>=-36&&z0<=18)continue;
   const H=(x,z)=>{let beyond=Math.max(Math.abs(x),Math.abs(z))-39;
    return beyond<=0?-.24:-.47+Math.min(1,beyond/18)*(2.40+1.50*Math.sin(x*.068+z*.071)+1.85*Math.sin(z*.09-x*.031));};
   const pts=[[x0,H(x0,z0),z0],[x0,H(x0,z0+18),z0+18],[x0+18,H(x0+18,z0+18),z0+18],[x0+18,H(x0+18,z0),z0]];
   // Do not fill the basement opening with distant terrain.
   if(x0<40&&x0+18>-40&&z0<40&&z0+18>-40)continue;
   F('earth',pts,.87+r()*.12);
  }
 }
 // Connect the actual playable-plane edge continuously to the distant grid;
 // otherwise the excluded 36–54 m peripheral cells would expose the sky below.
 for(let side=0;side<4;side++){
  const sx=side<2,sg=side%2?-1:1;
  const P=(u,radius,h)=>sx?[sg*radius,h,u*radius]:[u*radius,h,sg*radius];
  const high=p=>-.47+Math.min(1,(Math.max(Math.abs(p[0]),Math.abs(p[2]))-39)/18)*(2.40+1.50*Math.sin(p[0]*.068+p[2]*.071)+1.85*Math.sin(p[2]*.09-p[0]*.031));
  for(let i=0;i<24;i++){
   const u=-1+i/12,v=u+1/12,a=P(u,40,-.12),b=P(v,40,-.12),c=P(v,54,0),d=P(u,54,0);c[1]=high(c);d[1]=high(d);
   const p=[a,b,c,d],positive=sx?sg===1:sg===-1;if(!positive)p.reverse();
   F('earth',p,.84+r()*.11);
  }
 }
 // Perimeter stone footing masks ground plane termination even through damaged mesh.
 for(let side=0;side<4;side++){
  const isX=side<2,sideK=side%2?-39.72:39.72,dir=Math.sign(sideK),P=(u,y,v=0)=>isX?[u,y,sideK+v*dir]:[sideK+v*dir,y,u];
  for(let i=0;i<22;i++){
   const a=-40+i*80/22,b=-40+(i+1)*80/22,w=b-a,baseY=.17;
   if(isX)B((a+b)/2,.13,sideK,w-.035,.27,.39,'wetConcrete',.82+r()*.12);else B(sideK,.13,(a+b)/2,.39,.27,w-.035,'wetConcrete',.86);
   const broken=(i+3*side)%13===7||((side===2||side===0)&&i===16), tilt=(i+side)%8===1?.45:(r()-.5)*.11,height=2.19+r()*.16;
   C(P(a,.12,.02),P(a+tilt*.23,height,tilt),.071,.053,'steel',8,.81);C(P(a,0,.012),P(a,.32,.012),.102,.089,'concrete',8,.86);
   if(broken)continue;
   const low=baseY+.08,p0=P(a+.055,low),p1=P(b-.065,low),p2=P(b-.065,height-.10,(r()-.5)*.11),p3=P(a+.055+tilt*.20,height+(i%6===3?-.46:-.06),tilt);
   F('fence',[p0,p1,p2,p3],.93,[[0,0],[w/.39,0],[w/.39,(height-low)/.39],[0,(height-low)/.39]]);
   if(i%5!==2)beam(p2,p3,.044,.058,'steel',.84);
  }
 }
 // Pulled cables, fragments of board and chips gather near damaged wall bays.
 for(const [x,z,rx,rz,count] of [[-11.45,14.10,3.0,1.75,43],[20.40,.7,1.65,3.5,35],[1.0,-6.1,3.1,1.61,18],[-18,18.65,3.1,1.12,18],[-19.6,-14.1,2.68,.64,13],[25.5,8,2,6,14]]){
  for(let j=0;j<count;j++){let a=r()*TAU,rr=Math.sqrt(r()),xx=x+Math.cos(a)*rx*rr,zz=z+Math.sin(a)*rz*rr,dx=.045+r()**2*.26,dy=.018+r()*.082,dz=dx*(.40+r()*.55);
   if(j%7===0)beam([xx,dy,zz],[xx+dx*2.7,dy*.36,zz-dz],.028,.04,'steel',.76+r()*.22);
   else k.oval(xx,dy*.28,zz,dx,dy,dz,j%3===0?'brick':'stone',.72+r()*.27,5,3,.75,j+64);
  }
 }
 for(const [x,z,r0] of [[-37,-24,1.0],[34.8,-29,1.0],[29.5,32.3,.7],[-34,-3,.72],[22.4,-32.6,.64]]){
  for(let j=0;j<4;j++){let a=r()*TAU,rr=r()*2.2,sz=(.25+r()*.55)*r0;k.oval(x+Math.cos(a)*rr,sz*.19,z+Math.sin(a)*rr,sz*1.25,sz*.44,sz,'stone',.78+r()*.2,7,3,.44,j+9);}
 }
 function grassCards(x,z,w,h,ang,c,kind='grass',number=3){
  for(let j=0;j<number;j++)k.card(kind,x,.013,z,w*(.91+r()*.19),h*(.91+r()*.11),ang+j*Math.PI/number,c,(r()-.5)*.21);
 }
 for(let i=0;i<FOLIAGE_PATCHES.length;i++){
  const {x,z,r:radius,h}=FOLIAGE_PATCHES[i],count=Math.max(12,Math.floor(radius*radius*4.25));
  for(let j=0;j<count;j++){
   const t=Math.sqrt(r()),a=r()*TAU,xx=x+Math.cos(a)*radius*t,zz=z+Math.sin(a)*radius*t*.78,scale=(.67+.55*r())*(1-t*.27);
   grassCards(xx,zz,1.40*scale,h*scale,r()*Math.PI,.71+r()*.35,'grass',3);
  }
  if(radius>1.5){
   const rr=radius*.69;for(let j=0;j<Math.ceil(radius*.91);j++){
    const a=TAU*r(),rad=r()*rr;grassCards(x+Math.cos(a)*rad,z+Math.sin(a)*rad,1.52+r()*.78,h*(.81+r()*.62),r()*Math.PI,.77+r()*.30,'shrub',4);}
  }
 }
 // A desaturated underlayer eases the abrupt grass/soil transition. This
 // first set stays below mid-shin, and remains in every graphics profile.
 for(let i=0;i<1180;i++){
  const x=r()*78-39,z=r()*78-39;
  if(Math.abs(x)<22.30&&Math.abs(z)<15.30)continue;
  const asphalt=(x>-20.8&&x<20.8&&z>14.95&&z<32.3)||(x>22&&x<30.7&&z>-18.9&&z<18.7)||(x>-13.1&&x<20.6&&z<-15&&z>-24.6);
  if(asphalt&&r()>.026)continue;
  const h=(.13+r()**1.25*.22)*(asphalt?.67:1);
  grassCards(x,z,h*2.65,h,r()*TAU,.66+r()*.30,'grass',2);
 }
 // Broken verge on each pavement boundary: small tufts emerge where pooled
 // water collected, rather than a perfectly smooth road/material join.
 for(const [x0,z0,x1,z1] of [[-20.7,15,-20.7,32],[-20.8,32.2,20.8,32.2],[20.75,15,20.75,32.1],[30.65,-19,30.65,18.75],[-13.0,-24.55,20.65,-24.55]]){
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)*4.5);
  for(let i=0;i<n;i++){if(r()>.65)continue;const t=i/n,xx=x0+(x1-x0)*t+(r()-.5)*1.25,zz=z0+(z1-z0)*t+(r()-.5)*1.3, h=.11+r()*.24;
   grassCards(xx,zz,.38+r()*.26,h,r()*TAU,.70+r()*.34,'grass',2);}
 }
 // Optional decorative blade fragments never alter the outline of the core
 // bushes/stands. Their maximum height is just 0.19 game metres.
 k.layer='flora-detail';
 for(let i=0;i<1250;i++){
  let x=r()*78-39,z=r()*78-39;if(Math.abs(x)<22.22&&Math.abs(z)<15.22)continue;
  const asphalt=(Math.abs(x)<20.8&&z>15&&z<32.3)||(x>22&&x<31&&Math.abs(z)<18.8)||(x>-13&&x<20.6&&z<-15&&z>-24.6);
  if(asphalt&&r()>.028)continue;
  const h=.08+r()*.10,c=r()>.5?[.23,.29,.097]:[.30,.31,.126];
  for(let j=0;j<3;j++){const a=r()*TAU,dx=Math.cos(a),dz=Math.sin(a),w=.008+r()*.017,bend=h*.23,xx=x+(r()-.5)*.11,zz=z+(r()-.5)*.11;
   k.face('grassBlade',[[xx-dx*w,0,zz-dz*w],[xx+dx*w,.002,zz+dz*w],[xx-dz*bend,h,zz+dx*bend]],c);}
 }
 k.layer='world';
 // Crown cards are fixed, arbitrarily oriented in 3D (including upper and
 // lower inclined leaf sheets), not flat camera-facing sprites.
 const crownCard=(cx,cy,cz,w,h,ang,tilt,shade)=>{
  const u=[Math.cos(ang),0,Math.sin(ang)],v=[-Math.sin(ang)*Math.sin(tilt),Math.cos(tilt),Math.cos(ang)*Math.sin(tilt)];
  const p=[cx,cy,cz],du=mul(u,w*.5),dv=mul(v,h*.5);
  const pts=[minus(minus(p,du),dv),plus(minus(p,dv),du),plus(plus(p,du),dv),plus(minus(p,du),dv)];
  const norms=pts.map(q=>{const a=minus(q,p),n=[a[0]*.37,.60+Math.max(0,a[1])*.11,a[2]*.37],l=Math.hypot(...n);return n.map(v=>v/l)});
  k.face('treetop',pts,shade,[[0,0],[1,0],[1,1],[0,1]],norms);
 };
 function tree(x,z,h,R,index,distant=false){
  const a=r()*TAU,dx=Math.cos(a)*h*.038,dz=Math.sin(a)*h*.040,grade=.75+r()*.23;
  const y=distant?Math.max(-.35,Math.min(2,(Math.max(Math.abs(x),Math.abs(z))-43)*.10)):0,mid=[x+dx*.42,y+h*.54,z+dz*.42],top=[x+dx,y+h*.87,z+dz];
  C([x,y-.09,z],mid,R*1.22,R*.67,'bark',distant?5:10,grade);C(mid,top,R*.72,R*.12,'bark',distant?5:9,grade);
  if(!distant)for(let j=0;j<7;j++){const v=j*TAU/7+r()*.26,ll=R*(2.1+r()*1.7);C([x+Math.cos(v)*ll,.012,z+Math.sin(v)*ll],[x,.40,z],.05,R*.43,'bark',6,.87);}
  const branchN=distant?6:9, crowns=[];
  for(let j=0;j<branchN;j++){
   const v=j*2.395+a+r()*.44,yy=h*(.37+j*.050),dist=h*(.18+.10*r())*(1-j*.044),sx=x+dx*yy/h,sz=z+dz*yy/h,
    elbow=[sx+Math.cos(v)*dist*.57,y+yy+h*.084,sz+Math.sin(v)*dist*.57],end=[sx+Math.cos(v)*dist,y+yy+h*(.15+.09*r()),sz+Math.sin(v)*dist];
   C([sx,y+yy,sz],elbow,R*(.45-.022*j),R*.25,'bark',distant?5:7,grade);C(elbow,end,R*.254,R*.053,'bark',distant?5:7,grade);
   if(!distant&&j<7){const fork=[end[0]+Math.cos(v+.95)*dist*.46,end[1]+h*.095,end[2]+Math.sin(v+.95)*dist*.46];C(elbow,fork,R*.16,R*.026,'bark',6,grade);crowns.push([fork[0],fork[1],fork[2],h*(.235+.052*r())]);}
   crowns.push([end[0],end[1],end[2],h*(.38+.10*r())]);
  }
  crowns.push([top[0],top[1]+h*.038,top[2],h*.59]);
  crowns.push([top[0]-.10*h,top[1]-.12*h,top[2]+.06*h,h*.43]);
  for(const [cx,cy,cz,sz] of crowns){
   for(let j=0;j<(distant?4:6);j++){
    const th=j*2.399+a+r()*.33,distantShift=distant?.08:.18,rr=(j?sz*.18:0)*distantShift/ .20;
    crownCard(cx+Math.cos(th)*rr,cy+(r()-.48)*sz*.28,cz+Math.sin(th)*rr,sz*(.95+r()*.21),sz*(.79+r()*.17),th,j===0?0:j===1?1.39:(r()-.50)*Math.PI*1.03,.72+r()*.34);
   }
  }
 }
 for(let i=0;i<TREES.length;i++)tree(...TREES[i],i,false);
 // Fallen branches follow the root zones and stay low enough to step across.
 for(const [x,z,len,angle] of [[-32.2,25.9,2.46,.92],[33.5,24.72,2.10,2.26],[-17.85,-28.32,2.57,.14],[11.68,-33.5,1.55,2.3]]){
  const u=[Math.cos(angle),Math.sin(angle)],end=[x+u[0]*len,.07,z+u[1]*len];C([x,.11,z],end,.097,.034,'bark',8,.81);
  for(const a of [.24,.52,.78]){const xx=x+len*u[0]*a,zz=z+len*u[1]*a;C([xx,.08,zz],[xx+u[0]*.41-u[1]*.34,.19,zz+u[1]*.41+u[0]*.34],.048,.013,'bark',6,.79);}
 }
 // Two rows of trees behind the fence give a varied, fully 3D horizon.
 for(let j=0;j<89;j++){
  const a=TAU*(j+r()*.72)/89,xx=Math.cos(a),zz=Math.sin(a),q=(46+r()*17)/Math.max(Math.abs(xx),Math.abs(zz));
  tree(xx*q,zz*q,6.6+r()*7.8,.24+r()*.24,j,true);
 }
}
