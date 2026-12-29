/* Shadow Duel: deterministic shared rules for an original arcade arena.
 * Positions are in level units, Y is up, player origins are at their soles.
 * Input z is forward, x is right. Heading 0 faces -Z; positive yaw turns left.
 * All values below are invented game balance, not physical equipment data. */
import * as Level from './world-layout.js';

export const FIXED_DT=1/60;
export const MODES=Object.freeze(['classic','sniper','pistol','realistic','training']);
export const STANCES=Object.freeze({stand:{height:1.79,eye:1.57},crouch:{height:1.22,eye:1.03},prone:{height:.62,eye:.43}});
export const WEAPONS=Object.freeze({
  rifle:Object.freeze({slot:1,capacity:24,reserve:96,interval:.15,reload:1.72,switchTime:.30,points:34,auto:true}),
  scope:Object.freeze({slot:2,capacity:4,reserve:20,interval:.96,reload:2.08,switchTime:.44,points:100,auto:false}),
  sidearm:Object.freeze({slot:3,capacity:11,reserve:55,interval:.21,reload:1.22,switchTime:.21,points:28,auto:false}),
  knife:Object.freeze({slot:4,capacity:0,reserve:0,interval:.64,reload:0,switchTime:.26,points:52,auto:false,reach:1.48})
});
export const SLOT_IDS=Object.freeze(['','rifle','scope','sidearm','knife']);
/* Fictional arena item: graphic spline, short animation timer, one opposing avatar
 * affected by a game-radius pulse. No material, physical chemistry, or explosive
 * model. The same abstract rules are independent of its cosmetic appearance. */
