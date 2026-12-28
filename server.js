'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const HTML = path.join(__dirname, 'index.html');
const DUEL_PREFIX = '/shadow-duel';
let duel;
const rooms = new Set(['hub', 'bar', 'shop', 'farm', 'mine', 'green', 'gem', 'forge', 'sky', 'casino', 'omega']);
const clients = new Set();
const players = new Map();
const MAX_FRAME = 8192;
const MAX_WALLET = 1_000_000_000;
const MAX_TRANSFER = 1_000_000;
const MAX_MINE_FLOORS = 2000;
const mineBreaks = new Map();
const RESOURCE_LAYOUT = {
  farm: {
    mush: [[3, 3], [5, 3], [7, 3], [9, 3], [11, 3], [13, 3]],
    vine: [[3, 6], [5, 6], [7, 6], [9, 6], [11, 6]]
  },
  green: {
    mush: [[3, 3], [5, 3], [7, 3], [9, 3], [11, 3], [13, 3], [15, 3], [3, 9], [5, 9], [7, 9], [9, 9], [11, 9], [13, 9], [15, 9]],
    vine: [[3, 6], [5, 6], [7, 6], [9, 6], [11, 6], [13, 6]]
  }
};
const RESOURCE_NODES = new Map();
const resourceCooldowns = new Map();

for (const [room, resources] of Object.entries(RESOURCE_LAYOUT)) {
  for (const [resource, cells] of Object.entries(resources)) {
    for (const [x, y] of cells) {
      RESOURCE_NODES.set(`${room}:${resource}:${x}:${y}`, {
        room, resource, respawnMs: resource === 'mush' ? 12000 : 25000
      });
    }
  }
}

function walletAmount(value) {
  return Number.isFinite(value) ? Math.max(0, Math.min(MAX_WALLET, Math.floor(value))) : 0;
}

