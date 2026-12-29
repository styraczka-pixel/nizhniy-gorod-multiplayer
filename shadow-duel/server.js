/**
 * SHADOW DUEL · authoritative two-seat room service.
 * Run with "npm start". Nothing here contacts an outside service.
 */
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readFile, realpath, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';

const ROOT=path.dirname(fileURLToPath(import.meta.url));
const THREE_BUILD=path.dirname(createRequire(import.meta.url).resolve('three'));
export const PROTOCOL_VERSION=1;
export const MODES=Object.freeze(['classic','sniper','pistol','realistic']);
export const CAMOS=Object.freeze(['woodland','urban','digital','dark','ghillie']);
const MAX_PAYLOAD=4096, MAX_BUFFER=524288, SLOTS=['p1','p2'];
const ITEM_ACTIONS=['grenade','grenadeSelect','grenadeConfirm','grenadeCancel'];
const MOTIONS=['x','z','yaw','pitch','lean'], BUTTONS=['run','jump','crouch','prone','fire','aim','reload','interact',...ITEM_ACTIONS];
const EDGES=['jump','reload','interact','fire'];
const allowedFrameKeys=new Set([...MOTIONS,...BUTTONS,'slot']);
const CONTROL_FIELDS=Object.freeze({
  hello:['version','delta'],ping:['t'],resume:['token'],create:['name','camo','mode'],
  join:['code','name','camo'],configure:['name','camo','mode'],ready:['ready','loaded'],
  input:['seq','frame','matchId','round'],rematch:[],leave:[],sync:[]
});
function validateMessage(value){
  if(!plain(value)||typeof value.type!=='string'||value.type.length>24||own(value,'req')&&(!Number.isSafeInteger(value.req)||value.req<1))throw issue('bad_message');
  if(!own(CONTROL_FIELDS,value.type))throw issue('unknown_message');
  const fields=CONTROL_FIELDS[value.type];
  if(Object.keys(value).some(k=>k!=='type'&&k!=='req'&&!fields.includes(k)))throw issue(value.type==='input'?'invalid_input':'bad_message');
}

const own=(a,k)=>Object.hasOwn(a,k);
const plain=a=>!!a&&typeof a==='object'&&!Array.isArray(a);
const blank=()=>({x:0,z:0,yaw:0,pitch:0,lean:0,run:false,jump:false,crouch:false,prone:false,fire:false,aim:false,reload:false,interact:false,grenade:false,grenadeSelect:false,grenadeConfirm:false,grenadeCancel:false,slot:0});
const SAME=Symbol('unchanged'),REBASE=Symbol('keyframe');
function valueEqual(a,b){if(Object.is(a,b))return true;if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>valueEqual(v,b[i]));if(plain(a)&&plain(b)){const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>own(b,x)&&valueEqual(a[x],b[x]));}return false;}
function diffState(a,b,depth=0){
  if(Object.is(a,b))return SAME;
  if(Array.isArray(a)&&Array.isArray(b))return valueEqual(a,b)?SAME:b;
  if(!plain(a)||!plain(b))return b;
  const d=Object.create(null);let n=0;
  // A deleted object field requires a keyframe instead of ambiguous "null means delete".
  for(const key of Object.keys(a))if(!own(b,key))return REBASE;
  for(const key of Object.keys(b)){
    if(depth===0&&key==='events')continue; // Replicated once at envelope level.
    const delta=own(a,key)?diffState(a[key],b[key],depth+1):b[key];
    if(delta===REBASE)return REBASE;if(delta!==SAME){d[key]=delta;n++;}
  }
  return n?d:SAME;
}
const resetMotion=(p,keepActionHeld=false)=>{
  p.latest={...blank(),yaw:p.latest?.yaw||0,pitch:p.latest?.pitch||0};p.edges={};p.pendingSlot=0;
  p.itemQueue=[];p.itemPulseHigh=keepActionHeld;if(!keepActionHeld||!p.itemWireHeld)p.itemWireHeld={};p.received=0;
};
const issue=code=>Object.assign(new Error(code),{code});
const bounded=(value,lo,hi,name)=>{const n=Number(value);if(!Number.isInteger(n)||n<lo||n>hi)throw new Error('Invalid setting: '+name);return n;};

