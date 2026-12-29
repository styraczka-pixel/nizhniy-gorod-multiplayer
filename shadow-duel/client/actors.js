/*
 * SHADOW DUEL / visual cast. Original procedural game art, without external assets.
 * Parts are stylised, sealed props, not physical equipment designs.
 * Public: createActor, updateActor, createViewModel, updateViewModel, createWeaponModel,
 * setCamo, setWeapon, mountScopeOverlay, disposeVisual. Y up; forward is local -Z.
 */
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), PI=Math.PI, TAU=PI*2, DOWN=V(0,-1,0);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t, smooth=(x)=>x*x*(3-2*x);
const damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt)), sat=x=>clamp(x,0,1);
const record=new WeakMap(), cache=new Map(), wardrobe=new Map(), surface=new Map(), primitives=new Map();
const CAMOS=['woodland','urban','digital','dark','ghillie'];
export const CAMOUFLAGE_IDS=Object.freeze(CAMOS.slice());
export const VISUAL_WEAPONS=Object.freeze(['rifle','scope','sidearm','knife']);
export function normalizeCamo(x){const s=String(x??'woodland').toLowerCase();return CAMOS.find(i=>s.includes(i))||'woodland'}
export function normalizeWeapon(x){if(typeof x==='number') return ['rifle','scope','sidearm','knife'][x-1]||'rifle';const s=String(x??'rifle').toLowerCase();return /grenade|orb|гранат/.test(s)?'grenade':/knife|butterfly|balisong|ніж|нож|^4$/.test(s)?'knife':/sidearm|glock|pistol|^3$/.test(s)?'sidearm':/scope|awm|sniper|^2$/.test(s)?'scope':'rifle'}
const PAL={
 woodland:{p:['#5c6551','#485642','#373d33','#80765d'],rig:'#585b46',stitch:'#9b9b76',plate:'#485144',trim:'#424536'},
 urban:{p:['#697076','#535c62','#383f47','#8d9190'],rig:'#5f666b',stitch:'#a3a6a4',plate:'#4b5258',trim:'#46494c'},
 digital:{p:['#798474','#536b67','#3b5350','#a2a488'],rig:'#60726c',stitch:'#a2ac93',plate:'#546762',trim:'#485d58'},
 dark:{p:['#3c454d','#323940','#252c32','#4b555d'],rig:'#424950',stitch:'#858b89',plate:'#353d43',trim:'#343a3d'},
 ghillie:{p:['#807452','#6b6549','#494d3b','#b0a176'],rig:'#847556',stitch:'#b4a780',plate:'#665f46',trim:'#6b6249'}};
const RGB=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
function hash(x,y,k=0){let a=(Math.imul(x+41,374761393)+Math.imul(y+17,668265263)+Math.imul(k+1,1442695))|0;a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967296}
function noise(x,y,n,k=0){const u=x*n,v=y*n,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j),mod=t=>(t%n+n)%n;return mix(mix(hash(mod(i),mod(j),k),hash(mod(i+1),mod(j),k),a),mix(hash(mod(i),mod(j+1),k),hash(mod(i+1),mod(j+1),k),a),b)}
function textile(camo,role){
 const p=PAL[camo], key=camo+'_'+role, N=128, out=new Uint8Array(N*N*4), isPrint=role==='cloth', colors=p.p.map(RGB),solid=RGB(p[role]||p.rig);
 for(let y=0;y<N;y++) for(let x=0;x<N;x++){let u=x/N,v=y/N;if(camo==='digital'){u=Math.floor(u*32)/32;v=Math.floor(v*32)/32}else if(camo!=='dark'){const a=noise(u,v,6,181),b=noise(u,v,9,71);u=(u+.080*(a-.5)+1)%1;v=(v+.052*(b-.5)+1)%1}
  let idx=0;const g=noise(u,v,8,2)*.56+noise(u,v,16,8)*.29+noise(u,v,32,1)*.15;
  if(camo==='urban'){idx=g<.36?2:g<.51?1:g<.65?0:3}
  else if(camo==='dark'){idx=g<.30?2:g<.48?1:g<.71?0:3}
  else {idx=g<.38?2:g<.51?1:g<.63?0:3}
  const base=isPrint?colors[idx]:solid, weave=(((x&1)?.8:-.8)+(((y+((x>>2)&1))&1)?1:-1))*1.5+(hash(x,y,30)-.5)*7 + (noise(x/N,y/N,4,50)-.5)*7 + (isPrint&&((x>=3&&x<=4)||(x>=123&&x<=124))?((y%6)<3?9:-6):0);
  const i=(y*N+x)*4;for(let j=0;j<3;j++) out[i+j]=clamp(base[j]+weave,0,255);out[i+3]=255}
 const tex=new T.DataTexture(out,N,N,T.RGBAFormat);tex.name='woven '+key;tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=2;tex.needsUpdate=true;return tex;
}
function cloth(c='woodland',role='cloth'){const key=c+':'+role;if(!wardrobe.has(key)){const flat=role==='stitch'||role==='plate'||role==='trim';const m=new T.MeshStandardMaterial({color:flat?PAL[c][role]:0xffffff,map:flat?null:textile(c,role),roughness:role==='plate'?.66:.94,metalness:role==='plate'?.13:0,bumpMap:!flat?materialMicro('knit'):null,bumpScale:!flat?.010:0});m.name=key;m.userData.wardrobe=role;wardrobe.set(key,m)}return wardrobe.get(key)}
const microMaps=new Map();
function materialMicro(kind){if(microMaps.has(kind))return microMaps.get(kind);
 const N=128,bytes=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,n=hash(x,y,7),warp=noise(u,v,4,11),patch=noise(u,v,12,22);
  let val;if(kind==='grain'){const line=(Math.sin(v*TAU*22+warp*6+Math.sin(u*TAU)*1.8)*.5+.5);val=.70+.21*line+.06*patch+.025*n}
  else if(kind==='brushed'){const scratch=(hash(Math.floor(x/9),y,6)>.987&&n>.35)?.85:1;val=(.85+.08*patch+.045*hash(Math.floor(x/11),y,80)+.025*n)*scratch}
  else if(kind==='rib'){val=.79+.08*patch+.075*(.5+.5*Math.cos((x*.55+y*.55)*PI))+.04*n}
  else if(kind==='knit'){val=.82+((x>>1)&1)*.063+(y&1)*.046+.05*patch+.018*n}
  else {val=.79+.13*patch+.06*warp+.02*n}
  const i=(y*N+x)*4;bytes[i]=Math.round(255*val);bytes[i+1]=Math.round(255*(kind==='grain'?val*.95:val));bytes[i+2]=Math.round(255*(kind==='grain'?val*.91:val));bytes[i+3]=255}
 const tex=new T.DataTexture(bytes,N,N,T.RGBAFormat);tex.name='surface / '+kind;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;tex.anisotropy=2;microMaps.set(kind,tex);return tex}
const microTypes={'burnt oxide inlay':'grain','woodcut stripe':'grain','bead-blasted alloy':'brushed','soft gunmetal':'brushed','eclipse graphite':'brushed','eucalyptus shell':'fine','aged boot leather':'fine','glove leather reinforcement':'fine','graphite elastomer':'rib','woven balaclava':'knit','glove charcoal textile':'knit'};
function mat(k,col,rough=.7,metal=0){if(!surface.has(k)){const m=new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal,map:microTypes[k]?materialMicro(microTypes[k]):null});m.name=k;surface.set(k,m)}return surface.get(k)}
const fixed=()=>({
 rubber:mat('graphite elastomer',0x252a2d,.84),boot:mat('aged boot leather',0x393834,.83),steel:mat('bead-blasted alloy',0x575e60,.46,.54),
 edge:mat('brushed edge',0x919592,.46,.52),black:mat('eclipse graphite',0x262c31,.44,.44),slide:mat('soft gunmetal',0x434b54,.45,.6),
 dark:mat('deep recess',0x191f23,.82),tape:mat('dusty cotton tape',0x79796a,.94),thread:mat('kneepad stitch',0x88816a,.87),
 walnut:mat('burnt oxide inlay',0x8c543c,.64),woodLine:mat('woodcut stripe',0x604438,.78),olive:mat('eucalyptus shell',0x63715a,.68,.13),
 gold:mat('satin pale brass',0xbb9a64,.48,.37),glove:mat('glove charcoal textile',0x484b44,.90),glovePad:mat('glove leather reinforcement',0x323834,.78),
 lens:mat('smoked teal glass',0x293d41,.22,.46),glint:mat('dusty reflection',0x748e8f,.28,.44),visor:mat('prismatic graphite visor',0x3e555a,.25,.42),
 mask:mat('woven balaclava',0x353c3a,.98),maskFold:mat('mask seam',0x515754,.86),buff:mat('skin in shadow',0x987760,.8),eye:mat('eye glimmer',0xaaa79a,.75),
 });
const add=(p,g,m,x=0,y=0,z=0)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);p.add(a);return a};
const unit=(key,f)=>{if(!primitives.has(key))primitives.set(key,f());return primitives.get(key)};
function ellipse(p,m,x,y,z,sx,sy,sz){const o=add(p,unit('e',()=>new T.SphereGeometry(1,12,8)),m,x,y,z);o.scale.set(sx,sy,sz);return o}
function cube(p,m,x,y,z,sx,sy,sz){const o=add(p,unit('b',()=>new T.BoxGeometry(1,1,1)),m,x,y,z);o.scale.set(sx,sy,sz);return o}
function cord(p,m,a,b,r=.01,r2=r,s=8){const A=V(...a),B=V(...b),d=B.clone().sub(A),len=d.length();const o=add(p,unit('c'+s+':'+(r2/r).toFixed(3),()=>new T.CylinderGeometry(r2/r,1,1,s)),m);o.position.copy(A).add(B).multiplyScalar(.5);o.scale.set(r,len,r);o.quaternion.setFromUnitVectors(V(0,1,0),d.multiplyScalar(1/Math.max(len,1e-8)));return o}
function band(p,m,x,y,z,w,h,d,bevel=.015){const hw=w/2,hh=h/2,b=Math.min(bevel,hh*.48,hw*.48);const sh=new T.Shape();sh.moveTo(-hw+b,-hh);sh.lineTo(hw-b,-hh);sh.quadraticCurveTo(hw,-hh,hw,-hh+b);sh.lineTo(hw,hh-b);sh.quadraticCurveTo(hw,hh,hw-b,hh);sh.lineTo(-hw+b,hh);sh.quadraticCurveTo(-hw,hh,-hw,hh-b);sh.lineTo(-hw,-hh+b);sh.quadraticCurveTo(-hw,-hh,-hw+b,-hh);const g=new T.ExtrudeGeometry(sh,{depth:Math.max(.0005,d-b*.30),bevelEnabled:b>0,bevelThickness:b*.18,bevelSize:b*.22,bevelSegments:1,curveSegments:2});g.translate(0,0,-d*.5);const o=add(p,g,m,x,y,z);return o}
// Each ring: local y, x radius, z radius, optional x/z center.
function loft(rows,n=16){const g=new T.BufferGeometry(),pos=[],uv=[],ix=[],N=rows.length,lo=rows[0][0],hi=rows[N-1][0];for(let i=0;i<N;i++){const [h,rx,rz,cx=0,cz=0]=rows[i];for(let j=0;j<=n;j++){const a=j/n*TAU;pos.push(cx+rx*Math.sin(a),h,cz+rz*Math.cos(a));uv.push(j/n,(h-lo)/(hi-lo||1));if(i<N-1&&j<n){const k=i*(n+1)+j;ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}}}
 const k0=pos.length/3,kn=k0+1,r0=rows[0],rn=rows[N-1],s=(N-1)*(n+1);pos.push(r0[3]||0,lo,r0[4]||0,rn[3]||0,hi,rn[4]||0);uv.push(.5,0,.5,1);for(let j=0;j<n;j++){ix.push(k0,j+1,j,kn,s+j,s+j+1)}g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g}