export const ORB=Object.freeze({stock:2,duration:1.48,flight:.78,span:7.4,lift:1.28,radius:3.60,points:44,gesture:.50});
export const ITEM_IDS=Object.freeze([...Object.keys(WEAPONS),'grenade']);
export const RULES=Object.freeze({health:100,roundSeconds:180,target:5,countdown:3,intermission:3.3,stepHeight:.39,radius:.33,stamina:100});
const EPS=1e-5,TAU=Math.PI*2,CELL=6,R=RULES.radius,STEP=RULES.stepHeight;
const {SOLIDS,SURFACES,SPAWNS,SPAWN_PAIRS,DOORS,NAV_POINTS,BOUNDS}=Level;
const slopedSurfaces=SURFACES.filter(s=>s.axis);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,backup=0)=>Number.isFinite(x)?x:backup;
const toward=(x,target,max)=>x<target?Math.min(x+max,target):Math.max(x-max,target);
const angle=(x)=>((x+Math.PI)%TAU+TAU)%TAU-Math.PI;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const hdist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const copyPos=({x,y,z})=>({x,y,z});
const modeNorm=(m)=>MODES.includes(m)?m:'classic';
const look=(yaw,pitch)=>({x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)});
const right=(yaw)=>({x:Math.cos(yaw),z:-Math.sin(yaw)});
const cleanName=(v,d)=>typeof v==='string'&&v.trim()?v.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,32):d;
const own=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k);
const pickOpt=(option,id,i,def)=>Array.isArray(option)?(option[i]??def):own(option,id)?option[id]:def;
const bool=(v)=>v===true||v===1;
const grid=new Map();
function cellKey(ix,iz){return ix*4096+iz;}
for(const b of SOLIDS){for(let i=Math.floor(b.minX/CELL);i<=Math.floor(b.maxX/CELL);i++)for(let j=Math.floor(b.minZ/CELL);j<=Math.floor(b.maxZ/CELL);j++){
 const k=cellKey(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);
}}
const shutDoorBoxes=new Map(DOORS.map(d=>[d.id,Level.doorCollider(d,false)]));
function nearby(x,z,rad,doors){const found=new Set();for(let i=Math.floor((x-rad)/CELL);i<=Math.floor((x+rad)/CELL);i++)for(let j=Math.floor((z-rad)/CELL);j<=Math.floor((z+rad)/CELL);j++){
 const bucket=grid.get(cellKey(i,j));if(bucket)for(const b of bucket)found.add(b);
}for(const d of DOORS){const b=shutDoorBoxes.get(d.id);if(b&&!doors?.[d.id]&&b.maxX>=x-rad&&b.minX<=x+rad&&b.maxZ>=z-rad&&b.minZ<=z+rad)found.add(b);}return found;}
function onPlan(x,z,r,b){const dx=x-clamp(x,b.minX,b.maxX),dz=z-clamp(z,b.minZ,b.maxZ);return dx*dx+dz*dz<r*r-EPS*EPS;}
function footprint(x,z,stance,yaw){if(stance!=='prone')return [[x,z,R]];const dx=-Math.sin(yaw)*.34,dz=-Math.cos(yaw)*.34;return [[x-dx,z-dz,.285],[x,z,.285],[x+dx,z+dz,.285]];}
function pieceHits(x,y,z,h,stance,yaw,b){if(y>=b.maxY-EPS||y+h<=b.minY+EPS)return false;return footprint(x,z,stance,yaw).some(([cx,cz,r])=>onPlan(cx,cz,r,b));}
export function poseClear(x,y,z,height=STANCES.stand.height,stance='stand',yaw=0,doors={}){
 if(!Number.isFinite(x+y+z+height+yaw))return false;
 const feet=footprint(x,z,stance,yaw);if(feet.some(([cx,cz,r])=>cx-r<BOUNDS.minX-EPS||cx+r>BOUNDS.maxX+EPS||cz-r<BOUNDS.minZ-EPS||cz+r>BOUNDS.maxZ+EPS))return false;
 for(const b of nearby(x,z,stance==='prone'?.70:R,doors))if(y<b.maxY-EPS&&y+height>b.minY+EPS&&feet.some(([cx,cz,r])=>onPlan(cx,cz,r,b)))return false;
 for(const ramp of slopedSurfaces){const ry=planeAt(ramp,x,z);if(ry!==null&&ry>y+.012&&ry<y+height-EPS)return false;}
 return true;
}
function support(x,z,highest,doors,stance='stand',yaw=0){let f=Level.floorHeightAt(x,z,highest);const feet=footprint(x,z,stance,yaw);
 for(const b of nearby(x,z,stance==='prone'?.70:R+.002,doors))if(b.maxY>f&&b.maxY<=highest+EPS&&feet.some(([cx,cz,r])=>onPlan(cx,cz,r+.0015,b)))f=b.maxY;return f;
}
function planeAt(s,x,z){if(x<s.x1-EPS||x>s.x2+EPS||z<s.z1-EPS||z>s.z2+EPS)return null;
 if(s.axis==='x')return s.y+(s.y2-s.y)*(x-s.x1)/(s.x2-s.x1);if(s.axis==='z')return s.y+(s.y2-s.y)*(z-s.z1)/(s.z2-s.z1);return s.y;
}
function ceiling(p,oldTop,newTop,doors){let lowest=Infinity;const feet=footprint(p.x,p.z,p.stance,p.bodyYaw??p.yaw);
 for(const b of nearby(p.x,p.z,p.stance==='prone'?.7:R,doors))if(b.minY>=oldTop-EPS&&b.minY<=newTop+EPS&&feet.some(([x,z,r])=>onPlan(x,z,r,b)))lowest=Math.min(lowest,b.minY);
 for(const s of SURFACES){const sy=planeAt(s,p.x,p.z);if(sy!=null&&sy>=oldTop-EPS&&sy<=newTop+EPS)lowest=Math.min(lowest,sy);}return lowest;
}
function hash(s){let x=s>>>0;x^=x>>>16;x=Math.imul(x,0x21f0aaad);x^=x>>>15;x=Math.imul(x,0x735a2d97);return (x^(x>>>15))>>>0;}
function randomAt(seed,n,tag=0){return hash((seed>>>0)^Math.imul(n+1,0x9e3779b9)^Math.imul(tag+1,0x85ebca6b))/4294967296;}
function cleanId(s,i){return typeof s==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(s)&&!['__proto__','constructor','prototype'].includes(s)?s:'p'+(i+1);}
export function allowedSlots(mode){return mode==='pistol'?[3]:mode==='sniper'?[2]:[1,2,3,4];}
export function canThrow(mode){return mode!=='sniper'&&mode!=='pistol';}
export function normalizeInput(raw={},p={}){if(!raw||typeof raw!=='object')raw={};return {x:clamp(finite(raw.x),-1,1),z:clamp(finite(raw.z),-1,1),yaw:angle(finite(raw.yaw,finite(p.yaw))),pitch:clamp(finite(raw.pitch,finite(p.pitch)),-1.47,1.47),run:bool(raw.run),jump:bool(raw.jump),crouch:bool(raw.crouch),prone:bool(raw.prone),lean:clamp(finite(raw.lean),-1,1),fire:bool(raw.fire),aim:bool(raw.aim),reload:bool(raw.reload),interact:bool(raw.interact),grenade:bool(raw.grenade),grenadeSelect:bool(raw.grenadeSelect),grenadeConfirm:bool(raw.grenadeConfirm),grenadeCancel:bool(raw.grenadeCancel),slot:clamp(Math.trunc(finite(raw.slot)),0,4),seq:Math.max(-1,Math.trunc(finite(raw.seq,-1)))};}
export const makeInput=normalizeInput;
export function eyePosition(p){const v=right(p.yaw),off=(p.lean??0)*(p.stance==='prone'?.14:.29);return{x:p.x+v.x*off,y:p.y+(p.eyeHeight??STANCES[p.stance??'stand'].eye),z:p.z+v.z*off};}
function resetPosition(p,doors={}){const available=[p.safePosition,p.spawn,...SPAWNS];const pos=available.find(pos=>pos&&Number.isFinite(pos.x+pos.y+pos.z)&&poseClear(pos.x,pos.y,pos.z,STANCES.stand.height,'stand',finite(pos.yaw),doors)&&Math.abs(support(pos.x,pos.z,pos.y+.13,doors)-pos.y)<.13)||SPAWNS[0];p.x=pos.x;p.y=pos.y;p.z=pos.z;p.yaw=finite(p.yaw,finite(pos.yaw));p.pitch=0;p.bodyYaw=p.yaw;p.vx=p.vy=p.vz=0;p.grounded=true;p.stance='stand';p.eyeHeight=STANCES.stand.eye;p.bodyHeight=STANCES.stand.height;p.lean=0;p.safePosition=copyPos(pos);}
function canMoveTo(p,x,z,doors){const dY=p.grounded?STEP:.02,s=support(x,z,p.y+dY,doors,p.stance,p.bodyYaw);let y=p.y;if(p.grounded&&Number.isFinite(s)&&s>y&&s<=y+STEP+EPS)y=s;
 if(!poseClear(x,y,z,p.bodyHeight,p.stance,p.bodyYaw,doors))return false;
 p.x=x;p.z=z;p.y=y;return true;
}
function moveAxis(p,delta,key,doors){if(Math.abs(delta)<1e-7)return;const ox=p.x,oz=p.z,dx=key==='x'?delta:0,dz=key==='z'?delta:0;
 if(canMoveTo(p,ox+dx,oz+dz,doors))return;
 let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2,oldY=p.y;if(canMoveTo(p,ox+dx*m,oz+dz*m,doors))lo=m;else hi=m;p.x=ox;p.z=oz;p.y=oldY;}
 if(lo>0)canMoveTo(p,ox+dx*lo,oz+dz*lo,doors);if(key==='x')p.vx=0;else p.vz=0;
}
function leanSafe(p,target,doors){const v=right(p.yaw),off=target*(p.stance==='prone'?.14:.29),x=p.x+v.x*off,z=p.z+v.z*off,y=p.y+p.eyeHeight;
 if(x<BOUNDS.minX+.11||x>BOUNDS.maxX-.11||z<BOUNDS.minZ+.11||z>BOUNDS.maxZ-.11)return false;
 for(const b of nearby(x,z,.13,doors))if(y+.10>b.minY&&y-.1<b.maxY&&onPlan(x,z,.13,b))return false;
 for(const ramp of slopedSurfaces){const h=planeAt(ramp,x,z);if(h!==null&&Math.abs(h-y)<.11)return false;}return true;
}
function boundedLean(p,target,doors){if(leanSafe(p,target,doors))return target;let lo=0,hi=1;for(let j=0;j<7;j++){const v=(lo+hi)*.5;if(leanSafe(p,target*v,doors))lo=v;else hi=v;}return target*lo;}
/** Safe render origin when the client has newer view yaw than the last motion tick. */
export function safeEyePosition(p,doors={}){return eyePosition({...p,lean:boundedLean(p,p.lean||0,doors)});}
function motionTick(p,i,dt,doors){
 if(!p.alive)return p;
 if(!Number.isFinite(p.x+p.y+p.z+p.vx+p.vy+p.vz)||p.y< -19||p.x<BOUNDS.minX-.5||p.x>BOUNDS.maxX+.5||p.z<BOUNDS.minZ-.5||p.z>BOUNDS.maxZ+.5||!poseClear(p.x,p.y,p.z,p.bodyHeight,p.stance,p.bodyYaw??p.yaw,doors))resetPosition(p,doors);
 p.yaw=i.yaw;p.pitch=i.pitch;p.aim=i.aim&&!p.grenadeAim&&p.weapon!=='knife'&&!(p.throwLeft>0)&&!(p.reloadLeft>0)&&!(p.equipLeft>0);p.bodyYaw=finite(p.bodyYaw,p.yaw);
 const requested=i.prone?'prone':i.crouch?'crouch':'stand';
 // The entire intermediate silhouette must fit. A jump or an overhang can
 // invalidate clearance midway through standing, after the stance was chosen.
 const fits=(h,st,yaw)=>poseClear(p.x,p.y,p.z,h,st,yaw,doors);
 const choose=(st,yaw)=>{const h=toward(p.bodyHeight,STANCES[st].height,dt*6.8);
  if(!fits(STANCES[st].height,st,yaw)||!fits(h,st,yaw))return false;p.stance=st;p.bodyHeight=h;p.bodyYaw=yaw;return true;};
 if(!choose(requested,p.yaw)){
  const old=p.stance;
  if(!choose(old,p.yaw)&&!choose(old,p.bodyYaw)){
   if(!(requested==='stand'&&choose('crouch',p.yaw))){const h=toward(p.bodyHeight,STANCES[p.stance].height,dt*6.8);if(fits(h,p.stance,p.bodyYaw))p.bodyHeight=h;}
  }
 }
 const tgt=STANCES[p.stance];p.eyeHeight=clamp(toward(p.eyeHeight,tgt.eye,dt*5.7),.12,p.bodyHeight-.08);
 const wantLean=(p.stance==='prone'?.85:1)*i.lean;
 p.lean=boundedLean(p,toward(p.lean||0,wantLean,dt*5.7),doors);
 const mag=Math.hypot(i.x,i.z),norm=Math.max(1,mag);const ix=i.x/norm,iz=i.z/norm;
 if(p.stamina<=.1)p.exhausted=true;if(p.exhausted&&p.stamina>=18)p.exhausted=false;
 p.run=!!(i.run&&p.stance==='stand'&&!p.aim&&mag>.05&&!p.exhausted&&p.stamina>0&&Math.abs(p.lean)<.15);
 const speed=(p.stance==='prone'?1.07:p.stance==='crouch'?2.17:p.run?6.03:3.76)*(p.aim?.64:1)*(i.z<-.15?.88:1),cs=Math.cos(p.yaw),sn=Math.sin(p.yaw);
 const tx=(ix*cs-iz*sn)*speed,tz=(-ix*sn-iz*cs)*speed;
 const dvx=tx-p.vx,dvz=tz-p.vz,dv=Math.hypot(dvx,dvz),step=dt*(p.grounded?(mag>.01?31:37):9.2);
 const scale=dv>step?step/dv:1;p.vx+=dvx*scale;p.vz+=dvz*scale;
 const ox=p.x,oz=p.z;moveAxis(p,p.vx*dt,'x',doors);moveAxis(p,p.vz*dt,'z',doors);
 const stride=Math.hypot(p.x-ox,p.z-oz),v2=stride/dt;
 let ground=support(p.x,p.z,p.y+(p.grounded?STEP:.017),doors,p.stance,p.bodyYaw);
 const jump=i.jump&&!p.jumpHeld&&p.grounded&&p.stance!=='prone'&&p.stamina>=12;
 p.jumpHeld=i.jump;p.landed=0;
 if(jump){p.vy=5.75;p.grounded=false;p.stamina=Math.max(0,p.stamina-12);p.restTime=0;}
 else if(p.grounded&&Number.isFinite(ground)&&ground<=p.y+STEP+EPS&&p.y-ground<=STEP+.02&&poseClear(p.x,ground,p.z,p.bodyHeight,p.stance,p.bodyYaw,doors)){p.y=ground;p.vy=0;}
 else p.grounded=false;
 if(!p.grounded){const oldY=p.y;p.vy=Math.max(-27,p.vy-16.8*dt);let nextY=oldY+p.vy*dt;
  if(p.vy>0){const cy=ceiling(p,oldY+p.bodyHeight,nextY+p.bodyHeight,doors);if(Number.isFinite(cy)){nextY=Math.min(nextY,cy-p.bodyHeight-EPS);p.vy=0;}}
  else{ground=support(p.x,p.z,oldY+.017,doors,p.stance,p.bodyYaw);if(Number.isFinite(ground)&&ground>=nextY-EPS){nextY=ground;p.landed=clamp(-p.vy/12,0,1);p.vy=0;p.grounded=true;}}
  if(!poseClear(p.x,nextY,p.z,p.bodyHeight,p.stance,p.bodyYaw,doors)){let lo=0,hi=1;for(let j=0;j<9;j++){const m=(lo+hi)*.5;if(poseClear(p.x,oldY+(nextY-oldY)*m,p.z,p.bodyHeight,p.stance,p.bodyYaw,doors))lo=m;else hi=m;}nextY=oldY+(nextY-oldY)*lo;p.vy=0;}
  p.y=nextY;
 }
 // A previously valid lean can be clipped by subsequent sliding or landing.
 p.lean=boundedLean(p,p.lean,doors);
 if(p.run&&v2>.45){p.stamina=Math.max(0,p.stamina-13.0*dt);p.restTime=0;}else{p.restTime=(p.restTime||0)+dt;if(p.restTime>.55)p.stamina=Math.min(RULES.stamina,p.stamina+dt*(v2>.2?8.3:14.5));}
 if(v2<.10)p.run=false;
 p.breath=toward(p.breath||0,clamp((100-p.stamina)/116+(p.run?.23:0),0,1),dt*.68);
 p.stepNow=false;if(p.grounded&&stride>.0001){p.stride=(p.stride||0)+stride;const size=p.stance==='prone'?1.01:p.stance==='crouch'?1.21:p.run?1.69:1.49;if(p.stride>=size){p.stride%=size;p.stepNow=true;p.stepCount=(p.stepCount||0)+1;}}
 if(p.grounded&&!(p.safePosition&&dist(p,p.safePosition)<.7)&&poseClear(p.x,p.y,p.z,STANCES.stand.height,'stand',p.yaw,doors))p.safePosition=copyPos(p);
 return p;
}
/** Local movement prediction: no damage, timers, score, or random outcome. */
export function movePlayer(p,raw={},dt=FIXED_DT,doors={}){if(!p||!Number.isFinite(dt)||dt<=0)return p;dt=Math.min(.25,dt);const i=normalizeInput(raw,p);while(dt>1e-9){const t=Math.min(FIXED_DT,dt);motionTick(p,i,t,doors);dt-=t;}return p;}

