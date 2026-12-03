## 1. Layout

- [x] 1.1 `foldTabs`: chips per extension window, per site for own-window pages, terminals and Markdown, from three; unit tests
- [x] 1.2 `fitEntries`: all fit, overflow from the end, conversation and shown tab kept; unit tests

## 2. UI

- [x] 2.1 `TabListMenu`: rows with show, float and close, keyboard, outside click, optional search
- [x] 2.2 `SeshTabs`: no scrolling, shrinking tabs, chips with the shown tab beside, more button, roving focus over all
- [x] 2.3 Help explains chips and the more menu

## 3. Check

- [x] 3.1 E2E: folding, the more menu with search, keyboard on a chip; tests that read many web tabs read them through the chip
- [x] 3.2 Type check, lint, unit tests and build pass
- [x] 3.3 Bug, security and code-quality review of the diff
- [x] 3.4 Full e2e run in the sandbox passes; timings checked; screenshots in docs/screenshots/tab-overflow
- [ ] 3.5 Hand check (owner): open many terminals, Markdown files and pages in a sesh, narrow the window, and see tabs shrink, fold and go into the more menu with no sideways scrolling