function shell(p,rows,m,n=16){return add(p,loft(rows,n),m)}
function profile(p,m,points,t=.055,b=.007,x=0){const sh=new T.Shape(points.map(([u,v])=>new T.Vector2(u,v)));const g=new T.ExtrudeGeometry(sh,{depth:t,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:1,curveSegments:2});g.translate(0,0,-t*.5);g.rotateY(PI/2);return add(p,g,m,x)}
function group(p,n){const o=new T.Group();o.name=n;p?.add(o);return o}
function bake(p,propUV=false){const buckets=new Map();for(const m of p.children.slice()){if(!m.isMesh||m.isSkinnedMesh)continue;m.updateMatrix();let g=m.geometry.clone();g.applyMatrix4(m.matrix);if(propUV&&m.material.map){const a=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));uv.setXY(i,nz>nx&&nz>ny?x*2.7+.3:-z*2.7+.3,ny>nx&&ny>nz?x*3.1+.2:y*3.1+.2)}}if(g.index){const a=g.toNonIndexed();g.dispose();g=a}const list=buckets.get(m.material)||[];list.push(g);buckets.set(m.material,list);p.remove(m)}
 for(const [m,gs] of buckets){const g=new T.BufferGeometry();for(const [attr,size] of [['position',3],['normal',3],['uv',2]]){let count=0;for(const gg of gs)count+=gg.attributes.position.count;let data=new Float32Array(count*size),off=0;for(const gg of gs){const a=gg.attributes[attr];if(a)data.set(a.array,off);off+=gg.attributes.position.count*size}g.setAttribute(attr,new T.BufferAttribute(data,size))}g.computeBoundingSphere();for(const gg of gs)gg.dispose();const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;p.add(o)}return p}
function template(key,maker){if(!cache.has(key))cache.set(key,maker());return cache.get(key).clone(true)}
const c0=role=>cloth('woodland',role);
const GRIPS={rifle:{left:[-.059,.018,-.179],tip:[0,.106,-.516]},scope:{left:[-.062,.022,-.227],tip:[0,.113,-.645]},sidearm:{left:[-.053,-.032,.053],tip:[0,.098,-.224]},knife:{left:[-.13,-.04,.05],tip:[0,.04,-.23]},grenade:{left:[-.115,-.018,.032],tip:[0,.035,0]}};
const RIGHT=[.040,-.051,.053];
// Fictional sculptural props: each sealed solid is art, not a foldable
// mechanism, explosive device or physical design. Motifs are deliberately
// abstract (collector's wing emblem and geometric event orb).
/*
 * Procedural art finishes. These textures contain only generic marks of
 * light, color and wear, with no markings from any real object. All channels
 * are tiled color / roughness / normal data for the game renderer.
 */
const ornamentMaps=new Map();
function ornamentFinish(kind){
 if(ornamentMaps.has(kind))return ornamentMaps.get(kind);
 const N=160,count=N*N,pattern=new Float32Array(count),patina=new Float32Array(count),lines=new Float32Array(count);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,u=x/N,v=y/N,cloud=noise(u,v,6,171)*.65+noise(u,v,15,37)*.35,n=hash(x,y,142),streak=hash(Math.floor(y/1.35),0,99);
  const a=kind==='metal'?.5+.5*Math.sin(v*TAU*63+.6*cloud):kind==='grain'?noise(u,v,32,14):(.5+.5*Math.sin((u+v*.1)*TAU*26));
  const scar=hash(Math.floor(x/11),Math.floor(y/2),71)>.971&&n>.44?1:0;
  pattern[i]=.6*cloud+.23*a+.17*n;patina[i]=cloud;lines[i]=kind==='metal'?.58*streak+.32*a+.10*scar:kind==='grain'?.65*a+.35*n:.35*a+.65*cloud;
 }
 const col=new Uint8Array(count*4),rough=new Uint8Array(count*4),normal=new Uint8Array(count*4);
 const get=(x,y)=>pattern[((y+N)%N)*N+(x+N)%N];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=y*N+x,j=i*4,cloud=patina[i],line=lines[i],m=pattern[i];
  const base=(kind==='metal'?.80:kind==='grain'?.78:.74)+m*.15+line*.05;
  col[j]=Math.round(255*base);col[j+1]=Math.round(255*base*(.993+.013*cloud));col[j+2]=Math.round(255*base*(.987+.02*cloud));col[j+3]=255;
  const r=Math.round(255*clamp((kind==='metal'?.61:.82)+(cloud-.5)*.24+(line-.5)*.11,.25,1));
  rough[j]=rough[j+1]=rough[j+2]=r;rough[j+3]=255;
  const strength=kind==='metal'?.19:.33,n=V((get(x-1,y)-get(x+1,y))*strength,(get(x,y-1)-get(x,y+1))*strength,1).normalize();
  normal[j]=Math.round(127.5*(1+n.x));normal[j+1]=Math.round(127.5*(1+n.y));normal[j+2]=Math.round(127.5*(1+n.z));normal[j+3]=255;
 }
 function tex(bytes,name,srgb=false){const t=new T.DataTexture(bytes,N,N,T.RGBAFormat);t.name='art finish '+kind+' '+name;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;if(srgb)t.colorSpace=T.SRGBColorSpace;return t}
 const value={color:tex(col,'color',true),rough:tex(rough,'roughness'),normal:tex(normal,'normal')};ornamentMaps.set(kind,value);return value;
}
function artMaterial(name,color,rough,metal,finish='metal'){
 const m=mat('ornament / '+name,color,rough,metal);
 if(!m.userData.artFinish){const maps=ornamentFinish(finish);m.map=maps.color;m.roughnessMap=maps.rough;m.normalMap=maps.normal;m.normalScale.set(.27,.27);m.userData.artFinish=finish;m.needsUpdate=true}
 return m;
}
// Generously rounded 2D game-art paths, used exclusively for this sealed
// ornamental sculpture, with fine curved shading along the visible relief.
function sculptProfile(p,m,path,t,b,x=0){
 const sh=new T.Shape();for(const [op,...coords] of path){if(op==='M')sh.moveTo(...coords);else if(op==='Q')sh.quadraticCurveTo(...coords);else if(op==='C')sh.bezierCurveTo(...coords);else sh.lineTo(...coords)}sh.closePath();
 const g=new T.ExtrudeGeometry(sh,{depth:t,bevelEnabled:b>0,bevelThickness:b*.55,bevelSize:b,bevelSegments:3,curveSegments:9});g.translate(0,0,-t*.5);g.rotateY(PI/2);return add(p,g,m,x);
}
function profileRibbon(p,m,a,z,y,w,len,x){const path=[['M',a,y],['Q',a-.005,y+w*.5,a+.005,y+w],['L',z-.008,y+w],['Q',z,y+w,z,y+w*.5],['Q',z,y,z-.008,y],['L',a+.005,y]];return sculptProfile(p,m,path,len,.0011,x)}
// Artistic embossed shields on a fictional sealed token. Curves form a
// visual-only, continuous exterior and do not describe component construction.
function orbTile(p,m,around,lat,rx,ry,rz,cy,halfW,halfH,bulge=.002){
 const rows=6,cols=8,positions=[],uv=[],ix=[];
 for(let j=0;j<=rows;j++){const v=j/rows,mv=v*2-1;
  for(let i=0;i<=cols;i++){const u=i/cols,mu=u*2-1;
   const theta=around+mu*halfW*(.92+.08*Math.cos(mv*PI*.5)),phi=lat+mv*halfH;
   const edge=Math.min(1,(1-Math.abs(mu))*4,(1-Math.abs(mv))*4),r=1+bulge*edge;
   positions.push((rx*r)*Math.cos(phi)*Math.sin(theta),cy+(ry*r)*Math.sin(phi),(rz*r)*Math.cos(phi)*Math.cos(theta));uv.push(u,v);
   if(i<cols&&j<rows){const k=j*(cols+1)+i;ix.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)}
  }}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();add(p,g,m);
}

