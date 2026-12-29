/** Browser transport for SHADOW DUEL protocol 1. No network request for offline training.
 * Each control method resolves true/false; precise, localized failures also arrive through onEvent.
 * sample(ms) returns a read-only-for-the-caller presentation state, never feeds authority.
 */
const VERSION=1;
const MESSAGES={
  invalid_name:['Ім’я: 2–20 символів. Почніть з літери або цифри.','Use a name of 2–20 characters, starting with a letter or number.'],
  invalid_code:['Введіть шестизначний код кімнати.','Enter the six-digit room code.'],
  room_missing:['Кімнату з таким кодом не знайдено.','No room has that code.'],
  room_full:['У кімнаті вже двоє гравців.','Both seats are taken.'],
  room_expired:['Час життя кімнати минув. Створіть нову.','This room has expired. Create a new one.'],
  match_in_progress:['У цій кімнаті вже триває матч.','A match is already in progress.'],
  already_in_room:['Спочатку вийдіть із поточної кімнати.','Leave your current room first.'],
  not_in_room:['Ви не в кімнаті.','You are not in a room.'],
  not_in_lobby:['Це можна змінити лише в лобі.','This can only be changed in the lobby.'],
  not_finished:['Реванш доступний після матчу.','A rematch is available after the match.'],
  host_only:['Режим обирає власник кімнати.','Only the host can change the mode.'],
  need_players:['Потрібні два підключені гравці.','Two connected players are required.'],
  invalid_mode:['Цей мережевий режим недоступний.','That online mode is unavailable.'],
  invalid_camo:['Оберіть доступний камуфляж.','Choose an available camouflage.'],
  invalid_input:['Некоректна команда керування.','Invalid control input.'],
  stale_request:['Застарілий запит. Повторіть дію.','The request is stale. Please retry.'],
  bad_message:['Сервер не розпізнав повідомлення.','The server could not read that message.'],
  unknown_message:['Команду не підтримано.','Unsupported command.'],
  service_busy:['Сервер заповнений. Спробуйте пізніше.','The server is at capacity. Try again later.'],
  rate_limited:['Забагато запитів. Зачекайте мить.','Too many requests. Wait a moment.'],
  session_expired:['Сеанс завершився. Приєднайтеся знову.','The session expired. Join again.'],
  version_mismatch:['Версії клієнта й сервера різняться. Оновіть сторінку.','Client and server versions differ. Reload the page.'],
  server_unavailable:['Немає зв’язку з ігровим сервером. Перевірте його адресу.','Cannot reach the game server. Check its address.'],
  timeout:['Сервер не відповів вчасно.','The server did not respond in time.'],
  disconnected:['З’єднання з сервером втрачено.','The server connection was lost.'],
  invalid_url:['Потрібна адреса ігрового сервера ws:// або wss://.','A ws:// or wss:// game-server address is required.'],
  secure_url_required:['Для сторінки HTTPS потрібен захищений сервер wss://.','An HTTPS page requires a secure wss:// server.'],
  session_replaced:['Сеанс відкрито в іншому вікні.','This session was opened in another window.'],
  server_error:['У кімнаті сталася помилка. Спробуйте створити нову.','The room encountered a problem. Try creating another.'],
  server_shutdown:['Ігровий сервер вимкнено.','The game server has shut down.']
};
export function networkError(code,lang=globalThis.document?.documentElement?.lang||'uk'){const pair=MESSAGES[code]||MESSAGES.server_error;return pair[String(lang).toLowerCase().startsWith('en')?1:0];}
const now=()=>globalThis.performance?.now?.()??Date.now();
const errCode=code=>Object.assign(new Error(code),{code});
const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const thaw=(s,o)=>({...s,...o});
function freezeTree(value){
  const stack=[[value,0]];let left=4096;
  while(stack.length){const [node,depth]=stack.pop();
    if(--left<0||depth>20)throw Error('state tree bounds');
    if(node&&typeof node==='object'&&!Object.isFrozen(node)){
      for(const child of Object.values(node))stack.push([child,depth+1]);Object.freeze(node);
    }
  }return value;
}