/** Only browser-visible assets are eligible. No private source, lock files, or directory listings. */
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream','.ogg':'audio/ogg','.wav':'audio/wav','.wasm':'application/wasm'};
const topFiles=new Set(['index.html','styles.css','style.css','favicon.svg','favicon.ico','manifest.webmanifest','main.js','app.js']);
const webDirs=new Set(['client','shared','assets','vendor']);
const threeFile=/^node_modules\/three\/build\/three\.(?:core|module|webgpu(?:\.nodes)?|tsl)(?:\.min)?\.js$/;
async function serveHTTP(req,res,root) {
  const end=(status,body='')=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?'':body);};
  if(req.method!=='GET'&&req.method!=='HEAD')return end(405,'Method not allowed');
  const raw=(req.url||'/').split('?')[0];if(raw.length>1024)return end(414);
  let uri;try{uri=decodeURIComponent(raw);}catch{return end(400);}
  if(uri==='/healthz'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(req.method==='HEAD'?'':'{"ok":true,"protocol":1}');}
  if(uri==='/')uri='/index.html';
  if(!uri.startsWith('/')||uri.includes('\\')||/[\x00-\x1f\x7f]/.test(uri))return end(404);
  const parts=uri.slice(1).split('/'), rel=parts.join('/'),ext=path.extname(rel).toLowerCase();
  if(parts.some(s=>!s||s.startsWith('.'))||(!MIME[ext]&&rel!=='manifest.webmanifest')||!(topFiles.has(rel)||webDirs.has(parts[0])||threeFile.test(rel)))return end(404,'Not found');
  try {
    // The host installs Three.js once. Only the whitelisted browser builds are public.
    const library=threeFile.test(rel);
    const base=library?THREE_BUILD:parts.length===1?root:path.join(root,parts[0]);
    const file=await realpath(library?path.join(THREE_BUILD,parts.at(-1)):path.join(root,...parts));
    if(!file.startsWith(base+path.sep)||(parts.length===1&&file!==path.join(root,rel)))return end(404,'Not found');
    const info=await stat(file);if(!info.isFile()||info.size>134217728)return end(404);
    const tag='W/"'+info.size+'-'+Math.floor(info.mtimeMs)+'"';
    const gzip=info.size>=8192&&/\.(?:m?js|html|css|json|svg)$/.test(file)&&/(^|,|\s)gzip(?:\s*;\s*q=(?!0(?:\.0*)?(?:,|$))[\d.]+)?(?:,|\s|$)/i.test(req.headers['accept-encoding']||'');
    const headers={'Content-Type':MIME[ext]||'application/manifest+json','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Cache-Control':'no-cache','ETag':tag,'Vary':'Accept-Encoding'};
    if(req.headers['if-none-match']===tag){res.writeHead(304,headers);return res.end();}
    if(gzip)headers['Content-Encoding']='gzip';else headers['Content-Length']=info.size;
    res.writeHead(200,headers);if(req.method==='HEAD')return res.end();
    if(gzip)await pipeline(createReadStream(file),createGzip({level:3}),res);else await pipeline(createReadStream(file),res);
  }catch{if(!res.headersSent&&!res.destroyed)end(404,'Not found');else if(!res.destroyed)res.destroy();}
}
export function normalizeNickname(value){
  if(typeof value!=='string')throw issue('invalid_name');
  const n=value.normalize('NFKC').trim().replace(/ +/g,' ');
  if(Array.from(n).length<2||Array.from(n).length>20||!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.'’\-]*$/u.test(n))throw issue('invalid_name');
  return n;
}
export function normalizeCode(raw){if(typeof raw!=='string')throw issue('invalid_code');const c=raw.trim().replace(/[ -]/g,'');if(!/^\d{6}$/.test(c))throw issue('invalid_code');return c;}
function option(v,choices,code){if(!choices.includes(v))throw issue(code);return v;}
function validateFrame(data){
  if(!plain(data)||Object.keys(data).some(k=>!allowedFrameKeys.has(k)))throw issue('invalid_input');
  const f=blank();
  for(const k of MOTIONS)if(own(data,k)){const n=data[k];if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>(k==='yaw'?1e6:k==='pitch'?1.7:1.002))throw issue('invalid_input');f[k]=n;}
  f.yaw=Math.atan2(Math.sin(f.yaw),Math.cos(f.yaw));f.pitch=Math.max(-1.56,Math.min(1.56,f.pitch));
  for(const k of BUTTONS)if(own(data,k)){if(typeof data[k]!=='boolean')throw issue('invalid_input');f[k]=data[k];}
  if(own(data,'slot')){if(!Number.isInteger(data.slot)||data.slot<0||data.slot>4)throw issue('invalid_input');f.slot=data.slot;}
  return f;
}
const send=(sock,obj)=>{
  if(sock?.readyState!==WebSocket.OPEN)return false;
  if(sock.bufferedAmount>MAX_BUFFER*4){sock.terminate();return false;}
  try{sock.send(JSON.stringify(obj));return true;}catch{return false;}
};
function useBucket(bucket,r,capacity,t){bucket.n=Math.min(capacity,bucket.n+Math.max(0,t-bucket.t)*r/1000);bucket.t=t;if(bucket.n<1)return false;bucket.n-=1;return true;}
function knownOrigins(list){
  if(list===undefined||list===null||list==='')return [];
  const values=Array.isArray(list)?list:String(list).split(',');
  return [...new Set(values.map(source=>{const s=String(source).trim(),u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw new Error('Invalid ALLOWED_ORIGINS');return u.origin;}))];
}

