# Contributing to Nizhniy Gorod and SHADOW DUEL

Try a [live game](README.md) or run both locally. Reports in English, Ukrainian and Russian are welcome.

## Start a development server

Use Git, npm and Node.js 22 or 24 for development. Run these commands from the repository root.

```sh
npm ci --omit=dev
npm test
npm start
```

Open [the city](http://localhost:3000/) or [the duel](http://localhost:3000/shadow-duel/). The server binds to all interfaces. Use a trusted network for local play. Stop it with Ctrl+C. A restart clears shared state. Use a separate browser profile to keep experiments away from personal saves.

## Where a change belongs

| Task | Start here | Check |
| --- | --- | --- |
| City UI and controls | [index.html](index.html) | Try keyboard movement and interaction in two windows. |
| City state and WebSocket routing | [server.js](server.js) | Check both games on the same port. |
| Lobby and invites | [ui.js](shadow-duel/client/ui.js) and [translations](shadow-duel/client/ui-i18n.js) | Check English and Ukrainian, keyboard focus and the manual code path. |
| Match rules | [sim.js](shadow-duel/shared/sim.js) | Run the same inputs twice and compare snapshots. |
| Room lifecycle | [duel server](shadow-duel/server.js) and [network client](shadow-duel/client/network.js) | Try reconnecting a guest and leaving a room. |

## Verify a change

Run `node --test test.mjs` to exercise the UI fixture, invite parsing and deterministic simulation. These tests run without WebGL or a listening server. Include a regression test with a bug fix when possible.

For a multiplayer change, also try a two-player session.

1. Open a host and a guest in separate browser profiles on the same deployment.
2. In the city, break a block on the same mine floor and check that it disappears for both players.
3. In SHADOW DUEL, create a room. Use **Copy Invite** on HTTPS or localhost and open it privately in the guest profile. Finish graphics setup if prompted. Verify the code is filled and the guest still has to press **Join Room**.
4. Repeat with **Copy Code** and **Join by Code**. Check both players can mark themselves ready. Keep active codes out of screenshots and logs.

## Send a patch

Fork the repository, create a branch from `main` and keep each pull request focused. Describe the player-visible change, steps you ran and anything you could not verify. Include a screenshot for a visual change and the source and redistribution terms for any new assets. Existing credits are in [ASSET_LICENSES.md](shadow-duel/ASSET_LICENSES.md).

Use the [issue forms](https://github.com/styraczka-pixel/nizhniy-gorod-multiplayer/issues/new/choose) for reproducible bugs or feature requests. Remove chat messages, private links, credentials and personal information before posting. Never commit `.env`, logs or personal saves.