function specialProp(type){
 const p=group(null,type+' / sealed ornamental game prop');
 if(type==='knife'){
  const pewter=artMaterial('softly brushed pewter',0x9ba5a9,.69,.66,'metal'),gloss=artMaterial('satin silver reflection',0xb7bdbd,.56,.63,'metal'),
        oxide=artMaterial('deep oxidized alloy',0x252c31,.78,.28,'grain'),slate=artMaterial('blue black satin alloy',0x454d50,.74,.47,'metal'),
        gunmetal=artMaterial('weathered neutral alloy',0x606465,.70,.47,'metal'),recess=artMaterial('dark relief enamel',0x1d2426,.91,.08,'grain'),trace=artMaterial('patina graphic',0x777a76,.75,.3,'metal');
  // The stylized ornament is a single fixed visual form, with gentle sweeping
  // curves, a softened tip and two contrasting relief bands. No moving parts.
  sculptProfile(p,pewter,[['M',-.153,-.019],['Q',-.164,-.004,-.154,.013],['L',.041,.016],['C',.085,.025,.153,.045,.234,.038],['C',.293,.035,.347,.021,.394,.004],['Q',.402,.000,.391,-.006],['C',.345,-.019,.277,-.022,.222,-.023],['L',.046,-.024],['L',-.148,-.025]],.016,.0026);
  // Slim permanent dark silhouette, sculpted to wrap the whole decoration.
  sculptProfile(p,oxide,[['M',-.179,-.022],['Q',-.187,0,-.179,.021],['Q',-.175,.027,-.161,.028],['L',.027,.028],['Q',.052,.025,.055,.013],['L',.055,-.015],['Q',.052,-.026,.028,-.030],['L',-.163,-.030],['Q',-.177,-.027,-.179,-.022]],.035,.0033);
  for(const s of [-1,1]){
    // Contrasting split relief stripes: upper weathered alloy, lower darker satin.
    sculptProfile(p,gunmetal,[['M',-.167,.005],['Q',-.175,.014,-.161,.023],['L',.019,.023],['Q',.043,.021,.045,.012],['Q',.045,.007,.032,.006],['L',-.160,.004]],.006,.002,s*.0192);
    sculptProfile(p,slate,[['M',-.168,-.024],['Q',-.176,-.018,-.165,-.006],['L',.022,-.006],['Q',.044,-.008,.044,-.016],['Q',.042,-.024,.018,-.025],['L',-.157,-.026]],.006,.002,s*.0192);
    // Ink-like long recesses read as two independent decorative relief fields.
    profileRibbon(p,recess,-.151,.019,.008,.010,.0017,s*.0240);
    profileRibbon(p,recess,-.151,.019,-.020,.010,.0017,s*.0240);
    // Restrained thin raised strokes add highlight and break up the surface.
    profileRibbon(p,trace,-.143,.004,.016,.0022,.001,s*.0250);
    for(let i=0;i<5;i++){const z=.132-i*.029,ln=band(p,trace,s*.025,-.016,z,.001,.0025,.010,.001);ln.rotation.x=.50}
    sculptProfile(p,gloss,[['M',.074,.020],['C',.148,.033,.195,.037,.247,.030],['C',.301,.027,.350,.014,.377,.006],['Q',.366,.003,.349,.007],['C',.294,.014,.231,.016,.183,.017],['Q',.121,.017,.074,.020]],.0015,.0006,s*.0094);
    // A very fine engraved swoop in a different artistic sheen, not a feature
    // of any real implement or an engineered sharp edge.
    sculptProfile(p,gunmetal,[['M',.087,-.004],['C',.159,.006,.235,.011,.323,.004],['C',.258,.000,.18,-.006,.111,-.011],['Q',.090,-.013,.087,-.004]],.0015,.0006,s*.0094);
  }
 }else{
  const deep=artMaterial('token deep graffito',0x252c2e,.92,.11,'grain'),plateA=artMaterial('token weathered graphite',0x454c4e,.9,.13,'grain'),
        plateB=artMaterial('token grey basalt',0x51585a,.87,.14,'grain'),plateC=artMaterial('token charred slate',0x3e4547,.86,.15,'grain'),
        glow=artMaterial('token muted amber enamel',0x9e7139,.73,.11,'fine'),badge=artMaterial('token cool badge',0x759795,.67,.10,'fine');
  // Fully sealed ovoid fantasy token. Dark substrate plus varied broad curved
  // relief tile graphics, intentionally unlike the parts of a real device.
  const body=add(p,new T.SphereGeometry(1,32,20),deep,0,.020,0);body.scale.set(.061,.079,.061);
  const plates=[plateA,plateB,plateC];
  for(let belt=0;belt<3;belt++){const lat=[-.75,0,.75][belt],count=belt===1?7:5,hw=PI/count-.035,hh=belt===1?.37:.335;
   for(let i=0;i<count;i++){const a=i/count*TAU+(belt%2)*.34,m=plates[(i+belt)%plates.length];orbTile(p,m,a,lat,.063,.081,.063,.020,hw,hh,.029)}}
  // A small interrupted graphic accent and inset badge, without functional
  // features, readable even in the preview camera.
  for(let i=0;i<4;i++){const a=i/4*TAU+.15;orbTile(p,glow,a,-.37,.0638,.082,.0638,.020,.30,.043,.017)}
  const badgeMesh=ellipse(p,badge,0,.098,0,.016,.0045,.016);badgeMesh.rotation.y=.27;
 }
 return bake(p,true)
}
function weaponArt(type){if(type==='knife'||type==='grenade')return specialProp(type);const {rubber,steel,edge,black,slide,dark,walnut,woodLine,olive,gold,lens,glint,tape}=fixed(),p=group(null,type+' / sealed exterior');
 const accents=(side,x,y,sp,n,m)=>{for(let i=0;i<n;i++){const o=cube(p,m,side,x,y-i*sp,.003,.009,.005);o.rotation.x=-.26}};
 const cheekStripes=(mat,depth,from,to,y0,n=4)=>{for(const sign of [-1,1])for(let i=0;i<n;i++){const s=from+(to-from)*i/n;cord(p,mat,[sign*depth,y0+.003*Math.sin(i),-s],[sign*depth,y0+.007,-s-.019],.0018,.0011,5)}};
 if(type==='rifle'){
  profile(p,walnut,[[-.248,.015],[-.242,.105],[-.194,.118],[-.115,.096],[-.062,.091],[-.057,.059],[-.146,.050],[-.220,.013]],.052,.008);
  profile(p,rubber,[[-.259,.010],[-.258,.106],[-.245,.108],[-.239,.016]],.056,.004);
  cheekStripes(woodLine,.034,-.22,-.11,.077,5);
  profile(p,black,[[-.074,.042],[-.068,.108],[-.033,.132],[.097,.137],[.156,.116],[.166,.066],[.12,.044],[.025,.049],[0,.034]],.064,.008);
  profile(p,steel,[[-.06,.105],[-.017,.142],[.095,.141],[.143,.120],[.144,.109]],.061,.004);
  profile(p,rubber,[[-.026,.061],[.016,.054],[.023,.025],[-.005,-.065],[-.043,-.055],[-.025,.012]],.038,.006);
  profile(p,slide,[[.048,.060],[.115,.061],[.119,.002],[.142,-.043],[.172,-.071],[.155,-.102],[.117,-.090],[.083,-.058],[.059,-.015]],.044,.004);
  for(const s of [-1,1]){cord(p,black,[s*.026,.035,-.075],[s*.026,-.036,-.1],.0035,.0035,6);cord(p,black,[s*.026,-.036,-.1],[s*.026,-.068,-.128],.0035,.0035,6)}
  profile(p,walnut,[[.134,.069],[.164,.111],[.175,.134],[.278,.135],[.313,.119],[.323,.083],[.293,.062],[.173,.055]],.071,.009);
  cheekStripes(woodLine,.044,.16,.29,.098,7);
  cord(p,black,[0,.104,-.282],[0,.104,-.513],.022,.018,12);
  for(const [u,rad,l] of [[.301,.034,.018],[.345,.025,.02],[.470,.025,.032]])cord(p,steel,[0,.104,-u],[0,.104,-(u+l)],rad,rad,12);
  profile(p,black,[[.342,.105],[.355,.162],[.375,.162],[.391,.109]],.023,.002);
  profile(p,edge,[[.077,.140],[.082,.161],[.104,.160],[.112,.139]],.021,.001);
  for(const s of [-1,1]){accents(s*.041,.091,-.021,.015,4,edge);cord(p,woodLine,[s*.039,.076,-.182],[s*.039,.075,-.286],.003,.003,6)}
 } else if(type==='scope'){
  profile(p,olive,[[-.287,.014],[-.280,.105],[-.236,.129],[-.157,.112],[-.095,.092],[-.037,.101],[.126,.113],[.292,.104],[.329,.087],[.3,.062],[.15,.050],[.068,.037],[.012,.042],[-.005,.014],[-.031,-.066],[-.066,-.053],[-.052,.026],[-.081,.052],[-.142,.045],[-.219,.017]],.069,.008);
  profile(p,rubber,[[-.300,.010],[-.295,.113],[-.278,.117],[-.270,.017]],.075,.005);
  profile(p,black,[[-.234,.091],[-.217,.143],[-.152,.143],[-.124,.106]],.058,.009);
  profile(p,slide,[[.035,.051],[.112,.048],[.113,-.026],[.04,-.029]],.047,.004);
  cord(p,steel,[0,.12,.099],[0,.12,-.294],.036,.025,16);cord(p,black,[0,.113,-.254],[0,.113,-.645],.021,.015,12);
  cord(p,slide,[0,.113,-.579],[0,.113,-.65],.024,.022,12);
  for(const s of [-1,1]){for(let i=0;i<7;i++){const h=cube(p,rubber,s*.041,.081,-.158-i*.018,.006,.009,.010);h.rotation.x=-.36}
   cord(p,tape,[s*.041,.048,.215],[s*.041,.075,.114],.0035,.0035,6)}
  for(const z of [-.018,-.15]){band(p,black,0,.159,z,.052,.044,.028,.007)}
  cord(p,black,[0,.192,.065],[0,.192,-.199],.026,.029,16);
  cord(p,slide,[0,.192,.095],[0,.192,.051],.036,.031,16);cord(p,black,[0,.192,-.163],[0,.192,-.207],.028,.051,20);cord(p,slide,[0,.192,-.205],[0,.192,-.252],.051,.051,20);
  for(const [x,r] of [[.087,.037],[.059,.036],[-.222,.052],[-.247,.052]])cord(p,rubber,[0,.192,x],[0,.192,x-.006],r,r,20);
  cord(p,lens,[0,.192,-.253],[0,.192,-.255],.044,.043,20);cord(p,lens,[0,.192,.095],[0,.192,.097],.031,.03,18);
  cord(p,glint,[-.030,.209,-.256],[-.009,.225,-.256],.0014,.001,8);
  cord(p,black,[0,.207,-.064],[0,.235,-.064],.021,.022,12);cord(p,steel,[0,.232,-.064],[0,.237,-.064],.022,.022,12);
 } else {
  profile(p,rubber,[[-.060,.043],[-.054,.077],[.149,.082],[.202,.074],[.204,.044],[.102,.032],[.038,.028],[.015,.009],[-.009,-.071],[-.050,-.075],[-.064,-.056],[-.039,.021]],.048,.005);
  profile(p,slide,[[-.066,.077],[-.047,.121],[.166,.123],[.217,.104],[.218,.078],[.198,.064],[-.052,.065]],.052,.006);
  profile(p,black,[[-.045,.121],[-.023,.132],[.165,.131],[.189,.120]],.041,.003);profile(p,edge,[[.166,.13],[.168,.14],[.183,.14],[.184,.127]],.013,.002);
  for(const s of [-1,1]) {for(let j=0;j<5;j++){const v=cube(p,steel,s*.031,.096,.041-j*.011,.004,.03,.004);v.rotation.x=-.27}
   for(let j=0;j<4;j++){const q=cube(p,black,s*.028,-.047+j*.014,.024,.004,.004,.03);q.rotation.y=s*.07}}
  profile(p,dark,[[.025,.043],[.09,.042],[.083,.021],[.079,.004],[.036,-.004],[.026,.003],[.034,.009],[.068,.011],[.073,.028],[.026,.032]],.013,.002);
  cord(p,black,[0,.096,-.218],[0,.096,-.230],.015,.014,12);
 }
 const bx=type==='scope'?.041:type==='rifle'?.038:.031;for(const s of [-1,1]){for(let j=0;j<3;j++){const bar=cube(p,j===0?gold:edge,s*bx,type==='sidearm'?.063:.082,-.022-j*.008,.002,.006,.004);bar.rotation.x=-.25}}
 return bake(p,true);
}
export function createWeaponModel(type='rifle'){type=normalizeWeapon(type);const p=template('weapon/'+type,()=>weaponArt(type));p.userData.visualType='weapon';p.userData.weapon=type;return p}
function torsoArt(){const p=group(null,'jacket · armor carrier · equipment'),{rubber,steel,thread}=fixed(),fab=c0('cloth'),web=c0('rig'),trim=c0('trim'),plate=c0('plate'),st=c0('stitch');
 shell(p,[[-.075,.151,.093,0,.017],[-.037,.173,.11,0,.009],[.014,.18,.12],[.095,.162,.116],[.21,.171,.112],[.36,.213,.120],[.435,.222,.114],[.485,.194,.105],[.512,.115,.084],[.531,.079,.077]],fab,20);
 // Layered carrier harness has a distinct cloth base and raised edged front/back plates.
 shell(p,[[.073,.167,.112],[.105,.181,.129],[.207,.194,.143],[.356,.209,.147],[.405,.196,.137],[.444,.157,.111]],web,18);
 band(p,trim,0,.302,-.137,.275,.190,.032,.030);band(p,plate,0,.313,-.157,.246,.156,.013,.028);
 for(const side of [-1,1]){
  const strap=band(p,trim,side*.102,.436,-.079,.048,.159,.039,.010);strap.rotation.x=-.51;strap.rotation.z=side*-.19;
  const strip=band(p,web,side*.103,.441,-.099,.028,.150,.020,.006);strip.rotation.x=-.51;strip.rotation.z=side*-.19;
  const buckle=band(p,steel,side*.115,.402,-.121,.043,.027,.012,.003);buckle.rotation.z=-side*.17;cube(p,trim,side*.115,.403,-.130,.026,.008,.004);
  cord(p,st,[side*.171,.102,-.019],[side*.177,.239,-.026],.0023,.0021,5);
 }
 for(let j=0;j<3;j++){band(p,web,0,.268+j*.025,-.169,.179-j*.007,.013,.007,.003)}
 band(p,trim,0,.066,0,.332,.048,.203,.013);band(p,steel,.002,.070,-.112,.066,.037,.014,.007);band(p,rubber,.002,.070,-.122,.040,.016,.005,.002);
 for(let i=0;i<3;i++){const x=(i-1)*.081;band(p,web,x,.161,-.132,.073,.112,.053,.014);band(p,trim,x,.194,-.161,.069,.033,.014,.006);band(p,st,x,.151,-.163,.012,.045,.006,.001)}
 for(const s of [-1,1]){const po=band(p,web,s*.162,.097,.043,.076,.102,.084,.013);po.rotation.z=-s*.12;band(p,trim,s*.164,.121,0,.068,.018,.012,.004)}
 band(p,trim,0,.251,.128,.26,.267,.082,.037);band(p,web,.012,.27,.164,.219,.213,.073,.030);band(p,trim,.021,.18,.207,.158,.066,.042,.016);
 for(const s of [-1,1]){band(p,web,s*.072,.28,.206,.018,.151,.011,.003);band(p,steel,s*.072,.22,.215,.025,.016,.004,.002)}
 // Shoulder opening and miniature split collar are sewn into jacket, not suspended.
 for(const s of [-1,1]){const c=band(p,web,s*.053,.505,-.045,.097,.052,.055,.009);c.rotation.z=-s*.32;c.rotation.x=-.24}
 return bake(p);
}
function headArt(){const p=group(null,'head / balaclava · framed smoked protective visor · brim'),{rubber,steel,mask,maskFold,lens,visor,glint}=fixed(),web=c0('rig'),trim=c0('trim'),plate=c0('plate'),st=c0('stitch');
 shell(p,[[-.044,.072,.076,0,.009],[-.01,.077,.081],[.027,.073,.073],[.057,.080,.086,0,-.013],[.085,.095,.102,0,-.014],[.125,.103,.105,0,-.013],[.166,.105,.106,0,-.008],[.220,.096,.096],[.25,.075,.078]],mask,20);
 // Lower textile follows nose and cheekbone contours. No interchangeable stock face texture.
 for(const s of [-1,1]){cord(p,maskFold,[s*.009,.083,-.120],[s*.073,.103,-.095],.0026,.0019,6);cord(p,maskFold,[s*.037,.059,-.097],[s*.089,.085,-.063],.002,.0016,5)}
 ellipse(p,mask,.001,.114,-.106,.037,.039,.023);cord(p,maskFold,[.003,.045,-.086],[.003,.070,-.108],.0017,.0015,5);
 for(const s of [-1,1]){
  const body=band(p,rubber,s*.049,.155,-.110,.101,.064,.027,.015);body.rotation.y=s*-.20;body.rotation.z=s*.07;
  const glass=band(p,visor,s*.049,.155,-.125,.087,.048,.010,.013);glass.rotation.y=s*-.21;glass.rotation.z=s*.07;
  cord(p,glint,[s*.077,.166,-.124],[s*.035,.176,-.132],.0020,.0013,6);
  const a=band(p,trim,s*.104,.156,-.024,.018,.033,.116,.006);a.rotation.x=.06;
  ellipse(p,trim,s*.115,.128,.006,.027,.061,.049);ellipse(p,plate,s*.133,.132,.007,.018,.047,.039);
  cord(p,rubber,[s*.097,.112,.026],[s*.058,.049,-.054],.007,.005,7);
 }
 band(p,rubber,0,.155,-.126,.021,.022,.012,.004);
 shell(p,[[.172,.108,.104,0,.004],[.178,.122,.121,0,.005],[.198,.127,.126,0,.008],[.228,.122,.120,0,.011],[.262,.106,.106,0,.010],[.289,.078,.079,0,.009],[.300,.042,.045,0,.007],[.305,.012,.014]],plate,20);
 shell(p,[[.173,.121,.121,0,.008],[.181,.128,.129,0,.009],[.192,.128,.126,0,.011],[.197,.124,.122,0,.012]],trim,20);
 const brim=band(p,plate,0,.187,-.104,.203,.017,.068,.013);brim.rotation.x=.15;
 band(p,trim,0,.216,-.116,.060,.040,.011,.007);band(p,web,0,.218,-.122,.033,.023,.005,.004);
 for(const s of [-1,1]){const strip=band(p,web,s*.106,.211,.008,.019,.027,.090,.006);strip.rotation.z=s*-.3;
  for(let i=0;i<3;i++){cube(p,rubber,s*.117,.213,.030-i*.022,.006,.011,.008)}cord(p,st,[s*.035,.291,-.018],[s*.063,.270,-.059],.0018,.0012,5)}
 return bake(p);
}
function fringeArt(headOnly){const p=group(null,'textile contour panels');const colors=[c0('cloth'),c0('rig'),c0('plate'),c0('trim')];
 // Original cloth costume (visual only). The rounded collar and hood have
 // descending ragged hems; the shells remain permanently outside the rig.
 const n=28,arc=headOnly?2.16:2.31;
 const rows=headOnly?[[.111,.153,.127],[.181,.152,.140],[.242,.119,.119],[.300,.062,.060]]
                     :[[.266,.270,.190],[.367,.245,.170],[.438,.228,.130],[.479,.115,.088]];
 const pos=[],uv=[],ix=[];
 for(let k=0;k<rows.length;k++)for(let j=0;j<=n;j++){
  const t=j/n,a=(t*2-1)*arc,[y,rx,rz]=rows[k],r1=1+.035*Math.sin(a*7+k*.4),hem=(k===0?-.032*(.6+.4*Math.sin(j*2.7))+.010*Math.cos(a*4):0);
  pos.push(Math.sin(a)*rx*r1,y+hem,Math.cos(a)*rz*r1+(headOnly?.007:.018));uv.push(t,k/(rows.length-1));
  if(j<n&&k<rows.length-1){const i=k*(n+1)+j;ix.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();add(p,g,colors[0]);
 // Broken hems, looped strips and subtle seams continue around the textile
 // edge; nothing is added in front of the visor or hands.
 const count=headOnly?22:30;for(let i=0;i<count;i++){
  const a=-arc+2*arc*i/(count-1),h=hash(i,8),s=Math.sin(a),c=Math.cos(a),tier=i%3;
  const x=s*(headOnly?.153:.249),z=c*(headOnly?.142:.186)+(headOnly?.007:.018),y=headOnly?.155+tier*.018:.323+tier*.036;
  const w=headOnly?.027+h*.010:.033+h*.020,len=headOnly?.046+h*.032:.079+h*.064;
  const el=band(p,colors[i%4],x,y-len*.21,z,w,len,.008,.008);
  el.rotation.set(c*.22+(h-.5)*.24,a,s*.24+(h-.5)*.25,'YXZ');
 }
 if(!headOnly){for(let i=0;i<9;i++){const x=(i-4)*.038,y=.233-(i%3)*.024,z=.223+.012*hash(i,76);const m=band(p,colors[i%4],x,y,z,.049,.150+hash(i,19)*.080,.009,.006);m.rotation.set(.16,.12*Math.sin(i),.10*Math.sin(i*1.5))}}
 return bake(p)
}
function trimArm(upper,side,first){const p=group(null,'arm reinforcements'),{rubber,steel,glovePad}=fixed(),web=c0('rig'),trim=c0('trim'),st=c0('stitch');const out=side,fac=first?1.06:1;
 if(upper){
  const id=band(p,web,out*.074,-.105,.001,.012,.087,.089,.009);id.rotation.z=out*-.09;
  const badge=band(p,trim,out*.082,-.103,-.004,.008,.058,.050,.006);badge.rotation.z=out*-.09;
  for(let i=0;i<3;i++)cord(p,st,[out*.087,-.103+i*.013,.010],[out*.087,-.095+i*.013,-.009],.0025,.0018,5);
  cord(p,st,[out*.049,-.129,.047],[out*.039,-.223,.042],.002,.0017,5)
 }else{
  const cuffY=first?-.246:-.216;const ec=ellipse(p,trim,0,-.037,.041,.047,.051,.021);ec.rotation.x=.12;
  for(let i=0;i<3;i++){const f=cord(p,web,[-.044,cuffY+.08+i*.020,.013],[.048,cuffY+.094+i*.018,-.003],.010-i*.001,.0035,6);f.rotation.y+=.10}
  shell(p,[[cuffY-.022,.049,.043],[cuffY-.005,.050,.048],[cuffY+.018,.050,.049]],trim,12);
  const c=band(p,glovePad,out*.042,cuffY+.007,-.009,.011,.030,.058,.006);c.rotation.z=out*.12;band(p,steel,out*.050,cuffY+.007,-.011,.005,.012,.017,.002);
 }
 return bake(p);
}
function legTrim(upper,side){const p=group(null,'trouser detailing'),{rubber,thread}=fixed(),web=c0('rig'),trim=c0('trim'),st=c0('stitch');
 if(upper){const pch=band(p,web,side*.084,-.174,.012,.033,.146,.122,.016);pch.rotation.z=side*-.085;band(p,trim,side*.101,-.129,.012,.021,.028,.120,.008);
  cord(p,st,[side*.083,-.236,.047],[side*.067,-.305,.03],.0023,.0019,5)}
 else {const k=band(p,rubber,0,-.023,-.067,.095,.102,.016,.018);k.rotation.x=-.14;const k2=band(p,trim,0,-.020,-.077,.074,.076,.008,.014);k2.rotation.x=-.14;
  for(let j=0;j<2;j++)cord(p,thread,[-.027,-.020+j*.019,-.084],[.026,-.020+j*.019,-.084],.002,.002,5);
  shell(p,[[-.330,.060,.062],[-.314,.061,.064],[-.304,.063,.065]],trim,12);
 }return bake(p)
}
function bootArt(s){const p=group(null,'weathered lace-up boot'),{rubber,boot,thread}=fixed(),trim=c0('trim');
 // Toe is wider at the front; sole and heel are detailed from all preview angles.
 shell(p,[[-.099,.062,.115,s*.003,-.039],[-.089,.066,.123,s*.003,-.043],[-.076,.067,.123,s*.003,-.043],[-.068,.064,.117,s*.004,-.043]],rubber,16);
 shell(p,[[-.071,.063,.113,s*.003,-.043],[-.060,.064,.117,s*.002,-.044],[-.040,.062,.111,s*.002,-.042],[-.017,.059,.093,s*.002,-.030],[.029,.056,.067,0,-.008],[.081,.058,.060],[.091,.054,.056]],boot,16);
 for(let i=0;i<5;i++){const h=-.033+i*.017,z=-.111+i*.012;cord(p,trim,[-.032,h,z],[.030,h+.009,z+.004],.0032,.0027,6);cord(p,thread,[.028,h,z],[-.027,h+.009,z+.004],.0027,.0025,6)}
 for(let i=0;i<4;i++){cube(p,rubber,s*.059,-.089,-.125+i*.052,.012,.011,.020)}
 return bake(p)
}
function gloveArt(s){const p=group(null,s>0?'right sculpted glove':'left sculpted glove'),{glove,glovePad,rubber,thread}=fixed(),st=c0('stitch');
 // Geometry coordinates are relative to the wrist. The near side, opposite thumb,
 // four curled digits and smaller finger segments follow each different silhouette.
 if(s>0){
  const palm=ellipse(p,glove,.004,.027,-.025,.028,.053,.042);palm.rotation.x=.14;
  const cuff=ellipse(p,glovePad,.003,.004,.005,.030,.024,.034);cuff.rotation.x=.18;
  const back=ellipse(p,glovePad,.023,.040,-.031,.010,.030,.031);back.rotation.x=.23;
  for(let i=0;i<4;i++){
   const y=.061-i*.015,z= -.034+(i===0?-.008:i*.003),end= i===0 ? -.073 : -.056+i*.001;
   const a=[.011,y,z],b=[.006,y+.001,end],c=[-.023+(i===3?.005:0),y-.003,end-.005],d=[-.034+(i===3?.008:0),y-.008,end+.010];const rad=i===3?.0080:.0097;
   cord(p,glove,a,b,rad*1.04,rad,7);cord(p,glovePad,b,c,rad,rad*.86,7);cord(p,glove,c,d,rad*.85,rad*.67,7);ellipse(p,glove,d[0],d[1],d[2],rad*.64,rad*.63,rad*.64);
   ellipse(p,rubber,.015,y,end+.014,.008,.007,.010);
  }
  cord(p,glove,[.001,.057,-.015],[-.014,.060,-.007],.012,.011,7);cord(p,glovePad,[-.014,.060,-.007],[-.037,.053,-.023],.011,.009,7);
  cord(p,st,[.026,.018,-.010],[.027,.049,-.017],.0016,.0014,5);
 }else{
  const palm=ellipse(p,glove,.015,.013,-.024,.039,.025,.048);palm.rotation.z=-.20;
  const back=ellipse(p,glovePad,-.007,.005,-.032,.023,.022,.035);back.rotation.z=-.38;
  ellipse(p,glovePad,-.004,-.003,.009,.030,.023,.029);
  for(let i=0;i<4;i++){const z=-.052+i*.017,rad=i===3?.0078:.009;const a=[.019,.011,z],b=[.043,.014,z-.003],c=[.057,.029,z-.003],d=[.052,.049-i*.003,z];cord(p,glove,a,b,rad*1.14,rad,7);cord(p,glovePad,b,c,rad,rad*.89,7);cord(p,glove,c,d,rad*.86,rad*.68,7);ellipse(p,glove,d[0],d[1],d[2],rad*.7,rad*.68,rad*.7)}
  cord(p,glove,[-.001,.022,-.005],[.013,.043,-.021],.012,.010,7);cord(p,glovePad,[.013,.043,-.021],[.022,.048,-.041],.010,.0075,7);
  cord(p,st,[-.018,.006,-.007],[-.021,.010,-.041],.0017,.0015,5)
 }return bake(p);
}
function limbShape(arm,first,upper,lower){
 const total=upper+lower, key=[arm?'a':'l',first,upper,lower].join('/');return unit(key,()=>{
 const raw=arm?[[0,.040,.044],[.025,.077,.077],[.072,.083,.082],[upper*.54,.073,.072],[upper*.77,.062,.062],[upper-.015,.054,.056],[upper+.019,.053,.055],[upper+lower*.23,.062,.064],[upper+lower*.46,.060,.060],[upper+lower*.67,.054,.055],[upper+lower*.89,.046,.048],[total-.015,.047,.044],[total,.039,.038]]:
 [[0,.074,.081],[.042,.103,.112],[upper*.34,.110,.106],[upper*.58,.096,.095],[upper*.82,.075,.081],[upper-.018,.075,.080],[upper+.025,.067,.071],[upper+lower*.25,.078,.088],[upper+lower*.43,.080,.086],[upper+lower*.65,.066,.069],[upper+lower*.84,.059,.063],[total-.014,.055,.060],[total,.051,.052]];
 const g=loft(raw.slice().reverse().map(([h,x,z],i)=>[-h,x,z,0,arm?0:(h>upper?.013*Math.sin((h-upper)/lower*PI):-.004)]),arm?16:16);
 const pos=g.attributes.position,indices=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4),span=arm?.057:.077;
 for(let i=0;i<pos.count;i++){const t=smooth(sat((-pos.getY(i)-upper+span*.5)/span));indices[i*4]=0;indices[i*4+1]=1;weights[i*4]=1-t;weights[i*4+1]=t}
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));return g});
}
function limb(parent,arm,side,first=false){const key=arm?'arm':'leg',holder=group(parent,key+(side>0?' R':' L')),upper=arm?(first?.333:.295):.432,lower=arm?(first?.292:.258):.416;
 const skin=new T.SkinnedMesh(limbShape(arm,first,upper,lower),c0('cloth'));skin.name='continuous two-bone garment';skin.frustumCulled=false;skin.castShadow=skin.receiveShadow=true;
 const top=new T.Bone(),bend=new T.Bone();top.name=key+'_proximal';bend.name=key+'_distal';bend.position.y=-upper;top.add(bend);skin.add(top);
 skin.bind(new T.Skeleton([top,bend]));holder.add(skin);
 top.add(template(key+'Trim/'+side+'/u/'+first,()=>arm?trimArm(true,side,first):legTrim(true,side)));
 bend.add(template(key+'Trim/'+side+'/l/'+first,()=>arm?trimArm(false,side,first):legTrim(false,side)));
 const end=template((arm?'glove':'boot')+'/'+side,()=>arm?gloveArt(side):bootArt(side));parent.add(end);
 return {holder,bend,skin,upper,lower,end,side,a:V(),tip:V(),joint:V(),groundKnee:!arm,reachError:0};
}
const tmp={d:V(),pole:V(),e:V(),n:V(),p:V(),q:new T.Quaternion(),r:new T.Quaternion()};
function solve(l,a,goal,pole){const {upper:A,lower:B}=l,d=tmp.d.copy(goal).sub(a),raw=d.length(),len=clamp(raw,Math.abs(A-B)+.001,A+B-.001);d.multiplyScalar(1/(raw||1));
 const perp=tmp.pole.copy(pole).sub(a);perp.addScaledVector(d,-perp.dot(d));if(perp.lengthSq()<1e-8){perp.set(0,0,1);perp.addScaledVector(d,-perp.dot(d))}perp.normalize();
 const along=(A*A-B*B+len*len)/(2*len),off=Math.sqrt(Math.max(0,A*A-along*along));
 if(l.groundKnee&&off>.00001&&a.y+d.y*along+perp.y*off<.115){
  const u=tmp.n.set(0,1,0).addScaledVector(d,-d.y),uy=u.length();if(uy>.001){u.multiplyScalar(1/uy);const v=tmp.p.crossVectors(d,u),h=clamp((.115-a.y-d.y*along)/(off*uy),-1,1),sgn=perp.dot(v)<0?-1:1;perp.copy(u).multiplyScalar(h).addScaledVector(v,sgn*Math.sqrt(Math.max(0,1-h*h)))}
 }
 l.joint.copy(a).addScaledVector(d,along).addScaledVector(perp,off);l.tip.copy(a).addScaledVector(d,len);l.a.copy(a);
 l.holder.position.copy(a);l.holder.quaternion.setFromUnitVectors(DOWN,tmp.e.copy(l.joint).sub(a).normalize());
 tmp.q.setFromUnitVectors(DOWN,tmp.e.copy(l.tip).sub(l.joint).normalize());
 l.bend.quaternion.copy(l.holder.quaternion).invert().multiply(tmp.q);l.end.position.copy(l.tip);l.reachError=l.tip.distanceTo(goal);
}
/********* Distance art *********/
/*
 * Distance mesh: dress the same animated transforms rather than freezing distant
 * opponents. One skinned draw, with all colors baked in linear vertex space.
 * It carries no markers and uses normal environment lighting/fog/depth testing.
 */