/* Ray against the game layout and rounded player proxies. No zone damage or ballistic model. */
function boxRay(o,d,b,limit){let a=0,c=limit;for(const [axis,min,max] of [['x','minX','maxX'],['y','minY','maxY'],['z','minZ','maxZ']]){const n=d[axis],v=o[axis];if(Math.abs(n)<1e-10){if(v<b[min]-EPS||v>b[max]+EPS)return Infinity;}else{let l=(b[min]-v)/n,h=(b[max]-v)/n;if(l>h){const tmp=l;l=h;h=tmp;}a=Math.max(a,l);c=Math.min(c,h);if(c<a-EPS)return Infinity;}}return a;}
function planeRay(o,d,s,lim){let k=0,base=s.y,dn=d.y;if(s.axis==='x'){k=(s.y2-s.y)/(s.x2-s.x1);base+=k*(o.x-s.x1);dn-=k*d.x;}else if(s.axis==='z'){k=(s.y2-s.y)/(s.z2-s.z1);base+=k*(o.z-s.z1);dn-=k*d.z;}
 if(Math.abs(dn)<1e-10)return Infinity;const t=(base-o.y)/dn;if(t<=EPS||t>lim)return Infinity;const x=o.x+t*d.x,z=o.z+t*d.z;return x>=s.x1-EPS&&x<=s.x2+EPS&&z>=s.z1-EPS&&z<=s.z2+EPS?t:Infinity;}
export function traceWorld(origin,dir,limit=120,doors={}){let t=limit,solid=null;
 for(const b of SOLIDS){const q=boxRay(origin,dir,b,t);if(q<=t){t=q;solid=b.id;}}
 for(const [id,b] of shutDoorBoxes)if(!doors?.[id]&&b){const q=boxRay(origin,dir,b,t);if(q<=t){t=q;solid=id;}}
 for(const s of SURFACES){const q=planeRay(origin,dir,s,t);if(q<t){t=q;solid=s.id;}}
 return {distance:t,solid,point:{x:origin.x+dir.x*t,y:origin.y+dir.y*t,z:origin.z+dir.z*t}};
}
function dot(a,b){return a.x*b.x+a.y*b.y+a.z*b.z;}
function sub(a,b){return{x:a.x-b.x,y:a.y-b.y,z:a.z-b.z};}
function sphereRay(o,v,c,r){const oc=sub(o,c),b=dot(oc,v),s=dot(oc,oc)-r*r,h=b*b-s;if(h<0)return Infinity;if(s<=0)return 0;const t=-b-Math.sqrt(h);return t>=0?t:Infinity;}
function capsuleRay(o,v,a,b,r){const ba=sub(b,a),oa=sub(o,a),bb=dot(ba,ba),bd=dot(ba,v),bo=dot(ba,oa),rd=dot(v,oa),oo=dot(oa,oa);if(bb<1e-7)return sphereRay(o,v,a,r);const A=bb-bd*bd,B=bb*rd-bo*bd,C=bb*oo-bo*bo-r*r*bb,H=B*B-A*C;
 let t=Math.min(sphereRay(o,v,a,r),sphereRay(o,v,b,r));if(H>=0&&A>1e-8){const k=(-B-Math.sqrt(H))/A,h=bo+k*bd;if(k>=0&&h>=0&&h<=bb)t=Math.min(t,k);}return t;}
