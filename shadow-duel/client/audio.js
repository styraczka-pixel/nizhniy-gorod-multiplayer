/* RELAY sound engine. All audible material is original game Foley: no recording,
   music, voice, third-party samples or real-device operation is involved. */
import { CUES, SLICES, ATLAS_FRAMES, SAMPLE_RATE, renderCue, seeded } from '../assets/sounds/foley.js';
import { SOLIDS, SURFACES, DOORS, indoorAt, materialAt } from '../shared/world-layout.js';
// Resolve the same authored visible material IDs as the game. This is purely audio coloration.
const worldMaterials=new Map([...SOLIDS,...SURFACES,...DOORS.map(d=>({...d,mat:'metal'}))].map(s=>[s.id,s.mat]));

export const AUDIO_DEFAULTS = Object.freeze({master:.78,weapon:.84,footstep:.88,environment:.54,character:.75,interface:.67,muted:false});
export const AUDIO_STORAGE_KEY='shadowduel.audio.v1';
const GROUPS=['weapon','footstep','environment','character','interface'];
const clip=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const num=x=>typeof x==='number'&&Number.isFinite(x);
const val=(x,d)=>num(x)?x:d;
const vec=(v,d=null)=>{if(!v)return d;const t=Array.isArray(v)||ArrayBuffer.isView(v)?[v[0],v[1],v[2]]:[v.x,v.y,v.z];return t.every(num)?t:d;};
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const unit=(a,d)=>{const l=Math.hypot(...a);return l>.00001?a.map(x=>x/l):d;};
const detach=n=>{try{n?.disconnect();}catch{}};
const param=(p,v,t=0,ramp=0)=>{if(!p)return;if(ramp&&p.setTargetAtTime){
  // Replacing a long-running automation target avoids indefinitely growing event lists.
  if(p.cancelAndHoldAtTime){try{p.cancelAndHoldAtTime(t);}catch{p.cancelScheduledValues?.(t);}}else p.cancelScheduledValues?.(t);
  p.setTargetAtTime(v,t,ramp);
}else if(p.setValueAtTime)p.setValueAtTime(v,t);else p.value=v;};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const zoneMix = room=>{room=clip(val(room,0));const a=room*Math.PI/2;return [Math.cos(a),Math.sin(a)];};
const smooth=u=>{u=clip(u);return u*u*(3-2*u);};
const clean=s=>String(s??'').toLowerCase().trim().replace(/[\s_-]+/g,'');
function modeVolume(raw,prev){if(raw==null||raw==='')return prev;const n=Number(raw);return Number.isFinite(n)?clip(n>1?n/100:n):prev;}
export function normalizeSettings(next={},prev=AUDIO_DEFAULTS){
  if(!next||typeof next!=='object')next={};const vol=next.volume||next.audio?.volume||next.audio||{};
  const out={...prev};
  for(const k of ['master',...GROUPS]){const alias=k==='interface'?'ui':k==='footstep'?'steps':k==='weapon'?'weapons':k==='environment'?'ambient':k;out[k]=modeVolume(next[k]??next[alias]??next[k+'Volume']??vol[k]??vol[alias],out[k]);}
  const muted=next.muted??next.mute??next.audio?.muted??vol.muted;if(typeof muted==='boolean')out.muted=muted;
  return out;
}
export function surfaceKey(raw){const s=clean(worldMaterials.get(raw)??raw);if(/steel|metal|grate|grating|iron|rail|sheet|alumin|paint|tread|rust/.test(s))return 'metal';if(/glass|shard/.test(s))return 'glass';if(/wood|timber|plank|crate|board|bark/.test(s))return 'wood';if(/shallowwater|water|puddle|liquid/.test(s))return 'water';if(/mud|swamp|wetdirt/.test(s))return 'mud';if(/grass|leaves|foliage|moss/.test(s))return 'grass';if(/soil|dirt|earth|gravel|sand|ground/.test(s))return 'soil';return 'concrete';}
export function weaponCue(raw){const s=clean(raw);if(s==='4'||/knife|butterfly|flip/.test(s))return 'flip';if(s==='2'||/awm|awp|scope|heavy|long|sniper|ram/.test(s))return 'ram';if(s==='3'||/glock|sidearm|pistol|slate|compact/.test(s))return 'slate';return 'arc';}
const tx={shot:'fire',shoot:'fire',gunshot:'fire',equip:'switch',swap:'switch',dryfire:'empty',eject:'casing',shell:'casing',whizz:'passby',whiz:'passby',ricochet:'impact',step:'footstep',jumped:'jump',landing:'land',damage:'hurt',eliminate:'hit',confirm:'select',click:'select',hover:'ui',navigation:'ui',cancel:'back',roundstart:'round',roundend:'round',matchstart:'start',matchend:'round',roundwin:'win',victory:'win',defeat:'lose',roundloss:'lose',metalcreak:'creak',leaves:'rustle',fabricmovement:'fabric',equipment:'gear',glassbreak:'glass',breathing:'breath',manipulate:'mechanical',mag:'magazine',prone:'crawl',crouch:'fabric',reloadstart:'reload',knifeswing:'flip',knifeinspect:'ornament',knifeequip:'twirl',grenadethrow:'release',grenadebounce:'pebble',grenadeburst:'veil',grenadeaim:'focus',grenadeselect:'focus',grenadecancel:'dismiss'};
const defs={
  fire:['weapon',.82,5],reload:['weapon',.46,3],switch:['weapon',.36,2],empty:['weapon',.38,2],magazine:['weapon',.43,2],mechanical:['weapon',.36,2],casing:['weapon',.20,1],passby:['weapon',.46,4],impact:['weapon',.46,3],
  flip:['weapon',.28,3],twirl:['weapon',.20,2],ornament:['weapon',.19,2],release:['weapon',.22,2],pebble:['weapon',.24,2],veil:['weapon',.64,4],
  footstep:['footstep',.46,3],crawl:['footstep',.31,2],jump:['character',.39,3],land:['footstep',.53,4],gear:['character',.22,1],fabric:['character',.28,1],breath:['character',.22,2],hurt:['character',.54,5],hit:['interface',.40,5],
  glass:['environment',.48,3],rustle:['environment',.32,1],creak:['environment',.37,1],bird:['environment',.39,1],debris:['environment',.33,1],drip:['environment',.40,1],door:['environment',.48,3],
  focus:['interface',.26,3],dismiss:['interface',.22,3],
  ui:['interface',.32,2],select:['interface',.43,3],back:['interface',.36,3],error:['interface',.42,3],countdown:['interface',.48,4],start:['interface',.53,4],round:['interface',.44,4],win:['interface',.52,4],lose:['interface',.45,4]
};
// Map existing presentation events to sound only. This never changes the game state.
export function gameAudioCue(event,state,localId){
  const e=event||{},p=state?.players?.[e.player],local=e.player===localId;
  const foot=['step','jump','land'].includes(e.type),where=vec(e.from??e.at)??(p?vec({x:p.x,y:p.y+(foot?.12:p.eyeHeight||1),z:p.z}):null);
  const position=where&&foot?[where[0],where[1]+.09,where[2]]:where;
  const o=local||!position?{}:{position},weapon=e.weapon??p?.weapon??e.slot;
  if(e.player!=null&&!local&&!position&&['shot','reload','equip','step','jump','land','door','grenadeThrow','grenadeBounce','grenadeBurst','knifeInspect'].includes(e.type))return null;
  const surface=e.surface||(p?materialAt(p.x,p.z,p.y):'concrete');
  switch(e.type){
    case 'shot':if(weaponCue(weapon??e.slot)==='flip')return ['knifeSwing',{...o,detail:false}];return ['fire',{...o,weapon,from:e.from,to:e.to,solid:e.solid,target:e.target}];
    case 'reload':return ['reload',{...o,weapon}];
    case 'equip':return [weaponCue(weapon??e.slot)==='flip'?'knifeEquip':'switch',{...o,weapon}];
    case 'knifeInspect':return ['knifeInspect',{...o,detail:false}];
    case 'grenadeAim':if(!local)return null;if(e.reason==='selected')return ['grenadeAim',{detail:false}];if(e.reason==='cancelled')return ['grenadeCancel',{detail:false}];return null;
    case 'grenadeThrow':return ['grenadeThrow',{...o,detail:false}];
    case 'grenadeBounce':case 'grenadeBurst':{const point=vec(e.at);return point?[e.type,{position:point,detail:false}]:null;}
    case 'step':return ['footstep',{...o,surface,gait:e.stance==='prone'?'crawl':e.stance==='crouch'?'crouch':e.run?'run':'walk'}];
    case 'jump':return ['jump',o];
    case 'land':return ['land',{...o,force:e.force,surface}];
    case 'door':return ['door',{position:e.at,open:e.open}];
    case 'hit':return e.target===localId?['hurt',{}]:local?['hit',{}]:null;
    case 'roundEnd':return ['round',{}];
    case 'matchEnd':return [e.winner===localId?'win':'lose',{}];
    case 'phase':if(e.phase==='countdown')return ['countdown',{}];if(e.phase==='active')return ['start',{}];break;
  }return null;
}
function makeImpulse(ctx){
  if(!ctx.createConvolver)return null;const rate=Math.min(48000,Math.max(8000,ctx.sampleRate||44100));
  const n=Math.round(rate*.80),buf=ctx.createBuffer(2,n,rate),r=seeded(497023);
  for(let ch=0;ch<2;ch++){
    const a=buf.getChannelData(ch);let low=0;
    for(let i=0;i<n;i++){const t=i/rate,x=(r()*2-1);low+=.22*(x-low);const env=t<.028?0:Math.min(1,(t-.028)/.036)*Math.exp(-t*9.5);a[i]=(.63*low+.10*x)*env;}
    for(const [ms,amp] of [[.021,.76],[.038,.48],[.055,.39],[.083,.26],[.123,.12]]){const j=Math.round((ms+ch*.0027)*rate);if(j<n)a[j]+=amp;}
  }
  const conv=ctx.createConvolver();conv.normalize=true;conv.buffer=buf;return conv;
}
function setXYZ(node,keys,legacy,v,time,immediate=false){if(!node)return;if(node[keys[0]]&&node[keys[1]]&&node[keys[2]]){for(let i=0;i<3;i++){const p=node[keys[i]];if(immediate){p.value=v[i];}else param(p,v[i],time);}}else if(node[legacy])node[legacy](...v);}
function decode(decoder,data){return new Promise((resolve,reject)=>{try{const p=decoder.decodeAudioData(data,resolve,reject);if(p&&typeof p.then==='function')p.then(resolve,reject);}catch(e){reject(e);}});}
function randomUnit(f){let n=Number(f());return Number.isFinite(n)?clip(n,0,.99999999):.5;}
/** Local positions are metres in the game's Y-up world; forward is camera -Z.
 * Supply an event position only for world sources. No AudioContext before unlock().
 * Audio prefs levels are 0..1. No background network services are contacted. */
