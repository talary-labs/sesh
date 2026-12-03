## 1. Model

- [x] 1.1 `collapsed` in the list layout, checked by `listLayoutPatch` and kept by `ListLayoutStore`; a file without it
      loads expanded (design 1). Verify: unit tests.
- [x] 1.2 The `toggle-list-collapsed` shortcut on Ctrl+Shift+L (design 2). Verify: unit test.

## 2. UI

- [x] 2.1 The collapse button at the right of the top place's title bar, also with the list hidden down to Active
      (design 3).
- [x] 2.2 The collapsed strip with its upward "Session list (N open)" button; keyboard moves between the two buttons
      (design 4).
- [x] 2.3 "Hide the list" gets its own icons (design 1).
- [x] 2.4 `showPanel` expands a collapsed list; help text (design 2 and 5).

## 3. End-to-end tests

- [x] 3.1 Collapse by button and expand by the strip; the sesh view gets wider; kept after a restart.
- [x] 3.2 The shortcut collapses and expands; next sesh works while collapsed; the search shortcut expands.
- [x] 3.3 Hidden down to Active, collapsed and expanded, comes back as Active only.

## 4. Finish

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build`, and the end-to-end tests in Windows
      Sandbox.
- [x] 4.2 Bug and security review of the diff, then a refactor and code-quality pass; fix and check again.
- [x] 4.3 Test time against the baseline.
- [x] 4.4 Screenshots of the list collapsed and expanded in `docs/screenshots/list-collapse/`.
- [x] 4.5 Update `docs/handoff-windows.md`.
- [ ] 4.6 By hand: collapse and expand with the mouse and with Ctrl+Shift+L, restart while collapsed, hide the list down
      to Active then collapse and expand, and check the strip reads clearly.