function playerRay(o,d,p){const y=p.y,h=p.bodyHeight??1.79;if(p.stance==='prone'){const dx=-Math.sin(p.bodyYaw??p.yaw)*.43,dz=-Math.cos(p.bodyYaw??p.yaw)*.43;return capsuleRay(o,d,{x:p.x-dx,y:y+.29,z:p.z-dz},{x:p.x+dx,y:y+Math.min(h-.2,.38),z:p.z+dz},.285);}
 const eye=eyePosition(p);return capsuleRay(o,d,{x:p.x,y:y+.31,z:p.z},{x:eye.x,y:y+h-.29,z:eye.z},.295);}
export function lineVisible(from,to,doors={}){const v=sub(to,from),len=Math.hypot(v.x,v.y,v.z);if(len<.01)return true;v.x/=len;v.y/=len;v.z/=len;return traceWorld(from,v,len,doors).distance>=len-.015;}
function event(s,type,player=null,details={}){const e={seq:++s.eventSeq,tick:s.tick,type,player,...details};s.events.push(e);return e;}
function blankStats(){return{shots:0,hits:0,damage:0,kills:0,deaths:0,roundWins:0,roundLosses:0,draws:0,accuracy:0,weapons:Object.fromEntries(ITEM_IDS.map(w=>[w,{shots:0,hits:0,kills:0,damage:0,accuracy:0}]))};}
function freshPlayer(id,name,camo,spawn,slot,stats=blankStats(),grenadeStock=0){
 const inventory={};for(const w of Object.keys(WEAPONS)){const spec=WEAPONS[w];inventory[w]={ammo:spec.capacity,reserve:spec.reserve};}
 const weapon=SLOT_IDS[slot],a=inventory[weapon];return {id,name,camo,x:spawn.x,y:spawn.y,z:spawn.z,yaw:spawn.yaw,pitch:0,bodyYaw:spawn.yaw,vx:0,vy:0,vz:0,
 hp:100,alive:true,grounded:true,stance:'stand',bodyHeight:STANCES.stand.height,eyeHeight:STANCES.stand.eye,stamina:100,restTime:1,exhausted:false,
 run:false,lean:0,aim:false,breath:0,landed:0,stride:0,stepNow:false,stepCount:0,jumpHeld:false,slot,weapon,ammo:a.ammo,reserve:a.reserve,capacity:WEAPONS[weapon].capacity,inventory,
 reloadLeft:0,equipLeft:0,fireLeft:0,shotCount:0,throwCount:0,throwLeft:0,grenades:grenadeStock,grenadeAim:false,spread:0,nearDoor:null,stats,lastSeq:-1,spawn:copyPos(spawn),safePosition:copyPos(spawn),_fireHeld:false,_interactHeld:false,_reloadHeld:false,_grenadeHeld:false,_grenadeSelectHeld:false,_grenadeConfirmHeld:false,_grenadeCancelHeld:false,_orbFireBlocked:false};
}
function legalPairs(){return SPAWN_PAIRS.filter(pair=>{if(pair.length!==2)return false;const a=SPAWNS[pair[0]],b=SPAWNS[pair[1]];return a&&b&&hdist(a,b)>12&&[a,b].every(p=>Number.isFinite(support(p.x,p.z,p.y+.10,{}))&&poseClear(p.x,p.y,p.z,STANCES.stand.height,'stand',p.yaw,{}))&&!lineVisible({...a,y:a.y+1.57},{...b,y:b.y+1.57},{});});}
const certifiedPairs=legalPairs();
function startRound(s){
 s.round++;s.roundWinner=null;s.reason=null;s.clock=s.roundSeconds;s.phaseTime=s.countdown;s.phase=s.countdown>0?'countdown':'active';s._roundStart=s.tick;s._phaseStart=s.tick;s._brain=null;s._sounds=[];s.grenades=[];
 s.doors=Object.fromEntries(DOORS.map(d=>[d.id,false]));const pairs=certifiedPairs.length?certifiedPairs:SPAWN_PAIRS;
 let k;if(pairs.length<=1)k=0;else if(s._pair==null)k=Math.floor(randomAt(s.seed,s.round,4)*pairs.length);else k=(s._pair+1+Math.floor(randomAt(s.seed,s.round,4)*(pairs.length-1)))%pairs.length;s._pair=k;
 const pair=pairs[k],flip=randomAt(s.seed,s.round,12)>.5,order=flip?[pair[1],pair[0]]:pair;const slots=allowedSlots(s.mode);
 for(let k=0;k<2;k++){const id=s.ids[k],prev=s.players[id],p=freshPlayer(id,s.names[id],s.camos[id],SPAWNS[order[k]],slots[0],prev?.stats,canThrow(s.mode)?ORB.stock:0);if(prev){p.lastSeq=prev.lastSeq;p.shotCount=prev.shotCount;p.throwCount=prev.throwCount;p.stepCount=prev.stepCount;p._grenadeSelectHeld=!!prev._grenadeSelectHeld;p._grenadeConfirmHeld=!!prev._grenadeConfirmHeld;p._grenadeCancelHeld=!!prev._grenadeCancelHeld;}
 s.players[id]=p;}
 event(s,'phase',null,{phase:s.phase,round:s.round});return s;
}
export function createMatch(opts={}){
 const mode=modeNorm(opts.mode),ids=[cleanId(opts.ids?.[0],0),cleanId(opts.ids?.[1],1)];if(ids[0]===ids[1])ids[1]=ids[0]==='p2'?'p1':'p2';
 const names={},camos={};for(let k=0;k<2;k++){const id=ids[k];names[id]=cleanName(pickOpt(opts.names,id,k,''),k===1&&(mode==='training'||opts.training)?'БОТ':'Гравець '+(k+1));camos[id]=cleanName(pickOpt(opts.camos||opts.camo,id,k,''),k?'urban':'woodland');}
 const s={ids,names,camos,mode,difficulty:['easy','normal','hard'].includes(opts.difficulty)?opts.difficulty:'normal',training:mode==='training'||opts.training===true,
 seed:(finite(opts.seed,1)>>>0),target:clamp(Math.trunc(finite(opts.target,5)),1,30),roundSeconds:clamp(finite(opts.roundSeconds,180),FIXED_DT,180),countdown:clamp(finite(opts.countdown,3),0,10),intermission:clamp(finite(opts.intermission,RULES.intermission),0,12),
 phase:'countdown',phaseTime:0,clock:0,tick:0,elapsed:0,round:0,draws:0,scores:Object.fromEntries(ids.map(id=>[id,0])),players:{},doors:{},grenades:[],events:[],eventSeq:0,roundWinner:null,matchWinner:null,reason:null,
 _acc:0,_orbId:0,_pair:null,_phaseStart:0,_roundStart:0,_brain:null,_sounds:[]};return startRound(s);
}
/** Compute a current, interactive door target. Closed leaves also occlude shots. */
export function nearDoor(p,doors={}){if(!p?.alive)return null;let best=null,dd=Infinity;const eye=eyePosition(p),v=look(p.yaw,p.pitch);
 for(const d of DOORS){const b=shutDoorBoxes.get(d.id);if(!b)continue;const x=clamp(eye.x,b.minX,b.maxX),z=clamp(eye.z,b.minZ,b.maxZ),y=clamp(eye.y,b.minY+.12,b.maxY-.12),delta={x:x-eye.x,y:y-eye.y,z:z-eye.z},len=Math.hypot(delta.x,delta.y,delta.z);if(len>2.12||len>=dd)continue;
  if(len>.75&&dot(delta,v)<-.1*len)continue;if(len>.15){const dir={x:delta.x/len,y:delta.y/len,z:delta.z/len},hit=traceWorld(eye,dir,len,doors);if(hit.solid&&hit.solid!==d.id&&hit.distance<len-.055)continue;}
  best=d;dd=len;
 }return best;}