export function createAudio(options={}){
  const doc=options.document===undefined?(typeof document!=='undefined'?document:null):options.document;
  let storage=options.storage;if(storage===undefined){try{storage=globalThis.localStorage;}catch{storage=null;}}
  let stored;try{const raw=storage?.getItem(AUDIO_STORAGE_KEY);stored=raw?JSON.parse(raw):null;}catch{}
  let prefs=normalizeSettings(options.settings,normalizeSettings(stored));
  const rand=()=>randomUnit(options.random||Math.random);
  const maxVoices=clip(Math.floor(val(options.maxVoices,32)),4,64);
  const shortCache=new Map(),voices=new Map(),loops=[],history=new Map(),seen=new Set(),recent=[];
  const camera={p:[0,1.65,0],f:[0,0,-1],u:[0,1,0]};let appliedCamera=null;
  const state={indoor:0,active:false,stamina:1,paused:false};
  let ctx=null,master=null,limiter=null,verb=null,roomReturn=null,bank=null,atlasStatus='idle',aborter=null;
  let roomPlan='off',wetSafeAt=0;
  let buses={},dead=false,unlocked=false,hasGraph=false,explicitPause=false,vc=0,detailTick=0;
  let nextAmbient=0,nextBreath=0,loopsMix=-4,resolveOcclusion=options.occlusionResolver??null,fetchStartedAt=0;
  let dropped=0,played=0,last=null,resumePending=null,fetchTimeout=null,stolen=0,peakVoices=0,contextRetries=0;
  const roomAt=typeof options.indoorResolver==='function'?options.indoorResolver:pos=>indoorAt(pos[0],pos[2],pos[1]);
  function sourceRoom(pos,fallback){if(!pos)return fallback;try{return clip(val(roomAt(pos),fallback));}catch{return fallback;}}
  const now=()=>ctx?.currentTime||0;
  function hushRoom(){if(!roomReturn)return;wetSafeAt=now()+.86;roomPlan='off';param(roomReturn.gain,0,now(),.012);}
  function restoreRoom(){if(!roomReturn||roomPlan==='on'||state.paused||prefs.muted||prefs.master<=0||explicitPause||doc?.hidden)return;roomPlan='on';param(roomReturn.gain,1,Math.max(now(),wetSafeAt),.045);}
  function updateLevels(smooth=true){if(!hasGraph)return;const t=now(),lag=smooth?.019:0;param(master.gain,prefs.muted?0:prefs.master,t,lag);for(const g of GROUPS){param(buses[g].dry.gain,prefs[g],t,lag);if(buses[g].wet)param(buses[g].wet.gain,prefs[g],t,lag);}}
  function setSettings(p={}){const prev=prefs;prefs=normalizeSettings(p,prefs);if(['master',...GROUPS,'muted'].every(k=>prev[k]===prefs[k]))return {...prefs};try{storage?.setItem(AUDIO_STORAGE_KEY,JSON.stringify(prefs));}catch{}updateLevels();if((!prev.muted&&prefs.muted)||(prev.master>0&&prefs.master===0)){hushRoom();stopAll(true);}else{if(prev.muted||prev.master===0)restoreRoom();if(prev.environment>0&&prefs.environment===0)clearLoops();}for(const [id,v] of voices)if(prefs[v.group]===0)dropVoice(id,true);return {...prefs};}
  function init(){
    if(hasGraph)return true;if(dead)return false;
    try{
      if(options.contextFactory)ctx=options.contextFactory();else if(options.context)ctx=options.context;else{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return false;try{ctx=new AC({latencyHint:'interactive'});}catch{ctx=new AC();}}
      if(!ctx?.createGain){ctx=null;return false;}master=ctx.createGain();
      if(ctx.createDynamicsCompressor){limiter=ctx.createDynamicsCompressor();const t=now();param(limiter.threshold,-6,t);param(limiter.knee,5,t);param(limiter.ratio,10,t);param(limiter.attack,.003,t);param(limiter.release,.12,t);master.connect(limiter);limiter.connect(options.destination||ctx.destination);}else master.connect(options.destination||ctx.destination);
      try{verb=makeImpulse(ctx);if(verb){roomReturn=ctx.createGain();const enabled=!state.paused&&!prefs.muted&&prefs.master>0;param(roomReturn.gain,enabled?1:0,now());roomPlan=enabled?'on':'off';verb.connect(roomReturn);roomReturn.connect(master);}}catch{detach(verb);detach(roomReturn);verb=roomReturn=null;}
      for(const g of GROUPS){const dry=ctx.createGain();dry.connect(master);const wet=verb&&g!=='interface'?ctx.createGain():null;if(wet)wet.connect(verb);buses[g]={dry,wet};}
      hasGraph=true;updateLevels(false);applyListener(true);return true;
    }catch{contextRetries++;for(const g of Object.values(buses)){detach(g.dry);detach(g.wet);}buses={};detach(verb);detach(roomReturn);detach(master);detach(limiter);verb=roomReturn=master=limiter=null;if(ctx&&options.context!==ctx){try{ctx.close?.()?.catch?.(()=>{});}catch{}}ctx=null;hasGraph=false;return false;}
  }
  function beginBank(){
    if(dead||atlasStatus!=='idle')return;
    const fetcher=options.fetch===undefined?(typeof fetch==='function'?fetch:null):options.fetch;
    if(!fetcher||options.proceduralOnly){atlasStatus='procedural';return;}
    atlasStatus='loading';fetchStartedAt=now();const originalContext=ctx;
    try{aborter=typeof AbortController!=='undefined'?new AbortController():null;if(aborter){fetchTimeout=setTimeout(()=>{if(atlasStatus==='loading'){aborter?.abort();atlasStatus='procedural';}},12000);fetchTimeout.unref?.();}}catch{}
    (async()=>{
      try{
        const response=await fetcher(options.bankUrl||new URL('../assets/sounds/relay.ogg?v='+ATLAS_FRAMES,import.meta.url),{signal:aborter?.signal,credentials:'same-origin'});
        if(!response?.ok)throw new Error('Atlas unavailable');const bytes=await response.arrayBuffer();if(dead||ctx!==originalContext)return;
        let decoder=ctx;const OC=options.offlineAudioContext===undefined?(globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext):options.offlineAudioContext;
        if(OC){try{decoder=new OC(1,1,SAMPLE_RATE);}catch{}}
        const decoded=await decode(decoder,bytes);if(dead||ctx!==originalContext)return;
        if(!decoded||Math.abs(decoded.duration-ATLAS_FRAMES/SAMPLE_RATE)>.15)throw new Error('Atlas duration mismatch');
        bank=decoded;atlasStatus='ready';shortCache.clear();
      }catch{if(!dead)atlasStatus='procedural';}finally{if(fetchTimeout!=null)clearTimeout(fetchTimeout);fetchTimeout=null;aborter=null;}
    })();
  }
  function unlock(){
    if(dead||!init())return Promise.resolve(false);explicitPause=false;
    if(resumePending&&ctx.state==='running')return resumePending;
    let p;try{if(ctx.state&&ctx.state!=='running')p=ctx.resume?.();}catch{return Promise.resolve(false);}
    beginBank();
    const ok=()=>{if(dead||!ctx||ctx.state==='closed'||doc?.hidden)return false;unlocked=!ctx.state||ctx.state==='running';if(unlocked){applyListener(true);scheduleIfNeeded();restoreRoom();}return unlocked;};
    if(p){const attempt=Promise.resolve(p).then(ok,()=>false);resumePending=attempt;attempt.finally(()=>{if(resumePending===attempt)resumePending=null;});return attempt;}
    return Promise.resolve(ok());
  }
  function scheduleIfNeeded(){const t=now();if(!nextAmbient)nextAmbient=t+2.3+rand()*2.9;if(!nextBreath)nextBreath=t+1.3+rand()*1.7;}
  const audible=()=>!!(ctx&&hasGraph&&unlocked&&!dead&&!explicitPause&&!doc?.hidden&&(!ctx.state||ctx.state==='running'));
  function materialBuffer(id,v){
    const slice=SLICES[id][v];if(bank)return {buffer:bank,offset:slice.offset,duration:slice.duration};
    const key=id+':'+v;if(shortCache.has(key)){const buffer=shortCache.get(key);shortCache.delete(key);shortCache.set(key,buffer);return {buffer,offset:0,duration:slice.duration};}
    const data=renderCue(id,v),b=ctx.createBuffer(1,data.length,SAMPLE_RATE);b.getChannelData(0).set(data);
    if(shortCache.size>=34)shortCache.delete(shortCache.keys().next().value);shortCache.set(key,b);
    return {buffer:b,offset:0,duration:data.length/SAMPLE_RATE};
  }
  function choose(id){const count=CUES[id][1];if(count<2)return 0;const prev=history.get(id);let v=Math.floor(rand()*(prev===undefined?count:count-1));if(prev!==undefined&&v>=prev)v++;history.set(id,v);return v;}
  function applyListener(force=false){
    if(!ctx?.listener)return;const {p,f,u}=camera,L=ctx.listener,t=now();
    const changed=(a,b)=>!b||a.some((x,i)=>Math.abs(x-b[i])>.0001);
    if(force||changed(p,appliedCamera?.p))setXYZ(L,['positionX','positionY','positionZ'],'setPosition',p,t,true);
    if(force||changed(f,appliedCamera?.f)||changed(u,appliedCamera?.u)){
      if(L.forwardX&&L.upX){setXYZ(L,['forwardX','forwardY','forwardZ'],'setOrientation',f,t,true);setXYZ(L,['upX','upY','upZ'],'setOrientation',u,t,true);}
      else L.setOrientation?.(...f,...u);
    }
    appliedCamera={p:[...p],f:[...f],u:[...u]};
  }
  function setListener(position,forward,up){
    if(position&&position.position){const o=position;position=o.position;forward=o.forward||forward;up=o.up||up;}
    camera.p=vec(position,camera.p);camera.f=unit(vec(forward,camera.f),camera.f);const u=unit(vec(up,camera.u),camera.u);
    // Gram-Schmidt: pitched cameras need an orthogonal up vector, not merely a non-parallel one.
    const basis=Math.abs(dot(camera.f,u))<.998?u:(Math.abs(camera.f[1])<.9?[0,1,0]:[0,0,1]);
    camera.u=unit(cross(cross(camera.f,basis),camera.f),[0,1,0]);applyListener();
  }
  function dropVoice(id,stop=false){const x=voices.get(id);if(!x)return;voices.delete(id);x.source.onended=null;if(stop){try{x.source.stop(now());}catch{}}for(const n of x.nodes)detach(n);}
  function makeSpace(priority){if(voices.size<maxVoices)return true;let victim=null;for(const [id,v] of voices)if(victim===null||v.priority<victim.priority||(v.priority===victim.priority&&v.id<victim.id))victim={id,priority:v.priority};if(victim&&priority>=victim.priority){stolen++;dropVoice(victim.id,true);return true;}dropped++;return false;}
  function schedule(id,group,amplitude,priority,o,rate,localOnly=false){
    if(!audible()||prefs.muted||prefs.master<=0||prefs[group]<=0||amplitude<=.0001||(state.paused&&group!=='interface'))return false;
    const rawPosition=o.position??o.pos??o.at,pos=localOnly?null:vec(rawPosition),dist=pos?length(pos,camera.p):0;if(!localOnly&&rawPosition!=null&&!pos)return false;
    const maximum=group==='footstep'?50:group==='character'?49:group==='environment'?91:140;
    if(pos&&dist>maximum){dropped++;return false;}
    let occ=o.occlusion??o.obstruction??o.blocked;
    if(pos&&occ==null&&typeof resolveOcclusion==='function'){try{occ=resolveOcclusion(camera.p,pos,o);}catch{occ=0;}}
    occ=clip(occ===true?1:val(occ,0));const t=now(),delay=clip(val(o.delay,0),0,1.5),when=t+delay;
    const edge=pos?1-smooth((dist/maximum-.72)/.28):1;
    const gain=clip(amplitude*clip(val(o.gain??o.volume,1),0,1.5)*(1-.59*occ)*edge,0,1.2);
    const score=priority-(pos&&dist>28?1:0)-(occ>.7&&pos&&dist>16?1:0);
    const room=clip(val(o.indoor,sourceRoom(pos,state.indoor)));
    const ref=group==='environment'?3.8:3.3, atten=pos?ref/(ref+1.20*Math.max(0,dist-ref)):1;
    if(gain<.0004||!makeSpace(score))return false;
    const nodes=[];let source=null,hrtf=false;
    try{
      const variant=choose(id),asset=materialBuffer(id,variant);source=ctx.createBufferSource();nodes.push(source);source.buffer=asset.buffer;param(source.playbackRate,rate,when);
      let out=source;
      if(pos&&(dist>3.0||occ>.001)&&ctx.createBiquadFilter){const f=ctx.createBiquadFilter();nodes.push(f);f.type='lowpass';const far=clip(dist/(maximum*.9));const hz=Math.max(550,(15200-10100*far)*(1-.90*occ));param(f.frequency,Math.min(ctx.sampleRate*.46,hz),when);param(f.Q,.57,when);out.connect(f);out=f;}
      const level=ctx.createGain();nodes.push(level);param(level.gain,gain,when);out.connect(level);out=level;
      if(pos){
        if(ctx.createPanner){const p=ctx.createPanner();nodes.push(p);hrtf=options.hrtf!==false&&group!=='environment'&&dist<24&&[...voices.values()].filter(v=>v.hrtf).length<4;
          try{p.panningModel=hrtf?'HRTF':'equalpower';}catch{hrtf=false;p.panningModel='equalpower';}p.distanceModel='inverse';p.refDistance=ref;p.maxDistance=maximum;p.rolloffFactor=1.20;p.coneInnerAngle=360;p.coneOuterAngle=360;setXYZ(p,['positionX','positionY','positionZ'],'setPosition',pos,when);out.connect(p);out=p;}
        else{
          param(level.gain,gain*atten,when);
          if(ctx.createStereoPanner){const p=ctx.createStereoPanner();nodes.push(p);const [fx,fy,fz]=camera.f,[ux,uy,uz]=camera.u;const right=unit([fy*uz-fz*uy,fz*ux-fx*uz,fx*uy-fy*ux],[1,0,0]);const direction=pos.reduce((s,v,i)=>s+(v-camera.p[i])*right[i],0)/Math.max(.05,dist);param(p.pan,clip(direction,-1,1),when);out.connect(p);out=p;}
        }
      }else if(num(o.pan)&&ctx.createStereoPanner){const p=ctx.createStereoPanner();nodes.push(p);param(p.pan,clip(o.pan,-1,1),when);out.connect(p);out=p;}
      out.connect(buses[group].dry);
      if(buses[group].wet&&group!=='interface'){
        const send=Math.min(.52,(.015+.37*Math.sqrt(room*state.indoor)+.065*room+.025*state.indoor)*(1-.35*occ))*(group==='character'?.43:1);
        if(send>.01){const wet=ctx.createGain();nodes.push(wet);param(wet.gain,send,when);out.connect(wet);wet.connect(buses[group].wet);}
      }
      const number=++vc;source.onended=()=>dropVoice(number);voices.set(number,{id:number,group,priority:score,source,nodes,hrtf,until:when+asset.duration/rate+.20});
      try{source.start(when,asset.offset,asset.duration);}catch(e){dropVoice(number,true);throw e;}
      played++;peakVoices=Math.max(peakVoices,voices.size);last={cue:id,group,spatial:!!pos,occlusion:occ,distance:dist,attenuation:atten*edge,gain,sourceRoom:room,hrtf,rate,variant};return true;
    }catch{if(source)source.onended=null;for(const n of nodes)detach(n);dropped++;return false;}
  }
  function play(raw,o={}){
    if(!o||typeof o!=='object')o={};let type=clean(raw);type=tx[type]||type;const d=defs[type];if(!d||!audible()||prefs.muted||prefs.master<=0||prefs[d[0]]<=0)return false;
    if(o.eventId!=null){const k=String(o.eventId)+':'+type;if(seen.has(k))return false;seen.add(k);recent.push(k);if(recent.length>144)seen.delete(recent.shift());}
    let [group,gain,priority]=d,id=type,rate=.947+rand()*.106;const surf=surfaceKey(o.surface??o.material);
    if(type==='fire'){id=weaponCue(o.weapon??o.slot);if(id==='flip'){type='flip';gain=.28;priority=3;}else if(id==='ram'){gain*=1.24;rate=.968+rand()*.064;}}
    if(type==='reload'||type==='switch'){const shape=weaponCue(o.weapon??o.slot);if(shape==='flip'){id='twirl';gain=.20;}else rate*=shape==='ram'?.86:shape==='slate'?1.16:1;}
    if(type==='door'){id='creak';rate=o.open===false?1.31:1.04;}
    if(type==='impact'){id='impact-'+({concrete:'stone',grass:'earth',soil:'earth',mud:'earth'}[surf]||surf);}
    if(type==='footstep'){
      const gait=clean(o.gait||o.stance||'walk');if(gait==='crawl'||gait==='prone'){id='crawl';gain*=.61;rate*=.94;}
      else{id='step-'+surf;const run=o.run||/run|sprint/.test(gait);gain*=run?1.18:gait==='crouch'?.53:1;rate*=run?1.07:gait==='crouch'?.917:1;}
    }
    if(type==='land'){const force=o.force??o.intensity;if(num(force))gain*=clip(force>1?force/7:force,.35,1.32);}
    if(type==='countdown'&&Number(o.count??o.value)===0){id='start';}
    if(type==='breath'){const strain=clip(val(o.strain,1-state.stamina));rate*=.84+.49*strain;gain*=.46+1.5*strain;}
    const ui=group==='interface',speed=clip(rate*clip(val(o.rate??o.pitch,1),.46,1.9),.43,2.1);
    const did=schedule(id,group,gain,priority,o,speed,ui);
    if(did&&o.detail!==false){
      // Small, secondary surface sounds keep repeated actions varied, not an operating sequence.
      if(type==='fire'&&((++detailTick%3)===1)&&(!vec(o.position)||length(vec(o.position),camera.p)<24))schedule('casing','weapon',.11,1,{...o,delay:clip(val(o.delay,0)+.16+rand()*.10,0,1.5)},.96+rand()*.13);
      if(type==='fire'&&o.from&&o.to){
        const a=vec(o.from),b=vec(o.to);if(a&&b){
          if(o.solid&&!o.target){const sm=surfaceKey(o.impactMaterial||o.solid),im='impact-'+({concrete:'stone',grass:'earth',soil:'earth',mud:'earth'}[sm]||sm);schedule(im,'weapon',.38,2,{position:b,indoor:o.indoor,delay:.037},.95+rand()*.10);}
          // Pan the fictional projectile cue at its nearest *in-game* point, never along a real model.
          if(vec(o.position??o.pos)){const d=b.map((x,i)=>x-a[i]),l=d.reduce((s,x)=>s+x*x,0);if(l>9){const q=clip(d.reduce((s,x,i)=>s+x*(camera.p[i]-a[i]),0)/l);const point=d.map((x,i)=>a[i]+x*q);const near=length(point,camera.p);if(q>.06&&q<.99&&near<2.8)schedule('passby','weapon',.24+.19*(1-near/2.8),4,{position:point,delay:.017},.93+rand()*.14);}}
        }
      }
      if(type==='footstep'&&(o.run||o.gait==='run')&&rand()<.26)schedule('gear','character',.105,1,{...o,delay:.025},.9+rand()*.21);
      if(type==='land'&&o.surface)schedule('step-'+surf,'footstep',.23*gain,1,{...o,delay:.018},.90+rand()*.09);
      if(type==='footstep'&&(o.stance==='prone'||o.gait==='crawl')&&surf!=='concrete')schedule('step-'+surf,'footstep',.10,1,{...o,delay:.04},.80+rand()*.18);
    }
    return did;
  }
  function ensureLoops(){
    if(loops.length>=4||!audible()||prefs.muted||prefs.environment<=0||atlasStatus==='idle')return;
    if(atlasStatus==='loading'&&now()-fetchStartedAt<1.6)return;
    const t=now();
    try{
      // If literally no bank can be decoded, construct at most one long ambient
      // buffer per update so one expensive four-stem synthesis never stalls a frame.
      const stems=[['air-out',0,-.61],['air-in',0,-.52],['air-out',1,.58],['air-in',1,.50]];
      const limit=bank?stems.length:Math.min(stems.length,loops.length+1);
      for(let j=loops.length;j<limit;j++){const [id,i,pan]=stems[j];
        const asset=materialBuffer(id,i),s=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner?.();s.buffer=asset.buffer;s.loop=true;s.loopStart=asset.offset;s.loopEnd=asset.offset+asset.duration;param(g.gain,0,t);
        if(p){param(p.pan,pan,t);s.connect(p);p.connect(g);}else s.connect(g);g.connect(buses.environment.dry);
        const rec={s,g,p,id};loops.push(rec);s.start(t,asset.offset+asset.duration*(i?.33:.01));
      }loopsMix=-4;
    }catch{clearLoops();}
  }
  function clearLoops(){for(const q of loops){q.s.onended=null;try{q.s.stop(now());}catch{}detach(q.s);detach(q.g);detach(q.p);}loops.length=0;loopsMix=-4;}
  function ambient(){
    ensureLoops();if(!loops.length)return;const room=state.indoor,key=room+((state.paused?4:state.active?0:2));if(Math.abs(key-loopsMix)<.012)return;loopsMix=key;
    const wet=state.paused?.26:state.active?1:.59,t=now(),[out,inn]=zoneMix(room);
    // Equal-power transition; two dissimilar stems in each direction remain phase independent.
    // Keep a soft leak of fresh air at doors and regulate the perceptual level in each zone.
    for(const q of loops){const g=q.id==='air-in'?(.012+.120*inn):(.014+.120*out);param(q.g.gain,g*wet,t,.24);}
  }
  function setPaused(paused){const next=!!paused;if(next===state.paused||dead)return;state.paused=next;if(next){hushRoom();for(const [id,v] of voices)if(v.group!=='interface')dropVoice(id,true);}else restoreRoom();
    nextAmbient=now()+2.4+rand()*2.2;nextBreath=now()+1.2+rand()*1.7;loopsMix=-4;if(audible())ambient();
  }
  function update(dt=0,snapshot={}){
    if(dead)return;if(typeof dt==='object'){snapshot=dt;dt=0;}snapshot=snapshot||{};
    if(snapshot.position||snapshot.forward||snapshot.up)setListener(snapshot.position,snapshot.forward,snapshot.up);
    const indoor=snapshot.indoor??snapshot.inside;if(typeof indoor==='boolean')state.indoor=indoor?1:0;else if(num(indoor))state.indoor=clip(indoor);else if(snapshot.position)state.indoor=sourceRoom(camera.p,state.indoor);
    if(typeof snapshot.active==='boolean')state.active=snapshot.active;if(typeof snapshot.paused==='boolean')setPaused(snapshot.paused);const st=snapshot.stamina;if(num(st))state.stamina=clip(st>1?st/100:st);
    if(!audible())return;const t=now();for(const [id,v] of voices)if(t>v.until)dropVoice(id,true);
    if(prefs.muted||!prefs.master)return;scheduleIfNeeded();ambient();if(state.paused)return;
    if(t>=nextAmbient){
      // Choose a point first, then its actual zone. Avoid outdoor bird sounds appearing deep inside.
      const r=5+rand()*11,a=rand()*Math.PI*2,pos=[camera.p[0]+Math.cos(a)*r,camera.p[1]+.5+rand()*2,camera.p[2]+Math.sin(a)*r],room=sourceRoom(pos,state.indoor),inside=room>.50;
      const kind=inside?['creak','debris','drip','creak']:['rustle','bird','debris','rustle'];
      if(prefs.environment>0)play(kind[Math.floor(rand()*kind.length)],{position:pos,gain:state.active?.74:.53,indoor:room,detail:false});
      nextAmbient=t+(inside?4.6:4.0)+rand()*(inside?7.4:7.1);
    }
    if(t>=nextBreath){const strain=1-state.stamina;if(state.active)play('breath',{strain,gain:strain<.22?.54:1,detail:false});nextBreath=t+(state.active?(1.53+3.85*(1-strain)**1.35):4.4)+rand()*.47;}
  }
  function stopAll(includeAir=false){for(const id of [...voices.keys()])dropVoice(id,true);if(includeAir)clearLoops();}
  function suspend(){if(dead)return Promise.resolve(false);explicitPause=true;hushRoom();stopAll(true);try{return Promise.resolve(ctx?.suspend?.()).then(()=>true,()=>false);}catch{return Promise.resolve(false);}}
  function onVisibility(){if(dead||!ctx||!unlocked)return;if(doc?.hidden){hushRoom();stopAll(true);try{ctx.suspend?.()?.catch?.(()=>{});}catch{}}else if(!explicitPause){try{ctx.resume?.()?.then?.(restoreRoom,()=>{});}catch{}nextAmbient=now()+2+rand()*3;nextBreath=now()+1+rand()*2;}}
  doc?.addEventListener?.('visibilitychange',onVisibility);
  function dispose(){if(dead)return Promise.resolve();dead=true;try{aborter?.abort();}catch{}if(fetchTimeout!=null)clearTimeout(fetchTimeout);fetchTimeout=null;aborter=null;resumePending=null;doc?.removeEventListener?.('visibilitychange',onVisibility);stopAll(true);bank=null;shortCache.clear();history.clear();seen.clear();recent.length=0;for(const g of Object.values(buses)){detach(g.dry);detach(g.wet);}buses={};detach(verb);if(verb)try{verb.buffer=null;}catch{}detach(roomReturn);detach(master);detach(limiter);master=limiter=verb=roomReturn=null;hasGraph=false;const old=ctx;ctx=null;atlasStatus='disposed';try{return Promise.resolve(options.context===old?undefined:old?.close?.()).catch(()=>{});}catch{return Promise.resolve();}}
  function getDebugState(){return {state:dead?'disposed':ctx?.state||'locked',unlocked,bank:atlasStatus,activeSources:voices.size,ambientSources:loops.length,hrtfSources:[...voices.values()].filter(v=>v.hrtf).length,cachedClips:shortCache.size,played,dropped,stolen,peakVoices,contextRetries,maxVoices,indoor:state.indoor,paused:state.paused,last:last&&{...last}};}
  return {unlock,play,playGameEvent:(e,s,id)=>{if(state.paused)return false;const cue=gameAudioCue(e,s,id);return !!cue&&play(...cue);},setPaused,update,setListener,setSettings,getSettings:()=>({...prefs}),setOcclusionResolver:fn=>{resolveOcclusion=typeof fn==='function'?fn:null;},stopAll,suspend,dispose,getDebugState};
}
export default createAudio;
