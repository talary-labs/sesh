# Tasks

## 1. Conversation index (main process)

- [x] 1.1 `JsonLinesFollower`: async chunked reading, chunk size option and start offset, sharing line handling with the sync reader. Verify: Vitest covers async reads, start offset and the existing sync cases.
- [x] 1.2 `transcript-summary.ts`: summary of a transcript (folder, first prompt, titles, newest message) and the line filter. Verify: Vitest with fixture records covers prompts, slash command records, meta and sidechain records, tool results, titles, and empty files.
- [x] 1.3 `ConversationIndex` with the size and modification time check, reading on from the saved offset, removal of deleted files, and one `changed` event per batch. Verify: Vitest with transcripts in temp folders.
- [x] 1.4 Index cache saved in the user data folder and loaded at start, ignored when unreadable. Verify: Vitest round trip, and a stale cache entry is read again.
- [x] 1.5 `ProjectsWatcher`: watches the projects folder and each project folder, debounced rescans and a full scan every 15 s. Verify: Vitest sees a new transcript and a new project folder without a manual scan.
- [x] 1.6 `isRunningElsewhere` from the agent's sessions folder with a live pid check. Verify: Vitest with a live pid, a dead pid and an unrelated file.

## 2. Reopening and adopting (main process)

- [x] 2.1 `resumeConversationCommand` (`--resume <id> --settings <file>`, the cmd.exe form on Windows) and an emptied events file at every launch. Verify: Vitest on the arguments for Linux and Windows paths.
- [x] 2.2 `SeshManager.reopen` and `adopt` with the folder, transcript, in-use and agent checks, adopting a held conversation reopening its sesh, and no record left after a failure. Verify: Vitest with a stand-in terminal host.
- [x] 2.3 Fake agent: writes `user` and `assistant` records for each answered line and supports `--resume <id>`, printing earlier prompts. Verify: run it by hand with `CLAUDE_CONFIG_DIR` set; a resumed run prints the earlier prompts.

## 3. List model and IPC

- [x] 3.1 Shared `ListEntry`, `ListLayout` and `ResumeResult` types; `buildListEntries` (one entry per sesh, held conversations hidden, last activity, titles). Verify: Vitest.
- [x] 3.2 `SeshList` service broadcasting `list:changed`, `ListLayoutStore`, the new IPC channels with input validation, wired in `index.ts`. Verify: `npm run typecheck`; validation covered by Vitest.

## 4. Renderer

- [x] 4.1 Pure list logic: grouping and order, search, running filter, entry labels, relative time. Verify: Vitest.
- [x] 4.2 Store and sync for list entries and layout; actions to open an entry (show, reopen, adopt, confirm when in use elsewhere) and to start a sesh in a group's folder; problem dialog for a missing conversation. Verify: Vitest for the store; E2E in 5.1.
- [x] 4.3 Sidebar with resize handle and hide, toolbar (search, running toggle), folder groups with collapse and new sesh button, entry rows with the four looks and the shown mark, three empty states, tooltips on every control. Verify: E2E in 5.1 and the screenshot.
- [x] 4.4 Shortcuts Ctrl+Shift+F (focus search) and Ctrl+Shift+B (show or hide the list) in the help dialog, and a help paragraph on the list. Verify: Vitest for shortcut matching; E2E focuses search with the shortcut.

## 5. End-to-end checks and docs

- [x] 5.1 E2E `sesh-list.spec.ts` with fixture transcripts covering the scenarios of both specs: listing and grouping, empty conversations, ordering, collapse kept after restart, running filter, search, start from a group, live updates, switch, reopen, reopen after `/clear`, adopt, in use elsewhere (declined and confirmed), folder gone, conversation gone. Verify: `npm run test:e2e` passes twice in a row.
- [x] 5.2 README: what the list does and that sesh reads `CLAUDE_CONFIG_DIR/projects`. Verify: read through.
- [x] 5.3 Full check: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and a screenshot of the list with several folder groups and a running sesh. Verify: all pass; screenshot saved.

## 6. Code review follow-up

- [x] 6.1 A closed sesh with nothing to resume reopens with its conversation started afresh under the same id; specs and design agree. Verify: Vitest on `SeshManager.reopen`; E2E reopens a sesh closed before its first message and one whose transcript was removed.
- [x] 6.2 Index reads only the start until the first prompt, then title lines, plus a tail read for the newest message and latest folder; saved offset at the last complete line; a failed read does not stop the queue; scans cannot drop each other's files; one transcript per conversation. Verify: Vitest in `conversation-index.test.ts`, including a folder that changes midway.
- [x] 6.3 Watcher reads just the changed file, never runs two full scans, scans fully every 60 s; cache saves debounced and without blocking. Verify: Vitest.
- [x] 6.4 Titles come only from the index; adopt resolves its conversation through the lookup; one `LaunchResult` for start, reopen and adopt. Verify: Vitest and `npm run typecheck`.
- [x] 6.5 Folder keys for grouping and collapsed groups, groups for folders without entries; focus through the main process and a terminal focus registry. Verify: Vitest for `folderKey`, `groupByFolder`, the focus registry and `TerminalHost.showing`.
- [x] 6.6 Fewer redraws (shallow selectors, memoised groups and rows, no list event when nothing changed), IPC failures handled in the renderer, search copy, one layout parser. Verify: Vitest for `SeshList`, `openEntry` and layout parsing; E2E passes twice.

## Workflow follow-up

- Owner review, a manual check with the real Claude Code (reopen, adopt, `/clear` after a resume), archive the change on its branch, squash merge into `main`, push, delete the branch.