function doorUse(s,p,i,touched){const d=nearDoor(p,s.doors);p.nearDoor=d?.id??null;if(!d||!i.interact||p._interactHeld||touched.has(d.id))return;touched.add(d.id);const open=!s.doors[d.id],box=shutDoorBoxes.get(d.id);
 if(!open&&s.ids.some(id=>{const a=s.players[id];return a.alive&&pieceHits(a.x,a.y,a.z,a.bodyHeight,a.stance,a.bodyYaw,box);}))return;
 s.doors[d.id]=open;event(s,'door',p.id,{door:d.id,open,at:{x:d.x,y:d.y+.9,z:d.z}});
}
function prepEquipment(s,p,i,dt){
 const w=WEAPONS[p.weapon];p.fireLeft=Math.max(0,p.fireLeft-dt);p.throwLeft=Math.max(0,p.throwLeft-dt);p.equipLeft=Math.max(0,p.equipLeft-dt);p.spread=Math.max(0,p.spread-dt*.069);
 if(p.reloadLeft>0){p.reloadLeft=Math.max(0,p.reloadLeft-dt);if(p.reloadLeft<1e-8){p.reloadLeft=0;const k=Math.max(0,Math.min(w.capacity-p.ammo,p.reserve));p.ammo+=k;p.reserve-=k;Object.assign(p.inventory[p.weapon],{ammo:p.ammo,reserve:p.reserve});event(s,'reloadDone',p.id,{slot:p.slot});}}
 if(!p.grenadeAim&&i.slot&&i.slot!==p.slot&&allowedSlots(s.mode).includes(i.slot)&&p.throwLeft<=EPS){
  Object.assign(p.inventory[p.weapon],{ammo:p.ammo,reserve:p.reserve});p.slot=i.slot;p.weapon=SLOT_IDS[i.slot];const a=p.inventory[p.weapon],v=WEAPONS[p.weapon];p.ammo=a.ammo;p.reserve=a.reserve;p.capacity=v.capacity;p.reloadLeft=0;p.equipLeft=v.switchTime;p.spread=0;event(s,'equip',p.id,{slot:p.slot,weapon:p.weapon});
 }
 const spec=WEAPONS[p.weapon];if(!p.grenadeAim&&i.reload&&!p._reloadHeld&&p.reloadLeft<=1e-8&&p.equipLeft<1e-8&&p.throwLeft<=EPS&&p.ammo<spec.capacity&&p.reserve>0){p.reloadLeft=spec.reload;p.aim=false;event(s,'reload',p.id,{slot:p.slot,weapon:p.weapon});}p._reloadHeld=i.reload;
}
function countUse(p,weapon){p.stats.shots++;p.stats.accuracy=p.stats.hits/p.stats.shots;const ws=p.stats.weapons[weapon];ws.shots++;ws.accuracy=ws.hits/ws.shots;}
function fire(s,p,i,other,pending){const w=WEAPONS[p.weapon],melee=p.weapon==='knife';if(!i.fire||p.grenadeAim||p._orbFireBlocked||p.fireLeft>1e-8||p.equipLeft>1e-8||p.reloadLeft>1e-8||p.throwLeft>EPS||(!w.auto&&p._fireHeld)||(!melee&&p.ammo<=0))return;
 if(!melee){p.ammo--;p.inventory[p.weapon].ammo=p.ammo;}p.fireLeft=w.interval;p.shotCount++;countUse(p,p.weapon);
 const moving=Math.min(1,Math.hypot(p.vx,p.vz)/4.3),spread=melee?0:(p.aim?.002:.006)+.013*moving+(p.grounded?0:.017)+p.spread;
 const idx=s.ids.indexOf(p.id),seq=p.shotCount*2+idx,salt=s.round*17;
 const a=(randomAt(s.seed,seq,31+salt)-.5)*spread,b=(randomAt(s.seed,seq,32+salt)-.5)*spread;
 const o=eyePosition(p),d=look(p.yaw+a,p.pitch+b),world=traceWorld(o,d,melee?w.reach:124,s.doors),enemy=other?.alive?playerRay(o,d,other):Infinity,hit=enemy<world.distance-EPS;
 const to=hit?{x:o.x+d.x*enemy,y:o.y+d.y*enemy,z:o.z+d.z*enemy}:world.point;
 event(s,'shot',p.id,{slot:p.slot,weapon:p.weapon,from:o,to,target:hit?other.id:null,solid:hit?null:world.solid});
 if(hit)pending.push({attacker:p,target:other,weapon:p.weapon,amount:w.points,at:to});if(!melee)p.spread=Math.min(.036,p.spread+(p.aim?.0038:.008));
}
/* Selection is an abstract game UI state only. It never predicts a route,
 * target, real trajectory or effect area. The legacy direct-use edge remains
 * solely for players connecting with the previous version of the game. */
const ORB_BUTTONS=[['grenade','_grenadeHeld'],['grenadeSelect','_grenadeSelectHeld'],['grenadeConfirm','_grenadeConfirmHeld'],['grenadeCancel','_grenadeCancelHeld']];
function orbEdges(p,i){const edges={};for(const [field,latch] of ORB_BUTTONS){edges[field]=i[field]&&!p[latch];p[latch]=i[field];}return edges;}
function orbAvailable(s,p){return s.phase==='active'&&p.alive&&canThrow(s.mode)&&p.grenades>0&&p.throwLeft<=EPS&&p.equipLeft<=EPS;}
function setGrenadeAim(s,p,active,reason){if(p.grenadeAim===active)return false;p.grenadeAim=active;p.aim=false;event(s,'grenadeAim',p.id,{active,reason});return true;}
/** Cancel a selection for a UI pause or replaced network session. No item is
 * consumed and already launched graphic objects are unaffected. */
