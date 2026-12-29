/* SHADOW DUEL — original browser game runtime. All combat is an abstract fictional game mechanic. */
import * as THREE from 'three';
import {createWorld} from './world.js';
import * as WorldLayout from '../shared/world-layout.js';
import {createMatch,stepMatch,cancelGrenadeAim,movePlayer,eyePosition,safeEyePosition,lineVisible,traceWorld,nearDoor,FIXED_DT} from '../shared/sim.js';
import {createActor,updateActor,createViewModel,updateViewModel,createWeaponModel,disposeVisual,mountScopeOverlay} from './actors.js';
import {createUI} from './ui.js';
import {DuelNetwork} from './network.js';
import {createAudio} from './audio.js';
import {createOrbEffects} from './orb-effects.js';
import {qualityBundle} from './ui-data.js';
import {BENCHMARK_LEVELS,summarizeFrames,recommendProfile} from './benchmark.js';

const canvas=document.querySelector('#game');
const uiRoot=document.querySelector('#ui');
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const lerp=(a,b,t)=>a+(b-a)*t;
const aimDir=(yaw,pitch)=>V(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const weaponSlot={rifle:1,scope:2,sidearm:3,knife:4};
let renderer,world,ui,audio,network,scope,focusHint,orbEffects;
let settings,scene,camera,menuActor,menuPreview,viewModel,previewLights;
let display='menu',state=null,localId='p1',room=null,online=false;
let predicted=null,remoteSample=null,pending=[],lastSnapshot=null,processedSeq=0,netPaused=false;
let storedName='Player',yaw=0,pitch=0,prone=false,crouched=false,aimed=false,zoom=2,initialEquip=0;
let paused=false,lockWanted=false,locked=false,dragLook=false;
let suppressFireUntilRelease=false,suppressAimUntilRelease=false,cancelPending=false;
let pressed=new Set(),edges=new Set(),mouse=new Set(),raf=0;
let acc=0,lastTime=0,lastRender=0,frameMs=16.7,fps=0,lastHud=0,netClock=0,lastRound=-1,lastPhase='';
let previewKind='menu',previewRotation=0,previewWeapon='rifle',previewCamo='woodland',completedMatch=false,trainingOptions={},trainingId='';
let actorMap=new Map(),orbMap=new Map(),doorState={},fx=[],ping=null,benchmark=null,adaptiveScale=1,screenW=0,screenH=0;
let cameraEye=V(),firstPosition=true,flash=0,recoil=0,lastRenderSettings='',inspectCount=0,inspectAt=-Infinity;
const clock=()=>performance.now()/1000;
const LANG=()=>settings?.lang==='en';
const msg=(uk,en)=>LANG()?en:uk;

function fatal(message){
  console.error(message);
  if(ui?.showError)ui.showError(String(message));
  else {
    uiRoot.innerHTML='';const p=document.createElement('section');
    p.style.cssText='pointer-events:auto;padding:32px;color:#eee;background:#171f1b;font:16px/1.6 system-ui;max-width:min(660px,92vw);margin:12vh auto;border:1px solid #53605e;box-shadow:0 24px 80px #0006';
    const title=document.createElement('h1');title.textContent='SHADOW DUEL';title.style.cssText='font-size:38px;letter-spacing:-.04em;margin:0 0 15px;color:#d4e4ae';p.append(title);
    const reason=document.createElement('p');const gl=/WebGL|graphics context/i.test(String(message));reason.textContent=gl?'Не вдалося створити контекст WebGL 2.0. / WebGL 2.0 initialization failed.':'Не вдалося запустити гру. / Game initialization failed.';p.append(reason);
    const help=document.createElement('p');help.textContent=gl?'Відкрийте гру в браузері Chrome, Edge або Firefox із підтримкою WebGL 2.0 та апаратного прискорення. / Open the game in a compatible browser with graphics acceleration.':'Перезавантажте сторінку. / Reload the page.';p.append(help);
    const detail=document.createElement('details');const sum=document.createElement('summary');sum.textContent='Технічні дані / Technical details';detail.append(sum);const text=document.createElement('p');text.textContent=String(message);detail.append(text);p.append(detail);
    const retry=document.createElement('button');retry.textContent='ПОВТОРИТИ / RETRY';retry.style.cssText='margin-top:20px;padding:12px 18px;font:700 13px system-ui;color:#17221a;background:#c9dc9d;border:0;cursor:pointer';retry.onclick=()=>location.reload();p.append(retry);uiRoot.append(p);
  }
}
function startRenderer(){
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);clearInputs();fatal(msg('Втрачено графічний контекст. Спробуйте перезавантажити сторінку.','Graphics context lost. Try reloading the page.'));});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(73,1,.045,150);
  camera.rotation.order='YXZ';
  scene.add(camera);
  // A small, camera-relative studio light rig is enabled only on the cosmetic
  // inspection screen, so metallic finishes remain legible across world presets.
  previewLights=new THREE.Group();previewLights.name='Inspection studio fill';previewLights.visible=false;
  const showcaseKey=new THREE.PointLight(0xffe6ca,1.8,3,2);showcaseKey.position.set(.56,.68,-.55);
  const showcaseFill=new THREE.PointLight(0xb9dbff,1.15,3,2);showcaseFill.position.set(-.65,.05,-.62);
  previewLights.add(showcaseKey,showcaseFill);camera.add(previewLights);
  world=createWorld(scene,{});
  orbEffects=createOrbEffects(scene);
  audio=createAudio();
  audio.setOcclusionResolver?.((a,b)=>lineVisible({x:a[0],y:a[1],z:a[2]},{x:b[0],y:b[1],z:b[2]},state?.doors||{})?0:.78);
  ui=createUI({root:uiRoot,onAction});
  settings=ui.settings;
  viewModel=createViewModel(camera,{camo:settings.camo,weapon:settings.weapon});
  viewModel.visible=false;
  scope=typeof mountScopeOverlay==='function'?mountScopeOverlay(document.body):null;
  focusHint=document.createElement('button');focusHint.type='button';focusHint.hidden=true;
  focusHint.style.cssText='position:fixed;left:50%;bottom:18%;transform:translateX(-50%);z-index:90;padding:13px 20px;background:#1a2924e8;color:#e3edef;border:1px solid #536e61;border-radius:4px;font:700 14px system-ui;cursor:pointer;box-shadow:0 12px 30px #0005';
  focusHint.addEventListener('click',()=>requestLock());document.body.appendChild(focusHint);
  const urlParam=new URL(location.href).searchParams.get('server');
  network=new DuelNetwork({url:urlParam||settings.serverURL||undefined,onEvent:onNet});
  menuActor=createActor({camo:settings.camo,weapon:settings.weapon});
  scene.add(menuActor);
  menuActor.visible=true;
  applySettings(settings);
  ui.showMenu();
  world.ready?.then?.(()=>{if(world.assetWarnings?.length)console.warn('Optional artwork unavailable',world.assetWarnings);}).catch?.(e=>console.warn('Asset loading',e));
  installInputs();
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{lastTime=0;acc=0;if(document.hidden){cancelSelection();clearInputs();}});
  window.addEventListener('pagehide',()=>{cancelSelection();clearInputs();});
  loop(performance.now());
}
function resize(){
  let w=Math.max(1,canvas.clientWidth||window.innerWidth),h=Math.max(1,canvas.clientHeight||window.innerHeight);
  let fixed=Number(settings?.resolution)||0, base=Math.min(window.devicePixelRatio||1,2);
  if(fixed)base=Math.min(base,fixed/h);
  let scale=clamp(Number(settings?.renderScale)||1,.5,1)*adaptiveScale;
  if(w!==screenW||h!==screenH||renderer.getPixelRatio()!==base*scale){
    screenW=w;screenH=h;renderer.setPixelRatio(base*scale);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
}
function applySettings(next){
  settings=next||settings;
  if(!settings)return;
  storedName=settings.name||storedName;
  audio?.setSettings({...settings.volume,interface:settings.volume?.ui,muted:settings.muted});
  const signature=JSON.stringify(['renderScale','resolution','dynamicScale','shadow','fog','vegetation','effects','texture','anisotropy','fov','preset','autoPreset'].map(k=>settings[k]));
  if(lastRenderSettings===signature)return;
  lastRenderSettings=signature;
  adaptiveScale=1;
  renderer.shadowMap.enabled=Number(settings.shadow)>0;
  renderer.shadowMap.type=Number(settings.shadow)>=2?THREE.PCFSoftShadowMap:THREE.BasicShadowMap;
  scene.traverse(obj=>{
    if(obj.isLight&&obj.shadow){
      const size=[256,512,1024,2048][clamp(Number(settings.shadow)||0,0,3)];
      if(obj.shadow.mapSize.x!==size){obj.shadow.map?.dispose();obj.shadow.map=null;obj.shadow.mapSize.set(size,size);}
    }
    if(obj.isMesh&&obj.material){
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
        if(!m)continue;
        for(const t of ['map','normalMap','roughnessMap','aoMap']) if(m[t]){
          const n=Math.min(settings.anisotropy||1,renderer.capabilities.getMaxAnisotropy());
          if(m[t].anisotropy!==n){m[t].anisotropy=n;m[t].needsUpdate=true;}
        }
      }
    }
  });
  world?.applySettings(settings);
  camera.fov=settings.fov||73;camera.updateProjectionMatrix();
  resize();
}
function clearInputs(){pressed.clear();edges.clear();mouse.clear();aimed=false;dragLook=false;suppressFireUntilRelease=false;suppressAimUntilRelease=false;}
function code(name){return settings?.bindings?.[name]||'';}
function held(name){const c=code(name);return pressed.has(c)||mouse.has(c);}
function edge(name){return edges.has(code(name));}
function inGame(){return display==='game'&&state;}
function orbContext(){
  return !!(localPlayer()?.grenadeAim||edge('grenadeSelect')||cancelPending||
    (online&&pending.some(({frame})=>frame.grenadeSelect||frame.grenadeConfirm||frame.grenadeCancel)));
}
function cancelSelection(){
  if(!inGame())return;
  aimed=false;
  if(online){
    cancelPending=true;
    // Release selection even if visibility changes prevent the next animation frame.
    if(!netPaused&&room?.status==='playing'&&network?.status==='connected'){
      const seq=network.input({x:0,z:0,yaw,pitch,slot:0,grenadeCancel:true});
      if(Number.isFinite(seq)){cancelPending=false;pending.push({seq,frame:{x:0,z:0,yaw,pitch,slot:0,grenadeCancel:true}});}
    }
  }else if(cancelGrenadeAim(state,localId)){dispatchEvents(state.events||[]);}
}
function requestLock(){
  if(!inGame())return;
  paused=false;ui.showHUD();lockWanted=true;if(focusHint)focusHint.hidden=true;
  audio.unlock();
  try{const p=canvas.requestPointerLock?.(); if(p&&typeof p.catch==='function')p.catch(()=>{lockWanted=false;});}catch{lockWanted=false;}
  canvas.focus({preventScroll:true});
}
function exitLock(){lockWanted=false;if(document.pointerLockElement===canvas)document.exitPointerLock?.();}
function dispatchPress(c){
  if(c===code('pause')){togglePause();return true;}
  if(c===code('scoreboard')){ui.setScoreboard(true);return true;}
  if(paused)return false;
  if(c===code('prone')){prone=!prone;crouched=false;}
  if(c===code('crouch')&&settings.crouchToggle){crouched=!crouched;prone=false;}
  if(c===code('aim')&&settings.aimToggle&&!orbContext()&&!suppressAimUntilRelease)aimed=!aimed;
  if(isAiming()&&localPlayer()?.weapon==='scope'){
    if(c===code('zoomIn'))zoom=clamp(zoom+.5,1.5,6);
    if(c===code('zoomOut'))zoom=clamp(zoom-.5,1.5,6);
  }
  return false;
}
function installInputs(){
  canvas.tabIndex=0;
  canvas.addEventListener('click',()=>{if(inGame()&&!locked&&!lockWanted&&!paused)requestLock();audio.unlock();});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('mousedown',e=>{
    audio.unlock();
    if(inGame()&&!paused){
      if(!locked&&!lockWanted){dragLook=true;requestLock();return;}
      const c='Mouse'+e.button;
      if(!mouse.has(c)){edges.add(c);mouse.add(c);dispatchPress(c);}
      e.preventDefault();
    }
  });
  window.addEventListener('mouseup',e=>{const c='Mouse'+e.button;mouse.delete(c);if(c===code('scoreboard'))ui.setScoreboard(false);dragLook=false;});
  document.addEventListener('mousemove',e=>{
    if(!inGame()||paused||(!locked&&!dragLook))return;
    const sens=(settings.sensitivity||1)*.0023*(isAiming()?(settings.aimSensitivity||1):1)*(isAiming()&&localPlayer()?.weapon==='scope'?(settings.scopeSensitivity||1)*.55:1);
    yaw=wrap(yaw-e.movementX*sens);pitch=clamp(pitch+(settings.invertY?1:-1)*e.movementY*sens,-1.43,1.43);
  });
  document.addEventListener('pointerlockchange',()=>{
    const was=locked;locked=document.pointerLockElement===canvas;lockWanted=false;
    if(was&&!locked&&inGame()&&state.phase!=='matchOver'&&!paused){paused=true;cancelSelection();clearInputs();ui.showPause();}
  });
  document.addEventListener('pointerlockerror',()=>{lockWanted=false;});
  window.addEventListener('keydown',e=>{
    audio.unlock();
    if(!inGame()||!['hud','pause'].includes(ui.page)||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;
    const c=e.code;
    if(ui.page==='pause'){if(c===code('pause')&&!e.repeat){e.preventDefault();togglePause();}return;}
    if(Object.values(settings.bindings||{}).includes(c))e.preventDefault();
    if(!e.repeat&&dispatchPress(c))return;
    if(paused)return;
    if(!pressed.has(c))edges.add(c);pressed.add(c);
  });
  window.addEventListener('keyup',e=>{pressed.delete(e.code);if(e.code===code('scoreboard'))ui.setScoreboard(false,state);});
  window.addEventListener('blur',()=>{cancelSelection();clearInputs();});
  canvas.addEventListener('wheel',e=>{
    if(inGame()&&isAiming()&&localPlayer()?.weapon==='scope'){
      e.preventDefault();
      const direction=e.deltaY<0?'WheelUp':'WheelDown';
      if(direction===code('zoomIn'))zoom=clamp(zoom+.5,1.5,6);
      if(direction===code('zoomOut'))zoom=clamp(zoom-.5,1.5,6);
    }
  },{passive:false});
}
function isAiming(){return !orbContext()&&!suppressAimUntilRelease&&(settings?.aimToggle?aimed:held('aim'));}
function inputFrame(){
  if(paused||!inGame())return {x:0,z:0,yaw,pitch,slot:0,grenadeCancel:cancelPending};
  const moveX=+held('right')-+held('left'),moveZ=+held('forward')-+held('back');
  let slot=0;
  if(edge('slot1'))slot=1;if(edge('slot2'))slot=2;if(edge('slot3'))slot=3;if(edge('slot4'))slot=4;
  const select=edge('grenadeSelect'),context=orbContext(),fireDown=held('fire'),aimDown=held('aim');
  if(!fireDown)suppressFireUntilRelease=false;
  if(!aimDown)suppressAimUntilRelease=false;
  // Selection owns the click. A held confirm/cancel must not operate the
  // previously equipped item after the selection closes or while awaiting ack.
  if(context){aimed=false;if(fireDown)suppressFireUntilRelease=true;if(aimDown)suppressAimUntilRelease=true;}
  const cancel=cancelPending||(context&&edge('aim'));
  const confirm=context&&!select&&!cancel&&edge('fire');
  const frame={x:moveX,z:moveZ,yaw,pitch,run:held('sprint'),jump:edge('jump'),crouch:settings.crouchToggle?crouched:held('crouch'),prone,
    lean:+held('leanRight')-+held('leanLeft'),fire:!context&&!suppressFireUntilRelease&&fireDown,aim:!context&&!suppressAimUntilRelease&&isAiming(),reload:edge('reload'),interact:edge('interact'),
    grenadeSelect:select,grenadeConfirm:confirm,grenadeCancel:cancel,slot};
  edges.clear();return frame;
}
function togglePause(){if(!inGame())return;paused=!paused;clearInputs();if(paused){cancelSelection();exitLock();ui.showPause();}else requestLock();}
function removeActors(){
  for(const a of actorMap.values()){scene.remove(a);disposeVisual(a);}
  actorMap.clear();
}
function cleanEffects(){orbEffects?.clear();for(const f of fx){scene.remove(f.obj);f.obj.geometry?.dispose();f.obj.material?.dispose();}fx=[];for(const o of orbMap.values())disposeVisual(o);orbMap.clear();}
function drawOrbs(){
  const active=new Set();
  const interpolated=online?(remoteSample?.state?.grenades||remoteSample?.grenades):null;
  for(const g of state?.grenades||[]){
    if(g.id==null||![g.x,g.y,g.z].every(Number.isFinite))continue;
    active.add(g.id);let o=orbMap.get(g.id);
    if(!o){o=createWeaponModel('grenade');o.name='game-orb-'+g.id;scene.add(o);orbMap.set(g.id,o);}
    const q=interpolated?.find(r=>r.id===g.id)||g;
    o.position.set(q.x,q.y,q.z);o.rotation.y=clock()*1.8;
  }
  for(const [id,o] of orbMap)if(!active.has(id)){disposeVisual(o);orbMap.delete(id);}
}
function orbBurst(at){orbEffects?.play(at,settings);}

function returnMenu(){
  if(online){network.leave();online=false;}netPaused=false;exitLock();clearInputs();cancelPending=false;paused=false;state=null;room=null;display='menu';predicted=null;pending=[];lastSnapshot=null;remoteSample=null;
  removeActors();cleanEffects();viewModel.visible=false;menuActor.visible=true;scope?.update(false,'rifle',2);if(menuPreview){scene.remove(menuPreview);disposeVisual(menuPreview);menuPreview=null;}previewKind='menu';ui.showMenu();
}
function training(options={}){
  if(benchmark){const old=benchmark.original;benchmark=null;applySettings(old);}
  if(online){network.leave();online=false;}netPaused=false;
  trainingOptions={...options};trainingId='train-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);const names=[options.name||settings.name||'Player',msg('Бот','Bot')];
  state=createMatch({mode:'training',difficulty:options.difficulty||settings.difficulty||'normal',training:true,ids:['p1','p2'],names,camos:[options.camo||settings.camo,'urban'],seed:Math.floor(Math.random()*1e9)});
  localId='p1';startPlay(state);initialEquip=weaponSlot[options.weapon||settings.weapon]||1;
}
function startPlay(next){
  state=next;display='game';paused=false;clearInputs();cancelPending=false;lastRound=-1;lastPhase='';processedSeq=0;completedMatch=false;pending=[];predicted=null;remoteSample=null;firstPosition=true;doorState={};
  removeActors();cleanEffects();menuActor.visible=false;viewModel.visible=true;scope?.update(false,'rifle',2);
  resetLocalAngles();
  ui.showHUD();if(!online)dispatchEvents(state.events||[]);
}
function resetLocalAngles(){
  const p=state?.players?.[localId];if(p){yaw=p.yaw||0;pitch=p.pitch||0;prone=false;crouched=false;aimed=false;firstPosition=true;}
}
function localPlayer(){return online?(predicted||state?.players?.[localId]):state?.players?.[localId];}
function copyPlayer(p){return p?{...p,stats:{...p.stats}}:null;}
function onNet(ev){
  if(!ev)return;
  if(ev.type==='status'){ui.setConnection({status:ev.status,ping});if(online&&ev.status!=='connected'){netPaused=true;cancelPending=false;clearInputs();}return;}
  if(ev.type==='ping'){ping=Number(ev.ms);ui.setConnection({status:network.status,ping});return;}
  if(ev.type==='error'){ui.notify(ev.code||ev.message,'error');ui.setConnection({status:network.status,ping});return;}
  if(ev.type==='closed'||ev.type==='left'){if(online){online=false;returnMenu();}return;}
  if(ev.type==='room'){
    const prevId=room?.matchId;room=ev.room||ev;localId=room.selfId||room.localId||localId;ui.updateRoom?.({...room,localId});netPaused=room.status==='paused';if(netPaused){pending=[];cancelPending=false;clearInputs();ui.notify(msg('Очікування повторного з’єднання','Waiting for reconnection'),'info');}
    if(prevId!==undefined&&room.matchId!==prevId){processedSeq=0;pending=[];lastRound=-1;completedMatch=false;if(display==='game')state=null;display='lobby';}
    if(room.code){online=true; if(display!=='game'||room.status==='lobby'){display='lobby';ui.showLobby({...room,localId});}}
    return;
  }
  if(ev.type==='snapshot'&&ev.state){
    const wasRound=state?.round;const wasPhase=state?.phase;
    if(display!=='game'){startPlay(ev.state);online=true;}
    state=ev.state;
    const authoritative=state.players?.[localId];if(!authoritative)return;
    if(wasRound!==state.round||wasPhase==='matchOver'){pending=[];resetLocalAngles();}
    predicted=copyPlayer(authoritative);
    pending=pending.filter(f=>f.seq>Number(ev.ack||0)).slice(-45);
    if(state.phase==='active'&&!netPaused)for(const f of pending)movePlayer(predicted,f.frame,FIXED_DT,state.doors||{});
    predicted.yaw=yaw;predicted.pitch=pitch;
    lastSnapshot=ev;
    dispatchEvents(ev.events||state.events||[]);
  }
}
function onAction(type,payload={}){
  // UI action callback may be passed as object by alternate callers.
  if(typeof type==='object'){payload=type.payload||type;type=type.type;}
  switch(type){
    case 'settings':applySettings(payload.settings||payload);break;
    case 'training':audio.unlock();training(payload);break;
    case 'restartTraining':training(trainingOptions);break;
    case 'createRoom':audio.unlock();network.create(payload);break;
    case 'joinRoom':audio.unlock();network.join(payload.code,payload);break;
    case 'ready':network.ready(payload.ready!==false);break;
    case 'setMode':network.configure({mode:payload.mode});break;
    case 'configure':network.configure(payload);break;
    case 'leave':case 'menu':case 'returnMenu':returnMenu();break;
    case 'rematch':if(online)network.rematch();else training(trainingOptions);break;
    case 'resume':requestLock();break;
    case 'fullscreen':if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch?.(()=>{});break;
    case 'preview':showPreview(payload);break;
    case 'benchmark':beginBenchmark();break;
    case 'uiSound':audio.play('ui');break;
    case 'serverAddress': {try{const u=(payload.url||'').trim();if(u&&!/^wss?:\/\//i.test(u))throw Error('ws(s) URL required');network.disconnect();network=new DuelNetwork({url:u||undefined,onEvent:onNet});ui.setConnection('disconnected');}catch(e){ui.notify(e.message,'error');}break;}
    case 'connect':network.connect();break;
  }
}
function showPreview(payload){
  const kind=payload.kind||'menu',w=payload.weapon||settings.weapon,c=payload.camo||settings.camo;
  const changed=previewKind!==kind||previewWeapon!==w||previewCamo!==c;
  previewKind=kind;previewRotation=Number(payload.rotation)||0;previewWeapon=w;previewCamo=c;
  if(!changed)return;
  if(menuPreview){scene.remove(menuPreview);disposeVisual(menuPreview);menuPreview=null;}
  if(previewKind==='weapon'){
    menuPreview=createWeaponModel(w);scene.add(menuPreview);menuActor.visible=false;
  }else{
    menuActor.visible=true;updateActor(menuActor,{weapon:w,camo:c,stance:'stand',speed:0,moving:false},0.01);
  }
}
const BENCH_MS=1450;
function beginBenchmark(){
  if(display==='game'||benchmark)return;
  benchmark={start:performance.now(),stageStart:performance.now(),stage:0,samples:[],results:{},original:settings};
  applySettings({...settings,...qualityBundle(BENCHMARK_LEVELS[0]),dynamicScale:false});
  ui.setBenchmark?.({progress:0});
}
function finishBenchmark(now,dt){
  if(!benchmark)return;
  const elapsed=now-benchmark.stageStart;
  if(elapsed>300)benchmark.samples.push(dt*1000);
  ui.setBenchmark?.({progress:Math.min(1,(benchmark.stage+Math.min(1,elapsed/BENCH_MS))/BENCHMARK_LEVELS.length)});
  if(elapsed<BENCH_MS)return;
  const data=summarizeFrames(benchmark.samples);
  if(data)benchmark.results[BENCHMARK_LEVELS[benchmark.stage]]=data;
  benchmark.stage++;
  if(benchmark.stage<BENCHMARK_LEVELS.length){
    benchmark.samples=[];benchmark.stageStart=now;applySettings({...benchmark.original,...qualityBundle(BENCHMARK_LEVELS[benchmark.stage]),dynamicScale:false});return;
  }
  const done=benchmark,measured=recommendProfile(done.results);
  benchmark=null;applySettings(done.original);
  if(!measured){ui.setBenchmark?.({progress:1,error:msg('Недостатньо кадрів','Insufficient frames')});return;}
  ui.setBenchmark?.({progress:1,fps:Math.round(measured.fps),p95:measured.p95,preset:measured.preset});
}
function benchmarkCamera(now){
  if(!benchmark)return;
  const part=(now-benchmark.stageStart)/BENCH_MS;
  // Alternate a broad view and interior view of genuine scene geometry. The pose
  // is a render-only benchmark camera, unrelated to gameplay or collision.
  const a=part<.58?V(29,13,30):V(2,2.4,11);
  const b=part<.58?V(0,4,0):V(0,3,-8);
  camera.position.copy(a);camera.lookAt(b);camera.fov=65;camera.updateProjectionMatrix();
}
function dispatchEvents(events){
  for(const e of events){
    const seq=Number(e.seq||0);if(seq&&seq<=processedSeq)continue;processedSeq=Math.max(processedSeq,seq);
    const local=e.player===localId;
    audio.playGameEvent?.(e,state,localId);
    if(e.type==='shot'&&e.weapon!=='knife'&&e.weapon!=='grenade'){
      if(local){recoil=.06;flash=.075;}
      if(e.from&&e.to)gameTrace(e.from,e.to);
    }else if(e.type==='grenadeBurst')orbBurst(e.at);
  }
}
function surfaceAt(p){if(!p)return 'concrete';if(typeof world.surfaceAt==='function')return world.surfaceAt(p.x,p.y,p.z)||'concrete';const mat=WorldLayout.materialAt?.(p.x,p.z,p.y+.25);if(mat)return ({earth:'soil',tread:'metal',floor:'concrete',wetConcrete:'concrete',steel:'metal',paint:'metal',brick:'concrete'})[mat]||mat;return Math.abs(p.x)<23&&Math.abs(p.z)<18?'concrete':'grass';}
function gameTrace(from,to){
  if(settings.effects<=0)return;
  // Very brief abstract in-game visual feedback, not a ballistic model.
  const g=new THREE.BufferGeometry().setFromPoints([V(from.x,from.y,from.z),V(to.x,to.y,to.z)]);
  const o=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xe9c48e,transparent:true,opacity:.38}));
  scene.add(o);fx.push({obj:o,ttl:.045});
}
function tick(){
  if(!state||display!=='game')return;
  if(state.phase==='matchOver')return;
  if(paused&&!online)return;
  const local=localPlayer();
  // Local-only decorative model review, deliberately unrelated to game authority.
  if(!paused&&!netPaused&&state.phase==='active'&&local?.alive&&local.weapon==='knife'&&!orbContext()&&!local.throwLeft&&!local.equipLeft&&Math.hypot(local.vx||0,local.vz||0)<.1&&edge('inspect')&&clock()-inspectAt>.98){
    inspectCount++;inspectAt=clock();audio.play('knifeInspect');
  }
  const frame=inputFrame();
  if(!online&&state.phase==='active'&&initialEquip){if(!frame.slot)frame.slot=initialEquip;initialEquip=0;}
  if(online){
    if(netPaused||room?.status!=='playing'||network.status!=='connected')return;
    const seq=network.input(frame);
    if(Number.isFinite(seq)){if(frame.grenadeCancel)cancelPending=false;pending.push({seq,frame});if(pending.length>90)pending.shift();}
    if(predicted&&state.phase==='active')movePlayer(predicted,frame,FIXED_DT,state.doors||{});
  }else{
    stepMatch(state,{[localId]:frame},FIXED_DT);
    dispatchEvents(state.events||[]);
  }
}
function actorFor(id,p){
  let a=actorMap.get(id);
  if(!a){a=createActor({weapon:p.weapon,camo:p.camo||'woodland'});scene.add(a);actorMap.set(id,a);}
  return a;
}
function drawGame(dt){
  const me=localPlayer();if(!me)return;
  if(state.round!==lastRound){lastRound=state.round;resetLocalAngles();pending=[];cancelPending=false;firstPosition=true;if(!online)initialEquip=weaponSlot[trainingOptions.weapon||settings.weapon]||1;}
  if(state.phase!==lastPhase){
    lastPhase=state.phase;
    if(state.phase==='matchOver'&&!completedMatch){
      completedMatch=true;exitLock();paused=true;
      const winner=state.matchWinner||state.winner||state.winnerId||state.ids?.find(id=>state.scores?.[id]>=5)||null;
      const stats=state.players?.[localId]?.stats||{};
      ui.recordMatch?.({id:online?'online-'+room?.code+'-'+room?.matchId:trainingId,mode:state.mode,won:winner===localId,rounds:state.round,roundWins:state.scores?.[localId]||0,kills:stats.kills||0,deaths:stats.deaths||0,shots:stats.shots||0,hits:stats.hits||0,damage:stats.damage||0,seconds:state.elapsed||0,weapons:stats.weapons||stats.byWeapon||{}});
      ui.showResult({winnerId:winner,localId,players:state.players,scores:state.scores,mode:state.mode,seconds:state.elapsed,round:state.round,reason:state.finishReason||state.reason,room:online?room:null});
    }
  }
  if(online)remoteSample=network.sample(100);
  drawOrbs();
  const interp=remoteSample?.state?.players||remoteSample?.players||state.players;
  for(const [id,p] of Object.entries(state.players||{})){
    if(id===localId)continue;
    const a=actorFor(id,p),r=interp[id]||p;
    const t=clamp(dt*14,0,1);
    if(!a.userData.initialized){a.position.set(r.x,r.y,r.z);a.rotation.y=r.yaw||0;a.userData.initialized=true;}
    else{a.position.lerp(V(r.x,r.y,r.z),t);a.rotation.y+=wrap((r.yaw||0)-a.rotation.y)*t;}
    a.visible=true;
    updateActor(a,{...p,x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.rotation.y,weapon:p.weapon,camo:p.camo||room?.players?.find(q=>q.id===id)?.camo||'woodland',moving:Math.hypot(r.vx||0,r.vz||0)>.16,speed:Math.hypot(r.vx||0,r.vz||0),sprint:!!p.run,reload:!!p.reloadLeft,quality:settings.preset==='auto'?settings.autoPreset:settings.preset},dt);
  }
  for(const [id,open] of Object.entries(state.doors||{})){if(doorState[id]!==open){world.setDoor?.(id,open);doorState[id]=open;}}
  const p={...me,yaw,pitch};const eye=safeEyePosition(p,state.doors||{});
  const pos=Array.isArray(eye)?V(...eye):V(eye.x,eye.y,eye.z);
  const speed=Math.hypot(me.vx||0,me.vz||0);
  const sway=(settings.cameraMotion??.5)*Math.min(1,speed/3);
  pos.y+=Math.sin(clock()*(speed>3?12:8))*.022*sway;
  if(firstPosition||cameraEye.distanceTo(pos)>.7||!lineVisible({x:cameraEye.x,y:cameraEye.y,z:cameraEye.z},{x:pos.x,y:pos.y,z:pos.z},state.doors||{})){cameraEye.copy(pos);firstPosition=false;}else cameraEye.lerp(pos,clamp(dt*21,.1,1));
  camera.position.copy(cameraEye);
  camera.rotation.set(pitch+recoil*.35,yaw,-(Number(me.lean)||0)*.035,'YXZ');
  recoil*=Math.exp(-dt*12);flash=Math.max(0,flash-dt);
  const aiming=me.weapon!=='knife'&&!me.grenadeAim&&!orbContext()&&!me.throwLeft&&(isAiming()||!!me.aim);
  const scoped=aiming&&me.weapon==='scope';
  const baseFov=settings.fov||73,target=scoped?baseFov/zoom:aiming?baseFov*.83:baseFov;
  camera.fov=lerp(camera.fov,target,clamp(dt*14,0,1));camera.updateProjectionMatrix();
  const camo=room?.players?.find(q=>q.id===localId)?.camo||settings.camo;
  const lookDir=aimDir(yaw,pitch),nearSpace=traceWorld({x:cameraEye.x,y:cameraEye.y,z:cameraEye.z},{x:lookDir.x,y:lookDir.y,z:lookDir.z},.75,state.doors||{}).distance;
  const wallProximity=clamp(1-nearSpace/.75,0,1);
  updateViewModel(viewModel,{...me,camo,aim:aiming,aiming,weapon:me.weapon,stance:me.stance,speed,moving:speed>.1,sprint:!!me.run,reload:!!me.reloadLeft,recoil,flash,inspectCount,cameraMotion:settings.cameraMotion,wallProximity},dt);
  viewModel.visible=me.alive!==false&&!scoped&&state.phase!=='matchOver';
  scope?.update(scoped,me.weapon,zoom);
  const direction=aimDir(yaw,pitch);
  camera.position.copy(cameraEye);renderer.toneMappingExposure=lerp(renderer.toneMappingExposure,world.getExposureAt?.(me.x,me.z,me.y)||1.05,clamp(dt*1.6,0,1));
  audio.update(dt,{position:camera.position.toArray(),forward:direction.toArray(),up:[0,1,0],indoor:WorldLayout.indoorAt?.(me.x,me.z,me.y)??(Math.abs(me.x)<23&&Math.abs(me.z)<18?1:0),active:!paused&&!netPaused&&state.phase==='active',paused:paused||netPaused,stamina:clamp((me.stamina||0)/100,0,1)});
  if(performance.now()-lastHud>100){
    if(focusHint){focusHint.textContent=msg('Клацніть, щоб керувати мишею','Click to capture mouse');focusHint.hidden=locked||lockWanted||paused||state.phase==='matchOver';}
    ui.updateHUD({state,localId,fps:Math.round(fps),ping,mode:state.mode,scopeZoom:zoom,scopeActive:scoped,prompt:nearestDoor(me)});
    lastHud=performance.now();
  }
}
function nearestDoor(p){
  if(!p||!Array.isArray(WorldLayout.DOORS))return undefined;
  const d=nearDoor(p,state?.doors||{});
  return d?(state.doors?.[d.id]?'closeDoor':'openDoor'):undefined;
}
function drawMenu(dt,time){
  renderer.toneMappingExposure=lerp(renderer.toneMappingExposure,1.05,clamp(dt*3,0,1));
  const origin=WorldLayout.MENU_VIEW||{x:29,y:2.4,z:28,yaw:.7};
  const look=WorldLayout.MENU_TARGET||{x:0,y:2.2,z:0};
  const toObj=q=>Array.isArray(q)?{x:q[0],y:q[1],z:q[2]}:q;
  const base=toObj(origin.position||origin);
  const target=toObj(origin.target||look.position||look);
  if(previewKind==='weapon'&&menuPreview){
    const center=V(base.x||29,(base.y||2.4)-.4,(base.z||28)-3);
    menuPreview.position.copy(center);menuPreview.rotation.y=time*.22+previewRotation;
    const box=new THREE.Box3().setFromObject(menuPreview),mid=box.getCenter(V()),extent=Math.max(.35,box.getSize(V()).length());
    const dir=V(.65,.23,1).normalize();
    camera.position.copy(mid).addScaledVector(dir,extent*1.52);
    const side=V(dir.z,0,-dir.x).normalize();
    camera.lookAt(mid.clone().addScaledVector(side,-extent*.29));camera.fov=43;camera.updateProjectionMatrix();
  }else{
    const x=Number.isFinite(base.x)?base.x:29,z=Number.isFinite(base.z)?base.z:28;
    const isMenu=previewKind==='menu';const pos=V(x+Math.sin(time*.12)*.45,isMenu?1.45:Number(base.y)||2.4,z+Math.cos(time*.12)*.25);
    const point=V(Number(target.x)||0,isMenu?2.5:Number(target.y)||2.2,Number(target.z)||0);
    const forward=point.clone().sub(pos).normalize();
    const right=V(forward.z,0,-forward.x).normalize();
    // Display the character in the foreground without obscuring left-side menu.
    const actorPos=isMenu?V(25.39,0,26.58):Array.isArray(origin.avatar)?V(...origin.avatar):pos.clone().addScaledVector(forward,4.0).addScaledVector(right,-1.45);
    const ground=WorldLayout.floorHeightAt?.(actorPos.x,actorPos.z,2);
    actorPos.y=Number.isFinite(ground)?ground:0;
    menuActor.position.copy(actorPos);
    menuActor.rotation.y=Math.atan2(-(pos.x-actorPos.x),-(pos.z-actorPos.z))+.22+previewRotation;
    updateActor(menuActor,{weapon:previewKind==='camo'?previewWeapon:settings.weapon,camo:previewKind==='camo'?previewCamo:settings.camo,stance:'stand',moving:false,speed:0},dt);
    if(previewKind==='camo'){const chest=actorPos.clone().add(V(0,.92,0));const direction=pos.clone().sub(chest).normalize();camera.position.copy(chest).addScaledVector(direction,3.55);const side=V(direction.z,0,-direction.x).normalize();camera.lookAt(chest.clone().addScaledVector(side,-.75));camera.fov=43;}else{camera.position.copy(pos);camera.lookAt(point);camera.fov=isMenu?54:61;}camera.updateProjectionMatrix();
  }
  audio.update(dt,{position:camera.position.toArray(),forward:camera.getWorldDirection(V()).toArray(),up:[0,1,0],indoor:0,active:false,paused:false,stamina:1});
}
function loop(now){
  raf=requestAnimationFrame(loop);
  const dt=lastTime?clamp((now-lastTime)/1000,0,.1):1/60;lastTime=now;
  acc=Math.min(.12,acc+dt);
  while(acc>=FIXED_DT){tick();acc-=FIXED_DT;}
  const cap=Number(settings.fpsCap)||0;
  if(cap&&!benchmark&&now-lastRender+1<1000/cap)return;
  const rawRenderDt=lastRender?Math.max(.001,(now-lastRender)/1000):dt;const renderDt=clamp(rawRenderDt,0,.12);lastRender=now;
  frameMs=lerp(frameMs,rawRenderDt*1000,.065);fps=1000/Math.max(1,frameMs);
  if(settings.dynamicScale&&display==='game'&&Math.floor(now/1500)!==Math.floor((now-renderDt*1000)/1500)){
    const target=cap?Math.min(cap,60):60;const desired=fps<target*.82?adaptiveScale-.05:fps>target*.98?adaptiveScale+.03:adaptiveScale;
    const actual=clamp(desired,.65,1);if(actual!==adaptiveScale){adaptiveScale=actual;resize();}
  }
  if(previewLights)previewLights.visible=display!=='game'&&previewKind==='weapon';
  if(display==='game'&&state)drawGame(renderDt);else {if(focusHint)focusHint.hidden=true;drawMenu(renderDt,now/1000);}
  if(benchmark)benchmarkCamera(now);
  world.update(renderDt,now/1000);
  orbEffects?.update(paused&&!online?0:renderDt);
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.ttl-=renderDt;if(f.ttl<=0){scene.remove(f.obj);f.obj.geometry.dispose();f.obj.material.dispose();fx.splice(i,1);}}
  renderer.render(scene,camera);
  finishBenchmark(now,rawRenderDt);
}
try{startRenderer();}catch(e){fatal(msg('Не вдалося запустити 3D-гру: ','Could not start 3D game: ')+(e?.message||e));}
