## 1. Icons and titles

- [x] 1.1 Worktree detection in the main process, sent on each folder group (decision 1). Verify: unit tests with a
      plain folder, a repo, a worktree and an unreadable folder.
- [x] 1.2 Folder and worktree icons on folder groups, with the worktree hover text. Verify: typecheck, screenshot.
- [x] 1.3 Section titles "Active", "Folders" and "Hidden". Verify: e2e test.

## 2. Hiding

- [x] 2.1 `hiddenFolders` and `hiddenEntries` in `ListLayoutStore`, old files still load, stale ids dropped. Verify:
      unit tests.
- [x] 2.2 `ListMenu` with Hide, Unhide and "Start a sesh here", by right-click, ContextMenu key and Shift+F10; hover
      text and Help updated. Verify: e2e test by mouse and by keyboard.
- [x] 2.3 The Hidden section with grouped hidden entries, collapse and search. Verify: e2e tests for each spec scenario.

## 3. Check

- [x] 3.1 `npm run test:e2e` passes twice.
- [x] 3.2 Screenshots in `docs/screenshots/list-hide-and-icons/`.
- [ ] 3.3 By hand on Windows: each scenario in the spec, with a real worktree.