export function cancelGrenadeAim(s,id,reason='cancelled'){const p=s?.players?.[id];if(!p?.grenadeAim)return false;
 p._orbFireBlocked=true;return setGrenadeAim(s,p,false,['cancelled','network','roundEnd','unavailable'].includes(reason)?reason:'cancelled');
}
function prepareOrbInput(s,p,i){const edges=orbEdges(p,i),was=!!p.grenadeAim,modern=i.grenadeSelect||i.grenadeConfirm||i.grenadeCancel;
 const cancel=i.grenadeCancel,select=edges.grenadeSelect,confirm=edges.grenadeConfirm,switching=i.slot!==0&&allowedSlots(s.mode).includes(i.slot),equipmentCancel=was&&(switching||i.reload);
 i.orbLaunch=false;
 if(was){
  if(cancel||select||equipmentCancel)cancelGrenadeAim(s,p.id);
  else if(!orbAvailable(s,p))cancelGrenadeAim(s,p.id,'unavailable');
  else if(confirm){setGrenadeAim(s,p,false,'confirmed');i.orbLaunch=true;}
 }else if(cancel){/* A cancel cannot accidentally trigger the legacy action. */}
 else if(select){if(orbAvailable(s,p)){setGrenadeAim(s,p,true,'selected');p.reloadLeft=0;}else event(s,'grenadeAim',p.id,{active:false,reason:'unavailable'});}
 else if(!modern&&edges.grenade)i.orbLaunch=true;
 // Consume the mode-changing click; do not let an underlying weapon fire or
 // aim on either side of the selection. A held press remains blocked until
 // the player sends neutral input again, independently of display latency.
 const suppress=was||p.grenadeAim||modern;
 if(suppress){p._orbFireBlocked=true;i.fire=false;i.aim=false;if(!equipmentCancel){i.reload=false;i.slot=0;}}
 else if(p._orbFireBlocked){if(!i.fire&&!i.grenadeConfirm)p._orbFireBlocked=false;else{i.fire=false;i.aim=false;}}
 if(p.grenadeAim){i.reload=false;i.slot=0;}
 return i;
}
function throwOrb(s,p,i){if(!i.orbLaunch||!orbAvailable(s,p))return;
 const from=eyePosition(p),heading=look(p.yaw,0),x=clamp(from.x+heading.x*ORB.span,BOUNDS.minX+.22,BOUNDS.maxX-.22),z=clamp(from.z+heading.z*ORB.span,BOUNDS.minZ+.22,BOUNDS.maxZ-.22),f=Level.floorHeightAt(x,z,from.y+.5);
 const to={x,y:Number.isFinite(f)?f+.17:p.y+.17,z};
 const g={id:`orb-${++s._orbId}`,owner:p.id,x:from.x,y:from.y,z:from.z,vx:0,vy:0,vz:0,left:ORB.duration,settled:false,_from:from,_to:to,_u:0};
 p.grenades--;p.throwCount++;p.throwLeft=ORB.gesture;p.reloadLeft=0;p.aim=false;countUse(p,'grenade');s.grenades.push(g);
 event(s,'grenadeThrow',p.id,{grenadeId:g.id,from:{...from},to:{...to},weapon:'grenade'});
}
function orbMotion(s,g){if(g.settled)return;const u=Math.min(1,g._u+FIXED_DT/ORB.flight),a=g._from,b=g._to,next={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u+Math.sin(Math.PI*u)*ORB.lift,z:a.z+(b.z-a.z)*u},old=copyPos(g),d=sub(next,old),length=Math.hypot(d.x,d.y,d.z);
 if(length>EPS){const dir={x:d.x/length,y:d.y/length,z:d.z/length},hit=traceWorld(old,dir,length,s.doors);
  if(hit.solid&&hit.distance<length+EPS){const t=Math.max(0,hit.distance-.095);next.x=old.x+dir.x*t;next.y=old.y+dir.y*t;next.z=old.z+dir.z*t;g.settled=true;}
 }
 g.x=next.x;g.y=next.y;g.z=next.z;g._u=u;
 if(u>=1-EPS)g.settled=true;
 if(g.settled){g.vx=g.vy=g.vz=0;event(s,'grenadeBounce',g.owner,{grenadeId:g.id,at:copyPos(g),weapon:'grenade'});}else{g.vx=(g.x-old.x)/FIXED_DT;g.vy=(g.y-old.y)/FIXED_DT;g.vz=(g.z-old.z)/FIXED_DT;}
}
function updateOrbs(s,pending){const remaining=[];for(const g of s.grenades){orbMotion(s,g);g.left=Math.max(0,g.left-FIXED_DT);if(g.left>EPS){remaining.push(g);continue;}
  const at=copyPos(g);event(s,'grenadeBurst',g.owner,{grenadeId:g.id,at,radius:ORB.radius,weapon:'grenade'});
  const actor=s.players[g.owner],other=s.players[s.ids.find(id=>id!==g.owner)];if(!actor?.alive||!other?.alive)continue;
  const center={x:other.x,y:other.y+other.bodyHeight*.52,z:other.z};if(dist(at,center)<=ORB.radius&&lineVisible(at,center,s.doors))pending.push({attacker:actor,target:other,weapon:'grenade',amount:ORB.points,at:center});
 }s.grenades=remaining;
}
function separate(a,b,doors){if(!a.alive||!b.alive||a.y+a.bodyHeight<=b.y+.10||b.y+b.bodyHeight<=a.y+.10||hdist(a,b)>1.3)return;
 // Same rounded footprints as scenery collision, including the longer lying
 // pose. Iterative symmetric separation must not move either actor into scenery.
 for(let k=0;k<4;k++){
  let best=0,nx=0,nz=0;const cx=b.x-a.x,cz=b.z-a.z,d=Math.hypot(cx,cz);
  for(const [x,z,r] of footprint(a.x,a.z,a.stance,a.bodyYaw))for(const [u,v,q] of footprint(b.x,b.z,b.stance,b.bodyYaw)){
   const dx=u-x,dz=v-z,len=Math.hypot(dx,dz),overlap=r+q-len-.008;if(overlap<=best)continue;best=overlap;
   if(len>EPS){nx=dx/len;nz=dz/len;}else if(d>EPS){nx=cx/d;nz=cz/d;}else{nx=1;nz=0;}
   if(nx*cx+nz*cz<-.001){nx=-nx;nz=-nz;}
  }
  if(best<EPS)break;const half=best*.5;
  const ca=canMoveTo(a,a.x-nx*half,a.z-nz*half,doors);
  const push=ca?half:best,cb=canMoveTo(b,b.x+nx*push,b.z+nz*push,doors);
  if(ca&&!cb)canMoveTo(a,a.x-nx*half,a.z-nz*half,doors);if(!ca&&!cb)break;
 }
}
function finishRound(s,winner,reason){if(s.phase!=='active')return;s.reason=reason;s.roundWinner=winner;s.phase='roundOver';s.phaseTime=s.intermission;s._phaseStart=s.tick;
 if(winner){s.scores[winner]++;for(const id of s.ids){if(id===winner)s.players[id].stats.roundWins++;else s.players[id].stats.roundLosses++;}}else{s.draws++;for(const id of s.ids)s.players[id].stats.draws++;}
 for(const id of s.ids){const p=s.players[id];p.run=false;p.aim=false;p.vx=p.vz=0;p.reloadLeft=0;p.throwLeft=0;cancelGrenadeAim(s,id,'roundEnd');}s.grenades=[];
 event(s,'roundEnd',winner,{winner,reason,round:s.round,scores:{...s.scores}});
 if(winner&&s.scores[winner]>=s.target){s.matchWinner=winner;s.phase='matchOver';s.phaseTime=0;event(s,'matchEnd',winner,{winner,scores:{...s.scores},elapsed:s.elapsed});}
}
/* Offline arena AI. Receives the same control surface as a human. It can only
 * update the other participant's last known position on an unobstructed view;
 * heard game effects carry only a coarse region and expire. */