function mineRandom(floor) {
  let state = (floor >>> 0) ^ 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function mineBaseCells(floor) {
  const random = mineRandom(floor);
  const cells = new Set();
  for (let y = 1; y < 12; y++) {
    for (let x = 1; x < 19; x++) {
      if (y < 3 || random() < 0.06) continue;
      cells.add(`${x},${y}`);
    }
  }
  const ladderY = 6 + (random() * 5 | 0);
  const ladderX = 2 + (random() * 16 | 0);
  cells.delete(`${ladderX},${ladderY}`);
  return cells;
}

function mineSnapshot(floor) {
  return [...(mineBreaks.get(floor) || [])].map(key => {
    const [x, y] = key.split(',').map(Number);
    return { x, y };
  });
}

function rememberMineBreak(floor, key) {
  let cells = mineBreaks.get(floor);
  if (!cells) {
    cells = new Set();
    mineBreaks.set(floor, cells);
    while (mineBreaks.size > MAX_MINE_FLOORS) mineBreaks.delete(mineBreaks.keys().next().value);
  }
  cells.add(key);
}

function markResourceReady(nodeId) {
  if (!resourceCooldowns.delete(nodeId)) return;
  const node = RESOURCE_NODES.get(nodeId);
  if (node) broadcast({ type: 'resource_ready', room: node.room, nodeId });
}

function resourceSnapshot(room) {
  const now = Date.now();
  const nodes = [];
  for (const [nodeId, readyAt] of resourceCooldowns) {
    if (readyAt <= now) {
      markResourceReady(nodeId);
      continue;
    }
    if (RESOURCE_NODES.get(nodeId)?.room === room) nodes.push({ nodeId, readyAt });
  }
  return nodes;
}

setInterval(() => {
  const now = Date.now();
  for (const [nodeId, readyAt] of resourceCooldowns) {
    if (readyAt > now) continue;
    markResourceReady(nodeId);
  }
}, 250).unref();

function safeSend(client, message) {
  if (client.closed || client.socket.destroyed) return;
  if (client.socket.writableLength > 1024 * 1024) return client.socket.destroy();
  const body = Buffer.from(JSON.stringify(message));
  let header;
  if (body.length < 126) header = Buffer.from([0x81, body.length]);
  else if (body.length <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x81; header[1] = 126; header.writeUInt16BE(body.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(body.length), 2);
  }
  client.socket.write(Buffer.concat([header, body]));
}

function broadcast(message, except = null) {
  for (const client of clients) if (client !== except && client.joined) safeSend(client, message);
}

function playerView(player) {
  return {
    id: player.id, nick: player.nick, room: player.room, x: player.x, y: player.y,
    floor: player.floor, face: player.face, walk: player.walk, color: player.color
  };
}

function closeSocket(client, code = 1000, reason = '') {
  if (client.closed) return;
  const message = Buffer.alloc(2 + Buffer.byteLength(reason));
  message.writeUInt16BE(code, 0);
  message.write(reason, 2);
  const head = message.length < 126 ? Buffer.from([0x88, 0x80 | message.length]) : Buffer.from([0x88, 0x80 | 126, message.length >> 8, message.length & 255]);
  const mask = crypto.randomBytes(4);
  const encoded = Buffer.from(message);
  for (let i = 0; i < encoded.length; i++) encoded[i] ^= mask[i & 3];
  client.socket.write(Buffer.concat([head, mask, encoded]), () => client.socket.end());
  client.closed = true;
}

function removeClient(client) {
  if (client.removed) return;
  client.removed = true;
  clients.delete(client);
  if (client.joined) {
    players.delete(client.id);
    broadcast({ type: 'player_leave', id: client.id, nick: client.nick });
    broadcast({ type: 'presence', count: players.size });
    console.log(`− ${client.nick} (${client.id}); online ${players.size}`);
  }
}

function acceptJoin(client, data) {
  if (client.joined) return;
  const nick = typeof data.nick === 'string'
    ? data.nick.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16)
    : '';
  if (!nick) {
    safeSend(client, { type: 'error', code: 'join', message: 'Введи никнейм длиной от 1 до 16 символов.' });
    return closeSocket(client, 1008, 'Nickname required');
  }
  client.id = crypto.randomUUID();
  client.nick = nick;
  client.joined = true;
  client.lastState = 0;
  client.lastEvent = 0;
  client.lastMineSync = 0;
  client.lastResourcePickup = 0;
  client.lastCasinoResult = 0;
  client.chatTimes = [];
  client.lastTransfer = 0;
  const spawnIndex = players.size;
  const player = {
    id: client.id, nick, room: 'hub', x: 304 + ((spawnIndex % 9) - 4) * 24, y: 208 + Math.floor(spawnIndex / 9) * 24, floor: 1,
    face: 1, walk: false, color: '#00f0ff', balance: walletAmount(data.balance)
  };
  players.set(client.id, player);
  safeSend(client, {
    type: 'welcome', id: client.id,
    players: [...players.values()].filter(p => p.id !== client.id).map(playerView),
    self: playerView(player)
  });
  safeSend(client, { type: 'wallet', balance: player.balance });
  broadcast({ type: 'player_join', player: playerView(player) }, client);
  broadcast({ type: 'presence', count: players.size });
  console.log(`+ ${nick} (${client.id}); online ${players.size}`);
}

