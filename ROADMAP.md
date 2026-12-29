# Development roadmap

These are proposed milestones, with no scheduled release dates. [Suggest a change](https://github.com/styraczka-pixel/nizhniy-gorod-multiplayer/issues/new/choose) or read the [contributor guide](CONTRIBUTING.md).

## 0.4 beta · SHADOW DUEL room invitations

- [x] Copy a private link on the default host while retaining the six-digit code.
- [x] Prefill the join screen after first-time setup and require explicit confirmation.
- [x] Cover invite handling, lobby controls, round timing and repeatable simulation in automated tests.

## Next · Reliable multiplayer

- [ ] **Reconnection tests.** Simulate a temporary disconnect in a two-client test and verify the same seat and score are restored before the grace period expires.
- [ ] **City resource tests.** Have two players request one resource at the same time. Verify only one receives it and both see it reappear.
- [ ] **Room feedback.** Distinguish an expired invite from a full room and provide a clear way to enter a replacement code in both languages.

## Later · Accessibility and performance

- [ ] Verify keyboard-only navigation from the home screen through room creation and back, including visible focus.
- [ ] Compare frame times on the same training route across graphics profiles. Publish the hardware, browser and measurement method with results.
- [ ] Add a reduced-motion option for the city and verify that player and resource cues stay visible.
