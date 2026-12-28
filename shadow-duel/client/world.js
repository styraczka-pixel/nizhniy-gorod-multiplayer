/**
 * Drydock Works 07 — original, deterministic 80 × 80 m fictional game world.
 * Shared geometry contract lives in shared/world-layout.js. All image assets
 * are local, originally baked from the included assets/world/generate.py.
 */
import * as T from 'three';
import {DOORS,HALL,MENU_VIEW,indoorAt,materialAt} from '../shared/world-layout.js';
import {Kit,random} from '../assets/world/mesh.js';
import {makeMaterials} from '../assets/world/materials.js';
import {architecture} from '../assets/world/architecture.js';
import {industry} from '../assets/world/industry.js';
import {landscape} from '../assets/world/landscape.js';
export {MENU_VIEW};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createWorld(scene,options={}){
 if(!scene?.isScene)throw new TypeError('createWorld requires a THREE.Scene');
 const group=new T.Group();group.name='Насосна 07 · Drydock Works';scene.add(group);
 const kitmat=makeMaterials(options),{materials,sky,textures,normalPairs,roughPairs}=kitmat, kit=new Kit(materials,{sector:true});
 architecture(kit);industry(kit);landscape(kit);
 const triangles=kit.drawn,staticMeshes=kit.flush(group);
 const detailMeshes=staticMeshes.filter(o=>o.userData.layer==='flora-detail');
 const doors=new Map();
 for(const d of DOORS){
  const g=new T.Group(),k=new Kit(materials,{sector:false}),ax=d.axis==='x',w=d.width,h=d.height;
  k.layer='door';
  const b=(u,v,o,ww,hh,dd,m,c=1)=>k.box(ax?u:o,v,ax?o:u,ax?ww:dd,hh,ax?dd:ww,m,c);
  b(0,h/2,0,w-.048,h-.035,.115,'paint',.80);
  const sg=d.id==='door-W2'?-1:1;
  for(const zOff of [-1,1]){
   const off=zOff*.064;
   for(const u of [-w*.455,w*.455])b(u,h*.50,off,.10,h*.95,.042,'steel',.82);
   for(const v of [.13,h*.47,h-.14])b(0,v,off,w*.89,.14,.042,'iron',.81);
   for(let j=0;j<7;j++)b(-w*.368+j*w*.122,h*.71,off,.047,h*.34,.028,'paint',.94);
   b(sg*w*.31,h*.40,off,.17,.035,.15,'iron',.82);
  }
  g.name='Works07 service door / '+d.id;k.flush(g);g.position.set(d.x,d.y,d.z);group.add(g);doors.set(d.id,{group:g,data:d,t:0,target:0});
 }
 const previous={background:scene.background,environment:scene.environment,fog:scene.fog,backgroundIntensity:scene.backgroundIntensity,environmentIntensity:scene.environmentIntensity};
 const skyFallback=new T.Color(0xb2b9ae),fog=new T.Fog(0xb8bcae,36,125);scene.background=skyFallback;scene.fog=fog;
 const hemi=new T.HemisphereLight(0xdce9ed,0x807961,1.63);hemi.name='Overcast skylight';
 const ambient=new T.AmbientLight(0xe4e4cc,.27);
 const sun=new T.DirectionalLight(0xffe6be,3.10);sun.name='Late afternoon sun';sun.position.set(-32,43,38);sun.target.position.set(1,1,0);sun.castShadow=true;
 const sc=sun.shadow.camera;sc.left=-49;sc.right=49;sc.top=48;sc.bottom=-40;sc.near=.6;sc.far=126;sc.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00032;sun.shadow.normalBias=.036;sun.shadow.radius=2.1;
 const cellarLight=new T.PointLight(0xffe6c6,34,11.0,1.82);cellarLight.name='Cellar warm wall bounce';cellarLight.position.set(6.7,-1.16,-9.4);
 const cellarFill=new T.PointLight(0xb9d7dd,39,12.0,1.82);cellarFill.name='Subfloor aperture diffuse spill';cellarFill.position.set(13.45,-1.45,-5.78);
 group.add(hemi,ambient,sun,sun.target,cellarLight,cellarFill);
 // A small number of translucent, feathered dust shafts under damaged
 // northlights. They never serve as a substitute for real shadows/skylight.
 const shaftRoot=new T.Group();shaftRoot.name='Sunlit dust in missing roof bays';group.add(shaftRoot);
 const shaftMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{strength:{value:.074}},vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec2 vUV;uniform float strength;void main(){float h=pow(max(0.,1.-abs(vUV.x*2.-1.)),2.35);float y=smoothstep(.0,.20,vUV.y)*(1.-smoothstep(.72,1.,vUV.y));gl_FragColor=vec4(vec3(.69,.61,.41),h*y*strength);}'});
 const shaftGeos=[];
 for(const [x,z,width,rayLength] of [[-2.0,12.15,3.88,9.40],[3.3,1.05,2.95,9.35],[-13.20,-7.12,2.1,8.94]]){
  const g=new T.BufferGeometry(),xx=x+rayLength*.72,zz=z-rayLength*.60,yy=8.91-rayLength;
  const arr=[x-width*.44,8.94,z,x+width*.48,8.94,z+.28,xx+width*.68,Math.max(.09,yy),zz+.65,xx-width*.66,Math.max(.09,yy),zz-.67];
  g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));g.setIndex([0,1,2,0,2,3]);g.computeBoundingSphere();const m=new T.Mesh(g,shaftMat);m.renderOrder=4;shaftRoot.add(m);shaftGeos.push(g);
 }
 const rng=random(247);const nDust=128,dp=new Float32Array(nDust*3),phase=new Float32Array(nDust);const cDust=new Float32Array(nDust*3);
 for(let j=0;j<nDust;j++){let i=j*3;dp[i]=rng()*33-16.5;dp[i+1]=.9+rng()*6.65;dp[i+2]=rng()*25-12.5;phase[j]=rng()*6.28;cDust[i]=.87;cDust[i+1]=.83;cDust[i+2]=.67;}
 const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(dp,3));dustGeo.setAttribute('aPhase',new T.BufferAttribute(phase,1));dustGeo.setAttribute('color',new T.BufferAttribute(cDust,3));dustGeo.computeBoundingSphere();dustGeo.boundingSphere.radius+=.72;
 const dustMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{clock:kitmat.time,amount:{value:.42}},
  vertexShader:'attribute float aPhase;uniform float clock;varying vec3 vColor;varying float vGlow;void main(){vec3 p=position;p.x+=sin(clock*.18+aPhase)*.57;p.y+=sin(clock*.22+aPhase*2.)*.23;p.z+=cos(clock*.1+aPhase*.7)*.34;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(7.0/max(2.,-mv.z),.9,2.1);vColor=color;vGlow=.47+.50*max(0.,sin(aPhase+.11*clock));}',
  fragmentShader:'varying vec3 vColor;varying float vGlow;uniform float amount;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vColor,(1.-d)*vGlow*amount);}'});
 const dust=new T.Points(dustGeo,dustMat);dust.name='Window dust motes';dust.renderOrder=5;group.add(dust);
 let disposed=false,time=0,waterNormal=materials.water.normalMap,quality={shadow:1,texture:1,vegetation:1,effects:1,fog:true,anisotropy:2},skyLoaded=false;
 const expose=(x,z,footY=0)=>1.045+indoorAt(x,z,footY)*.095+(footY<-.55?.075:0);
 function applySettings(o={}){
  if(disposed)return;quality={...quality,...o};
  const get=(k,def)=>Number.isFinite(+quality[k])?clamp(+quality[k],0,3):def;
  const v=get('vegetation',1),tx=get('texture',1),e=get('effects',1),sh=get('shadow',1);
  sun.castShadow=sh>0;
  const shadowSize=[256,512,1024,2048][Math.round(sh)];
  if(sun.shadow.mapSize.x!==shadowSize){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.needsUpdate=true;}
  // Incoming settings never modify the core tuft, shrub, tree, hull or rail
  // silhouettes. Profiles scale detail texture work, highlight FX, leaf sway
  // and a supplementary layer of small blades that cannot hide a game avatar.
  for(const o of detailMeshes)o.visible=v>=2;
  for(const [mat,t] of normalPairs){const target=tx>=2?t:null;if(mat.normalMap!==target){mat.normalMap=target;mat.needsUpdate=true;}}
  for(const [mat,t] of roughPairs){const target=tx>=1?t:null;if(mat.roughnessMap!==target){mat.roughnessMap=target;mat.needsUpdate=true;}}
  for(const t of textures){const n=Math.max(1,Math.min(16,Number(quality.anisotropy)||1));if(t.anisotropy!==n){t.anisotropy=n;t.needsUpdate=true;}}
  kitmat.wind.value=v===0?.37:v===1?.59:v===2?.82:1;
  shaftRoot.visible=e>=2;shaftMat.uniforms.strength.value=e===3?.094:.069;dust.visible=e>0;dustGeo.setDrawRange(0,[0,36,78,nDust][Math.round(e)]);
  const water=materials.water;water.roughness=e>=2?.15:.27;water.envMapIntensity=e>=2?.96:.64;
  const waveMap=e>=1?waterNormal:null;if(water.normalMap!==waveMap){water.normalMap=waveMap;water.needsUpdate=true;}
  water.normalScale.set(e>=2?.22:.12,e>=2?.17:.09);
  fog.near=quality.fog===false?57:37;fog.far=quality.fog===false?154:125;
  if(skyLoaded && sky){scene.environment=tx>=1?sky:null;scene.environmentIntensity=tx>=1?.32:0;}
 }
 function setDoor(id,open){const rec=doors.get(id);if(rec)rec.target=open?1:0;}
 function update(dt=0,elapsed){
  if(disposed)return;const d=clamp(Number(dt)||0,0,.15);time=Number.isFinite(elapsed)?elapsed:time+d;kitmat.time.value=time;
  if(materials.water.normalMap){materials.water.normalMap.offset.set((time*.014)%1,(time*.021)%1);}
  for(const o of doors.values()){const a=o.target-o.t;if(Math.abs(a)<=.00001)continue;o.t+=Math.sign(a)*Math.min(Math.abs(a),d*3.1);const t=o.t*o.t*(3-2*o.t),door=o.data;
   const shift=-(door.width+.16)*t;
   o.group.position.set(door.x+(door.axis==='x'?shift:0),door.y,door.z+(door.axis==='z'?shift:0));}
 }
 const ready=kitmat.ready.then(()=>{if(disposed)return false;skyLoaded=!!(sky?.image && !kitmat.warnings.includes('sky.webp'));
  if(skyLoaded){scene.background=sky;scene.backgroundIntensity=.88;scene.environment=(quality.texture??1)>0?sky:null;scene.environmentIntensity=.32;}
  return kitmat.warnings.length===0;});
 applySettings(options.settings||{});
 function dispose(){
  if(disposed)return;disposed=true;scene.remove(group);
  for(const m of Object.values(materials))m.dispose();for(const t of textures)t.dispose();
  const geos=new Set();group.traverse(o=>{if(o.geometry)geos.add(o.geometry)});for(const g of geos)g.dispose();shaftMat.dispose();dustMat.dispose();sun.shadow.map?.dispose();
  scene.background=previous.background;scene.environment=previous.environment;scene.fog=previous.fog;scene.backgroundIntensity=previous.backgroundIntensity;scene.environmentIntensity=previous.environmentIntensity;
 }
 return {group,update,setDoor,applySettings,ready,dispose,materials,menu:MENU_VIEW,getExposureAt:expose,surfaceAt:(x,y,z)=>materialAt(x,z,y),assetWarnings:kitmat.warnings,
  stats:{triangles,drawBatches:staticMeshes.length,doors:doors.size,area:80,footprint:[44,30]},hull:HALL};
}
