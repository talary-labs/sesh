## 1. Main

- [x] 1.1 `SeshManager.resume`: resume an ended conversation in place, keeping the other tabs; unit tests for kept tabs, a missing conversation, a conversation in use elsewhere, and a sesh that is not ended
- [x] 1.2 `conversationRun` on `OpenSesh`, growing with each start
- [x] 1.3 IPC `seshes:resume`, preload and handler

## 2. Renderer

- [x] 2.1 Resume button on `EndedNote`, in the main window and the floating window, with its tooltip
- [x] 2.2 The conversation's terminal view starts again on a new run
- [x] 2.3 Problems shown as when reopening from the list

## 3. Verify

- [x] 3.1 typecheck, lint, unit tests, build
- [x] 3.2 End-to-end test: quit the agent, resume, the other terminal is kept
- [x] 3.3 Review, full sandbox run, timings
- [x] 3.4 Hand check listed in `docs/handoff-windows.md`; ideas entry in `docs/ideas.md`
