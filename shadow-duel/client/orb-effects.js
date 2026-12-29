/**
 * SHADOW DUEL — original fictional event artwork.
 * The effect is decorative only. It receives a world coordinate and advances
 * authored animation curves; it has no simulation, damage, collision,
 * targeting, equipment, or real-world physical model.
 */
import * as T from 'three';
const TAU=Math.PI*2;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const ease=t=>1-(1-clamp(t,0,1))**3;
const sstep=(lo,hi,x)=>{const a=clamp((x-lo)/(hi-lo),0,1);return a*a*(3-2*a);};
const MAX_DUST=18,MAX_HOT=7,MAX_SPARKS=72,MAX_SLOTS=4,LIFE=2.35;
// Core puff silhouettes and lifetime remain identical on every profile. High
// presets add only a low-opacity wispy layer and extra decorative sparks.
const CORE_DUST=10;
const levels=Object.freeze({
 potato:0,low:1,medium:2,high:3,ultra:3,auto:1,custom:2
});
export const ORB_EFFECT_PROFILES=Object.freeze([
 Object.freeze({puffs:CORE_DUST,sparks:14,dustOpacity:.435,light:.60}),
 Object.freeze({puffs:12,sparks:29,dustOpacity:.435,light:.82}),
 Object.freeze({puffs:15,sparks:48,dustOpacity:.435,light:1}),
 Object.freeze({puffs:MAX_DUST,sparks:MAX_SPARKS,dustOpacity:.435,light:1})
]);
export function orbEffectQuality(q=1){
 if(q&&typeof q==='object'){
  if(Number.isFinite(q.effects))q=q.effects;else q=q.preset||q.autoPreset||1;
 }
 if(typeof q==='string')return levels[q]??1;
 return Number.isFinite(q)?Math.round(clamp(q,0,3)):1;
}
const pointOf=q=>{
 const a=Array.isArray(q)?q:q&&typeof q==='object'?[q.x,q.y,q.z]:[];
 return a.length>=3&&a.slice(0,3).every(Number.isFinite)&&a.slice(0,3).every(n=>Math.abs(n)<10000)?a.slice(0,3):null;
};
function rng(seed){let state=seed>>>0||1;return()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296;};}
const noiseGLSL=`
float h21(vec2 a){a=fract(a*vec2(123.34,345.45));a+=dot(a,a+34.345);return fract(a.x*a.y);}
float n21(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
`;
const billboardVertex=`
attribute vec3 aCenter;
attribute vec2 aSize;
attribute vec3 aTint;
attribute float aAlpha;
attribute float aSeed;
attribute float aPhase;
attribute float aDetail;
varying vec2 vUV;
varying vec3 vTint;
varying float vAlpha;
varying float vSeed;
varying float vPhase;
varying float vDetail;
varying float vLocalY;
varying float vDepth;
void main(){
 vUV=uv;vTint=aTint;vAlpha=aAlpha;vSeed=aSeed;vPhase=aPhase;vDetail=aDetail;
 vec4 mv=modelViewMatrix*vec4(aCenter,1.0);
 float angle=aSeed*.17+aPhase*.39;
 mat2 rotate=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
 vec2 offset=rotate*(position.xy*aSize);mv.xy+=offset;
 vLocalY=aCenter.y+dot(viewMatrix[1].xy,offset);
 vDepth=-mv.z;
 gl_Position=projectionMatrix*mv;
}
`;
const sparkVertex=`
attribute vec3 aCenter;
attribute vec2 aSize;
attribute vec3 aTint;
attribute vec3 aAxis;
attribute float aAlpha;
varying vec2 vUV;varying vec3 vTint;varying float vAlpha;varying float vDepth;
void main(){
 vUV=uv;vTint=aTint;vAlpha=aAlpha;
 vec4 mv=modelViewMatrix*vec4(aCenter,1.);
 vec2 raw=(modelViewMatrix*vec4(aAxis,0.)).xy;
 float l=max(length(raw),.0001);
 vec2 d=l>.0002?raw/l:vec2(0.,1.);
 vec2 n=vec2(-d.y,d.x);
 mv.xy+=d*position.x*aSize.x+n*position.y*aSize.y;
 vDepth=-mv.z;
 gl_Position=projectionMatrix*mv;
}
`;
const dustFragment=`
varying vec2 vUV;varying vec3 vTint;
varying float vAlpha;varying float vSeed;varying float vPhase;varying float vDetail;varying float vLocalY;varying float vDepth;
${noiseGLSL}
float fb(vec2 p){return n21(p)*.63+n21(p*2.07+vec2(4.7,1.9))*.37;}
void main(){
 vec2 uv=vUV*2.-1.;
 vec2 shift=vec2(vSeed*.71,vPhase*.56);
 vec2 p=uv*3.1+shift;
 vec2 warp=vec2(fb(p*.72+vec2(9.3,1.7)),fb(p*.72+vec2(3.2,8.4)))-.5;
 vec2 crumple=uv+warp*.43;
 float r=length(crumple);
 float clouds=fb(p+warp*1.35);
 // The uneven contour resolves into pockets of diffuse opacity, rather than a
 // transparent circular billboard. Gradient shading gives the lobe depth.
 float cardEdge=1.-smoothstep(.77,.98,max(abs(uv.x),abs(uv.y)));
 float floorFade=smoothstep(-.02,.27,vLocalY);
 float shape=(1.-smoothstep(.48,.98,r+(clouds-.5)*.37))*cardEdge*floorFade;
 float pockets=smoothstep(.18,.76,clouds);
 float body=shape*(.48+.52*pockets);
 float ridge=fb(p+warp*1.35-vec2(.24,.43))-fb(p+warp*1.35+vec2(.22,.38));
 float fine=vDetail>.18?(n21(p*4.31-vec2(2.1,7.3))-.5)*.105:0.;
 if(vDetail>.65)fine+=(n21(p*8.15+vec2(.5,1.3))-.5)*.064;
 float light=clamp(.65+.34*clouds+.66*ridge+.13*(1.-r)+.12*uv.y+fine,.42,1.40);
 float alpha=vAlpha*body*(1.-smoothstep(74.,125.,vDepth));
 if(alpha<.006)discard;
 gl_FragColor=vec4(max(vTint*light,vec3(0.)),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
// Separate short-lived, irregular warm artwork. It appears within the darker
// cloud; its color and silhouette roll via noise, not a physical fire model.
const hotFragment=`
varying vec2 vUV;varying vec3 vTint;
varying float vAlpha;varying float vSeed;varying float vPhase;varying float vDetail;varying float vLocalY;varying float vDepth;
${noiseGLSL}
float billow(vec2 p){return n21(p)*.65+n21(p*2.14+vec2(7.7,3.8))*.35;}
void main(){
 vec2 uv=vUV*2.-1.;
 vec2 p=uv*3.42+vec2(vSeed*.64,vPhase*.94);
 vec2 w=vec2(billow(p+vec2(5.3,2.)),billow(p+vec2(-3.9,6.1)))-.5;
 vec2 bent=uv+w*.50;float r=length(bent);
 float cells=billow(p+w*2.45);
 float finer=billow(p*1.27-w*1.17+vec2(.56,-.88));
 float cardEdge=1.-smoothstep(.74,.97,max(abs(uv.x),abs(uv.y)));
 float floorFade=smoothstep(-.04,.26,vLocalY);
 float density=(1.-smoothstep(.60,.99,r+(cells-.50)*.41))*cardEdge*floorFade;
 float center=(1.-smoothstep(.13,.86,r))*.66+cells*.30;
 float seams=smoothstep(.22,.56,abs(cells-.48)+finer*.19);
 float core=clamp(center+seams*.21-vPhase*.035,0.,1.);
 vec3 copper=vec3(.64,.060,.005);
 vec3 orange=vec3(2.16,.22,.012);
 vec3 gold=vec3(3.20,.95,.072);
 vec3 bright=vec3(3.60,2.18,.73);
 vec3 clr=mix(copper,orange,smoothstep(.09,.42,core));
 clr=mix(clr,gold,smoothstep(.35,.76,core+cells*.14));
 clr=mix(clr,bright,smoothstep(.70,1.01,core+finer*.14));
 float ridge=billow(p+w*2.45-vec2(.18,.33))-billow(p+w*2.45+vec2(.18,.33));
 float fineTex=vDetail>.18?(n21(p*4.28-vec2(2.3,4.1))-.5)*.18:0.;
 if(vDetail>.65)fineTex+=(n21(p*8.2+vec2(.9,3.4))-.5)*.095;
 clr*=vTint*(.85+.22*finer+.30*ridge+fineTex);
 float alpha=density*vAlpha*(.52+.48*smoothstep(.14,.66,cells))*(1.-smoothstep(74.,125.,vDepth));
 if(alpha<.006)discard;
 gl_FragColor=vec4(max(clr,vec3(0.)),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const sparkFragment=`
varying vec2 vUV;varying vec3 vTint;varying float vAlpha;varying float vDepth;
void main(){
 vec2 p=vUV*2.-1.;
 float head=exp(-(pow((p.x-.49)*2.65,2.)+p.y*p.y*9.));
 float tail=pow(max(1.-abs(p.y),0.),4.)*smoothstep(-1.,.04,p.x)*(1.-smoothstep(.56,1.,p.x));
 float shape=max(head,tail*.44)*(1.-smoothstep(.82,1.,abs(p.x)));
 float a=shape*vAlpha*(1.-smoothstep(80.,128.,vDepth));
 if(a<.006)discard;
 gl_FragColor=vec4(vTint*(.57+head*1.16),a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const flashVertex=`
uniform float radius;
varying vec2 vUV;varying float vDepth;varying float vLocalY;
void main(){vUV=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 off=position.xy*radius;p.xy+=off;vLocalY=.36+dot(viewMatrix[1].xy,off);vDepth=-p.z;gl_Position=projectionMatrix*p;}
`;
const flashFragment=`
uniform float alpha;uniform float phase;uniform float seed;
varying vec2 vUV;varying float vDepth;varying float vLocalY;
${noiseGLSL}
void main(){
 vec2 p=vUV*2.-1.;float r=length(p);
 float n=n21(p*5.7+vec2(seed,phase*1.8))*.66+n21(p*13.4-vec2(seed*.37,phase*2.))* .34;
 float soft=1.-smoothstep(.28,1.,r+(.5-n)*.20);
 float core=exp(-r*r*14.);
 float inner=exp(-r*r*4.4);
 vec3 c=mix(vec3(1.38,.22,.022),vec3(2.15,1.03,.30),pow(core,.48));
 c+=vec3(.61,.55,.37)*core;
 float a=alpha*(inner*.56+core*.48+soft*.23)*smoothstep(-.035,.16,vLocalY)*(1.-smoothstep(80.,128.,vDepth));
 if(a<.002)discard;
 gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const hazeVertex=`
varying vec2 vUV;varying float vDepth;
void main(){vUV=uv;vec4 p=modelViewMatrix*vec4(position,1.);vDepth=-p.z;gl_Position=projectionMatrix*p;}
`;
const hazeFragment=`
uniform float alpha;uniform float phase;uniform float seed;
varying vec2 vUV;varying float vDepth;
${noiseGLSL}
void main(){
 vec2 p=vUV*2.-1.;p.y*=1.08;float r=length(p);
 float n=n21(p*5.7+seed*.5+phase*.6)*.60+n21(p*13.1-seed*.43)*.27+n21(p*23.4+seed*.82)*.13;
 float edge=1.-smoothstep(.58,.98,r+(n-.55)*.26);
 float apron=.44+.56*exp(-pow((r-.52-(n-.5)*.24)*2.65,2.));
 float a=edge*apron*alpha*(.35+.65*n)*(1.-smoothstep(76.,127.,vDepth));
 if(a<.006)discard;
 gl_FragColor=vec4(.115+n*.049,.092+n*.038,.061+n*.022,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
function attr(geometry,name,n,size){
 const a=new T.InstancedBufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute(name,a);return a;
}
function instancedGeometry(n,axis=false){
 const geo=new T.InstancedBufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
 geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
 geo.setIndex([0,1,2,0,2,3]);geo.instanceCount=0;geo.boundingSphere=new T.Sphere(new T.Vector3(),7.5);
 const a={center:attr(geo,'aCenter',n,3),size:attr(geo,'aSize',n,2),tint:attr(geo,'aTint',n,3),alpha:attr(geo,'aAlpha',n,1)};
 if(axis)a.axis=attr(geo,'aAxis',n,3);else{a.seed=attr(geo,'aSeed',n,1);a.phase=attr(geo,'aPhase',n,1);a.detail=attr(geo,'aDetail',n,1);}
 return {geo,a};
}
function animatedMaterial(vertexShader,fragmentShader,opts={}){
 return new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
  blending:T.NormalBlending,toneMapped:true,...opts});
}
function finish(a,n){
 for(const attr of Object.values(a)){attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;}
}
function mesh(g,m,name,order){
 const o=new T.Mesh(g,m);o.name=name;o.renderOrder=order;o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;return o;
}
function particleData(){
 return {angle:0,radial:0,sway:0,up:0,phase:0,life:0,start:0,size:0,warm:0,seed:0,wide:0,tail:0};
}
export function createOrbEffects(scene,options={}){
 if(!scene?.isScene)throw new TypeError('createOrbEffects requires a THREE.Scene');
 const group=new T.Group();group.name='SD visual pulse library';scene.add(group);
 const maxSlots=clamp(Math.trunc(Number(options.capacity)||MAX_SLOTS),1,MAX_SLOTS);
 const plane=new T.PlaneGeometry(2,2);
 const dustMat=animatedMaterial(billboardVertex,dustFragment);
 const hotMat=animatedMaterial(billboardVertex,hotFragment);
 const sparkMat=animatedMaterial(sparkVertex,sparkFragment,{blending:T.AdditiveBlending});
 const slots=[];
 let serial=0,disposed=false;
 // A single pre-allocated game-only fill lamp avoids adding one light per puff,
 // avoids shader variants on effect playback, and caps dynamic light work.
 const fill=new T.PointLight(0xffbf89,0,7.8,1.7);fill.name='SD pulse visual fill';group.add(fill);
 for(let i=0;i<maxSlots;i++){
  const g=new T.Group();g.name='SD idle visual pulse '+i;g.visible=false;group.add(g);
  const flashMat=animatedMaterial(flashVertex,flashFragment,{blending:T.AdditiveBlending,uniforms:{radius:{value:.2},alpha:{value:0},phase:{value:0},seed:{value:i+1}}});
  const hazeMat=animatedMaterial(hazeVertex,hazeFragment,{uniforms:{alpha:{value:0},phase:{value:0},seed:{value:i+1}}});
  const flash=mesh(plane,flashMat,'SD brief warm bloom',11);flash.position.y=.36;g.add(flash);
  const haze=mesh(plane,hazeMat,'SD soft diffuse dust apron',8);haze.rotation.x=-Math.PI*.5;haze.position.y=.065;g.add(haze);
  const d=instancedGeometry(MAX_DUST),h=instancedGeometry(MAX_HOT),s=instancedGeometry(MAX_SPARKS,true);
  const dust=mesh(d.geo,dustMat,'SD layered rising puffs',9);
  const hot=mesh(h.geo,hotMat,'SD warm turbulent core',10);
  const sparks=mesh(s.geo,sparkMat,'SD warm visual glints',12);g.add(dust,hot,sparks);
  slots.push({index:i,g,flash,haze,dust,hot,sparks,d,h,s,flashMat,hazeMat,puffs:Array.from({length:MAX_DUST},particleData),
   hotData:Array.from({length:MAX_HOT},particleData),sparkData:Array.from({length:MAX_SPARKS},particleData),active:false,age:0,serial:0,q:0,profile:ORB_EFFECT_PROFILES[0]});
 }
 function deactivate(o){
  o.active=false;o.g.name='SD idle visual pulse '+o.index;o.g.visible=false;o.d.geo.instanceCount=o.h.geo.instanceCount=o.s.geo.instanceCount=0;
  o.flash.visible=o.haze.visible=o.dust.visible=o.hot.visible=o.sparks.visible=false;
  o.flashMat.uniforms.alpha.value=o.hazeMat.uniforms.alpha.value=0;
 }
 function setParticle(p,random,i,count,kind){
  const spiral=i*2.39996323;
  p.angle=spiral+random()*.72;
  p.radial=kind==='dust'?.61+random()*1.25:.75+random()*2.9;
  p.sway=(random()-.5)*.44;
  p.up=kind==='dust'?.48+random()*1.28:.18+random()*1.70;
  p.phase=random()*TAU;p.seed=random()*51+.2;
  p.start=kind==='dust'?(i<4?.010+i*.012:i<CORE_DUST?.045+random()*.14:.17+random()*.18):random()*.12;
  p.life=kind==='dust'?1.65+random()*.43:.26+random()*.88;
  p.size=kind==='dust'?.39+random()*.48:.016+random()*.034;
  p.warm=random();p.wide=.65+random()*.58;p.tail=.09+random()*.22;
 }
 function setHot(p,random,i){
  p.angle=i*2.39996323+random()*.42;
  p.radial=i===0?.12:.35+random()*.65;
  p.up=.18+random()*.67+(i===0?.18:0);
  p.sway=(random()-.5)*.22;p.phase=random()*TAU;p.seed=random()*51+.2;
  p.start=i===0?0:.008+random()*.054;p.life=.29+random()*.13;
  p.size=i===0?.49:.32+random()*.31;p.warm=random();p.wide=.77+random()*.48;
 }
 function paint(o){
  const t=o.age,pf=o.profile;
  const flashA=(1-sstep(.015,.22,t))**1.18;
  o.flash.visible=flashA>.002;o.flashMat.uniforms.alpha.value=flashA;
  o.flashMat.uniforms.radius.value=.62+1.56*ease(t/.26);
  o.flashMat.uniforms.phase.value=t;
  o.haze.visible=t<1.10;o.haze.scale.setScalar(.30+3.26*ease(t/.82));
  o.hazeMat.uniforms.alpha.value=.38*sstep(.02,.15,t)*(1-sstep(.44,1.10,t));o.hazeMat.uniforms.phase.value=t;
  const da=o.d.a,ha=o.h.a,sa=o.s.a;let dn=0,hn=0,sn=0;
  for(let i=0;i<pf.puffs;i++){
   const p=o.puffs[i],a=t-p.start;if(a<0||a>=p.life)continue;
   const u=a/p.life,expand=ease(a/.58),rise=ease(a/1.49);
   const wobble=Math.sin(p.phase+a*1.85)*p.sway*.18;
   const rad=.12+p.radial*expand*.93+u*.49;
   const x=Math.cos(p.angle)*rad+wobble;
   const z=Math.sin(p.angle)*rad+Math.cos(p.phase+a*1.24)*p.sway*.24;
   const y=.25+p.up*rise+Math.sin(p.phase+u*1.7)*.11;
   const extra=i>=CORE_DUST;
   const radius=(p.size+.47*expand+.24*u)*(extra?.71:1);
   const fade=sstep(0,.105,a)*(1-sstep(.47,1,u));
   const alpha=clamp(pf.dustOpacity*fade*(extra?.32:.84+p.warm*.17),0,.76);
   const lit=(1-sstep(.08,.46,a))*sstep(.0,.08,a)*(extra?.52:1);
   // Smoke rolls around the brighter, separate artwork. Darker cells retain
   // contrast on a sunlit floor, while a restrained warm fringe meets the glow.
   const grey=.041+p.warm*.047,red=grey+lit*.20,green=grey*.96+lit*.072,blue=grey*.88+lit*.012;
   da.center.setXYZ(dn,x,y,z);da.size.setXY(dn,radius*p.wide,radius*(.82+p.warm*.32));
   da.tint.setXYZ(dn,red,green,blue);da.alpha.setX(dn,alpha);da.seed.setX(dn,p.seed);da.phase.setX(dn,a*1.22);da.detail.setX(dn,o.q/3);dn++;
  }
  for(let i=0;i<MAX_HOT;i++){
   const p=o.hotData[i],a=t-p.start;if(a<0||a>=p.life)continue;
   const u=a/p.life,roll=ease(a/.28),rad=.08+p.radial*roll;
   const wobble=Math.sin(p.phase+a*7.0)*p.sway*.17;
   const x=Math.cos(p.angle)*rad+wobble,z=Math.sin(p.angle)*rad+Math.cos(p.phase+a*6.3)*p.sway*.15;
   const y=.23+p.up*ease(a/.30)+Math.sin(p.phase+u*1.5)*.082;
   const radius=p.size+.60*roll+.13*Math.sin(u*Math.PI);
   const opacity=sstep(0,.026,a)*(1-sstep(.30,1,u))*(i===0?.94:.84);
   if(opacity<.004)continue;
   const heat=1-sstep(.37,1,u);
   ha.center.setXYZ(hn,x,y,z);ha.size.setXY(hn,radius*p.wide,radius*(.83+p.warm*.25));
   ha.tint.setXYZ(hn,.77+heat*.32,.68+heat*.32,.53+heat*.37);ha.alpha.setX(hn,opacity);
   ha.seed.setX(hn,p.seed);ha.phase.setX(hn,a*4.2);ha.detail.setX(hn,o.q/3);hn++;
  }
  for(let i=0;i<pf.sparks;i++){
   const p=o.sparkData[i],a=t-p.start;if(a<0||a>=p.life)continue;
   const u=a/p.life,road=ease(u),rad=.09+p.radial*road;
   const x=Math.cos(p.angle)*rad,z=Math.sin(p.angle)*rad;
   const hump=Math.sin(Math.PI*clamp(u*.89,0,1))*.75;
   const y=.15+p.up*hump+.13*(1-u)+.045*Math.sin(p.phase+u*5);
   const alpha=sstep(0,.035,a)*(1-sstep(.22,1,u))*(.60+p.warm*.4);
   const warm=1-sstep(.40,1,u);
   const twinkle=.82+.18*Math.sin(p.seed*3+a*27);
   const len=(p.tail*(.31+.69*(1-u))+.035)*twinkle;
   // Artistic stretch direction follows the authored screen trajectory only.
   const tangent=Math.cos(Math.PI*u*.89)*p.up*.37;
   sa.center.setXYZ(sn,x,y,z);sa.size.setXY(sn,len,p.size*(.76+.24*warm));
   sa.axis.setXYZ(sn,Math.cos(p.angle),tangent,Math.sin(p.angle));
   sa.tint.setXYZ(sn,1.2+warm*.8,.30+warm*(.42+.2*p.warm),.065+warm*.26);
   sa.alpha.setX(sn,alpha);sn++;
  }
  o.d.geo.instanceCount=dn;o.h.geo.instanceCount=hn;o.s.geo.instanceCount=sn;
  o.dust.visible=dn>0;o.hot.visible=hn>0;o.sparks.visible=sn>0;
  if(dn)finish(da,dn);if(hn)finish(ha,hn);if(sn)finish(sa,sn);
 }
 function lighting(){
  let best=null,brightness=0;
  for(const o of slots)if(o.active){
   const f=(1-sstep(0,.28,o.age))**2.5*27*o.profile.light;
   if(f>brightness){brightness=f;best=o;}
  }
  fill.intensity=brightness;
  if(best){fill.position.copy(best.g.position);fill.position.y+=.46;}
 }
 function play(at,quality=1){
  if(disposed)return false;
  const p=pointOf(at);if(!p)return false;
  const q=orbEffectQuality(quality),profile=ORB_EFFECT_PROFILES[q];let o=slots.find(v=>!v.active);
  if(!o)o=slots.reduce((a,b)=>a.age>b.age?a:b);
  const id=++serial,seed=((id*2654435761)^(Math.round(p[0]*137)*2246822519)^(Math.round(p[1]*173)*3266489917)^(Math.round(p[2]*191)*668265263))>>>0;
  // Separate deterministic streams preserve the same core visual silhouette
  // regardless of the decorative profile's spark count.
  const rd=rng(seed^0x73be1284),rh=rng(seed^0x915ca232),rs=rng(seed^0x615bb3a1);
  o.active=true;o.g.name='game-orb-burst';o.g.visible=true;o.age=0;o.serial=id;o.q=q;o.profile=profile;o.g.position.set(...p);
  for(let i=0;i<MAX_DUST;i++)setParticle(o.puffs[i],rd,i,MAX_DUST,'dust');
  for(let i=0;i<MAX_HOT;i++)setHot(o.hotData[i],rh,i);
  for(let i=0;i<MAX_SPARKS;i++)setParticle(o.sparkData[i],rs,i,MAX_SPARKS,'spark');
  o.flashMat.uniforms.seed.value=rd()*25;o.hazeMat.uniforms.seed.value=rd()*27;
  paint(o);lighting();return true;
 }
 function update(dt=0){
  if(disposed)return;
  const d=Number.isFinite(dt)?clamp(dt,0,LIFE+1):0;
  for(const o of slots)if(o.active){o.age+=d;if(o.age>=LIFE)deactivate(o);else paint(o);}
  lighting();
 }
 function clear(){if(disposed)return;for(const o of slots)deactivate(o);fill.intensity=0;}
 function dispose(){
  if(disposed)return;clear();disposed=true;scene.remove(group);
  plane.dispose();dustMat.dispose();hotMat.dispose();sparkMat.dispose();
  for(const o of slots){o.d.geo.dispose();o.h.geo.dispose();o.s.geo.dispose();o.flashMat.dispose();o.hazeMat.dispose();}
  fill.dispose?.();group.clear();
 }
 function stats(){
  const active=slots.filter(o=>o.active);
  return {capacity:maxSlots,active:active.length,allocatedQuads:disposed?0:maxSlots*(MAX_DUST+MAX_HOT+MAX_SPARKS)+2*maxSlots,
   activePuffs:active.reduce((a,v)=>a+v.d.geo.instanceCount,0),activeHotLobes:active.reduce((a,v)=>a+v.h.geo.instanceCount,0),activeSparks:active.reduce((a,v)=>a+v.s.geo.instanceCount,0),lightIntensity:fill.intensity,
   activeProfiles:active.map(v=>v.q),disposed,lifetime:LIFE};
 }
 return {group,play,update,clear,dispose,stats};
}
