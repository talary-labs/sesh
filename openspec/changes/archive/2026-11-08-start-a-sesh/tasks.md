# Tasks

## 1. Project skeleton

- [x] 1.1 Set up electron-vite with `src/main`, `src/preload`, `src/renderer`, `src/shared`; scripts `dev`, `build`, `start`, `typecheck`, `lint`, `test`, `test:e2e`; drop the `electron-rebuild` postinstall. Verify: `npm run dev` opens an empty window on Linux.
- [x] 1.2 TypeScript strict configs for node and web, ESLint (typescript-eslint) and Prettier. Verify: `npm run typecheck` and `npm run lint` pass.
- [x] 1.3 Electron security defaults (context isolation, sandbox, CSP) and the typed `window.sesh` API from a shared IPC contract. Verify: renderer has no Node access; a unit test covers contract typing via `tsc`.

## 2. Agent and persistence (main process)

- [x] 2.1 `agent/locate.ts` with the lookup order from the design and a clear not-found error. Verify: Vitest with temp folders and env overrides.
- [x] 2.2 `settings/settings-store.ts` and `seshes/sesh-store.ts` with atomic JSON writes, versioning and set-aside of unreadable files. Verify: Vitest.
- [x] 2.3 `agent/launch.ts`: new-conversation command line with `--session-id` and the per-sesh `--settings` file holding the `SessionStart` hook. Verify: Vitest on the built arguments and settings JSON, on Windows and Linux path styles.
- [x] 2.4 `seshes/conversation-events.ts`: watch the per-sesh events file, switch the current conversation on a new id, keep past ids; read the title from the transcript. Verify: Vitest with sample event lines and transcripts.

## 3. Terminals

- [x] 3.1 `terminals/terminal-host.ts`: node-pty per sesh, headless mirror with serialize, batched output, snapshot on attach, resize, exit status. Verify: Vitest spawning a small shell command.
- [x] 3.2 Fake agent script for tests (prints the session id, echoes input, simulates `/clear` through the hook, exits on `/exit`). Verify: runs on its own from the command line.

## 4. UI

- [x] 4.1 `TerminalView` with xterm, WebGL with DOM fallback, fit, unicode11, web links via main, copy and paste rules, right-click menu, zoom. Verify: E2E types into the fake agent and sees the echo; copy with selection does not send Ctrl+C.
- [x] 4.2 `TabBar`, `SeshView` (kept mounted), `EmptyState`, new-sesh folder picker, tab names (folder, then title, path on hover), running or ended state, keyboard switching. Verify: E2E opens two seshes and switches with Ctrl+Tab.
- [x] 4.3 Close a sesh (confirm when running) and close sesh (confirm with a count). Verify: E2E closes a running sesh after confirming; the sesh record shows `open: false`.
- [x] 4.4 Settings dialog for font family and size, applied to all open seshes and kept. Verify: E2E changes size, restarts the app, size is kept.
- [x] 4.5 Agent-not-found and folder-gone messages with no sesh left behind. Verify: E2E with `SESH_CLAUDE_PATH` pointing nowhere.

## 5. Finish

- [x] 5.1 README section on running sesh in development (Node version, Linux sandbox fix). Verify: steps work from a clean clone on Linux.
- [x] 5.2 Manual check with the real Claude Code on Linux: start a sesh in a plain folder, `/clear`, confirm the sesh follows the new conversation and the tab gets a title. Verify: noted in the change's notes. Result 2026-11-08 (Claude Code 2.1.308, Linux): the `--settings` SessionStart hook fires on startup with the launch id and on `/clear` with the new conversation id (`source: clear`). Windows (Git Bash) still to check.
- [x] 5.3 Separate code quality review of the change and its refactors applied. Verify: typecheck, lint, unit and E2E tests pass afterwards.

## Workflow follow-up

- Archive the change on its branch, squash merge into `main`, push, delete the branch.