function handleMessage(client, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return;
  if (!client.joined) {
    if (data.type === 'join') acceptJoin(client, data);
    return;
  }

  if (data.type === 'state') {
    const now = Date.now();
    if (now - client.lastState < 45) return;
    if (typeof data.room !== 'string' || !rooms.has(data.room)) return;
    if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
    const player = players.get(client.id);
    if (!player) return;
    const previousRoom = player.room;
    const previousFloor = player.floor;
    client.lastState = now;
    player.room = data.room;
    player.x = Math.max(0, Math.min(640, data.x));
    player.y = Math.max(0, Math.min(416, data.y));
    player.floor = Number.isInteger(data.floor) ? Math.max(1, Math.min(100000, data.floor)) : 1;
    player.face = data.face < 0 ? -1 : 1;
    player.walk = data.walk === true;
    player.color = typeof data.color === 'string' && /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : '#00f0ff';
    broadcast({ type: 'player_state', player: playerView(player) }, client);
    if (player.room === 'mine' && (previousRoom !== 'mine' || previousFloor !== player.floor)) {
      safeSend(client, { type: 'mine_snapshot', floor: player.floor, cells: mineSnapshot(player.floor) });
    }
    if (['farm', 'green'].includes(player.room) && previousRoom !== player.room) {
      safeSend(client, { type: 'resource_snapshot', room: player.room, nodes: resourceSnapshot(player.room) });
    }
    return;
  }

  if (data.type === 'mine_break') {
    const player = players.get(client.id);
    const now = Date.now();
    if (!player || player.room !== 'mine' || !Array.isArray(data.cells) || now - client.lastMineSync < 80) return;
    client.lastMineSync = now;
    const baseCells = mineBaseCells(player.floor);
    const broken = mineBreaks.get(player.floor) || new Set();
    const accepted = [];
    for (const cell of data.cells.slice(0, 20)) {
      if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) continue;
      if (cell.x < 1 || cell.x > 18 || cell.y < 1 || cell.y > 11) continue;
      const key = `${cell.x},${cell.y}`;
      if (!baseCells.has(key) || broken.has(key)) continue;
      broken.add(key);
      rememberMineBreak(player.floor, key);
      accepted.push({ x: cell.x, y: cell.y });
    }
    if (accepted.length) broadcast({ type: 'mine_change', floor: player.floor, cells: accepted, byId: client.id });
    return;
  }

  if (data.type === 'resource_pickup') {
    const player = players.get(client.id);
    const now = Date.now();
    const nodeId = typeof data.nodeId === 'string' ? data.nodeId.slice(0, 64) : '';
    const node = RESOURCE_NODES.get(nodeId);
    if (!player || !node || player.room !== node.room) {
      safeSend(client, { type: 'resource_denied', nodeId, message: 'Этот ресурс уже недоступен.' });
      return;
    }
    if (now - client.lastResourcePickup < 100) {
      safeSend(client, { type: 'resource_denied', nodeId, message: 'Подожди мгновение перед сбором.' });
      return;
    }
    client.lastResourcePickup = now;
    const readyAt = resourceCooldowns.get(nodeId) || 0;
    if (readyAt > now) {
      safeSend(client, { type: 'resource_denied', nodeId, message: 'Этот ресурс уже собрали. Он скоро вырастет снова.' });
      return;
    }
    if (readyAt) markResourceReady(nodeId);
    resourceCooldowns.set(nodeId, now + node.respawnMs);
    const amount = node.room === 'green' ? 2 : 1;
    broadcast({
      type: 'resource_taken', room: node.room, nodeId, resource: node.resource,
      actorId: client.id, nick: client.nick, amount, readyAt: now + node.respawnMs
    });
    if (now - client.lastEvent >= 900) {
      client.lastEvent = now;
      const itemName = node.resource === 'mush' ? 'грибы' : 'лозу';
      const place = node.room === 'green' ? 'в оранжерее' : 'на ферме';
      broadcast({
        type: 'event', action: 'pickup', nick: client.nick,
        text: `${client.nick} собрал ${itemName} ${place}${amount > 1 ? ` ×${amount}` : ''}.`
      });
    }
    return;
  }

  if (data.type === 'chat') {
    const now = Date.now();
    client.chatTimes = client.chatTimes.filter(time => now - time < 5000);
    if (client.chatTimes.length >= 4 || (client.lastChat && now - client.lastChat < 750)) {
      safeSend(client, { type: 'error', code: 'chat_rate', message: 'Подожди немного перед следующим сообщением.' });
      return;
    }
    const text = typeof data.text === 'string'
      ? data.text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 280)
      : '';
    if (!text) return;
    client.lastChat = now;
    client.chatTimes.push(now);
    broadcast({ type: 'chat', id: client.id, nick: client.nick, text });
    return;
  }

  // A client may report changes to its own offline/local game balance.
  // Transfers themselves are still applied here atomically, never by a client to another player.
  if (data.type === 'wallet_sync') {
    const player = players.get(client.id);
    if (!player) return;
    player.balance = walletAmount(data.balance);
    safeSend(client, { type: 'wallet', balance: player.balance });
    return;
  }

  if (data.type === 'transfer') {
    const now = Date.now();
    const sender = players.get(client.id);
    const targetId = typeof data.toId === 'string' ? data.toId.slice(0, 64) : '';
    const target = players.get(targetId);
    const amount = data.amount;
    if (now - client.lastTransfer < 800) {
      safeSend(client, { type: 'error', code: 'transfer_rate', message: 'Подожди немного перед следующим переводом.' });
      return;
    }
    if (!target || target.id === client.id) {
      safeSend(client, { type: 'error', code: 'transfer_target', message: 'Выбери другого игрока, который сейчас в сети.' });
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_TRANSFER) {
      safeSend(client, { type: 'error', code: 'transfer_amount', message: 'Можно перевести от 1 до 1 000 000¢ за раз.' });
      return;
    }
    if (sender.balance < amount) {
      safeSend(client, { type: 'error', code: 'transfer_funds', message: 'Не хватает денег для перевода.' });
      return;
    }
    if (target.balance + amount > MAX_WALLET) {
      safeSend(client, { type: 'error', code: 'transfer_limit', message: 'У игрока слишком большой баланс для такого перевода.' });
      return;
    }
    client.lastTransfer = now;
    sender.balance -= amount;
    target.balance += amount;
    safeSend(client, { type: 'wallet', balance: sender.balance });
    const targetClient = [...clients].find(candidate => candidate.id === target.id);
    if (targetClient) safeSend(targetClient, { type: 'wallet', balance: target.balance });
    broadcast({ type: 'transfer_notice', fromId: sender.id, toId: target.id, from: sender.nick, to: target.nick, amount });
    return;
  }

  if (data.type === 'casino_result') {
    const player = players.get(client.id);
    const result = data.result;
    const now = Date.now();
    if (!player || player.room !== 'casino' || !['win', 'lose'].includes(result)) return;
    if (now - client.lastCasinoResult < 350) return;
    client.lastCasinoResult = now;
    broadcast({ type: 'casino_result', id: client.id, result });
    return;
  }

  if (data.type === 'event') {
    const now = Date.now();
    const player = players.get(client.id);
    if (!player || now - client.lastEvent < 900) return;
    const action = data.action;
    const room = player.room;
    const allowed = action === 'travel'
      || (action === 'mine' && room === 'mine')
      || (action === 'pickup' && (room === 'farm' || room === 'green'))
      || (action === 'casino' && room === 'casino');
    if (!allowed) return;
    client.lastEvent = now;
    const place = room === 'mine' ? ` на этаже ${player.floor}` : '';
    const amount = Number.isInteger(data.amount) ? Math.max(1, Math.min(20, data.amount)) : 1;
    const messages = {
      mine: `${client.nick} копает шахту${place}${amount > 1 ? ` · разрушил блоков: ${amount}` : ''}.`,
      pickup: `${client.nick} собрал ${data.resource === 'mush' ? 'грибы' : data.resource === 'vine' ? 'лозу' : 'ресурс'}${room === 'green' ? ' в оранжерее' : ' на ферме'}${amount > 1 ? ` ×${amount}` : ''}.`,
      casino: `${client.nick} играет в казино.`,
      travel: `${client.nick} переместился в ${room}.`
    };
    broadcast({ type: 'event', action, nick: client.nick, text: messages[action] });
  }
}

