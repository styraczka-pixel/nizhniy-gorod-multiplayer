import {PROPS} from '../../shared/world-layout.js';
import {random,plus,mix} from './mesh.js';
const TAU=Math.PI*2;
export function industry(k){
 const r=random(71), B=(...p)=>k.box(...p), F=(...p)=>k.face(...p);
 function under(x,z,w,d,y=0,mat='contact',strength=1){k.face(mat,[[x-w/2,y+.013,z-d/2],[x-w/2,y+.013,z+d/2],[x+w/2,y+.013,z+d/2],[x+w/2,y+.013,z-d/2]],strength,[[0,0],[0,1],[1,1],[1,0]]);}
 function pallet(cx,cy,cz,w,d){
  for(const x of [-.38,0,.38])B(cx+x*w,cy+.074,cz,.15,.14,d,'wood',.77);
  for(let j=0;j<7;j++)B(cx,cy+.163,cz-d*.5+d*(j+.5)/7,w,.069,d/7*.81,'wood',.70+r()*.26);
 }
 for(const p of PROPS){
  const {x,z,y,w,d,h,type}=p,P=(a,b,c)=>[x+a,y+b,z+c],B=(a,b,c,ww,hh,dd,m,t=1)=>k.box(...P(a,b,c),ww,hh,dd,m,t),C=(a,b,ra,rb,m,n=12,t=1,end=true)=>k.cyl(P(...a),P(...b),ra,rb,m,n,t,end),beam=(a,b,ww,hh,m,c=1)=>k.beam(P(...a),P(...b),ww,hh,m,c),O=(a,b,c,rx,ry,rz,m,t=1)=>k.oval(...P(a,b,c),rx,ry,rz,m,t);
  under(x,z,w*1.65,d*1.67,y,'contact',.75);
  if(type==='crate'){
   // Cargo box on runners. Plank seams, boards and metal straps are actual
   // relief; painted crate stencil is separate, chipped type on selected stock.
   const nh=5,rise=.19;
   pallet(x,y,z,w*.98,d+.04);
   B(0,(h+rise)*.50,0,w-.06,h-rise-.035,d-.04,'wood',.65);
   for(let j=0;j<nh;j++){let v=rise+(j+.50)*(h-rise)/nh,hh=(h-rise)/nh-.012;
    B(0,v,-d*.5,w-.02,hh,.058,'wood',.71+r()*.27);B(0,v,d*.5,w-.02,hh,.058,'wood',.75+r()*.24);
    B(-w*.5,v,0,.058,hh,d,'wood',.74+r()*.23);B(w*.5,v,0,.058,hh,d,'wood',.75+r()*.24);
   }
   for(const a of [-1,1])for(const c of [-1,1]) B(a*(w*.5-.061),h*.5+.065,c*(d*.5-.026),.121,h-.10,.086,'wood',.97);
   for(let j=0;j<6;j++){let xx=-w*.5+(j+.5)*w/6;B(xx,h+.012,0,w/6-.017,.073,d+.04,'wood',.77+r()*.22);}
   for(const c of [-1,1])beam([-w*.44,.25,c*(d*.5+.039)],[w*.44,h-.06,c*(d*.5+.039)],.09,.105,'wood',1);
   for(const a of [-.27,.27]){B(w*a,h+.056,0,.051,.021,d+.08,'iron',.88);for(const c of [-1,1])B(w*a,h*.55,c*(d*.5+.044),.048,h-.21,.018,'iron',.85);}
   if(w>1.6)k.card('mark04',x+.37,y+h*.34,z+d*.50+.066,.55,.23,0,.74);
  }else if(type==='pump'){
   const sc=w/4.8,sw=d/2.5;
   B(0,.14,0,w,.28,d,'wetConcrete',.71);B(0,.31,0,w*.90,.12,d*.80,'iron',.72);
   for(const xx of [-1.47,-.27,.83,1.43])for(const zz of [-.62,.62]){B(xx*sc,.46,zz*sw,.27,.25,.30,'paint');C([xx*sc,.57,zz*sw],[xx*sc,.63,zz*sw],.068,.068,'iron',6);}
   C([-1.83*sc,.98,0],[-.35*sc,.98,0],.49,.49,'paint',20,[.76,.93,.87]);C([-1.96*sc,.98,0],[-1.79*sc,.98,0],.37,.52,'paint',16);
   for(let j=0;j<13;j++){const a=j*Math.PI*2/13,yy=.98+Math.cos(a)*.505,zz=Math.sin(a)*.505;
    beam([-1.68*sc,yy,zz],[-.44*sc,yy,zz],.045,.074,'paint',[.74,.90,.86]);
   }
   for(const xx of [-1.79,-.35])C([xx*sc-.035,.98,0],[xx*sc+.035,.98,0],.518,.518,'steel',18,.79);
   B(-1.04*sc,1.58,.05,.51,.28,.41,'paint');C([-.33*sc,.98,0],[.26*sc,.98,0],.174,.174,'steel',12,.78);
   C([.14*sc,.98,0],[.58*sc,.98,0],.38,.54,'paint',16,[.86,.97,.90]);
   C([.58*sc,.98,0],[1.27*sc,.98,0],.61,.62,'paint',18,[.83,.98,.89]);
   C([1.27*sc,.98,0],[1.51*sc,.98,0],.63,.32,'paint',18,[.82,.94,.87]);C([1.50*sc,.98,0],[2.25*sc,.98,0],.23,.23,'steel',15);
   for(const xx of [1.50,2.13])C([xx*sc-.069,.98,0],[xx*sc+.069,.98,0],.34,.34,'paint',16);
   // Paired stud flanges, foot mounts and handwheel on discharge riser.
   C([.90*sc,1.4,.09],[.90*sc,1.91,.09],.22,.22,'paint',15);
   C([.90*sc,1.82,.09],[.90*sc,1.93,.09],.32,.32,'steel',16);
   for(let i=0;i<8;i++){const a=i*TAU/8,yy=.98+Math.cos(a)*.275,zz=Math.sin(a)*.275;
    C([2.20*sc,yy,zz],[2.25*sc,yy,zz],.04,.04,'iron',6);}
   C([.87*sc,1.30,.42],[.87*sc,1.30,.80],.07,.07,'steel',9);
   k.ring(P(.87*sc,1.30,.82),[0,0,1],.314,.040,'steel',[1.1,.61,.41],14);
   for(const a of [0,Math.PI*2/3,Math.PI*4/3])beam([.87*sc,1.30,.82],[.87*sc+Math.cos(a)*.303,1.30+Math.sin(a)*.303,.82],.036,.039,'steel',[1.1,.64,.43]);
   under(x+.38,z+.34,w*.85,d*.89,y,'oil',.85);
  }else if(type==='press'){
   B(0,.125,0,w,.25,d,'concrete',.78);
   for(const x0 of [-.36,.36])B(x0*w,h*.47,0,w*.16,h*.70,d*.72,'paint',.81);
   B(0,h*.66,0,w*.88,h*.105,d*.85,'steel');B(0,h*.80,0,w*.93,h*.22,d*.73,'paint',[.87,.94,.82]);
   C([-.30*w,.63,-.50*d],[-.30*w,.63,.53*d],.30,.30,'iron',12);
   B(0,.46,0,w*.38,.10,d*.48,'iron');B(0,h*.94,.08,w*.43,h*.10,d*.43,'paint');
   for(const c of [-.4,.4])C([c*w,.41,-.22*d],[c*w,h*.73,-.22*d],.095,.095,'steel',10);
  }else if(type==='cabinet'){
   B(0,.13,0,w+.08,.26,d+.08,'wetConcrete',.88);
   B(0,h*.52,0,w,h-.18,d,'paint',.85);B(0,h-.031,0,w+.09,.08,d+.08,'iron',.86);
   const count=Math.max(1,Math.round(w/.78));
   for(let j=0;j<count;j++){
    const cw=w/count,xx=-w/2+cw*(j+.5), zz=d*.5;
    B(xx,h*.54,zz+.018,cw*.905,h*.83,.035,'paint',.81+r()*.24);
    for(let n=0;n<6;n++)B(xx,h*.72+n*.045,zz+.044,cw*.64,.018,.016,'iron',.73);
    B(xx+cw*.31,h*.48,zz+.059,.042,.113,.048,'iron',.82);
    B(xx,h*.60,zz+.041,cw*.24,.079,.011,'line',.71);
    if(j===0&&w>2)k.card('warning',x+xx,y+.54,z+zz+.058,cw*.70,.19,0,.89);
   }
  }else if(type==='barrier'){
   const xx=w/2,profile=[[-d*.52,0],[d*.52,0],[d*.48,h*.20],[d*.255,h*.40],[d*.145,h*.94],[d*.1,h],[-d*.1,h],[-d*.145,h*.94],[-d*.255,h*.40],[-d*.48,h*.20]];
   for(let i=0;i<profile.length;i++){const a=profile[i],b=profile[(i+1)%profile.length];F('concrete',[P(-xx,a[1],a[0]),P(xx,a[1],a[0]),P(xx,b[1],b[0]),P(-xx,b[1],b[0])],.83+i*.008);}
   F('concrete',profile.map(p=>P(-xx,p[1],p[0])).reverse(),.79);F('concrete',profile.map(p=>P(xx,p[1],p[0])),.84);
   for(let j=0;j<Math.ceil(w/1.05);j++){
    let xx=-w*.47+j*1.01,yy=h*.55;
    F('line',[P(xx,yy,d*.23),P(xx+.26,yy,d*.23),P(xx+.49,yy+.27,d*.183),P(xx+.23,yy+.27,d*.183)],.63);
   }
   for(const a of [-.27,.27]){C([w*a,h-.01,0],[w*a,h+.10,0],.035,.035,'steel',7);C([w*a+.18,h-.01,0],[w*a+.18,h+.10,0],.035,.035,'steel',7);beam([w*a,h+.10,0],[w*a+.18,h+.10,0],.065,.07,'steel');}
  }else if(type==='barrel-bank'){
   const n=w>2?3:2,R=Math.min(d*.43,w/(2*n)*.96);
   for(let j=0;j<n;j++){
    const xx=-w/2+(j+.50)*w/n,zz=(j%2?-.08:.08)*d,ht=h*(.93+.047*(j%3)),id=j%2?'paint':'steel';C([xx,.03,zz],[xx,ht,zz],R*.96,R,id,18,.84+j*.06);
    for(const a of [.035,.285,.70,.961])C([xx,ht*a,zz],[xx,ht*a+.036,zz],R*1.036,R*1.036,'steel',18,.79);
    C([xx,ht+.006,zz],[xx,ht+.015,zz],R*.91,R*.91,'iron',18,.84);C([xx+R*.53,ht+.013,zz],[xx+R*.53,ht+.04,zz],R*.125,R*.125,'iron',9,.72);
   }
  }else if(type==='pipe-stack'){
   const R=Math.min(w*.188,h/3.73),ct=[[-R*1.99,R],[0,R],[R*1.99,R],[-R,R*2.73],[R,R*2.73]],zz=d*.49;
   for(const [xx,yy] of ct){
    C([xx,yy,-zz],[xx,yy,zz],R,R,'steel',14,.78+r()*.32,false);
    for(const a of [-1,1]){
     C([xx,yy,a*(zz-.38)],[xx,yy,a*zz],R*.78,R*.78,'iron',14,.53,false);
     const ov=[],iv=[];for(let i=0;i<14;i++){const t=TAU*i/14;ov.push(P(xx+R*Math.cos(t),yy+R*Math.sin(t),a*zz));iv.push(P(xx+R*.78*Math.cos(t),yy+R*.78*Math.sin(t),a*zz));}
     for(let i=0;i<14;i++){let j=(i+1)%14,ps=[ov[i],ov[j],iv[j],iv[i]];if(a<0)ps.reverse();F('steel',ps,1.04);}
     C([xx,yy,a*(zz-.394)],[xx,yy,a*(zz-.39)],R*.77,R*.77,'iron',13,.30);
    }
   }
   for(const c of [-.32,.29])B(0,.05,d*c,w+.1,.10,.26,'wood');
  }else if(type==='tank'){
   const R=.49*w,CY=(a,b,lo,hi,m,ct=1)=>C([0,a,0],[0,b,0],lo,hi,m,30,ct);
   B(0,.12,0,w+.11,.24,d+.11,'wetConcrete',.79);CY(.22,.62,R*.70,R,'paint',.79);CY(.62,h-.66,R,R,'paint',[.86,.99,.90]);CY(h-.66,h-.25,R,R*.81,'paint',.91);CY(h-.25,h-.08,R*.81,R*.24,'paint',1.0);CY(h-.08,h,R*.25,R*.25,'iron');
   for(let a=.74;a<h-.40;a+=1.36)CY(a,a+.075,R*1.015,R*1.015,'steel',.95);
   const xx=-R-.17;for(const zz of [-.23,.23])C([xx,.47,zz],[xx,h+.38,zz],.032,.032,'steel',7,.98);
   for(let a=.57;a<h+.31;a+=.31)C([xx,a,-.23],[xx,a,.23],.020,.020,'iron',6);
   for(const a of [1.75,3.8,h-.5])for(const zz of [-.23,.23])C([xx,a,zz],[-R+.02,a,zz],.026,.028,'iron',6);
   C([R*.82,1.06,0],[R+.83,1.06,0],.196,.196,'paint',12);
  }else if(type==='chimney'){
   const R=w*.49;
   B(0,.54,0,w+.16,1.08,d+.16,'brick',.90);B(0,1.13,0,w+.22,.15,d+.22,'wetConcrete');
   C([0,1.20,0],[0,h-.44,0],R,R*.63,'brick',40,1.03);
   for(let j=0;j<13;j++){let yy=1.88+j*1.67,rr=R*(1-.37*(yy-1.20)/(h-.44-1.20));C([0,yy,0],[0,yy+.063,0],rr+.022,rr+.022,'iron',36,.85);}
   for(const yy of [h-7.03,h-5.19]){let rr=R*(1-.37*(yy-1.20)/(h-.44-1.20));C([0,yy,0],[0,yy+.63,0],rr+.014,rr-.005,'concrete',36,.95);}
   C([0,h-.49,0],[0,h-.22,0],R*.68,R*.71,'brick',36,.76);C([0,h-.22,0],[0,h,0],R*.725,R*.715,'iron',36,.83);
   C([0,h-.011,0],[0,h+.006,0],R*.595,R*.596,'iron',30,.29);
   for(let yy=1.8;yy<h-.9;yy+=.46){const rt=R*(1-.37*(yy-1.20)/(h-.44-1.20));beam([-.18,yy,rt+.029],[.18,yy,rt+.029],.061,.057,'steel',.8);}
  }else if(type==='truck'||type==='wagon'){
   // One retired forestry flatbed and a smaller workshop tow truck. Multi-part
   // wheels, windshield frame, bonnet, bed, cargo and marker lamps are modeled.
   const W=w,D=d,H=h,pick=type==='wagon',base=pick?[.76,.88,.84]:[.85,.94,.78],back=-D*.47,front=D*.47,cby=D*.15;
   B(0,H*.25,0,W*.65,H*.12,D*.84,'iron',.73);
   // Tires rotate around local X. Real hub, lip and separate lugs.
   const rad=H*(pick?.231:.245);for(const a of [-1,1])for(const c of [-.295,.285]){
    let cx=a*(W*.44),cz=D*c;
    C([cx-a*.17,rad,cz],[cx+a*.12,rad,cz],rad,rad,'rubber',22,.84);C([cx+a*.125,rad,cz],[cx+a*.152,rad,cz],rad*.64,rad*.61,'steel',18,.80);
    C([cx+a*.152,rad,cz],[cx+a*.175,rad,cz],rad*.34,rad*.32,'iron',14,.86);
    for(let j=0;j<5;j++){let q=j*TAU/5,h0=rad+Math.cos(q)*rad*.44,z0=cz+Math.sin(q)*rad*.44;C([cx+a*.152,h0,z0],[cx+a*.177,h0,z0],.036,.036,'iron',6);}
   }
   B(0,H*.43,cby,W*.94,H*.27,D*.32,'paint',base);B(0,H*.52,front-D*.09,W*.87,H*.28,D*.16,'paint',base);
   B(0,H*.666,front-D*.08,W*.88,.06,D*.18,'paint',base);
   const sideX=W*.43,cabFront=D*.259,cabBack=D*.055,roofFront=D*.217,roofBack=D*.068,zTop=H*.978,bottom=H*.624;
   // Cab body + sloping windshield and roofline.
   B(0,H*.63,cby,W*.93,H*.12,D*.195,'paint',base);B(0,H*.984,(roofFront+roofBack)*.5,W*.90,.09,roofFront-roofBack+.13,'paint',base);
   for(const a of [-1,1]){
    beam([a*sideX,bottom,cabFront],[a*sideX,zTop,roofFront],.070,.083,'paint',base);
    beam([a*sideX,bottom,cabBack],[a*sideX,zTop,roofBack],.074,.095,'paint',base);
    beam([a*sideX,bottom,cabBack],[a*sideX,bottom,cabFront],.075,.064,'paint',base);
    B(a*W*.473,H*.533,cby-.02,.029,.035,.15,'iron',.68);
    beam([a*W*.456,H*.735,cabFront-.13],[a*W*.551,H*.792,cabFront-.11],.042,.040,'steel');B(a*W*.552,H*.795,cabFront-.11,.048,.17,.12,'iron',.74);
   }
   F('blackGlass',[P(-sideX+.056,bottom,cabFront-.02),P(sideX-.065,bottom,cabFront-.02),P(sideX-.065,zTop-.02,roofFront-.02),P(-sideX+.056,zTop-.02,roofFront-.02)],.75);
   for(let j=0;j<2;j++){const sx0=(j-.5)*W*.38;B(sx0,H*.68,cabBack+.14,W*.30,H*.36,.23,'rubber');}
   B(0,H*.69,cabBack,W*.85,H*.27,.04,'paint',base);B(0,H*.805,cabBack,W*.46,H*.17,.063,'blackGlass',.74);
   B(0,H*.48,front+.011,W*.58,H*.19,.052,'iron',.62);for(let j=0;j<9;j++)B(-W*.244+j*W*.061,H*.48,front+.055,.017,H*.16,.028,'steel',.86);
   for(const a of [-1,1]){B(a*W*.385,H*.527,front+.042,W*.11,.126,.055,'lamp',.73);B(a*W*.37,H*.38,back-.07,.19,.075,.05,'steel',[.88,.42,.29]);}
   B(0,H*.285,front+.09,W*.96,H*.106,.16,'steel',.83);
   const bz0=back,bz1=cabBack-.14,bl=bz1-bz0;B(0,H*.43,(bz0+bz1)/2,W*.98,.14,bl,'iron',.73);
   for(let j=0;j<7;j++){B((j-3)*W*.13,H*.486,(bz0+bz1)/2,W*.126,.07,bl*.985,'wood',.69+r()*.25);}
   for(const a of [-1,1])for(let n=0;n<3;n++)B(a*W*.467,H*(.52+n*.062),(bz0+bz1)/2,.095,H*.05,bl*.99,'wood',.74+r()*.21);
   for(const a of [-1,1])for(let j=0;j<4;j++)B(a*W*.487,H*.58,bz0+.09+j*(bl-.18)/3,.056,H*.271,.060,'iron');
   B(0,H*.56,bz0,W*.93,H*.14,.072,'wood',.78);
   for(const a of [-1,0,1])C([a*W*.21,H*.59,bz0+.21],[a*W*.21,H*.59,bz1-.18],.15,.15,'steel',13,.70+r()*.2);
  }
 }
 // Void and faded oil marks gather below stationary machinery and in the cellar.
 under(-5,3.1,7.6,4.2,0,'oil',.82);under(-3.9,-6.1,4.4,2.9,0,'oil',.66);under(14.4,-9.6,4.3,1.6,-3.2,'oil',.57);
 // Floor grunge and tracks in the production bays. All are flat decals;
 // the actual solid geometry and route continuity are unchanged.
 for(const [x,z,w,d] of [[-14.4,-7.95,2.1,2.45],[0.12,5.55,2.16,2.25],[14.9,5.54,2.40,2.10],[-21.1,-13.1,1.48,2.53],[20.75,-1.87,1.27,3.14],[-7.4,11.5,3.27,1.30],[3.9,-10.7,2.62,1.5]])under(x,z,w,d,0,'oil',.67);
 for(const [x,z,w,d] of [[-16.2,-8.5,1.2,.83],[6.1,-13.35,1.8,1.12],[-20.8,-11.2,1.4,1.1],[20.25,8.38,1.8,1.4]])under(x,z,w,d,4.2,'contact',.61);
 for(const [x,z,w,d] of [[3.8,-8.5,1.22,2.8],[17.22,-9.2,1.20,3.4],[6.14,-11.8,3.8,1.4]])under(x,z,w,d,-3.2,'oil',.84);
 // Paint islands around the machine foot lines and a faded workshop zone.
 for(const [x,z,w,d] of [[-4.9,3.9,5.14,2.85],[-5.0,-5.7,5.02,2.86],[6.0,-8.05,3.5,2.29]]){
  const seg=.39;
  for(let a=-w*.5;a<w*.5;a+=seg)if(r()>.17)for(const e of [-1,1])B(x+a,.019,z+e*d*.5,seg*.66,.011,.068,'ochre',.86);
  for(let e=-d*.5;e<d*.5;e+=seg)if(r()>.19)for(const a of [-1,1])B(x+a*w*.5,.018,z+e,.068,.010,seg*.66,'ochre',.86);
 }
 // Bundles of low, dark scraps and disconnected spare plates beside the
 // machine beds: no tripping geometry or invisible barriers.
 for(const [x,z] of [[-7.63,3.95],[-6.13,-7.16],[7.75,-7.86],[-19.8,-12.8],[3.9,-11.7]]){
  const y=0;
  for(let i=0;i<5;i++){const xx=x+(r()-.5)*.65,zz=z+(r()-.5)*.64;B(xx,y+.03,zz,.10+r()*.13,.023+r()*.041,.12+r()*.17,i%3?'iron':'steel',.73+r()*.16);}
 }
 // Broken pallet left just outside south loading gate.
 pallet(-4.4,0,16.9,1.30,1.09);B(-3.53,.042,17.42,.09,.08,.91,'wood',.72);
}