const BOT_TUNING={easy:{scan:15,delay:49,turn:2.1,jitter:.039,sight:42},normal:{scan:9,delay:33,turn:3.2,jitter:.017,sight:49},hard:{scan:6,delay:20,turn:4.15,jitter:.010,sight:56}};
const openDoors=Object.fromEntries(DOORS.map(d=>[d.id,true]));
function navAccess(from,to){const flat=hdist(from,to);if(flat>24||Math.abs(from.y-to.y)>7)return false;
 let last=from.y;const n=Math.max(1,Math.ceil(flat/.55));for(let i=1;i<=n;i++){const t=i/n,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t,f=Level.floorHeightAt(x,z,last+.46);if(!Number.isFinite(f)||Math.abs(f-last)>.49||!poseClear(x,f,z,1.3,'stand',0,openDoors))return false;last=f;}return Math.abs(last-to.y)<.49;
}
function nearestNode(pos,requireReach=true){if(!NAV_POINTS.length)return -1;const list=NAV_POINTS.map((n,k)=>({k,d:hdist(n,pos)+Math.abs(n.y-pos.y)*3})).sort((a,b)=>a.d-b.d);if(requireReach){for(const {k} of list.slice(0,12))if(navAccess(pos,NAV_POINTS[k]))return k;}return list[0].k;}
function route(start,end){if(start<0||end<0||!NAV_POINTS[start]||!NAV_POINTS[end])return [];if(start===end)return [end];const n=NAV_POINTS.length,prev=Array(n).fill(-1),cost=Array(n).fill(Infinity),used=new Uint8Array(n);cost[start]=0;
 for(let k=0;k<n;k++){let v=-1,score=Infinity;for(let j=0;j<n;j++)if(!used[j]&&cost[j]<score){v=j;score=cost[j];}if(v===-1)break;if(v===end)break;used[v]=1;for(const j of NAV_POINTS[v].links||[]){const c=cost[v]+dist(NAV_POINTS[v],NAV_POINTS[j]);if(c<cost[j]){cost[j]=c;prev[j]=v;}}}
 if(prev[end]===-1)return [];const out=[end];while(out[0]!==start){out.unshift(prev[out[0]]);if(out.length>n)return [];}return out;
}
function newBrain(s,p){return {id:p.id,round:s.round,latchTick:-1,result:null,scan:-1,visible:false,seenTick:-1e8,alertAt:Infinity,mem:null,noiseSeq:0,walkTo:null,path:[],patrol:0,progressAt:s.tick,progress:copyPos(p),lastPlan:-1e8,goalKind:'',aimSeed:randomAt(s.seed,s.round,75)*TAU,lookAside:0,doorHeld:false};}
function patrolPoint(s,p,b){const k=b.patrol++,linkZ=p.spawn.z<0?1:-1;const center={x:randomAt(s.seed,k+s.round,61)*12-6,y:0,z:linkZ*(k%2?7:4)};
 if(k%7===0)return center;const loopSide=(randomAt(s.seed,s.round+Math.floor(k/7),62)>.5?-1:1);
 // Visit both mapped yard landmarks, including the side screened by the loading scenery.
 // The order is seeded and independent of the opposing player's hidden position.
 if(k%7===1||k%7===2)return{x:(k%7===1?loopSide:-loopSide)*27.5,y:0,z:linkZ*28.5};if(k%7===3)return{x:0,y:4.2,z:-.3};
 if(k%7===4)return{x:-.52*p.spawn.x,y:0,z:-linkZ*26};if(k%7===5)return{x:9.5,y:-3.2,z:-8};return NAV_POINTS[Math.floor(randomAt(s.seed,k,69)*NAV_POINTS.length)]||center;
}
function mapRoute(s,p,b,to,kind){const a=nearestNode(p),z=nearestNode(to);b.path=route(a,z);b.walkTo=to;b.goalKind=kind;b.lastPlan=s.tick;while(b.path.length>0&&hdist(p,NAV_POINTS[b.path[0]])<.62&&Math.abs(p.y-NAV_POINTS[b.path[0]].y)<.62)b.path.shift();}
function canSeeActor(p,other,doors,range){const a=eyePosition(p),b=eyePosition(other),dx=b.x-a.x,dz=b.z-a.z,flat=Math.hypot(dx,dz);if(flat>range)return false;const yaw=Math.atan2(-dx,-dz);if(flat>4.5&&Math.abs(angle(yaw-p.yaw))>1.43)return false;
 return lineVisible(a,{x:other.x,y:other.y+other.bodyHeight*.64,z:other.z},doors)||lineVisible(a,b,doors);}