const seat=id=>id==='p1'||id==='p2';
const roomCode=code=>typeof code==='string'&&/^\d{6}$/.test(code);
const phase=p=>['countdown','active','roundOver','matchOver'].includes(p);
const onlineMode=m=>['classic','sniper','pistol','realistic'].includes(m);
const camo=v=>['woodland','urban','digital','dark','ghillie'].includes(v);
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const tokenString=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
function validRoom(m){
  if(!roomCode(m.code)||!seat(m.selfId)||!seat(m.hostId)||!uint(m.matchId)||!onlineMode(m.mode)||!['lobby','playing','paused','results'].includes(m.status)||!Array.isArray(m.players)||m.players.length<1||m.players.length>2)return false;
  if(m.revision!==undefined&&!uint(m.revision))return false;
  return new Set(m.players.map(p=>p?.id)).size===m.players.length&&m.players.some(p=>p?.id===m.selfId)&&m.players.some(p=>p?.id===m.hostId)&&m.players.every(p=>object(p)&&seat(p.id)&&typeof p.name==='string'&&p.name.length<=40&&camo(p.camo)&&typeof p.ready==='boolean'&&typeof p.connected==='boolean');
}
const virtualId=id=>typeof id==='string'&&id.length>0&&id.length<=96;
const presentationPoint=v=>object(v)&&['x','y','z'].every(k=>Number.isFinite(v[k])&&Math.abs(v[k])<=100000);
function validEvent(e){
  if(!object(e)||!uint(e.seq)||!uint(e.tick)||typeof e.type!=='string'||e.type.length>32)return false;
  switch(e.type){
    case 'grenadeAim':return seat(e.player)&&typeof e.active==='boolean'&&typeof e.reason==='string'&&e.reason.length<=48;
    case 'grenadeThrow':return seat(e.player)&&virtualId(e.grenadeId)&&presentationPoint(e.from)&&presentationPoint(e.to);
    case 'grenadeBounce':return seat(e.player)&&virtualId(e.grenadeId)&&presentationPoint(e.at);
    case 'grenadeBurst':return seat(e.player)&&virtualId(e.grenadeId)&&presentationPoint(e.at)&&Number.isFinite(e.radius)&&e.radius>=0&&e.radius<=1000;
    default:return true;
  }
}
function validSnapshot(m){
  const s=m.state;
  if(!uint(m.serial)||!uint(m.matchId)||!uint(m.ack)||!Number.isFinite(m.serverTime)||!object(s)||!uint(s.tick)||!uint(s.round)||!Number.isFinite(s.clock)||!Number.isFinite(s.phaseTime)||
    !onlineMode(s.mode)||!object(s.scores)||!object(s.doors)||!object(s.players)||!Array.isArray(s.ids)||s.ids.length!==2||!s.ids.includes('p1')||!s.ids.includes('p2')||!phase(s.phase)||
    !Array.isArray(m.events)||m.events.length>128||!m.events.every(validEvent))return false;
  if(s.grenades!==undefined){
    const g=s.grenades;if(!Array.isArray(g)||g.length>64||!g.every(o=>object(o)&&virtualId(o.id)&&seat(o.owner)&&['x','y','z','vx','vy','vz','left'].every(k=>Number.isFinite(o[k]))&&o.left>=0&&typeof o.settled==='boolean')||new Set(g.map(o=>o.id)).size!==g.length)return false;
  }
  return s.ids.every(id=>{
    const p=s.players[id];
    return object(p)&&p.id===id&&['x','y','z','yaw','pitch','hp','ammo','stamina','eyeHeight'].every(k=>Number.isFinite(p[k]))&&typeof p.alive==='boolean'&&object(p.stats)&&uint(s.scores[id])&&
      (p.grenadeAim===undefined||typeof p.grenadeAim==='boolean')&&(p.grenades===undefined||uint(p.grenades)&&p.grenades<=64)&&(p.throwCount===undefined||uint(p.throwCount))&&(p.throwLeft===undefined||Number.isFinite(p.throwLeft)&&p.throwLeft>=0);
  });
}
export function resolveEndpoint(raw,location=globalThis.location){
  const v=String(raw??'').trim();
  if(!v){
    if(!location||!['http:','https:'].includes(location.protocol))return null;
    const base=new URL(location.pathname||'/',location.protocol+'//'+location.host);
    const endpoint=new URL('./ws',base);
    endpoint.protocol=location.protocol==='https:'?'wss:':'ws:';
    return endpoint.href;
  }
  if(!/^wss?:\/\//i.test(v))throw errCode('invalid_url');
  let u;try{u=new URL(v);}catch{throw errCode('invalid_url');}
  if(!['ws:','wss:'].includes(u.protocol)||!u.host||u.username||u.password||u.hash||u.search)throw errCode('invalid_url');
  if(location?.protocol==='https:'&&u.protocol!=='wss:')throw errCode('secure_url_required');
  if(u.pathname==='/')u.pathname='/ws';return u.href;
}
// Delta is an optional wire encoding only: consumers always receive the exact full state.
function applyPatch(base,patch,depth=0,budget={left:384}){
  if(depth>8||--budget.left<0)throw Error('patch bounds');
  if(patch===null||typeof patch!=='object'||Array.isArray(patch))return patch;
  const obj=base&&typeof base==='object'&&!Array.isArray(base)?{...base}:{};
  for(const [key,value] of Object.entries(patch)){
    if(key==='__proto__'||key==='prototype'||key==='constructor')throw Error('invalid patch key');
    obj[key]=applyPatch(obj[key],value,depth+1,budget);
  }
  return obj;
}
function blendAngle(a,b,f){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;}
/** Pure interpolation helper. Never extrapolates, and never blends across a respawn/round. */
export function interpolateSnapshots(a,b,serverTime){
  if(!a)return null;if(!b||a===b)return a.state;
  if(a.code!==b.code||a.matchId!==b.matchId||a.state.round!==b.state.round||a.state.phase!==b.state.phase)return serverTime>=b.serverTime?b.state:a.state;
  const span=b.serverTime-a.serverTime;if(span<=0)return b.state;
  const f=cap((serverTime-a.serverTime)/span,0,1);if(f===1)return b.state;if(f===0)return a.state;
  const players={...a.state.players};
  for(const [id,p] of Object.entries(a.state.players)){
    const q=b.state.players?.[id];if(!q||p.alive!==q.alive||Math.hypot((q.x??0)-(p.x??0),(q.y??0)-(p.y??0),(q.z??0)-(p.z??0))>5)continue;
    const r={...p};for(const k of ['x','y','z','vx','vy','vz','pitch','eyeHeight','bodyHeight','lean','stride','gait','gaitPhase'])if(Number.isFinite(p[k])&&Number.isFinite(q[k]))r[k]=p[k]+(q[k]-p[k])*f;
    if(Number.isFinite(p.yaw)&&Number.isFinite(q.yaw))r.yaw=blendAngle(p.yaw,q.yaw,f);players[id]=r;
  }
  const view={players};
  if(Array.isArray(a.state.grenades)&&Array.isArray(b.state.grenades)){
    const after=new Map(b.state.grenades.map(g=>[g.id,g]));
    view.grenades=a.state.grenades.map(g=>{
      const q=after.get(g.id);if(!q||q.owner!==g.owner)return g;
      const out={...g};
      for(const k of ['x','y','z','left'])if(Number.isFinite(g[k])&&Number.isFinite(q[k]))out[k]=g[k]+(q[k]-g[k])*f;
      return out;
    });
  }
  return thaw(a.state,view);
}
export class DuelNetwork extends EventTarget {
  constructor({url,onEvent,WebSocketImpl=globalThis.WebSocket,storage=undefined,location=globalThis.location,lang,autoResume=true,compact=true,connectTimeout=6500,pingInterval=3000}={}){
    super();this.onEvent=onEvent;this.wsImpl=WebSocketImpl;this.lang=lang;
    this.compact=!!compact;this.supportsInventory4=false;this.supportsGrenadeSelection=false;this.legacyActionHeld=false;this.legacySelectionHeld=false;this.legacyWarnAt=-Infinity;this.resyncPending=false;this.setupError=null;try{this.url=resolveEndpoint(url,location);}catch(e){this.url=null;this.setupError=e.code||'invalid_url';}
    try{this.storage=storage===undefined?globalThis.sessionStorage:storage;}catch{this.storage=null;}
    this.writer=globalThis.crypto?.randomUUID?.()||String(Date.now())+'.'+Math.random();this.inheritedWriter=null;this.leaving=null;
    this.key='shadowduel.session.1.'+(this.url||'');this.connectTimeout=connectTimeout;this.pingInterval=pingInterval;
    this.status='disconnected';this.room=null;this.latest=null;this.frames=[];this.pending=new Map();this.eventMatch=-1;this.eventCursor=-1;this.lastResync=0;this.jitter=0;this.lastArrival=0;this.sequence=0;this.nextReq=0;
    this.token=null;this.selfId=null;this.expectedCode=null;this.ws=null;this.promise=null;this.desired=false;this.grace=25000;this.retryAt=0;this.attempt=0;this.retryTimer=null;this.pinger=null;this.measurements=new Map();this.ping=null;this.clockOffset=0;this.clockReady=false;this.bestPings=[];this.ignoreRoom=false;this.freshEpoch=0;
    this.visibility=()=>{if(globalThis.document?.visibilityState==='visible'&&this.room&&this.isOpen){this.request('sync');this._ping();}};
    this.visibilityBound=false;
    // Keep an active seat across a same-tab reload; no stored seat means zero networking on launch.
    if(autoResume&&this.url){let saved;try{saved=JSON.parse(this.storage?.getItem(this.key)||'null');}catch{}
      if(tokenString(saved?.token)&&Number.isFinite(saved.t)&&Date.now()-saved.t<86400000){
        this.inheritedWriter=saved.owner??null;this.token=saved.token;this.retryAt=Date.now()+this.grace;queueMicrotask(()=>{if(this.token&&!this.desired)this.connect();});
      }
    }
  }
  get isOpen(){return !!this.ws&&this.ws.readyState===1;}
  get hasSession(){return !!this.token;}
  _emit(m){
    if(m.type==='error')m={...m,message:networkError(m.code,this.lang)};
    const e=new Event(m.type);Object.defineProperty(e,'detail',{value:m});this.dispatchEvent(e);this.onEvent?.(m);
  }
  _status(s){if(this.status!==s){this.status=s;this._emit({type:'status',status:s});}}
  _save(){
    try{
      if(this.token){this.storage?.setItem(this.key,JSON.stringify({token:this.token,t:Date.now(),owner:this.writer}));this.inheritedWriter=null;}
      else{const current=JSON.parse(this.storage?.getItem(this.key)||'null');
        // A replaced tab must not delete its successor's persisted resume handle.
        if(current&&(current.owner===this.writer||this.inheritedWriter&&current.owner===this.inheritedWriter))this.storage?.removeItem(this.key);
        this.inheritedWriter=null;
      }
    }catch{}
  }
  _clearSession(){this.token=null;this.selfId=null;this.expectedCode=null;this.eventMatch=-1;this.eventCursor=-1;this.jitter=0;this.lastArrival=0;this.room=null;this.latest=null;this.frames=[];this.sequence=0;this.retryAt=0;this.resyncPending=false;this._save();}
  _send(m){if(!this.isOpen)return false;try{this.ws.send(JSON.stringify(m));return true;}catch{return false;}}
  _resync(){
    const t=now();
    if(!this.isOpen||!this.room||this.ignoreRoom||(this.resyncPending&&t-this.lastResync<1500)||t-this.lastResync<200)return;
    this.lastResync=t;this.resyncPending=this._send({type:'sync'});
  }
  _settle(req,ok){const p=this.pending.get(req);if(!p)return;clearTimeout(p.timer);this.pending.delete(req);p.resolve(ok);}
  _allFailed(){for(const id of this.pending.keys())this._settle(id,false);}
  _ping(){
    if(!this.isOpen)return;const t=Date.now();if(this.measurements.has(t))return;
    if(this.measurements.size>=5)this.measurements.delete(this.measurements.keys().next().value);
    this.measurements.set(t,{now:now(),time:t});this._send({type:'ping',t});
  }
  _pong(m){
    const sample=this.measurements.get(m.t);if(!sample||!Number.isFinite(m.serverTime))return;this.measurements.delete(m.t);
    const rtt=cap(now()-sample.now,0,60000),offset=m.serverTime-(sample.time+rtt*.5);
    this.bestPings.push({rtt,offset});if(this.bestPings.length>6)this.bestPings.shift();
    const best=this.bestPings.reduce((a,b)=>a.rtt<=b.rtt?a:b);
    this.clockOffset=this.clockReady?this.clockOffset*.75+best.offset*.25:best.offset;this.clockReady=true;
    this.ping=this.ping===null?rtt:this.ping*.72+rtt*.28;this._emit({type:'ping',ms:Math.round(this.ping)});
  }
  connect(){
    this.desired=true;if(this.status==='connected'&&this.isOpen)return Promise.resolve(true);
    if(this.promise)return this.promise;
    if(!this.url||!this.wsImpl){this._emit({type:'error',code:this.setupError||(!this.url?'invalid_url':'server_unavailable')});return Promise.resolve(false);}
    clearTimeout(this.retryTimer);this.retryTimer=null;this._status(this.token?'reconnecting':'connecting');
    if(!this.visibilityBound&&globalThis.document?.addEventListener){globalThis.document.addEventListener('visibilitychange',this.visibility);this.visibilityBound=true;}
    let settle;this.promise=new Promise(resolve=>{settle=resolve;});const result=this.promise;
    let ws,timer,opened=false,settled=false,openingError=null,resumeAwait=false;
    const done=ok=>{if(settled)return;settled=true;clearTimeout(timer);this.promise=null;settle(ok);};
    this.endOpening=done;
    try{ws=new this.wsImpl(this.url);}catch{done(false);this._status('disconnected');this._emit({type:'error',code:'server_unavailable'});return result;}
    this.ws=ws;
    timer=setTimeout(()=>{if(this.ws!==ws)return;done(false);openingError='timeout';if(!this.token)this._emit({type:'error',code:'timeout'});try{ws.close();}catch{}},this.connectTimeout);
    ws.addEventListener('message',ev=>{
      if(this.ws!==ws)return;let m;
      try{const raw=typeof ev.data==='string'?ev.data:String(ev.data);if(raw.length>131072)return;m=JSON.parse(raw);}catch{return;}
      if(!m||typeof m.type!=='string')return;
      if(m.type==='hello'){
        if(opened)return;
        if(m.version!==VERSION){this.desired=false;this._emit({type:'error',code:'version_mismatch'});done(false);ws.close();return;}
        opened=true;this.grace=cap(m.graceMs||25000,75,120000);this.supportsInventory4=Array.isArray(m.features)&&m.features.includes('virtual-items1');this.supportsGrenadeSelection=this.supportsInventory4&&m.features.includes('virtual-selection1');this.legacyActionHeld=false;this.legacySelectionHeld=false;
        if(Number.isFinite(m.serverTime)&&!this.clockReady)this.clockOffset=m.serverTime-Date.now();
        this._send({type:'hello',version:VERSION,delta:this.compact&&Array.isArray(m.features)&&m.features.includes('delta1')?1:0});const token=this.token;
        resumeAwait=!!token;
        if(token)this._send({type:'resume',token});
        else{this.attempt=0;this.retryAt=0;this._status('connected');done(true);}
        clearInterval(this.pinger);this.pinger=setInterval(()=>this._ping(),this.pingInterval);this._ping();return;
      }
      if(!opened)return;
      if(m.type==='pong'){this._pong(m);return;}
      if(m.type==='ok'){this._settle(m.req,true);return;}
      if(m.type==='error'){
        if(m.code==='session_expired'){this._clearSession();this._emit({type:'closed',reason:m.code});if(resumeAwait){resumeAwait=false;this._status('connected');done(false);}}
        if(m.req){if(!this.pending.has(m.req))return;this._settle(m.req,false);}this._emit(m);return;
      }
      if(m.type==='session'){
        if(this.ignoreRoom||!tokenString(m.token)||!roomCode(m.code)||!seat(m.selfId)||m.ack!==undefined&&!uint(m.ack))return;
        this.expectedCode=m.code;this.token=m.token;this.selfId=m.selfId;this.grace=m.graceMs||this.grace;this.sequence=Math.max(this.sequence,m.ack||0);this.attempt=0;this.retryAt=0;this._save();
        // Token deliberately remains private to this transport and tab storage; never log or broadcast it.
        this._emit({type:'session',selfId:this.selfId,code:m.code,resumed:!!m.resumed});return;
      }
      if(m.type==='room'){
        if(this.ignoreRoom||!validRoom(m)||m.selfId!==this.selfId||m.code!==this.expectedCode)return;
        const before=this.room;
        if(before&&before.code===m.code&&!resumeAwait&&(m.matchId<before.matchId||uint(m.revision)&&uint(before.revision)&&m.revision<=before.revision))return;
        try{freezeTree(m);}catch{return;}
        if(before&&(before.matchId!==m.matchId||before.code!==m.code||m.status==='lobby'&&before.status!=='lobby')){this.frames=[];this.latest=null;this.eventCursor=-1;this.eventMatch=-1;}
        this.room=m;this.selfId=m.selfId;
        if(resumeAwait){this.frames=[];this.latest=null;this.resyncPending=false;resumeAwait=false;this._status('connected');done(true);}
        this._emit(m);return;
      }
      if(m.type==='delta'){
        if(this.ignoreRoom||!this.room||this.room.status==='lobby'||m.code!==this.room.code||m.matchId!==this.room.matchId||!uint(m.serial)||!uint(m.base)||m.serial<=m.base)return;
        const old=this.latest;
        if(old?.matchId===m.matchId&&m.serial<=old.serial)return;
        if(!old||old.matchId!==m.matchId||old.serial!==m.base){this._resync();return;}
        try{
          if(!m.patch||typeof m.patch!=='object'||Array.isArray(m.patch))throw Error('invalid patch');
          const state=applyPatch(old.state,m.patch);state.events=m.events;
          m={type:'snapshot',code:m.code,matchId:m.matchId,serial:m.serial,serverTime:m.serverTime,status:m.status,ack:m.ack,events:m.events,state};
        }catch{this._resync();return;}
      }
      if(m.type==='snapshot'){
        if(this.ignoreRoom||!this.room||this.room.status==='lobby'||m.code!==this.room.code||m.matchId!==this.room.matchId)return;
        if(!validSnapshot(m)){this._resync();return;}
        try{m.state.events=m.events;freezeTree(m.state);freezeTree(m.events);}catch{this._resync();return;}
        const old=this.latest;if(old?.matchId===m.matchId&&(m.serial<=old.serial||m.state.tick<old.state.tick))return;
        if(!old||old.matchId!==m.matchId||old.state.round!==m.state.round||old.state.phase!==m.state.phase)this.frames=[];
        const arrival=now();
        if(old?.matchId===m.matchId&&old.state.round===m.state.round&&this.lastArrival&&m.serverTime>old.serverTime){
          const drift=Math.min(250,Math.abs((arrival-this.lastArrival)-(m.serverTime-old.serverTime)));
          this.jitter=this.jitter*.88+drift*.12;
        }else this.jitter=0;
        this.lastArrival=arrival;this.resyncPending=false;this.latest=m;this.frames.push(m);if(this.frames.length>32)this.frames.shift();
        if(this.eventMatch!==m.matchId){this.eventMatch=m.matchId;this.eventCursor=-1;}
        // State remains byte-for-byte compatible with the full-snapshot stream. Emit each
        // transient audiovisual event once; room resync never replays an old animation.
        const events=m.events.filter(e=>{if(e.seq<=this.eventCursor)return false;this.eventCursor=e.seq;return true;});
        this._emit({...m,events});return;
      }
      if(m.type==='left'||m.type==='closed'){if(m.code&&m.code!==this.expectedCode)return;this._clearSession();this._emit(m);if(m.type==='closed'&&!this.ignoreRoom)this._emit({type:'error',code:m.reason});return;}
    });
    ws.addEventListener('error',()=>{}); // The close path reports a single actionable outcome.
    ws.addEventListener('close',()=>{
      if(this.ws!==ws)return;const waiting=!opened,manual=!this.desired;
      done(false);this.ws=null;clearInterval(this.pinger);this.lastResync=0;this.resyncPending=false;this.measurements.clear();this.bestPings=[];this.ping=null;this._allFailed();
      if(this.desired&&this.token){
        if(!this.retryAt)this.retryAt=Date.now()+this.grace;
        if(Date.now()<this.retryAt){
          this._status('reconnecting');const gap=Math.min(3000,350*2**Math.min(4,this.attempt++),Math.max(30,this.retryAt-Date.now()));
          this.retryTimer=setTimeout(()=>{if(this.desired&&this.token)this.connect();},gap);return;
        }
        this._clearSession();this._emit({type:'closed',reason:'session_expired'});this._emit({type:'error',code:'session_expired'});
      }else if(!manual&&waiting&&!openingError)this._emit({type:'error',code:'server_unavailable'});
      this._status('disconnected');
    });
    return result;
  }
  async request(type,fields={}){
    if(!(await this.connect()))return false;
    const req=++this.nextReq;
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{this._settle(req,false);this._emit({type:'error',code:'timeout'});},this.connectTimeout);
      this.pending.set(req,{resolve,timer});
      if(!this._send({...fields,type,req})){this._settle(req,false);this._emit({type:'error',code:'disconnected'});}
    });
  }
  create({name,camo,mode}={}){const run=()=>{this.ignoreRoom=false;return this.request('create',{name,camo,mode});};return this.leaving?this.leaving.then(run):run();}
  join(code,{name,camo}={}){const run=()=>{this.ignoreRoom=false;return this.request('join',{code,name,camo});};return this.leaving?this.leaving.then(run):run();}
  configure({name,camo,mode}={}){return this.request('configure',{name,camo,mode});}
  ready(value=true,{loaded=true}={}){return this.request('ready',{ready:!!value,loaded:!!loaded});}
  rematch(){return this.request('rematch');}
  input(frame){
    if(!this.isOpen||this.status!=='connected'||this.ignoreRoom||this.room?.status!=='playing'||this.ws.bufferedAmount>131072)return null;
    let wireFrame=frame;
    if(object(frame)&&(!this.supportsInventory4||!this.supportsGrenadeSelection)){
      // Older v1 endpoints do not know the new keys; preserve ordinary controls
      // without silently claiming the newer selection action was accepted.
      const quick=frame.grenade===true,selection=frame.grenadeSelect===true||frame.grenadeConfirm===true||frame.grenadeCancel===true;
      const unsupported=!this.supportsInventory4&&(frame.slot===4||quick&&!this.legacyActionHeld)||!this.supportsGrenadeSelection&&selection&&!this.legacySelectionHeld;
      if(unsupported&&now()-this.legacyWarnAt>=1000){this.legacyWarnAt=now();this._emit({type:'error',code:'version_mismatch'});}
      this.legacyActionHeld=quick;this.legacySelectionHeld=selection;wireFrame={...frame};
      if(!this.supportsInventory4){delete wireFrame.grenade;if(wireFrame.slot===4)wireFrame.slot=0;}
      if(!this.supportsGrenadeSelection){delete wireFrame.grenadeSelect;delete wireFrame.grenadeConfirm;delete wireFrame.grenadeCancel;}
    }
    const seq=++this.sequence;if(!this._send({type:'input',seq,matchId:this.room.matchId,round:this.latest?.state?.round,frame:wireFrame}))return null;return seq;
  }
  sample(delay=100){
    const f=this.frames;if(!f.length)return null;
    const requested=cap(Number(delay)||0,0,350);
    const adaptive=requested>0&&Number.isFinite(this.ping)?Math.max(requested,this.ping*.5+55+Math.min(90,this.jitter*2)):requested;
    const target=Date.now()+this.clockOffset-cap(adaptive,0,350);
    let i=0;while(i+1<f.length&&f[i+1].serverTime<=target)i++;
    return interpolateSnapshots(f[i],f[i+1],target);
  }
  leave(){
    if(this.leaving)return this.leaving;this.ignoreRoom=true;clearTimeout(this.retryTimer);
    if(!this.isOpen||!this.room){this.disconnect();return Promise.resolve(true);}
    const socket=this.ws;
    const pending=this.request('leave').then(ok=>{if(this.ws===socket)this.disconnect();return ok;}).finally(()=>{if(this.leaving===pending)this.leaving=null;});
    this.leaving=pending;return pending;
  }
  disconnect(){
    this.desired=false;this.ignoreRoom=true;clearTimeout(this.retryTimer);clearInterval(this.pinger);
    const ws=this.ws;if(this.isOpen&&this.room)this._send({type:'leave'});
    this.ws=null;this.endOpening?.(false);if(ws){try{ws.close(1000,'leave');}catch{}}
    this._allFailed();this._clearSession();this.measurements.clear();this.bestPings=[];this.ping=null;
    if(this.visibilityBound){globalThis.document?.removeEventListener('visibilitychange',this.visibility);this.visibilityBound=false;}
    this._status('disconnected');
  }
}