function parseFrames(client) {
  while (!client.closed && client.buffer.length >= 2) {
    const first = client.buffer[0];
    const second = client.buffer[1];
    const fin = (first & 0x80) !== 0;
    const opcode = first & 0x0f;
    const masked = (second & 0x80) !== 0;
    let length = second & 0x7f;
    let offset = 2;
    if ((first & 0x70) !== 0 || !masked) return closeSocket(client, 1002, 'Invalid frame');
    if (length === 126) {
      if (client.buffer.length < 4) return;
      length = client.buffer.readUInt16BE(2); offset = 4;
    } else if (length === 127) {
      if (client.buffer.length < 10) return;
      const bigLength = client.buffer.readBigUInt64BE(2);
      if (bigLength > BigInt(MAX_FRAME)) return closeSocket(client, 1009, 'Frame too large');
      length = Number(bigLength); offset = 10;
    }
    if (length > MAX_FRAME) return closeSocket(client, 1009, 'Frame too large');
    const isControl = opcode >= 8;
    if (isControl && (!fin || length > 125)) return closeSocket(client, 1002, 'Invalid control frame');
    if (client.buffer.length < offset + 4 + length) return;
    const mask = client.buffer.subarray(offset, offset + 4);
    const payload = Buffer.from(client.buffer.subarray(offset + 4, offset + 4 + length));
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    client.buffer = client.buffer.subarray(offset + 4 + length);

    if (opcode === 8) { closeSocket(client); return; }
    if (opcode === 9) {
      const head = payload.length < 126 ? Buffer.from([0x8a, payload.length]) : Buffer.from([0x8a, 126, payload.length >> 8, payload.length & 255]);
      client.socket.write(Buffer.concat([head, payload]));
      continue;
    }
    if (opcode === 10) continue;
    if (opcode !== 1 || !fin) return closeSocket(client, 1003, 'Text frames only');
    try { handleMessage(client, JSON.parse(payload.toString('utf8'))); }
    catch { safeSend(client, { type: 'error', code: 'bad_message', message: 'Не удалось прочитать сообщение.' }); }
  }
}