export function makeBotInput(s,id=s.ids[1],dt=FIXED_DT){const p=s.players[id],other=s.players[s.ids.find(k=>k!==id)];if(!p||!other||!p.alive||s.phase!=='active')return normalizeInput({},p);
 const b=s._brain?.id===id?s._brain:(s._brain=newBrain(s,p));if(b.latchTick===s.tick&&b.result)return {...b.result};const cfg=BOT_TUNING[s.difficulty]||BOT_TUNING.normal;
 if(s.tick>=b.scan){b.scan=s.tick+cfg.scan;const seen=other.alive&&canSeeActor(p,other,s.doors,cfg.sight);if(seen){if(!b.visible)b.alertAt=s.tick+cfg.delay+(randomAt(s.seed,s.tick,91)*8|0);b.mem={x:other.x,y:other.y,z:other.z,focusY:other.y+other.bodyHeight*.66};b.seenTick=s.tick;}
  b.visible=seen;
  if(!seen)for(const e of s._sounds){if(e.seq<=b.noiseSeq||e.player===id)continue;b.noiseSeq=e.seq;const len=hdist(p,e.at);if(len>(e.type==='shot'?22:e.run?13:7))continue;
   if(s.tick-b.seenTick>50){const q=5.5;b.mem={x:Math.round(e.at.x/q)*q,y:Math.round(e.at.y*2)/2,z:Math.round(e.at.z/q)*q,focusY:e.at.y+1};b.seenTick=s.tick-12;}
  }
 }
 if(b.mem&&s.tick-b.seenTick>520)b.mem=null;
 const live=b.visible&&b.mem,up=s.tick>=b.alertAt;let walk=null,shoot=false,aim=false,crouch=false,reload=false,slot=0,run=false;
 if(live){const d=hdist(p,b.mem);if(up){aim=true;if(d>16||p.ammo===0){walk=b.mem; // local direction only when a clear corridor exists
    if(!navAccess(p,walk)){if(s.tick-b.lastPlan>45||b.goalKind!=='observed')mapRoute(s,p,b,b.mem,'observed');walk=b.path.length?NAV_POINTS[b.path[0]]:null;}
    else if(d<20)walk=null;}
   if(p.ammo===0){if(p.reserve>0)reload=!p._reloadHeld;else slot=allowedSlots(s.mode).find(k=>p.inventory[SLOT_IDS[k]].ammo+p.inventory[SLOT_IDS[k]].reserve>0)||0;}
   crouch=d>12&&(Math.floor((s.tick+Math.floor(b.aimSeed*13))/130)%3===1);
  }
 }else{
  const target=b.mem&&hdist(p,b.mem)>1.4?b.mem:null;
  if(target&&(b.goalKind!=='search'||!b.walkTo||hdist(target,b.walkTo)>4)&&s.tick-b.lastPlan>20)mapRoute(s,p,b,target,'search');
  if(!target&&(b.goalKind!=='patrol'||!b.path.length))mapRoute(s,p,b,patrolPoint(s,p,b),'patrol');
  if(target&&!b.path.length&&s.tick-b.lastPlan>90){b.mem=null;mapRoute(s,p,b,patrolPoint(s,p,b),'patrol');}
  walk=b.path.length?NAV_POINTS[b.path[0]]:null;run=!!walk&&hdist(p,walk)>3.7&&p.stamina>28;
  if(p.ammo<Math.max(1,p.capacity*.34)&&p.reserve>0&&!p.reloadLeft)reload=!p._reloadHeld;
 }
 while(b.path.length&&hdist(p,NAV_POINTS[b.path[0]])<.56&&Math.abs(p.y-NAV_POINTS[b.path[0]].y)<.64){b.path.shift();if(!live)walk=b.path.length?NAV_POINTS[b.path[0]]:null;}
 if(walk&&s.tick-b.progressAt>94){if(hdist(p,b.progress)<.60){if(!b.mem||!live)mapRoute(s,p,b,patrolPoint(s,p,b),'patrol');b.lookAside=s.tick+22;}
  b.progress=copyPos(p);b.progressAt=s.tick;
 }
 const time=s.tick*FIXED_DT+b.aimSeed,eye=eyePosition(p);let heading=p.yaw,tilt=p.pitch;
 if(live){const x=b.mem.x-eye.x,z=b.mem.z-eye.z,flat=Math.hypot(x,z);heading=Math.atan2(-x,-z)+(Math.sin(time*1.93)+Math.sin(time*4.29)*.47)*cfg.jitter;
  tilt=Math.atan2(b.mem.focusY-eye.y,flat)+Math.sin(time*2.82)*cfg.jitter*.72;
 }else if(walk){heading=Math.atan2(p.x-walk.x,p.z-walk.z)+Math.sin(time*1.07)*.09;tilt=toward(p.pitch,Math.atan2(walk.y-p.y,Math.max(2,hdist(p,walk)))*.38,.05);}
 else{heading=p.yaw+Math.sin(time)*.027;tilt=0;}
 const maxTurn=cfg.turn*Math.max(.001,Math.min(.10,dt));const yaw=angle(p.yaw+clamp(angle(heading-p.yaw),-maxTurn,maxTurn)),pitch=clamp(toward(p.pitch,tilt,maxTurn*.78),-1.42,1.42);
 if(live&&up&&Math.abs(angle(heading-yaw))<.035&&Math.abs(tilt-pitch)<.03&&p.ammo>0){const cycle=(s.tick+Math.floor(b.aimSeed*5))%27;shoot=WEAPONS[p.weapon].auto?cycle<20:!p._fireHeld&&p.fireLeft<=FIXED_DT+.001;}
 let ix=0,iz=0;if(walk){let ux=walk.x-p.x,uz=walk.z-p.z,dis=Math.hypot(ux,uz);if(dis>.13){ux/=dis;uz/=dis;ix=ux*Math.cos(yaw)-uz*Math.sin(yaw);iz=-ux*Math.sin(yaw)-uz*Math.cos(yaw);if(b.lookAside>s.tick)ix=clamp(ix+.6*Math.sin(b.aimSeed),-1,1);}}
 const near=nearDoor(p,s.doors),interact=!!(near&&!s.doors[near.id]&&walk&&!b.doorHeld);b.doorHeld=interact;
 const result=normalizeInput({x:ix,z:iz,yaw,pitch,run,crouch,fire:shoot,aim,reload,slot,interact,seq:s.tick},p);b.latchTick=s.tick;b.result=result;return {...result};
}
function tick(s,inputs){if(s.phase==='matchOver')return;s.tick++;s.elapsed=s.tick*FIXED_DT;
 if(s.phase==='roundOver'){for(const id of s.ids){const p=s.players[id],i=normalizeInput(inputs?.[id],p);orbEdges(p,i);}s.phaseTime=Math.max(0,s.intermission-(s.tick-s._phaseStart)*FIXED_DT);if(s.phaseTime<1e-8)startRound(s);return;}
 if(s.phase==='countdown'){for(const id of s.ids){const p=s.players[id],i=normalizeInput(inputs?.[id],p);p.lastSeq=Math.max(p.lastSeq,i.seq);p.yaw=i.yaw;p.pitch=i.pitch;p.bodyYaw=p.yaw;orbEdges(p,i);}
  s.phaseTime=Math.max(0,s.countdown-(s.tick-s._phaseStart)*FIXED_DT);if(s.phaseTime<1e-8){s.phase='active';s.phaseTime=0;s._roundStart=s.tick;event(s,'phase',null,{phase:'active',round:s.round});}return;
 }
 if(s.phase!=='active')return;const startEvent=s.events.length;s.clock=Math.max(0,s.roundSeconds-(s.tick-s._roundStart)*FIXED_DT);
 const moves={};for(const id of s.ids){const p=s.players[id];if(!p.alive)continue;const raw=own(inputs,id)?inputs[id]:(s.training&&id===s.ids[1]?makeBotInput(s,id):{}),i=moves[id]=normalizeInput(raw,p);p.lastSeq=Math.max(p.lastSeq,i.seq);
  prepareOrbInput(s,p,i);prepEquipment(s,p,i,FIXED_DT);const beforeGround=p.grounded;motionTick(p,i,FIXED_DT,s.doors);if(beforeGround&&!p.grounded&&p.vy>0)event(s,'jump',id,{at:copyPos(p)});
  if(p.landed>.19)event(s,'land',id,{force:p.landed,at:copyPos(p),surface:Level.materialAt?.(p.x,p.z,p.y)||'concrete'});
  if(p.stepNow)event(s,'step',id,{stance:p.stance,run:p.run,at:copyPos(p),surface:Level.materialAt?.(p.x,p.z,p.y)||'concrete'});
 }
 const [a,b]=s.ids.map(id=>s.players[id]);separate(a,b,s.doors);const touched=new Set(),pending=[];
 for(const id of s.ids){const p=s.players[id],i=moves[id];if(!p.alive||!i)continue;p.lean=boundedLean(p,p.lean,s.doors);doorUse(s,p,i,touched);p._interactHeld=i.interact;}
 for(const id of s.ids){const p=s.players[id],i=moves[id];if(!p.alive||!i)continue;p.lean=boundedLean(p,p.lean,s.doors);throwOrb(s,p,i);fire(s,p,i,p===a?b:a,pending);p._fireHeld=i.fire;}
 updateOrbs(s,pending);
 for(const {attacker:p,target:q,weapon,amount,at} of pending){const applied=Math.min(q.hp,amount);if(applied<=0)continue;p.stats.hits++;p.stats.damage+=applied;p.stats.accuracy=p.stats.hits/p.stats.shots;const ws=p.stats.weapons[weapon];ws.hits++;ws.damage+=applied;ws.accuracy=ws.hits/ws.shots;q.hp-=applied;
  event(s,'hit',p.id,{target:q.id,weapon,damage:applied,hp:q.hp,at});if(q.hp<=0&&q.alive){q.alive=false;q.reloadLeft=0;q.equipLeft=0;q.throwLeft=0;cancelGrenadeAim(s,q.id,'roundEnd');p.stats.kills++;ws.kills++;q.stats.deaths++;event(s,'eliminate',p.id,{target:q.id,weapon,at:copyPos(q)});}
 }
 if(!a.alive||!b.alive)finishRound(s,a.alive?a.id:b.alive?b.id:null,a.alive||b.alive?'elimination':'simultaneous');else if(s.clock<=EPS)finishRound(s,a.hp>b.hp?a.id:b.hp>a.hp?b.id:null,'timeout');
 if(s.training){for(let k=startEvent;k<s.events.length;k++){const e=s.events[k];if(e.type==='shot'||e.type==='step'||e.type==='grenadeBurst')s._sounds.push({seq:e.seq,tick:s.tick,type:e.type==='grenadeBurst'?'shot':e.type,run:e.run,player:e.player,at:e.from||e.at});}
 s._sounds=s._sounds.filter(e=>s.tick-e.tick<70).slice(-24);}
}
/** Mutates and returns this isolated state. Equal seed + tick inputs = equal results.
 * Fractional display-frame time accumulates; stalls are capped at 15 ticks/call. */
export function stepMatch(s,inputs={},dt=FIXED_DT){if(!s||!Number.isFinite(dt)||dt<0)return s;s.events=[];s._acc+=Math.min(.25,dt);let n=Math.min(15,Math.floor((s._acc+1e-10)/FIXED_DT));s._acc=Math.max(0,s._acc-n*FIXED_DT);while(n-->0)tick(s,inputs);return s;}
/** Independent, plain serializable presentation copy. Excludes AI/input latches and RNG internals. */
export function snapshot(s){const out={};for(const [k,v] of Object.entries(s))if(!k.startsWith('_')&&k!=='players'&&k!=='grenades')out[k]=v;out.grenades=s.grenades.map(g=>Object.fromEntries(Object.entries(g).filter(([k])=>!k.startsWith('_'))));out.players={};for(const id of s.ids){const p=s.players[id],data={};for(const [k,v] of Object.entries(p))if(!k.startsWith('_'))data[k]=v;out.players[id]=data;}return typeof structuredClone==='function'?structuredClone(out):JSON.parse(JSON.stringify(out));}
export const publicState=snapshot;