function farGeometry(camo,type){const key='cast-far/'+camo+'/'+type;return unit(key,()=>{
 const pos=[],ns=[],cs=[],uv=[],si=[],sw=[],indices=[],pal=PAL[camo],base=pal.p,colors={fabric:base[0],rig:pal.rig,trim:pal.trim,plate:pal.plate,visor:'#41595b',glove:'#444740',mask:'#353b38',boot:'#383934',rubber:'#282c2e',black:'#30373d',metal:'#495055',wood:'#84583f',olive:'#63735a'};
 function piece(g,j,role,transform){const a=g.attributes.position,n=g.attributes.normal,v=V(),normal=V(),color=new T.Color(colors[role]||role),bi=pos.length/3,normalMat=transform?new T.Matrix3().getNormalMatrix(transform):null;
  for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i);normal.fromBufferAttribute(n,i);if(transform){v.applyMatrix4(transform);normal.applyMatrix3(normalMat).normalize()}
   pos.push(v.x,v.y,v.z);ns.push(normal.x,normal.y,normal.z);const fac=role==='fabric'?.81+.23*hash(Math.round(v.x*12),Math.round(v.y*14),j):1;
   cs.push(color.r*fac,color.g*fac,color.b*fac);uv.push(0,0);si.push(j,0,0,0);sw.push(1,0,0,0)}
  if(g.index){for(const i of g.index.array)indices.push(i+bi)}else for(let i=0;i<a.count;i++)indices.push(bi+i);g.dispose();
 }
 function sector(idx,role,rows,n=10){piece(loft(rows,n),idx,role)}
 function part(idx,role,x,y,z,sx,sy,sz){const g=new T.SphereGeometry(1,9,5);piece(g,idx,role,new T.Matrix4().compose(V(x,y,z),new T.Quaternion(),V(sx,sy,sz)))}
 function bx(idx,role,x,y,z,sx,sy,sz){const g=new T.BoxGeometry(sx,sy,sz);g.translate(x,y,z);piece(g,idx,role)}
 function side(idx,role,points,w){const pg=new T.Group();const h=profile(pg,null,points,w,.003);piece(h.geometry,idx,role)}
 sector(0,'fabric',[[-.068,.15,.1],[.05,.17,.11],[.31,.20,.12],[.437,.211,.116],[.500,.12,.08]]);
 sector(0,'rig',[[.06,.17,.117],[.18,.195,.144],[.36,.205,.148],[.436,.145,.116]]);
 bx(0,'rig',0,.268,.142,.222,.236,.103);bx(0,'plate',0,.292,-.143,.223,.139,.028);for(const x of [-.08,0,.08])bx(0,'trim',x,.154,-.148,.067,.095,.043);
 sector(1,'mask',[[-.03,.073,.073],[.057,.084,.085],[.14,.11,.105,0,-.013],[.216,.099,.10]]);
 sector(1,'plate',[[.171,.116,.111,0,.006],[.192,.128,.126,0,.008],[.242,.115,.115,0,.010],[.280,.08,.08,0,.009],[.304,.02,.02]]);
 part(1,'visor',0,.154,-.105,.101,.027,.026);if(camo==='ghillie'){part(0,'fabric',-.185,.369,.025,.071,.104,.116);part(0,'fabric',.185,.369,.025,.071,.104,.116);part(1,'rig',0,.228,.045,.134,.112,.116)}
 // External game silhouettes only; the rear and front massing differ at distance too.
 if(type==='knife'){side(2,'metal',[[-.166,-.028],[-.166,.021],[.02,.028],[.13,.048],[.39,.006],[.22,-.023],[.03,-.030]],.028);side(2,'black',[[-.17,-.036],[-.17,.03],[.025,.036],[.059,-.027]],.047);side(2,'#66757c',[[-.166,.005],[-.16,.025],[.012,.03],[.046,.008]],.053);side(2,'#45636a',[[-.166,-.031],[-.166,-.008],[.02,-.006],[.045,-.025]],.053)}
 else if(type==='grenade'){part(2,'metal',0,.02,0,.062,.079,.062);part(2,'#789b98',0,.096,0,.016,.006,.016)}
 else if(type==='sidearm'){side(2,'metal',[[-.061,.055],[-.046,.125],[.18,.124],[.222,.103],[.214,.062],[.03,.041]],.051);side(2,'rubber',[[-.045,.067],[.038,.052],[.012,-.072],[-.051,-.071]],.041)}
 else {const scope=type==='scope',end=scope?.642:.506;side(2,scope?'olive':'wood',[[scope?-.288:-.25,.011],[scope?-.277:-.243,.112],[-.204,.118],[-.07,.084],[.132,.123],[.30,.117],[.310,.074],[.070,.043],[-.039,.044],[-.172,.046]],.061);
  side(2,scope?'olive':'black',[[-.065,.047],[-.045,.132],[.125,.132],[.153,.070],[.022,.043],[-.020,-.062],[-.048,-.057]],.059);bx(2,'black',0,.103,-(.29+end)/2,.031,.034,end-.29);
  if(scope){const g=new T.CylinderGeometry(.036,.040,.32,9);g.rotateX(PI/2);g.translate(0,.191,-.078);piece(g,2,'black')}
  else side(2,'metal',[[.058,.061],[.11,.062],[.127,-.030],[.166,-.077],[.149,-.091],[.089,-.060]],.045);
 }
 for(let arm=0;arm<2;arm++)for(let j=0;j<2;j++){const isArm=arm===0,i=(isArm?3:9)+j*3,L1=isArm?.295:.432,L2=isArm?.258:.416;
  if(isArm){sector(i,'fabric',[[-L1,.054,.056],[-L1*.5,.073,.072],[-.04,.082,.080],[0,.055,.052]],10);sector(i+1,'fabric',[[-L2,.044,.042],[-L2*.50,.06,.060],[-.040,.055,.059],[0,.054,.056]],9);part(i+2,'glove',j?.002:.014,.024,-.027,.035,.043,.045)}
  else{sector(i,'fabric',[[-L1,.073,.075],[-L1*.56,.093,.092],[-.066,.109,.106],[0,.088,.088]],10);sector(i+1,'fabric',[[-L2,.053,.054],[-L2*.51,.073,.084],[-.065,.070,.075],[0,.073,.075]],10);part(i+2,'boot',0,-.030,-.04,.066,.070,.118)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));g.setIndex(indices);g.boundingSphere=new T.Sphere(V(0,.75,0),1.6);return g;
 })}
