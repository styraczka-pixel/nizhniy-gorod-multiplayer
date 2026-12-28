import * as T from 'three';
const root=new URL('./',import.meta.url);
// Procedural emergency images. A failed decorative WebP does not silently
// turn a grass screen into a solid opaque rectangle or a concrete wall into
// a missing-texture black surface. All data are original, local and deterministic.
const fallbackPalette={concrete:[139,140,132],floor:[119,121,112],brick:[131,99,77],rust:[118,74,46],paint:[85,104,97],sheet:[104,109,99],wood:[132,116,88],earth:[91,88,61],asphalt:[93,97,89],tread:[90,91,74],bark:[94,91,75],sky:[178,185,174]};
function emergencyImage(name){
 const key=name.replace(/\.webp$/,''),N=64,data=new Uint8Array(N*N*4),seed=[...key].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,7823);
 const noise=(x,y,j=0)=>((Math.imul((x+1)*1597334677^((y+1)*3812015801),((seed+j*1717)|1))>>>17)&255)/255;
 const foil=key==='grass-fan'||key==='leaf-spray'||key==='crown',decal=/^(leak|moss|rust-drip|contact|oil|wet-rim|wall-tag|mark0[47])$/.test(key);
 const normal=key.endsWith('-n'),rough=key.endsWith('-r'),fence=key==='fence';
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=(j*N+i)*4,u=(i+.5)/N,v=(j+.5)/N,g=noise(i,j),b=fallbackPalette[key]||[112,120,105];let color=b.map(c=>Math.round(c+(g-.50)*22)),alpha=255;
  if(normal)color=[128,128,255];else if(rough)color=[219,219,219];
  else if(fence){alpha=((i+j)%16<=1||(i-j+N)%16<=1)?255:0;color=[96,101,83];}
  else if(decal){alpha=0;}
  else if(foil){
   color=[82+Math.round(g*48),89+Math.round(g*35),47+Math.round(g*21)];alpha=0;
   if(key==='grass-fan'){
    for(let n=0;n<29;n++){const base=.18+noise(n,15)*.64,h=.37+noise(n,25)*.60,lean=(noise(n,46)-.5)*.49;
     if(v<h&&Math.abs(u-(base+lean*(v/h)**1.37))<(.016*(1-v/h)+.002))alpha=255;}
   }else if(key==='leaf-spray'){
    // Preserve the clear twig-level silhouette even when source leaf art fails.
    if(v>.25&&v<.87&&((u-.5)/.43)**2+((v-.59)/.32)**2<1&&g>.31)alpha=255;
    for(const n of [-3,-2,-1,0,1,2,3])if(v<.64&&Math.abs(u-(.5+n*.085*v/.64))<.010){alpha=255;color=[83,76,51];}
   }else{
    if(((u-.5)/.47)**2+((v-.50)/.46)**2<1&&g>.20)alpha=255;
   }
  }else if(key==='brick'){
   const v0=j%8,u0=(i+(Math.floor(j/8)%2)*8)%16;if(v0<1||u0<1)color=[136,132,119];
  }
  data[k]=Math.max(0,Math.min(255,color[0]));data[k+1]=Math.max(0,Math.min(255,color[1]));data[k+2]=Math.max(0,Math.min(255,color[2]));data[k+3]=alpha;
 }
 return {data,width:N,height:N};
}
function installEmergency(texture,name){
 if(!texture)return;
 texture.image=emergencyImage(name);texture.isDataTexture=true;
 texture.flipY=false;texture.unpackAlignment=1;texture.needsUpdate=true;
}
export function makeMaterials(options={}){
 const textures=[],materials={},pending=[],warnings=[],byName=new Map(),normalPairs=[],roughPairs=[],time={value:0},wind={value:1};
 const hasDOM=typeof document!=='undefined'&&typeof Image!=='undefined';const loader=hasDOM?new T.TextureLoader():null;
 function tex(name,col=true,repeat=true){
  if(byName.has(name))return byName.get(name);if(!loader)return null;
  let ok;pending.push(new Promise(r=>ok=r));const t=loader.load(new URL(name,root).href,tt=>ok(tt),undefined,()=>{warnings.push(name);installEmergency(t,name);ok(null)});
  t.wrapS=t.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;t.colorSpace=col?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=Math.min(8,options.anisotropy||4);
  textures.push(t);byName.set(name,t);return t;
 }
 const specs={concrete:['concrete',4.2,.92,.01],brick:['brick',3.65,.91,0],floor:['floor',5.9,.88,0],earth:['earth',4.5,1,0],wetConcrete:['concrete',3.8,.58,.04,0xacc1b4],asphalt:['asphalt',5.8,.91,0],steel:['rust',2.55,.72,.44],paint:['paint',2.55,.75,.30],sheet:['sheet',3.4,.70,.38],wood:['wood',2.48,.91,0],tread:['tread',1.64,.76,.44],bark:['bark',2.1,1,0],iron:['rust',2.9,.66,.45,0x888f87],ochre:['paint',2.3,.77,.24,0xffcf78],stone:['concrete',1.6,.96,0,0xb7b9a2],rubber:['asphalt',.5,.87,.02,0x55595a]};
 for(const [id,[name,tile,rough,metal,bc]] of Object.entries(specs)){
  const use=loader?0xffffff:({brick:0x9b806a,earth:0x77815c,wood:0xb49f7b,paint:0x78918b,steel:0x8e7965,ochre:0xc2a462,sheet:0x8d9996,tread:0x69716c,bark:0x766f59,iron:0x58645e,asphalt:0x676e6a,concrete:0xacae9d,floor:0x94948b}[id]||0x999e92);
  const mat=new T.MeshStandardMaterial({color:new T.Color(use).multiply(new T.Color(bc||0xffffff)),roughness:rough,metalness:metal,vertexColors:true,
   map:tex(name+'.webp'),normalMap:tex(name+'-n.webp',false),roughnessMap:tex(name+'-r.webp',false),normalScale:new T.Vector2(.78,.78),
   side:(id==='sheet')?T.DoubleSide:T.FrontSide});
  mat.name='Works07 '+id;mat.userData.tile=tile;materials[id]=mat;normalPairs.push([mat,mat.normalMap]);roughPairs.push([mat,mat.roughnessMap]);
 }
 function simple(id,color,params={}){
  const mat=new T.MeshStandardMaterial({color,vertexColors:true,roughness:.88,metalness:.08,...params});mat.userData.tile=2.65;mat.name='Works07 '+id;materials[id]=mat;return mat;
 }
 simple('grassBlade',0xffffff,{side:T.DoubleSide,roughness:.94});materials.grassBlade.userData.casts=false;
 simple('mud',0xa19a85,{map:tex('earth.webp'),normalMap:tex('earth-n.webp',false),roughness:.48,metalness:.08});
 simple('shard',0xa3bcb0,{roughness:.245,metalness:.45,side:T.DoubleSide});
 let fence=new T.MeshLambertMaterial({map:tex('fence.webp'),color:0xc2c3ad,side:T.DoubleSide,alphaTest:.32,vertexColors:true});
 fence.userData={casts:false,tile:.46};fence.name='Works07 fence';materials.fence=fence;
 simple('line',0xc2b588,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 simple('glass',0x91aaa2,{roughness:.24,metalness:.32,opacity:.37,transparent:true,side:T.DoubleSide,depthWrite:false,envMapIntensity:.91});materials.glass.userData.casts=false;materials.glass.userData.order=2;
 simple('blackGlass',0x65746d,{roughness:.26,metalness:.34});
 simple('cable',0x423f35,{roughness:.90,metalness:.07});
 simple('lamp',0xe8cda2,{roughness:.27,metalness:.18,emissive:0xffd5a5,emissiveIntensity:.38});
 simple('water',0x8e9b90,{normalMap:tex('water-n.webp',false),normalScale:new T.Vector2(.27,.20),roughness:.145,metalness:.58,envMapIntensity:1.00,transparent:true,opacity:.76,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-3});materials.water.userData.order=3;materials.water.userData.casts=false;
 for(const n of ['works-sign','sector-sign','cellar-sign','mark07','mark04','warning','leak','moss','rust-drip','contact','oil','wall-tag','wet-rim']){
  const dark=n==='leak'||n==='moss'||n==='rust-drip'||n==='contact'||n==='oil',p=n==='contact'?.49:n==='oil'?.73:1;
  let mat=new T.MeshBasicMaterial({map:tex(n+'.webp',true,false),color:0xffffff,transparent:true,opacity:p,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexColors:true});
  mat.userData={casts:false,receives:false,order:dark?1:2,tile:2};mat.name='Works07 '+n;materials[n]=mat;
 }
 for(const [name,img] of [['grass','grass-fan'],['shrub','leaf-spray'],['treetop','crown']]){
  let mat=new T.MeshLambertMaterial({map:tex(img+'.webp',true,false),color:0xf5f2d9,vertexColors:true,side:T.DoubleSide,alphaTest:.43,
   emissive:0x171b0d});mat.userData={casts:false,tile:1};mat.name='Works07 '+name;
  if(name!=='treetop'){mat.onBeforeCompile=shader=>{shader.uniforms.sdWindTime=time;shader.uniforms.sdWind=wind;shader.vertexShader='uniform float sdWindTime; uniform float sdWind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += sdWind * (sin(position.x*.69+position.z*.33+sdWindTime*1.72)+sin(position.z*.77+sdWindTime*.81)*.44)*.041*uv.y*uv.y;');};mat.customProgramCacheKey=()=> 'sd07-wind-v2';}
  materials[name]=mat;
 }
 const sky=tex('sky.webp',true,false);if(sky){sky.mapping=T.EquirectangularReflectionMapping;sky.wrapS=T.RepeatWrapping;}
 return {materials,pending,ready:Promise.all(pending),warnings,textures,normalPairs,roughPairs,time,wind,sky};
}
