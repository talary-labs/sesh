## 1. Command and protocol

- [x] 1.1 `sesh-wait` command file (`--wait`), argument parsing and time parsing in `client.ts`, with unit tests
- [x] 1.2 Protocol kind `wait`; `AgentWaits` handler with the answer text, with unit tests; wired in `index.ts`

## 2. State and setting

- [x] 2.1 Setting `longestWait` (shared type, field, default 2 hours), with unit tests
- [x] 2.2 `Sesh.wait` kept by `SeshStore`, malformed or expired waits dropped on load, with unit tests
- [x] 2.3 `SeshManager.declareWait` / `endWait`, its timer, and ending on conversation end, stop, close and restore,
      with unit tests

## 3. Keep-awake

- [x] 3.1 `HostSesh.waitUntil` in the frame and its parser; `wantsAwake` counts an unexpired wait without the quiet
      check, with unit tests

## 4. UI

- [x] 4.1 `shownActivity` and `backgroundText` take the wait into account, with unit tests
- [x] 4.2 Wait line with an End wait button in the background list; IPC `seshes:end-wait`; right-click menu item
- [x] 4.3 Settings dialog: the longest wait, with help and a tooltip

## 5. Agent instructions

- [x] 5.1 Paragraph on `sesh-wait` in `AGENT_INSTRUCTIONS`, with the unit test updated

## 6. Verify

- [x] 6.1 typecheck, lint, unit tests, build
- [x] 6.2 End-to-end test: a chosen free sesh declares a wait, the PC is held and the wait shows; ending it lets go
- [x] 6.3 Sandbox run of the touched specs
- [x] 6.4 Hand check listed in `docs/handoff-windows.md`; `docs/code-map.md` updated