function addDistanceModel(r){const root=r.group,levels=new T.LOD();levels.name='distance art';levels.addLevel(r.actorRig,0);root.add(levels);
 let material=surface.get('far palette');if(!material){material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});material.name='low-distance dyed surfaces';surface.set('far palette',material)}
 const anchors=[r.body,r.head,r.kit];for(const k of [...r.arms,...r.legs])anchors.push(k.holder,k.bend,k.end);
 const proxy=new T.SkinnedMesh(farGeometry(r.camo,r.weapon),material);proxy.name='same rig · distance silhouette';proxy.castShadow=proxy.receiveShadow=true;proxy.frustumCulled=false;
 const bones=anchors.map(n=>{const b=new T.Bone();b.name='distance anchor';n.add(b);return b});proxy.bind(new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),new T.Matrix4());
 levels.addLevel(proxy,22,.12);proxy.visible=false;r.lod=levels;r.proxy=proxy;
}
export function setVisualQuality(obj,quality='medium'){const r=record.get(obj);if(!r?.lod)return;const d=typeof quality==='number'?clamp(quality,6,80):({potato:11,low:16,medium:22,high:30,ultra:38}[quality]??22);r.lod.levels[1].distance=d}

function flare(){const root=group(null,'cosmetic flash'),mk=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false});
 const gold=mk(0xffad59,.64),core=mk(0xfff0ce,.88);const star=new T.BufferGeometry(),pts=[];for(let i=0;i<5;i++){const a=i/5*TAU+.19,x=Math.cos(a),y=Math.sin(a),s=Math.cos(a+.37),t=Math.sin(a+.37),l=i%2?.054:.085;pts.push(x*.019,y*.019,.004,s*.019,t*.019,.004,x*.046,y*.046,-l)}
 star.setAttribute('position',new T.Float32BufferAttribute(pts,3));root.add(new T.Mesh(star,gold));const mid=new T.Mesh(unit('spark',()=>new T.OctahedronGeometry(1,0)),core);mid.position.z=-.020;mid.scale.set(.020,.020,.051);root.add(mid);root.visible=false;return root
}
function recolor(p,c){p.traverse(o=>{if(o.isMesh&&o.material && !Array.isArray(o.material)){const role=o.material.userData.wardrobe;if(role)o.material=cloth(c,role)}})}
function baseRig(group,type,camo){const origin=group,kit=groupFn(group,'kit pivot'),fx=flare();kit.add(fx);
 const r={group,origin,type,kit,fx,weapon:'',model:null,camo:normalizeCamo(camo),time:0,gait:0,walk:0,run:0,aim:0,low:0,flat:0,lean:0,dead:0,jump:0,kick:0,flash:0,count:null,throwCount:null,throwPrevious:0,throwClock:0,throwGesture:0,specialGesture:0,orbAim:0,orbWanted:false,orbTransition:0,inspectLevel:0,inspectClock:0,inspectPrevious:false,inspectCount:null,idleClock:0,lastInspect:0,selected:'rifle',ready:false,pending:null,swap:0,reloadPrev:0,reloadTotal:1,reload:0,pitch:0,yawRate:0,pitchRate:0,next:0,swayX:0,swayY:0,lastYaw:null,lastPitch:null,distance:0,wall:0};
 record.set(group,r);group.userData.visualType=type;return r;
}
const groupFn=group;
export function createActor({camo='woodland',weapon='rifle'}={}){
 const root=group(null,'SHADOW DUEL / operative');const rig=group(root,'animated frame');const r=baseRig(rig,'actor',camo);record.set(root,r);r.group=root;r.actorRig=rig;root.userData.visualType='actor';rig.userData.visualType='actorFrame';
 r.body=group(rig,'torso pivot');r.body.add(template('torso',torsoArt));r.head=group(r.body,'head pivot');r.head.position.set(0,.504,-.002);r.head.add(template('head',headArt));
 r.fringe=template('fringe',()=>fringeArt(false));r.headFringe=template('fringeHead',()=>fringeArt(true));r.body.add(r.fringe);r.head.add(r.headFringe);
 r.arms=[limb(rig,true,-1),limb(rig,true,1)];r.legs=[limb(rig,false,-1),limb(rig,false,1)];
 setWeapon(root,weapon);setCamo(root,camo);addDistanceModel(r);updateActor(root,{},0);return root;
}
export function createViewModel(camera,{camo='woodland',weapon='rifle'}={}){
 const root=group(null,'SHADOW DUEL / first-person');const r=baseRig(root,'view',camo);r.arms=[limb(root,true,-1,true),limb(root,true,1,true)];camera?.add(root);
 setWeapon(root,weapon);setCamo(root,camo);root.traverse(o=>{if(o.isMesh)o.castShadow=false});updateViewModel(root,{},0);return root;
}
export function setCamo(obj,c='woodland'){const r=record.get(obj);if(!r)return obj;c=normalizeCamo(c);r.camo=c;obj.userData.camo=c;recolor(r.group,c);if(r.proxy)r.proxy.geometry=farGeometry(c,r.weapon);if(r.fringe){r.fringe.visible=c==='ghillie';r.headFringe.visible=r.fringe.visible}return obj}
export function setWeapon(obj,type='rifle',displayOnly=false){const r=record.get(obj);if(!r)return obj;type=normalizeWeapon(type);if(!displayOnly)r.selected=type;if(type===r.weapon)return obj;
 if(r.model)r.kit.remove(r.model);r.model=createWeaponModel(type);r.weapon=type;r.kit.add(r.model);r.fx.position.fromArray(GRIPS[type].tip);r.group.userData.weapon=type;if(r.proxy)r.proxy.geometry=farGeometry(r.camo,type);
 if(r.type==='view')r.model.traverse(o=>{if(o.isMesh)o.castShadow=false});return obj;
}
function common(r,s,dt){dt=Number.isFinite(dt)?clamp(dt,0,.1):1/60;const instant=!r.ready,f=(a,b,k)=>instant?b:damp(a,b,k,dt);
 if(s.quality!==undefined&&s.quality!==r.quality){setVisualQuality(r.group,s.quality);r.quality=s.quality}
 if(s.camo!=null&&normalizeCamo(s.camo)!==r.camo)setCamo(r.group,s.camo);
 const w=s.weapon??s.slot;if(w!=null)r.selected=normalizeWeapon(w);
 const tc=Number(s.throwCount),tl=Math.max(0,Number(s.throwLeft)||0);
 if((Number.isFinite(tc)&&r.throwCount!==null&&tc>r.throwCount)||(tl>0&&r.throwPrevious<=0)){
  r.throwClock=.58;r.pending=null;r.swap=0;r.aim=0;
 }
 if(Number.isFinite(tc))r.throwCount=tc;r.throwPrevious=tl;
 r.throwClock=Math.max(0,r.throwClock-dt);
 r.throwGesture=r.throwClock>0?Math.sin(PI*(1-r.throwClock/.58)):0;
 const aimOrb=!!(s.grenadeAim??s.orbAim??s.grenadeReady??false)&&s.alive!==false;
 r.orbAim=f(r.orbAim,+aimOrb,12);
 const wantsOrb=(aimOrb||r.throwClock>.16||r.selected==='grenade')&&s.alive!==false;
 if(wantsOrb!==r.orbWanted){r.orbWanted=wantsOrb;r.orbTransition=.24;r.pending=null;r.swap=0}
 r.orbTransition=Math.max(0,r.orbTransition-dt);
 // The item change happens under a short lowered-camera art transition,
 // with the selection retained independently from the displayed prop.
 if((r.throwClock>.16||instant||r.orbTransition<=.12)&&wantsOrb){if(r.weapon!=='grenade')setWeapon(r.group,'grenade',true)}
 else if(!wantsOrb&&r.orbTransition<=.12){const wanted=r.selected;
  if((instant||r.weapon==='grenade')&&wanted!==r.weapon){setWeapon(r.group,wanted);r.pending=null;r.swap=0}
  else if(wanted!==r.weapon&&wanted!==r.pending){r.pending=wanted;r.swap=.28}
  if(r.pending&&wanted===r.weapon&&r.swap>.14){r.pending=null;r.swap=0}
  r.swap=Math.max(0,r.swap-dt);if(r.pending&&r.swap<=.14){setWeapon(r.group,r.pending);r.pending=null}}

 r.drop=Math.max(r.swap?Math.sin(PI*(1-r.swap/.28)):0,r.orbTransition?Math.sin(PI*(1-r.orbTransition/.24))*.62:0);r.time+=dt;
 let speed=Number.isFinite(s.speed)?s.speed:Math.hypot(s.vx||0,s.vz||0);if(s.moving&&speed<.1)speed=2.3;const intensity=clamp(speed/2.5,0,1.3);
 r.walk=f(r.walk,intensity,9);r.run=f(r.run,+!!(s.run||s.sprint),8);const stance=s.stance??(s.prone?'prone':s.crouch?'crouch':'stand');
 r.low=f(r.low,+(stance==='crouch'),10);r.flat=f(r.flat,+(stance==='prone'),8);r.dead=f(r.dead,+(s.alive===false||s.dead===true),5);r.jump=f(r.jump,+(s.grounded===false),8);
 r.aim=f(r.aim,+(r.weapon!=='knife'&&r.weapon!=='grenade'&&!(r.throwClock>0)&&!aimOrb&&!!(s.aim??s.aiming)),13);r.lean=f(r.lean,clamp(s.lean||0,-1,1),10);
 r.pitch=f(r.pitch,clamp(Number(s.pitch)||0,-1.13,1.13),15);
 const inspect=!!s.inspect,ic=Number(s.inspectCount),inspectEdge=(inspect&&!r.inspectPrevious)||(Number.isFinite(ic)&&r.inspectCount!==null&&ic>r.inspectCount);
 r.inspectPrevious=inspect;if(Number.isFinite(ic))r.inspectCount=ic;
 if(r.weapon==='knife'&&r.walk<.08&&r.specialGesture<=0&&r.throwClock<=0){r.idleClock+=dt;if(inspectEdge||r.idleClock>9.2){r.inspectClock=.94;r.idleClock=0}}
 else {r.idleClock=0;r.inspectClock=0}
 r.inspectClock=Math.max(0,r.inspectClock-dt);r.inspectLevel=r.inspectClock?Math.pow(Math.sin(PI*r.inspectClock/.94),2):0;
 r.gait+=dt*(r.walk>.016?(4.8+Math.min(5,speed)*1.05)*Math.min(1,r.walk*2.7):0);
 const left=Number(s.reloadLeft) || 0;if(left>0&&(r.reloadPrev<=0||left-r.reloadPrev>.2))r.reloadTotal=Math.max(.15,left);r.reloadPrev=left;
 const prog=left>0?sat(1-left/r.reloadTotal):0,rw=left>0?Math.pow(Math.max(0,Math.sin(PI*prog)),.75):(s.reload||s.reloading)?1:0;
 r.reload=f(r.reload,(r.weapon==='knife'||r.weapon==='grenade')?0:rw,22);const count=s.shotCount;
 if(typeof count==='number'&&r.count!==null&&count>r.count){
  if(r.selected==='knife'){r.specialGesture=.32;r.kick=0;r.flash=0}
  else if(r.weapon!=='grenade'){r.kick=1;r.flash=.064;r.fx.rotation.z=(r.count*.97)%TAU}
 }
 if(count!=null)r.count=count;r.specialGesture=Math.max(0,r.specialGesture-dt);
 if(r.weapon==='knife'||r.weapon==='grenade'){r.kick=0;r.flash=0}else if(s.recoil>r.kick)r.kick=clamp(s.recoil,0,1);
 r.kick=damp(r.kick,0,12,dt);r.flash=Math.max(0,r.flash-dt);r.fx.visible=r.flash>0&&r.dead<.1;
 r.wall=f(r.wall,sat(Number(s.wallProximity??s.obstruction)||0),14);r.ready=true;return dt;
}
const A=V(),B=V(),C=V(),D=V(),E=V(),F=V(),J=V();
function handGoal(r,side,target){
 const w=r.weapon;
 if(side<0&&(w==='knife'||w==='grenade')){
  if(r.type==='actor')return worldBody(r,target,-.245,.19,-.15);
  return target.set(-.194,-.225-.021*r.run,-.335);
 }
 target.fromArray(side>0?(w==='knife'?[.036,-.048,.107]:w==='grenade'?[.040,-.051,.066]:RIGHT):GRIPS[w].left);
 if(side<0&&r.reload>0){const t=r.reload;target.x=mix(target.x,-.132,t);target.y=mix(target.y,-.039,t);target.z=mix(target.z,-.047,t)}
 return target.applyQuaternion(r.kit.quaternion).add(r.kit.position);
}
const XAX=V(1,0,0),ZAX=V(0,0,1),palAxisL=V(.021,.020,-.040).normalize(),palAxisR=V(.004,.044,-.040).normalize();
function handBase(r,out,s){
 out.copy(r.kit.quaternion);
 if(s<0&&r.weapon==='sidearm'){tmp.r.setFromAxisAngle(XAX,.96);out.multiply(tmp.r)}
 if(s<0&&r.reload>.03){tmp.r.setFromAxisAngle(ZAX,-.43*r.reload);out.multiply(tmp.r)}
 return out;
}
const palmPreferred=V(),dirPreferred=V(),elbowWanted=V(),elbowCurrent=V(),planeCross=V(),poleAdjusted=V(),quatHand=new T.Quaternion();
function solveArm(r,limb,a,b,pole){
 solve(limb,a,b,pole);
 // Continuous fictional character pose correction. The elbow keeps its side
 // preference but eases toward the wrist orientation when a pose gets crowded.
 const s=limb.side;if(s<0&&(r.weapon==='knife'||r.weapon==='grenade'))return;const base=handBase(r,quatHand,s);
 palmPreferred.copy(s<0?palAxisL:palAxisR).applyQuaternion(base);
 dirPreferred.copy(limb.tip).sub(limb.joint).normalize();
 const bend=Math.acos(clamp(palmPreferred.dot(dirPreferred),-1,1));
 if(bend<1.02)return;
 dirPreferred.copy(limb.tip).sub(limb.a).normalize();
 elbowWanted.copy(limb.tip).addScaledVector(palmPreferred,-limb.lower).sub(limb.a);
 elbowWanted.addScaledVector(dirPreferred,-elbowWanted.dot(dirPreferred));elbowCurrent.copy(limb.joint).sub(limb.a);elbowCurrent.addScaledVector(dirPreferred,-elbowCurrent.dot(dirPreferred));
 if(elbowWanted.lengthSq()<1e-6||elbowCurrent.lengthSq()<1e-6)return;
 elbowWanted.normalize();elbowCurrent.normalize();
 const phi=Math.atan2(dirPreferred.dot(planeCross.crossVectors(elbowCurrent,elbowWanted)),clamp(elbowWanted.dot(elbowCurrent),-1,1));
 const influence=smooth(sat((bend-1.02)/1.19)),twist=clamp(phi,-1.55,1.55)*influence;
 poleAdjusted.copy(limb.a).addScaledVector(elbowCurrent.applyAxisAngle(dirPreferred,twist),.45);
 solve(limb,a,b,poleAdjusted);
}
function handAngle(r,limb,s){
 if(s<0&&(r.weapon==='knife'||r.weapon==='grenade')){
  limb.end.quaternion.setFromUnitVectors(palAxisL,tmp.p.copy(limb.tip).sub(limb.joint).normalize());
  limb.wristAngle=0;return;
 }
 handBase(r,limb.end.quaternion,s);
 // Cosmetic glove silhouette: wrists follow their sleeves, not hinge away from
 // them. Hand contact positions are preserved throughout the motion arc.
 const palm=tmp.n.copy(s<0?palAxisL:palAxisR).applyQuaternion(limb.end.quaternion);
 const fore=tmp.p.copy(limb.tip).sub(limb.joint).normalize(),angle=Math.acos(clamp(palm.dot(fore),-1,1)),excess=Math.max(0,angle-.84);
 if(excess>.001){tmp.r.setFromUnitVectors(palm,fore);tmp.q.identity().slerp(tmp.r,clamp(excess/Math.max(.001,angle),0,.41));limb.end.quaternion.premultiply(tmp.q)}
 limb.wristAngle=Math.max(0,angle-Math.min(excess,angle*.41));
}
function worldBody(r,vec,x,y,z){return vec.set(x,y,z).applyQuaternion(r.body.quaternion).add(r.body.position)}
// Fit the rigid prop to both fixed-length limbs, not vice versa. This prevents
// even extreme pitch / switching transitions from separating or stretching a wrist.
function cameraShoulder(r,sign,vec){return vec.set(sign*(sign<0?.186:.226)*r.viewWidth,-.228-.022*(1-r.aim)+r.viewRise, (sign<0?-.090:.003)+r.viewDepth)}
function fitKit(r,first){for(let k=0;k<3;k++)for(const arm of r.arms){const sign=arm.side;if(sign<0&&(r.weapon==='knife'||r.weapon==='grenade'))continue;
 if(first)cameraShoulder(r,sign,D);else worldBody(r,D,sign*.204,.438,-.015);
 handGoal(r,sign,E);J.copy(E).sub(D);const len=J.length(),max=arm.upper+arm.lower-.008,min=Math.abs(arm.upper-arm.lower)+.085;if(len>max)r.kit.position.addScaledVector(J,(max-len)/len);else if(len<min&&len>1e-6)r.kit.position.addScaledVector(J,(min-len)/len);
}}
export function updateActor(obj,s={},dt=1/60){const r=record.get(obj);if(!r||r.type!=='actor')return obj;dt=common(r,s,dt);
 if(s.position){const p=s.position;if(Array.isArray(p))obj.position.fromArray(p);else obj.position.set(p.x??obj.position.x,p.y??obj.position.y,p.z??obj.position.z)}
 if(Number.isFinite(s.x))obj.position.x=s.x;if(Number.isFinite(s.y))obj.position.y=s.y;if(Number.isFinite(s.z))obj.position.z=s.z;if(Number.isFinite(s.yaw))obj.rotation.y=s.yaw;
 const flat=r.flat,low=r.low,run=r.run*r.walk,aim=r.aim,step=r.gait,t=r.time,idle=Math.sin(t*1.72),death=r.dead,speed=r.walk*(1-death),breathe=idle*.006*(1-flat),bob=.019*Math.sin(step*2)*speed*(1-flat);
 let hip=.907-low*.425-flat*.700+bob-r.jump*.033-death*.075*(1-flat);
 r.actorRig.position.set(death*.12,death*death*.280,death*.10);r.actorRig.rotation.order='ZXY';r.actorRig.rotation.set(-death*.13,0,-death*1.53,'ZXY');
 r.body.position.set(Math.sin(step)*.014*speed+r.lean*.089,hip+breathe,low*.026+flat*.07);
 r.body.rotation.set(-.064-.094*run-low*.34-flat*1.186+r.kick*.024,Math.sin(step)*.049*speed*(1-aim*.7),r.lean*-.19+Math.sin(step)*.020*speed,'ZXY');
 r.head.rotation.set(r.pitch*.55+flat*.80+.034+.025*Math.sin(t*.83),Math.sin(t*.41)*.034*(1-aim)+Math.sin(step)*-.032*speed,r.lean*.024,'YXZ');r.fringe.rotation.z=Math.sin(step)*speed*.012;r.headFringe.rotation.z=Math.sin(t*2.1)*.008;
 // World-oriented display prop and shoulders are solved in the same actor-local space.
 r.kit.position.set(.103-aim*.046+r.lean*.065+Math.sin(step)*.007*speed,hip+.295+.107*aim-.018*run-r.flat*(.212+.078*aim)+breathe+.004*Math.sin(step*2)*speed, -.261+low*.027-flat*.334+.043*run+.055*r.reload+.022*r.kick);
 r.kit.position.y+=r.pitch*.153*(1-flat*.66)-r.drop*.082;r.kit.rotation.set(r.pitch*.79*(1-flat*.60)+.035+aim*.014-.12*run+r.kick*.096-.22*r.drop,.066-.12*run+.11*r.reload,-.034-r.reload*.26+r.lean*-.106,'YXZ');
 if(r.weapon==='knife'||r.weapon==='grenade'){
  const gesture=r.weapon==='knife'&&r.specialGesture?Math.sin(PI*r.specialGesture/.32):r.throwGesture;
  r.kit.position.x+=.035+gesture*.065-(r.weapon==='grenade'?.038*r.orbAim:0);r.kit.position.y+=.045+gesture*.070+(r.weapon==='grenade'?.064*r.orbAim:0);r.kit.position.z+=.071+gesture*.032;
  r.kit.rotateZ((r.weapon==='knife'?-.34:.15)+(r.weapon==='knife'?-1.07:.47)*gesture);
  r.kit.rotateX(.12+gesture*.23);
 }
 fitKit(r,false);for(const arm of r.arms){const sign=arm.side;worldBody(r,A,sign*.204,.438,-.015);handGoal(r,sign,B);C.set(r.body.position.x+sign*(.35+.10*flat),hip+.069+flat*.095,.068-flat*.245);
  solveArm(r,arm,A,B,C);handAngle(r,arm,sign)}
 let fwd=0,strafe=0;const len=Math.hypot(s.vx||0,s.vz||0);if(len>.05){const y=obj.rotation.y,c=Math.cos(y),sn=Math.sin(y);fwd=-((s.vx||0)*sn+(s.vz||0)*c)/len;strafe=((s.vx||0)*c-(s.vz||0)*sn)/len}else fwd=1;
 for(const leg of r.legs){const sign=leg.side,ph=step+(sign>0?0:PI),wave=Math.sin(ph),lift=Math.max(0,Math.cos(ph))*speed*(1-flat),travel=(.216+.04*r.run)*Math.min(1,speed)*(1-low*.45)*(1-flat*.66);
  A.set(sign*.095+r.body.position.x*.32,hip-.01,r.body.position.z+.002);
  B.set(sign*(.114+.049*low+.063*flat)+strafe*wave*travel, .102+lift*.092+r.jump*(sign>0?.098:.148)+flat*.071,
    sign*.042-fwd*wave*travel+low*.056+flat*.750+r.jump*sign*.048);
  C.set(sign*(.105+low*.075+flat*.455),hip-.25+flat*.220,-.32+flat*.72);
  solve(leg,A,B,C);leg.end.rotation.set(.04+smooth(Math.min(1,lift))*.18-flat*.95,-sign*(.10+.26*flat),sign*.022,'YXZ');
 }
 return obj;
}
export function updateViewModel(obj,s={},dt=1/60){const r=record.get(obj);if(!r||r.type!=='view')return obj;dt=common(r,s,dt);const aim=r.aim,t=r.time,g=r.gait,walk=r.walk,run=r.run*walk,sidearm=r.weapon==='sidearm',special=r.weapon==='knife'||r.weapon==='grenade';
 const mot=Number.isFinite(s.cameraMotion)?clamp(s.cameraMotion,0,1):1;
 if(s.yaw!==undefined&&r.lastYaw!==null){const dy=Math.atan2(Math.sin(s.yaw-r.lastYaw),Math.cos(s.yaw-r.lastYaw));r.yawRate=damp(r.yawRate,clamp(dy/Math.max(.006,dt),-3,3),13,dt)}
 if(s.pitch!==undefined&&r.lastPitch!==null){r.pitchRate=damp(r.pitchRate,clamp((s.pitch-r.lastPitch)/Math.max(.006,dt),-2,2),13,dt)}
 if(Number.isFinite(s.yaw))r.lastYaw=s.yaw;if(Number.isFinite(s.pitch))r.lastPitch=s.pitch;
 const cam=obj.parent,fov=cam?.isPerspectiveCamera?clamp(cam.fov,52,102):76,aspect=cam?.isPerspectiveCamera?clamp(cam.aspect,.75,2.4):16/9;
 const narrowF=clamp((76-fov)/26,0,1),narrowA=clamp((1.55-aspect)/.85,0,1);
 r.viewWidth=1-narrowA*.35;r.viewRise=narrowF*.033;r.viewDepth=-.034*narrowF;
 const bobx=Math.sin(g)*walk*.016*mot,boby=Math.cos(g*2)*walk*.0105*mot,idleX=Math.cos(t*1.61)*.0028*mot,idleY=Math.sin(t*1.72)*.0034*mot;
 const adsY=r.weapon==='scope'?-.194:sidearm?-.139:-.159;
 r.kit.position.set(mix((sidearm?.140:.145)*(1-.46*narrowA),.002,aim)+(idleX+bobx)*(1-.9*aim)-r.yawRate*.005*mot-r.reload*.032+r.lean*.013,
  mix((sidearm?-.180:-.188)+narrowF*.033,adsY,aim)+(idleY+ boby)*(1-.9*aim)-r.drop*.155-run*.047-r.wall*.063+r.reload*.021-r.jump*.012+r.kick*.009,
  mix((sidearm?-.445:-.425)-narrowF*.040,sidearm?-.36:-.305,aim)+r.kick*(sidearm?.036:.041)+r.reload*.028+r.wall*.115+run*.036);
 r.kit.rotation.set(mix(.014,0,aim)+r.kick*(sidearm?.156:.098)-.220*r.drop+run*.058-r.pitchRate*.010*mot-r.wall*.31,-.005+.097*(1-aim)+r.reload*.25+run*.22+r.yawRate*.018*mot,-.025*(1-aim)+r.reload*.60-run*.235+r.wall*.115-r.lean*.047,'YXZ');
 if(special){
  const gesture=r.weapon==='knife'&&r.specialGesture?Math.sin(PI*r.specialGesture/.32):r.throwGesture;
  const knife=r.weapon==='knife',inspect=knife?r.inspectLevel:0,ready=knife?0:r.orbAim;
  r.kit.position.x+=(knife?.017:.035)+(knife?-.095:-.04)*gesture-.060*inspect-.061*ready;
  r.kit.position.y+=(knife?.050:.046)+gesture*.035+.016*inspect+.029*ready;r.kit.position.z+=(knife?-.030:-.010)+gesture*.016-.018*ready;
  // Circular palette flourish using a rigid decorative prop.
  r.kit.rotateZ((knife?-.46:.14)+(knife?-.62:.49)*gesture+.23*inspect-.17*ready);
  if(knife)r.kit.rotateY(.69-.15*gesture+.36*inspect);
  else r.kit.rotateY(-.17*ready);
  r.kit.rotateX(.06+gesture*.26-.18*inspect+.04*ready);
 }
 fitKit(r,true);for(const arm of r.arms){const sign=arm.side;
  cameraShoulder(r,sign,A);
  handGoal(r,sign,B);
  C.set(sign*(sign<0?.334:.356),-.528-.026*run,sign<0?-.102:.008);
  solveArm(r,arm,A,B,C);handAngle(r,arm,sign);
 }
 obj.visible=r.dead<.35&&!(r.weapon==='scope'&&aim>.74);
 return obj;
}
/** Read-only art QA information; useful for detecting stretched or detached wrists in animations. */
export function visualDiagnostics(obj){const r=record.get(obj);if(!r)return null;return {type:r.type,weapon:r.weapon,selectedWeapon:r.selected,camo:r.camo,aim:r.aim,specialGesture:r.specialGesture,throwGesture:r.throwGesture,orbAim:r.orbAim,inspectLevel:r.inspectLevel,armReachError:r.arms.map(a=>a.reachError),wristRadians:r.arms.map(a=>a.wristAngle||0),legReachError:r.legs?.map(a=>a.reachError)||[],pose:{crouch:r.low,prone:r.flat,dead:r.dead},flash:r.fx.visible}}
export function mountScopeOverlay(container){if(!container?.ownerDocument) return {update(){},dispose(){}};
 const doc=container.ownerDocument,el=doc.createElement('div');el.setAttribute('aria-hidden','true');el.dataset.shadowDuelScope='';el.style.cssText='display:none;pointer-events:none;position:absolute;inset:0;overflow:hidden;place-items:center;z-index:5;';const glass=doc.createElement('div');glass.style.cssText='position:relative;width:min(78vw,78vh);height:min(78vw,78vh);border-radius:50%;border:5px solid #141b1d;box-sizing:border-box;box-shadow:0 0 0 100vmax #101518,inset 0 0 3px 4px #000b,inset 0 0 35px 2px #121e2388;';el.appendChild(glass);
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 200 200');svg.style.cssText='display:block;width:100%;height:100%;';const line=(x1,y1,x2,y2,w)=>{const a=doc.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1,y1,x2,y2,'stroke-width':w,stroke:'#222a2c'}))a.setAttribute(k,String(v));svg.append(a)};
 line(2,100,98.7,100,.42);line(101.3,100,198,100,.42);line(100,2,100,98.7,.42);line(100,101.3,100,198,.42);line(2,100,58,100,1.02);line(142,100,198,100,1.02);line(100,141,100,198,1.02);
 const dot=doc.createElementNS(ns,'circle');dot.setAttribute('cx','100');dot.setAttribute('cy','100');dot.setAttribute('r','.65');dot.setAttribute('fill','#b89062');svg.append(dot);glass.append(svg);container.appendChild(el);
 return {el,update(aiming,weapon){const a=typeof aiming==='number'?aiming>.74:!!aiming;el.style.display=a&&normalizeWeapon(weapon)==='scope'?'grid':'none'},dispose(){el.remove()}};
}
export function disposeVisual(obj){const r=record.get(obj);obj?.removeFromParent();if(!r)return;
 for(const l of [...(r.arms||[]),...(r.legs||[])])l.skin.skeleton?.dispose();r.proxy?.skeleton?.dispose();
 r.fx.traverse(o=>{if(o.isMesh){o.material.dispose();if(![...primitives.values()].includes(o.geometry))o.geometry.dispose()}});
 obj.clear();record.delete(r.group);if(r.actorRig)record.delete(r.actorRig);
}
// Optional final application teardown. Shared art stays cached across menu/loadout swaps.
export function disposeVisualAssets(){const geos=new Set(primitives.values());for(const g of cache.values())g.traverse(o=>{if(o.isMesh)geos.add(o.geometry)});for(const g of geos)g.dispose();for(const m of wardrobe.values()){m.map?.dispose();m.dispose()}for(const m of surface.values())m.dispose();for(const t of microMaps.values())t.dispose();microMaps.clear();for(const set of ornamentMaps.values())for(const t of Object.values(set))t.dispose();ornamentMaps.clear();cache.clear();primitives.clear();wardrobe.clear();surface.clear()}
export const dispose=disposeVisual;
