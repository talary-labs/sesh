## 1. Model

- [x] 1.1 `src/shared/list-panels.ts`: places, default, normalise, choose, join, stack, move, resize (design 1 to 3).
      Verify: unit tests, including unknown, missing and repeated panels and bad sizes.
- [x] 1.2 `ListLayout.panels`, validated by `listLayoutPatch` and normalised by `ListLayoutStore`; a file from before
      panels loads with the default places (design 3). Verify: unit tests.

## 2. UI

- [x] 2.1 `ListPanels` frame: title bars, tabs, chosen panel's buttons; Active, Pinned and Folders as bodies (design 4).
- [x] 2.2 Resize bars with pointer and arrow keys, saved on release (design 5).
- [x] 2.3 Drag a title or tab to make a tab or stack it, with the drop mark (design 6).
- [x] 2.4 Panel menu with the six items, offered only where they apply, keyboard back on the title (design 7).
- [x] 2.5 Hidden list shows Active alone; search shortcut and go to pin choose their tab; Pinned's search note
      (design 8).

## 3. End-to-end tests

- [x] 3.1 Resize with the bar's keys and by dragging; kept after a restart.
- [x] 3.2 Make a tab with the menu, move out, move up, reset.
- [x] 3.3 Drag a title onto a panel to make a tab, and a tab to an edge to stack it.
- [x] 3.4 Tabs, chosen tab and heights kept after a restart; hiding the list shows Active alone.

## 4. Finish

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and the end-to-end tests in Windows Sandbox.
- [x] 4.2 Review the diff for bugs and quality, fix, check again.
- [x] 4.3 Screenshots of stacked, mixed and tabbed layouts in `docs/screenshots/list-panels/`.
- [x] 4.4 Update `docs/handoff-windows.md` and `docs/ideas.md`.
- [ ] 4.5 By hand: drag each panel's title onto the others and to their edges in a 200 px list, and check the marks are
      clear; resize with the mouse; make all three tabs and restart; hide and show the list.