export async function createDuelServer(opts={}){
  const sim=opts.sim??await import('./shared/sim.js');
  const root=await realpath(opts.root||ROOT),log=opts.log??console;
  const env=opts.env??process.env, settings={
    port:bounded(opts.port??env.PORT??8080,0,65535,'PORT'),
    host:String(opts.host??env.HOST??'127.0.0.1'),
    graceMs:bounded(opts.graceMs??env.RECONNECT_GRACE_MS??25000,75,120000,'RECONNECT_GRACE_MS'),
    idleMs:bounded(opts.idleMs??env.ROOM_IDLE_MS??1200000,150,86400000,'ROOM_IDLE_MS'),
    maxRooms:bounded(opts.maxRooms??env.MAX_ROOMS??128,1,4096,'MAX_ROOMS'),
    maxConnections:bounded(opts.maxConnections??env.MAX_CONNECTIONS??384,2,8192,'MAX_CONNECTIONS'),
    origins:knownOrigins(opts.origins??env.ALLOWED_ORIGINS),heartbeatMs:bounded(opts.heartbeatMs??10000,100,60000,'heartbeatMs')
  };
  if(!settings.host||settings.host.length>253)throw new Error('Invalid HOST');
  const rooms=new Map(),tokens=new Map(),closedCodes=new Map(),peers=new Map();
  let tls=opts.tls??null;
  if(!tls&&(env.TLS_CERT_FILE||env.TLS_KEY_FILE)){
    if(!env.TLS_CERT_FILE||!env.TLS_KEY_FILE)throw new Error('Provide both TLS_CERT_FILE and TLS_KEY_FILE.');
    const [cert,key]=await Promise.all([readFile(env.TLS_CERT_FILE),readFile(env.TLS_KEY_FILE)]);tls={cert,key};
  }
  const handler=(req,res)=>{serveHTTP(req,res,root).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end();});};
  const httpServer=tls?https.createServer({cert:tls.cert,key:tls.key,minVersion:'TLSv1.2'},handler):http.createServer(handler);
  httpServer.headersTimeout=10000;httpServer.requestTimeout=15000;httpServer.keepAliveTimeout=5000;
  httpServer.on('clientError',(_err,socket)=>{if(!socket.destroyed)socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');});
  const wss=new WebSocketServer({noServer:true,maxPayload:MAX_PAYLOAD,perMessageDeflate:false});
  let stopping=false,scheduler=null,lastMono=0,acc=0,housekeep=0,lastHeartbeat=0,listenUrl=null;
  const epoch=()=>Date.now(),mono=()=>performance.now(),fixedDt=sim.FIXED_DT||1/60;
  const roomOf=p=>p&&rooms.get(p.code), member=c=>{if(!c.player)throw issue('not_in_room');return c.player;};
  const getRoom=c=>{const r=roomOf(member(c));if(!r)throw issue('room_expired');return r;};
  const members=r=>SLOTS.map(id=>r.players[id]).filter(Boolean);
  const broadcast=(r,ob)=>{for(const p of members(r))send(p.socket,ob);};
  function viewRoom(r,p){
    return {type:'room',code:r.code,selfId:p.id,hostId:r.hostId,mode:r.mode,status:r.status,matchId:r.matchId,graceMs:settings.graceMs,
      revision:r.revision,serverTime:epoch(),pauseUntil:r.status==='paused'?Math.min(...members(r).filter(m=>!m.socket).map(m=>m.expires)):null,
      players:members(r).map(q=>({id:q.id,name:q.name,camo:q.camo,ready:q.ready,loaded:q.loaded,connected:!!q.socket,rematch:q.rematch,ping:q.ping}))};
  }
  function announce(r){r.revision++;for(const p of members(r))send(p.socket,viewRoom(r,p));}
  function capture(r,{one=null,flush=true}={}){
    if(!r.game)return;
    const state=sim.snapshot(r.game),events=r.events.slice();state.events=events;
    for(const p of members(r))if(state.players[p.id])state.players[p.id].ping=p.ping;
    const frame={type:'snapshot',code:r.code,matchId:r.matchId,serial:++r.serial,serverTime:epoch(),state,events,status:r.status};
    let previousComputed=null,deltaComputed=null;
    for(const p of one?[one]:members(r))if(p.socket){
      if(p.socket.bufferedAmount<MAX_BUFFER){
        p.needsSync=false;
        const old=p.base,compact=peers.get(p.socket)?.delta===true;
        let delta=REBASE;
        if(!one&&compact&&old?.matchId===frame.matchId&&old.state.round===state.round&&old.state.phase===state.phase&&frame.serverTime-p.lastFull<1000){
          if(old.state!==previousComputed){previousComputed=old.state;deltaComputed=diffState(old.state,state);}
          delta=deltaComputed;
        }
        let ok;
        if(delta!==REBASE){
          ok=send(p.socket,{type:'delta',code:r.code,matchId:r.matchId,serial:frame.serial,base:old.serial,serverTime:frame.serverTime,patch:delta===SAME?{}:delta,events,status:r.status,ack:p.applied});
        }else{ok=send(p.socket,{...frame,ack:p.applied});p.lastFull=frame.serverTime;}
        p.base=compact&&ok?{state,serial:frame.serial,matchId:frame.matchId}:null;
      }else{p.needsSync=true;if(p.socket.bufferedAmount>MAX_BUFFER*4)p.socket.terminate();}
    }
    if(flush)r.events.length=0;
  }
  /** Clearing a UI selection changes no virtual stock. The simulation owns its event. */
  function cancelSelections(r,ids,reason){
    const g=r.game;if(!g)return false;const before=g.eventSeq||0;let changed=false;
    for(const id of ids){
      const avatar=g.players[id];if(!avatar?.grenadeAim)continue;
      if(typeof sim.cancelGrenadeAim==='function')sim.cancelGrenadeAim(g,id,reason);
      else avatar.grenadeAim=false;
      changed=true;
    }
    for(const e of g.events||[])if(e.seq>before&&r.events.length<128)r.events.push(e);
    return changed;
  }
  function clearMember(p){if(!p)return;tokens.delete(p.token);if(p.socket){const conn=peers.get(p.socket);if(conn&&conn.player===p)conn.player=null;}p.socket=null;p.expires=0;}
  function destroyRoom(r,reason='room_expired'){
    if(!r||!rooms.has(r.code))return;
    if(reason)broadcast(r,{type:'closed',code:r.code,reason});
    for(const p of members(r))clearMember(p);rooms.delete(r.code);r.game=null;r.events.length=0;
    closedCodes.set(r.code,epoch()+300000);if(closedCodes.size>512)closedCodes.delete(closedCodes.keys().next().value);
  }
  function toLobby(r){
    r.game=null;r.status='lobby';r.events=[];r.lastUse=epoch();
    for(const p of members(r)){p.ready=false;p.loaded=false;p.rematch=false;resetMotion(p);}
  }
  function depart(c,r,p,explicit){
    if(explicit&&p.socket)send(p.socket,{type:'left',code:r.code,reason:'left'});
    clearMember(p);delete r.players[p.id];if(c)c.player=null;
    const left=members(r);if(!left.length){destroyRoom(r,null);return;}
    if(r.hostId===p.id)r.hostId=left[0].id;
    const g=r.game;
    if(g&&g.phase!=='matchOver'&&!(g.phase==='countdown'&&g.round<=1)){
      r.events=[];cancelSelections(r,g.ids,'roundEnd');
      g.phase='matchOver';g.phaseTime=0;g.matchWinner=left[0].id;g.reason='forfeit';g.finishReason=explicit?'left':'disconnect';r.status='results';
      if(Array.isArray(g.grenades))g.grenades=[];
      for(const avatar of Object.values(g.players)){if('throwLeft' in avatar)avatar.throwLeft=0;if('grenadeAim' in avatar)avatar.grenadeAim=false;}
      r.events.push({seq:++g.eventSeq,tick:g.tick,type:'matchEnd',player:g.matchWinner,winner:g.matchWinner,scores:{...g.scores},reason:g.finishReason,elapsed:g.elapsed});
      for(const q of left){q.ready=false;q.rematch=false;}
      r.lastUse=epoch();capture(r);
    }else if(!g||g.phase!=='matchOver'){toLobby(r);}
    else{r.status='results';r.lastUse=epoch();}
    announce(r);
  }
  function makePlayer(c,r,id,details){
    const p={id,code:r.code,name:details.name,camo:details.camo,token:randomBytes(32).toString('base64url'),socket:c.ws,
      ready:false,loaded:false,rematch:false,ping:c.lastRtt??null,seen:0,applied:0,expires:0,latest:blank(),edges:{},pendingSlot:0,itemQueue:[],itemPulseHigh:false,itemWireHeld:{},received:0};
    r.players[id]=p;c.player=p;tokens.set(p.token,p);
    send(c.ws,{type:'session',token:p.token,code:r.code,selfId:id,graceMs:settings.graceMs});return p;
  }
  function startMatch(r){
    if(members(r).length!==2||members(r).some(p=>!p.socket||!p.loaded))throw issue('need_players');
    const names=Object.fromEntries(members(r).map(p=>[p.id,p.name])),camos=Object.fromEntries(members(r).map(p=>[p.id,p.camo]));
    r.game=sim.createMatch({...opts.matchOptions,mode:r.mode,training:false,seed:randomInt(1,2147483647),ids:SLOTS.slice(),names,camos});
    r.matchId++;r.status='playing';r.events=[...(r.game.events||[])];r.lastUse=epoch();r.serial=0;
    for(const p of members(r)){p.rematch=false;p.applied=p.seen;resetMotion(p);const a=r.game.players[p.id];p.latest.yaw=a?.yaw||0;p.latest.pitch=a?.pitch||0;}
    announce(r);capture(r);
  }
  function nextInput(p,now){
    const fresh=!!p.received&&now-p.received<=300;
    const frame=fresh?{...p.latest,...p.edges,slot:p.pendingSlot||p.latest.slot}:{...blank(),yaw:p.latest.yaw,pitch:p.latest.pitch};
    // Keep distinct discrete UI intents in arrival order, including their simultaneous
    // groups. A release tick separates groups; an expired or paused action is never replayed.
    for(const key of ITEM_ACTIONS)frame[key]=false;
    if(!fresh)p.itemQueue.length=0;
    while(p.itemQueue.length&&now-p.itemQueue[0].received>300)p.itemQueue.shift();
    const group=fresh&&!p.itemPulseHigh?p.itemQueue.shift():null;
    if(group)for(const key of group.keys)frame[key]=true;
    // A prepared UI click must not fall through to the ordinary item during the
    // release separator before its queued selection/confirm/cancel is delivered.
    if(!group&&p.itemQueue.some(g=>g.keys.some(key=>key!=='grenade'))){frame.fire=false;frame.aim=false;}
    p.itemPulseHigh=!!group;
    p.edges={};p.pendingSlot=0;
    // Do not acknowledge beyond an unapplied discrete UI intent. Clients can keep
    // their pending-selection guard until the action is processed or discarded.
    const ack=p.itemQueue.length?Math.min(p.seen,p.itemQueue[0].seq-1):p.seen;
    p.applied=Math.max(p.applied,ack);frame.seq=p.applied;return frame;
  }
  function freshCode(){
    for(let i=0;i<64;i++){const code=String(randomInt(1000000)).padStart(6,'0');if(!rooms.has(code)&&!closedCodes.has(code))return code;}
    throw issue('service_busy');
  }
  function resume(c,m){
    if(c.player)throw issue('already_in_room');
    if(typeof m.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(m.token))throw issue('session_expired');
    const p=tokens.get(m.token),r=roomOf(p);if(!p||!r||(!p.socket&&p.expires<epoch()))throw issue('session_expired');
    // A refresh may establish its new transport before the old close callback arrives.
    // Replace the transport, not the seat. The detached callback can no longer mutate this player.
    if(p.socket&&p.socket!==c.ws){const old=peers.get(p.socket);if(old)old.player=null;send(p.socket,{type:'closed',code:r.code,reason:'session_replaced'});p.socket.close(4001,'session replaced');}
    p.socket=c.ws;c.player=p;p.expires=0;p.applied=p.seen;p.base=null;resetMotion(p,true);r.lastUse=epoch();
    const changed=cancelSelections(r,[p.id],'network');
    if(r.status==='paused'&&members(r).length===2&&members(r).every(q=>q.socket)){r.status='playing';}
    send(c.ws,{type:'session',token:p.token,code:r.code,selfId:p.id,graceMs:settings.graceMs,ack:p.applied,resumed:true});
    announce(r);if(r.game){if(changed)capture(r);else capture(r,{one:p,flush:false});}
  }
  function command(c,m){
    const t=epoch();
    if(m.type==='hello'){if(m.version!==PROTOCOL_VERSION)throw issue('version_mismatch');if(own(m,'delta')&&m.delta!==0&&m.delta!==1)throw issue('bad_message');c.delta=m.delta===1;return;}
    if(m.type==='ping'){
      if(!Number.isSafeInteger(m.t)||m.t<0)throw issue('bad_message');
      send(c.ws,{type:'pong',t:m.t,serverTime:t});return;
    }
    if(m.type==='resume'){resume(c,m);return;}
    if(m.type==='create'||m.type==='join'){
      if(c.player)throw issue('already_in_room');
      if(!useBucket(c.roomsBucket,.7,8,t))throw issue('rate_limited');
      const name=normalizeNickname(m.name),camo=option(m.camo??'woodland',CAMOS,'invalid_camo');
      if(m.type==='create'){
        // Validate every field before reserving a code or seat.
        const mode=option(m.mode??'classic',MODES,'invalid_mode');if(rooms.size>=settings.maxRooms)throw issue('service_busy');
        const code=freshCode(),r={code,hostId:'p1',mode,players:{},status:'lobby',game:null,events:[],matchId:0,serial:0,revision:0,lastUse:t};
        rooms.set(code,r);makePlayer(c,r,'p1',{name,camo});announce(r);return;
      }
      const code=normalizeCode(m.code),r=rooms.get(code);if(!r)throw issue(closedCodes.has(code)?'room_expired':'room_missing');
      if(r.status!=='lobby')throw issue('match_in_progress');
      if(members(r).length>=2)throw issue('room_full');
      makePlayer(c,r,SLOTS.find(id=>!r.players[id]),{name,camo});r.lastUse=t;announce(r);return;
    }
    const p=member(c),r=getRoom(c);
    switch(m.type){
      case 'configure':{
        if(r.status!=='lobby')throw issue('not_in_lobby');
        if(!['name','mode','camo'].some(k=>own(m,k)))throw issue('bad_message');
        if(own(m,'mode')&&r.hostId!==p.id)throw issue('host_only');
        const name=own(m,'name')?normalizeNickname(m.name):p.name,camo=own(m,'camo')?option(m.camo,CAMOS,'invalid_camo'):p.camo,mode=own(m,'mode')?option(m.mode,MODES,'invalid_mode'):r.mode;
        if(mode!==r.mode)for(const q of members(r)){q.ready=false;q.loaded=false;}
        if(name!==p.name||camo!==p.camo){p.ready=false;p.loaded=false;}
        p.name=name;p.camo=camo;r.mode=mode;r.lastUse=t;announce(r);break;
      }
      case 'ready':{
        if(typeof m.ready!=='boolean'||(own(m,'loaded')&&typeof m.loaded!=='boolean'))throw issue('bad_message');
        if(!m.ready&&r.game?.round===1&&r.game?.phase==='countdown'&&(r.status==='playing'||r.status==='paused'))toLobby(r);
        if(r.status!=='lobby')throw issue('not_in_lobby');
        p.loaded=m.ready&&(m.loaded??true);p.ready=m.ready;r.lastUse=t;
        if(members(r).length===2&&members(r).every(q=>q.ready&&q.loaded&&q.socket))startMatch(r);else announce(r);break;
      }
      case 'input':{
        if(r.status!=='playing')return; // Late input crossing a pause/end is harmless.
        if(own(m,'matchId')&&(!Number.isSafeInteger(m.matchId)||m.matchId!==r.matchId)||own(m,'round')&&(!Number.isSafeInteger(m.round)||m.round!==r.game.round))return;
        if(!Number.isSafeInteger(m.seq)||m.seq<=0||m.seq>2147483647)throw issue('invalid_input');
        if(m.seq<=p.seen)return; // Monotonic idempotence; an old packet never restores state.
        const frame=validateFrame(m.frame);
        for(const k of EDGES)if(frame[k]&&!p.latest[k])p.edges[k]=true;
        let rising=ITEM_ACTIONS.filter(key=>frame[key]&&!p.itemWireHeld[key]);
        for(const key of ITEM_ACTIONS)p.itemWireHeld[key]=frame[key];
        if(rising.includes('grenadeCancel'))rising=['grenadeCancel'];
        else if(rising.some(key=>key!=='grenade'))rising=rising.filter(key=>key!=='grenade');
        if(rising.length){
          const group={keys:rising,received:t,seq:m.seq};
          if(p.itemQueue.length<4)p.itemQueue.push(group);
          else if(rising.includes('grenadeCancel'))p.itemQueue=[group];
        }
        if(frame.slot)p.pendingSlot=frame.slot;
        p.latest=frame;p.seen=m.seq;p.received=t;break;
      }
      case 'rematch':{
        if(r.status!=='results')throw issue('not_finished');
        if(members(r).length<2){toLobby(r);announce(r);break;}
        p.rematch=true;p.loaded=true;r.lastUse=t;
        if(members(r).every(q=>q.socket&&q.rematch))startMatch(r);else announce(r);break;
      }
      case 'leave':depart(c,r,p,true);break;
      case 'sync':{send(c.ws,viewRoom(r,p));if(r.game)capture(r,{one:p,flush:false});break;}
      default:throw issue('unknown_message');
    }
  }
  function originOK(req){
    const origin=req.headers.origin;
    if(!origin)return settings.origins.length===0; // Native/headless dev transport; production allowlist requires Origin.
    try{
      const u=new URL(origin);if(origin!==u.origin||!['https:','http:'].includes(u.protocol)||u.username||u.password)return false;
      return settings.origins.length?settings.origins.includes(u.origin):u.host.toLowerCase()===String(req.headers.host||'').toLowerCase();
    }catch{return false;}
  }
  function handleUpgrade(req,socket,head){
    const reject=(code,why)=>socket.end('HTTP/1.1 '+code+' '+why+'\r\nConnection: close\r\n\r\n');
    if(stopping||peers.size>=settings.maxConnections)return reject(503,'Service Unavailable');
    if(req.url!=='/ws'||req.method!=='GET')return reject(404,'Not Found');
    if(!originOK(req))return reject(403,'Forbidden');
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
  }
  httpServer.on('upgrade',handleUpgrade);
  wss.on('connection',ws=>{
    const t=epoch(),c={ws,player:null,alive:t,lastMessage:t,bucket:{n:160,t},control:{n:24,t},roomsBucket:{n:8,t},pingStamp:0,replies:new Map(),highestReq:0};
    peers.set(ws,c);
    ws.on('error',()=>{}); // A single transport failure is handled by "close", not thrown into the game loop.
    ws.on('pong',data=>{if(data.length!==8)return;const d=Number(data.readBigUInt64BE());if(!c.pingStamp||d!==c.pingStamp)return;
      const n=epoch(),value=Math.max(0,Math.min(60000,n-d));c.alive=n;c.pingStamp=0;c.lastRtt=Math.round(c.lastRtt===undefined?value:c.lastRtt*.72+value*.28);if(c.player)c.player.ping=c.lastRtt;
    });
    ws.on('message',(data,binary)=>{
      const now=epoch();if(!useBucket(c.bucket,95,160,now)){ws.close(1008,'message rate');return;}
      let m,req=undefined,reply=null;
      try{
        if(binary)throw issue('bad_message');m=JSON.parse(data.toString('utf8'));validateMessage(m);
        req=m.req;
        if(req!==undefined){
          const cached=c.replies.get(req);
          if(cached){send(ws,cached);return;} // A retry gets the original outcome; no state change.
          if(req<=c.highestReq){send(ws,{type:'error',req,code:'stale_request'});return;}
          c.highestReq=req;
        }
        if(m.type!=='input'&&!useBucket(c.control,8,24,now))throw issue('rate_limited');
        c.lastMessage=now;command(c,m);if(req!==undefined)reply={type:'ok',req};
      }catch(err){
        const code=err instanceof SyntaxError?'bad_message':typeof err.code==='string'?err.code:'server_error';
        if(code==='server_error')log.error?.('[game] command failed:',err?.message);
        reply={type:'error',code,req:Number.isSafeInteger(m?.req)?m.req:undefined};
      }
      if(reply){
        if(req!==undefined){
          if(c.replies.size>=96)c.replies.delete(c.replies.keys().next().value);
          c.replies.set(req,reply);
        }
        send(ws,reply);
      }
    });
    ws.on('close',()=>{
      peers.delete(ws);const p=c.player,r=roomOf(p);c.player=null;
      if(!p||!r||p.socket!==ws)return;p.socket=null;p.expires=epoch()+settings.graceMs;p.ping=null;resetMotion(p,true);
      if(stopping)return;
      if(r.status==='playing'){
        r.status='paused';
        // Pause discards both seats' unapplied controls and prepared UI states,
        // not their game inventory. The released tick prevents held-action replay.
        for(const q of members(r)){q.applied=q.seen;resetMotion(q,true);}
        cancelSelections(r,r.game?.ids||[],'network');
        announce(r);if(r.game)capture(r);return;
      }
      if(r.status==='lobby'){p.ready=false;p.loaded=false;}
      announce(r);
    });
    send(ws,{type:'hello',version:PROTOCOL_VERSION,features:['delta1','virtual-items1','virtual-selection1'],stepHz:Math.round(1/fixedDt),snapshotHz:Math.round(1/fixedDt/3),graceMs:settings.graceMs,serverTime:t});
    const beat=Buffer.alloc(8);c.pingStamp=t;beat.writeBigUInt64BE(BigInt(t));ws.ping(beat,()=>{});
  });
  function tick(now){
    for(const r of rooms.values()){
      if(r.status!=='playing'||!r.game)continue;
      try{
        const inputs={};for(const p of members(r))inputs[p.id]=nextInput(p,now);
        const previous=r.game.phase,previousRound=r.game.round;
        sim.stepMatch(r.game,inputs,fixedDt);
        if(previousRound!==r.game.round||previous!==r.game.phase)for(const p of members(r)){p.applied=p.seen;resetMotion(p,true);p.latest.yaw=r.game.players[p.id].yaw;p.latest.pitch=r.game.players[p.id].pitch;}
        for(const e of r.game.events||[])if(r.events.length<128)r.events.push(e);
        if(r.game.phase==='matchOver'){r.status='results';r.lastUse=now;for(const p of members(r)){p.ready=false;p.rematch=false;}capture(r);announce(r);}
        else if(r.game.tick%3===0||previous!==r.game.phase)capture(r);
      }catch(err){log.error?.('[game] isolated room fault:',err?.message);destroyRoom(r,'server_error');}
    }
  }
  function maintain(now){
    for(const [code,until] of closedCodes)if(until<now)closedCodes.delete(code);
    for(const r of rooms.values()){
      for(const p of members(r)){
        if(rooms.has(r.code)&&!p.socket&&p.expires&&p.expires<=now)depart(null,r,p,false);
        else if(r.game&&p.needsSync&&p.socket&&p.socket.bufferedAmount<MAX_BUFFER/2)capture(r,{one:p,flush:false});
      }
      if((r.status==='lobby'||r.status==='results')&&now-r.lastUse>settings.idleMs)destroyRoom(r);
    }
    if(now-lastHeartbeat<settings.heartbeatMs)return;lastHeartbeat=now;
    for(const [ws,c] of peers){
      if(now-c.alive>settings.heartbeatMs*3||(!c.player&&now-c.lastMessage>120000)){ws.terminate();continue;}
      if(ws.readyState===WebSocket.OPEN&&!c.pingStamp){const b=Buffer.alloc(8);c.pingStamp=now;b.writeBigUInt64BE(BigInt(now));ws.ping(b,()=>{});}
    }
    for(const r of rooms.values())if(r.status==='lobby'||r.status==='results')announce(r);
  }
  function pump(){
    const t=mono(),now=epoch();acc=Math.min(.12,acc+Math.max(0,(t-lastMono)/1000));lastMono=t;
    while(acc>=fixedDt){acc-=fixedDt;tick(now);}
    if(now-housekeep>=80){housekeep=now;maintain(now);}
  }
  function startSimulation(){
    if(scheduler||stopping)return;
    lastMono=mono();scheduler=setInterval(pump,8);
  }
  const api={
    httpServer,settings,handleRequest:handler,handleUpgrade,startSimulation,
    counts:()=>({rooms:rooms.size,sessions:tokens.size,connections:peers.size}),get url(){return listenUrl;},
    async listen(){
      if(listenUrl)return listenUrl;
      await new Promise((ok,fail)=>{httpServer.once('error',fail);httpServer.listen(settings.port,settings.host,()=>{httpServer.off('error',fail);ok();});});
      const a=httpServer.address();listenUrl=(tls?'https://':'http://')+(a.address.includes(':')?'['+a.address+']':a.address)+':'+a.port;
      startSimulation();return listenUrl;
    },
    async close(){
      if(stopping)return;stopping=true;clearInterval(scheduler);
      for(const r of rooms.values())destroyRoom(r,'server_shutdown');
      for(const ws of peers.keys()){ws.close(1001,'server shutdown');}
      await new Promise(resolve=>{const timer=setTimeout(()=>{for(const ws of peers.keys())ws.terminate();},200);wss.close(()=>{clearTimeout(timer);resolve();});});
      if(httpServer.listening)await new Promise(resolve=>{httpServer.close(resolve);httpServer.closeIdleConnections?.();});
      listenUrl=null;peers.clear();tokens.clear();rooms.clear();closedCodes.clear();
    }
  };return api;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  try{
    const app=await createDuelServer();const url=await app.listen();console.info('SHADOW DUEL: '+url+' · WebSocket /ws');
    let busy=false;const stop=async()=>{if(busy)return;busy=true;await app.close();};process.once('SIGINT',stop);process.once('SIGTERM',stop);
  }catch(err){console.error('SHADOW DUEL could not start: '+err.message);process.exitCode=1;}
}
