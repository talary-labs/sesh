## 1. Check first

- [x] 1.1 Confirm dragging still works after pin-controls (the drag test in the last full e2e run)

## 2. Dragging

- [x] 2.1 Pure place helpers in the pins module, with unit tests: the line's place from the pointer, no move for a drop next to itself
- [x] 2.2 A grip at the left of a pinned folder's header, shown on hover and focus, with its tooltip; none for a folder here for its conversations only
- [x] 2.3 The dragged row dimmed; a clear drop line; no line and no move for a drop where the pin already is
- [x] 2.4 Leaving the list, hovering a folder here for its conversations only, and a drop outside clear the line and change nothing
- [x] 2.5 Help text and the folder tooltip mention dragging

## 3. Check

- [x] 3.1 E2E: drag by the name, the grip and its tooltip, the line and dimming, a drop outside, a folder here for its conversations only
- [x] 3.2 Type check, lint, unit tests and build pass
- [x] 3.3 Bug, security and code-quality review of the diff
- [x] 3.4 Full e2e run in the sandbox passes; timings checked
- [ ] 3.5 Hand check (owner): hover a pinned folder for the grip and its tooltip; drag one by its name; drop outside the list
