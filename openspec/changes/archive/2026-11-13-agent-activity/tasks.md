## 1. Agent events

- [x] 1.1 Hooks for UserPromptSubmit, PreToolUse, PostToolUse, Notification, Stop and SessionEnd append to the events
      file, large inputs reduced to the event and tool name and drained (design 1). Verify: unit tests run the hooks in
      Git Bash with an empty `PATH`.
- [x] 1.2 `ConversationWatcher` emits `event` for every hook line; only SessionStart switches the conversation (design 1).
      Verify: unit tests.

## 2. Activity

- [x] 2.1 `activityAfter`, `activityAfterInterrupt` and `isInterrupt` (design 2 and 3). Verify: unit tests.
- [x] 2.2 `SeshManager` keeps the activity per open sesh, follows events and interrupts typed into the conversation,
      idles on exit, `markSeen` (design 4). Verify: unit tests.
- [x] 2.3 `SeshWindows.isLookingAt`, `markSeen` on bringing a sesh forward and on window focus (design 4). Verify: unit
      test.

## 3. UI

- [x] 3.1 `ActivityIcon` with tooltips on the Active entry and the conversation tab (design 5). Verify: e2e.

## 4. End-to-end tests (`e2e/agent-activity.spec.ts`)

- [x] 4.1 The fake agent's `/hook` runs hooks as Claude Code does.
- [x] 4.2 Working, question and back to working; done while another sesh is shown; switching clears it; the tab shows
      it too.
- [x] 4.3 Esc stops working; a permission prompt shows a question; an ended conversation shows none.

## 5. Finish

- [x] 5.1 `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and the end-to-end tests in Windows Sandbox.
- [ ] 5.2 By hand with the real Claude Code: a turn spins and ends Done in another sesh; AskUserQuestion and a permission
      prompt show the question icon; Esc stops the spinner; a long turn with big file writes is not slowed.
- [x] 5.3 Update `docs/ideas.md` and `docs/handoff-windows.md`.
