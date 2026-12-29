import test from 'node:test';
import assert from 'node:assert/strict';
import { createUI, inviteURL, inviteCode } from './shadow-duel/client/ui.js';
import { SKEY } from './shadow-duel/client/ui-data.js';
import { createMatch, stepMatch, snapshot, FIXED_DT } from './shadow-duel/shared/sim.js';

const host = 'https://game.example/shadow-duel/';

test('invites keep leading zeroes and drop unrelated URL parameters', () => {
  const url = inviteURL(host + '?lang=en#menu', '001234');
  assert.equal(url, host + '#room=001234');
  assert.equal(inviteCode(url), '001234');
  assert.equal(new URL(url).search, '');
});

test('only an exact six-digit room fragment is accepted', () => {
  for (const code of ['', '123', '1234567', '12345a', '１２３４５６', '123456&other=1']) {
    assert.equal(inviteURL(host, code), '');
    assert.equal(inviteCode(host + '#room=' + code), '');
  }
  assert.equal(inviteCode(host + '?room=123456'), '');
  assert.equal(inviteCode('broken'), '');
});

test('custom server selection stays separate from invites', () => {
  const address = 'wss://games.example/ws';
  assert.equal(inviteURL(host, '123456', address), '');
  assert.equal(inviteCode(host + '#room=123456', address), '');
  assert.equal(inviteURL(host + '?server=other', '123456'), '');
  assert.equal(inviteCode(host + '?server=other#room=123456'), '');
});

// A small UI fixture exercises the actual page transitions without WebGL.
function browser(t, setupDone) {
  const empty = () => {};
  const node = () => ({
    dataset: {}, replaceChildren: empty, addEventListener: empty, removeEventListener: empty,
    querySelector: () => null, querySelectorAll: () => []
  });
  const screen = node();
  const root = { ...node(), querySelector: s => s === '.sd-screen' ? screen : node() };
  const globals = {
    document: { ...node(), documentElement: {} }, window: node(),
    location: new URL(host + '#room=001234'),
    history: { replaceState(_, title, path) { globals.location.href = new URL(path, host).href; } },
    localStorage: { getItem: key => key === SKEY ? JSON.stringify({v:1, setupDone, lang:'en'}) : null }
  };
  let ui;
  t.after(() => ui?.destroy());
  for (const [k,v] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, {configurable:true, value:v});
    t.after(() => previous ? Object.defineProperty(globalThis, k, previous) : delete globalThis[k]);
  }
  const actions = [];
  ui = createUI({root, onAction: action => actions.push(action)});
  return {ui, screen, actions};
}

for (const setup of [true, false]) {
  test('invite opens once without auto-joining, setupDone=' + setup, t => {
    const {ui, screen, actions} = browser(t, setup);
    ui.showMenu();
    assert.equal(location.hash, '');
    if (!setup) {
      assert.equal(ui.page, 'optimization');
      ui.settings.setupDone = true;
      ui.showMenu();
    }
    assert.equal(ui.page, 'join');
    assert.match(screen.innerHTML, /data-field="code"[^>]+value="001234"/);
    assert.ok(!actions.includes('joinRoom'));
    ui.showMenu();
    assert.equal(ui.page, 'menu');
    ui.showLobby({code:'001234', players:[]});
    assert.match(screen.innerHTML, /data-act="copyInvite"/);
    assert.match(screen.innerHTML, /data-act="copyCode"/);
  });
}

test('round timeout results in a draw without a score change', () => {
  const game = createMatch({countdown:0, roundSeconds:1});
  for (let i=0; i<70; i++) stepMatch(game, {}, FIXED_DT);
  assert.equal(game.phase, 'roundOver');
  assert.equal(game.draws, 1);
  assert.deepEqual(Object.values(game.scores), [0,0]);
});

test('public snapshots do not mutate the running game', () => {
  const game = createMatch({seed: 4});
  const before = game.players.p1.x;
  const copy = snapshot(game);
  copy.players.p1.x += 1;
  assert.equal(game.players.p1.x, before);
  assert.equal(Object.keys(copy).some(k => k.startsWith('_')), false);
});

test('two instances agree on the same input sequence', () => {
  const run = () => {
    const game = createMatch({seed: 9, countdown: 0});
    for (let i=0; i<90; i++) stepMatch(game, {p1:{x:1, z:i<45 ? 1 : -1}}, FIXED_DT);
    assert.equal(game.tick, 90);
    return snapshot(game);
  };
  assert.deepEqual(run(), run());
});
