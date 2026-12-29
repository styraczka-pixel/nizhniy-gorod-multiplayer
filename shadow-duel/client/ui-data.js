/* SHADOW DUEL / Field interface. All values here describe the game, not real equipment. */
export const LEVELS=['potato','low','medium','high','ultra'];
export const PRESETS=[...LEVELS,'auto','custom'];
export const MODES=['classic','sniper','pistol','realistic'];
export const DIFF=['easy','normal','hard'];
export const CAMOS=['woodland','urban','digital','dark','ghillie'];
export const WEAPONS=['rifle','scope','sidearm','knife'];
export const STAT_ITEMS=[...WEAPONS,'grenade'];
export const PREVIEW_ITEMS=[...STAT_ITEMS];
export const modeAllowsExtras=m=>['classic','realistic','training'].includes(m);
export const LOADOUT={rifle:'AK-74',scope:'AWM',sidearm:'Glock 17',knife:'Butterfly knife',grenade:'Grenades'};
export const CAMO_NAMES={woodland:'Woodland',urban:'Urban',digital:'Digital Camo',dark:'Dark Tactical',ghillie:'Ghillie Suit'};
export const FPS=[30,60,90,120,144,240,0], RES=[0,720,900,1080,1440,2160], FILTER=[1,2,4,8,16];
export const CONTROLS={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',jump:'Space',crouch:'KeyC',prone:'KeyZ',leanLeft:'KeyQ',leanRight:'KeyE',reload:'KeyR',interact:'KeyF',slot1:'Digit1',slot2:'Digit2',slot3:'Digit3',slot4:'Digit4',grenadeSelect:'KeyG',inspect:'KeyI',fire:'Mouse0',aim:'Mouse2',zoomIn:'WheelUp',zoomOut:'WheelDown',scoreboard:'Tab',pause:'Escape'};
export const QUALITIES={potato:[.55,0,0,0,0,1],low:[.7,1,1,1,1,2],medium:[.85,2,2,2,2,4],high:[1,3,3,3,3,8],ultra:[1,3,3,3,3,16]};
export const qualityBundle=k=>{let [renderScale,shadow,vegetation,effects,texture,anisotropy]=QUALITIES[k]||QUALITIES.low;return {renderScale,shadow,vegetation,effects,texture,anisotropy,fog:true}};
export const defaults=()=>({v:1,setupDone:false,serverURL:'',lang:'uk',name:'',camo:'woodland',weapon:'rifle',difficulty:'normal',mode:'classic',preset:'low',autoPreset:'low',...qualityBundle('low'),resolution:0,dynamicScale:false,fov:76,fpsCap:60,showFPS:false,showPing:true,grenadeHints:true,sensitivity:1,aimSensitivity:.72,scopeSensitivity:.5,invertY:false,cameraMotion:.65,aimToggle:false,crouchToggle:false,muted:false,volume:{master:.8,weapon:.75,footstep:.8,environment:.6,character:.75,ui:.55},bindings:{...CONTROLS}});
export const SKEY='shadow-duel.ui.settings.v1',TKEY='shadow-duel.ui.stats.v1';
const num=(v,d,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
const pick=(v,d,arr)=>arr.includes(v)?v:d;
const flag=(v,d)=>typeof v==='boolean'?v:d;
const bools=['setupDone','fog','dynamicScale','showFPS','showPing','grenadeHints','invertY','aimToggle','crouchToggle','muted'];
export const safeName=n=>typeof n==='string'?Array.from(n.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().replace(/ +/g,' ')).slice(0,20).join(''):'';
export const keyCodeOK=v=>typeof v==='string' && /^(?:Key[A-Z]|Digit[0-9]|Numpad(?:[0-9]|Add|Multiply|Subtract|Divide|Decimal|Enter)|Arrow(?:Up|Down|Left|Right)|(?:Shift|Alt|Control)(?:Left|Right)|(?:Mouse[0-4])|(?:Wheel(?:Up|Down))|Space|Tab|Escape|Enter|Backspace|CapsLock|Bracket(?:Left|Right)|Semicolon|Quote|Comma|Period|Slash|Backslash|Equal|Minus|Backquote|Home|End|Page(?:Up|Down)|Insert|Delete)$/.test(v);
export const bindingAllowed=(action,code)=>Object.hasOwn(CONTROLS,action)&&keyCodeOK(code)&&(!code.startsWith('Wheel')||action==='zoomIn'||action==='zoomOut')&&(code!=='Escape'||action==='pause');
export function sanitize(x){let d=defaults();if(!x||x.v!==1)return d;
 for(const field of bools)d[field]=flag(x[field],d[field]);
 for(const [k,a] of Object.entries({lang:['uk','en'],camo:CAMOS,weapon:WEAPONS,difficulty:DIFF,mode:MODES,preset:PRESETS,autoPreset:LEVELS,anisotropy:FILTER,resolution:RES,fpsCap:FPS}))d[k]=pick(x[k],d[k],a);
 d.name=safeName(x.name);try{const u=new URL(String(x.serverURL));if(['ws:','wss:'].includes(u.protocol)&&!u.username&&!u.password&&!u.search&&!u.hash&&u.href.length<=512)d.serverURL=u.href}catch{};for(const [k,a] of Object.entries({renderScale:[.5,1],fov:[55,100],sensitivity:[.2,3],aimSensitivity:[.2,2],scopeSensitivity:[.2,2],cameraMotion:[0,1]}))d[k]=num(x[k],d[k],...a);
 for(const k of ['shadow','vegetation','effects','texture'])d[k]=Math.round(num(x[k],d[k],0,3));
 if(x.volume)for(const k of Object.keys(d.volume))d.volume[k]=num(x.volume[k],d.volume[k],0,1);
 if(x.bindings&&typeof x.bindings==='object'){
   const prior={...x.bindings};if(!Object.hasOwn(prior,'grenadeSelect')&&Object.hasOwn(prior,'grenade'))prior.grenadeSelect=prior.grenade;const keys=Object.keys(CONTROLS),added=['slot4','grenadeSelect','inspect'],legacy=keys.filter(k=>!added.includes(k)),saved=keys.filter(k=>Object.hasOwn(prior,k));
   if(legacy.every(k=>saved.includes(k))&&saved.every(k=>bindingAllowed(k,prior[k]))&&new Set(saved.map(k=>prior[k])).size===saved.length){
     d.bindings=Object.fromEntries(saved.map(k=>[k,prior[k]]));const used=new Set(Object.values(d.bindings));
     const fallbacks=['Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','KeyH','KeyJ','KeyK','KeyL','KeyV','KeyB','KeyN','KeyM','KeyT','KeyU','KeyI','KeyO','KeyP','KeyY','KeyX','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Numpad0','Numpad1','Numpad2','Numpad3','Numpad4','Numpad5','Numpad6','Numpad7','Numpad8','Numpad9'];
     for(const k of keys.filter(k=>!saved.includes(k))){const code=[CONTROLS[k],...fallbacks].find(c=>!used.has(c)&&bindingAllowed(k,c));if(code){d.bindings[k]=code;used.add(code)}else{d.bindings={...CONTROLS};break}}
     d.bindings=Object.fromEntries(keys.map(k=>[k,d.bindings[k]]));
   }
 }
 return d}
export const READ=(k)=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
export const WRITE=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
export const statFields=['played','won','lost','rounds','roundWins','kills','deaths','shots','hits','damage','seconds'];
export const emptySet=()=>({...Object.fromEntries(statFields.map(k=>[k,0])),weapons:Object.fromEntries(STAT_ITEMS.map(w=>[w,{shots:0,hits:0,kills:0}]))});
export function sanitizeStats(x){let result={v:1,online:emptySet(),training:emptySet(),ids:[]};if(x?.v!==1)return result;for(const m of ['online','training']){for(const k of statFields)result[m][k]=num(x[m]?.[k],0,0,1e13);for(const w of STAT_ITEMS)for(const k of ['shots','hits','kills'])result[m].weapons[w][k]=num(x[m]?.weapons?.[w]?.[k],0,0,1e13)}result.ids=Array.isArray(x.ids)?x.ids.filter(id=>typeof id==='string'&&id.length>0&&id.length<160).slice(-2000):[];return result}
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const clock=s=>Number.isFinite(s)?`${Math.floor(Math.max(0,Math.ceil(s))/60)}:${String(Math.max(0,Math.ceil(s))%60).padStart(2,'0')}`:'–:––';
export const knownMs=v=>Number.isFinite(v)&&v>=0?Math.round(v):'–';