const server = http.createServer((request, response) => {
  const pathname = request.url.split('?', 1)[0];
  if (pathname === DUEL_PREFIX) {
    response.writeHead(308, { location: DUEL_PREFIX + '/' + request.url.slice(pathname.length) });
    return response.end();
  }
  if (pathname.startsWith(DUEL_PREFIX + '/')) {
    request.url = request.url.slice(DUEL_PREFIX.length);
    return duel.handleRequest(request, response);
  }
  if (request.method === 'GET' && pathname === '/health') {
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return response.end(JSON.stringify({ ok: true, online: players.size }));
  }
  if (request.method !== 'GET' || (pathname !== '/' && pathname !== '/index.html')) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    return response.end('Not found');
  }
  fs.readFile(HTML, (error, content) => {
    if (error) {
      response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      return response.end('Game file could not be read');
    }
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin'
    });
    response.end(content);
  });
});

server.on('upgrade', (request, socket, head) => {
  if (request.url === DUEL_PREFIX + '/ws') {
    request.url = '/ws';
    return duel.handleUpgrade(request, socket, head);
  }
  const key = request.headers['sec-websocket-key'];
  const valid = request.method === 'GET'
    && request.url.split('?', 1)[0] === '/ws'
    && request.headers.upgrade?.toLowerCase() === 'websocket'
    && request.headers['sec-websocket-version'] === '13'
    && typeof key === 'string';
  if (!valid) { socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return socket.destroy(); }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '\r\n'
  ].join('\r\n'));
  socket.setNoDelay(true);
  const client = { socket, buffer: Buffer.alloc(0), joined: false, closed: false, removed: false };
  clients.add(client);
  socket.on('data', chunk => {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    if (client.buffer.length > MAX_FRAME + 14) return closeSocket(client, 1009, 'Frame too large');
    parseFrames(client);
  });
  socket.on('error', () => removeClient(client));
  socket.on('close', () => removeClient(client));
  socket.on('end', () => removeClient(client));
  if (head.length) {
    client.buffer = Buffer.from(head);
    parseFrames(client);
  }
});

async function start() {
  const { createDuelServer } = await import('./shadow-duel/server.js');
  duel = await createDuelServer();
  server.listen(PORT, HOST, () => {
    duel.startSimulation();
    console.log(`Нижний город: http://localhost:${PORT}`);
    console.log(`SHADOW DUEL: http://localhost:${PORT}${DUEL_PREFIX}/`);
  });
}

start().catch(error => {
  console.error('Game server startup failed', error);
  process.exitCode = 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const client of clients) closeSocket(client, 1001, 'Server shutting down');
    Promise.all([
      duel?.close(),
      new Promise(resolve => server.close(resolve))
    ]).then(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
