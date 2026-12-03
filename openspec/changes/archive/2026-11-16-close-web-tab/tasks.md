## 1. Close only the page's tab

- [x] 1.1 Window control: `closePage(window, title)` with the outcomes window-closed, tab-closed and left-open, replacing `close`
- [x] 1.2 Windows: a UI Automation helper that counts the window's tabs and invokes the close button of the one tab with the title
- [x] 1.3 `WebWindows.close` takes the window out at once, then closes the page and resolves to the outcome; only owned, open windows
- [x] 1.4 The fake control holds tabs; a test request adds tabs
- [x] 1.5 Unit tests: tab matching, the helper's output read into outcomes, `WebWindows.close` in each case

## 2. UI

- [x] 2.1 `web:close` returns the outcome; the renderer shows a notice when the window was left open
- [x] 2.2 Close button tooltip and name say it closes the page's tab; help text updated

## 3. Check

- [x] 3.1 E2E: the close test covers one tab, several tabs and a tab that cannot be found
- [x] 3.2 Type check, lint, unit tests and build pass
- [x] 3.3 Bug, security and code-quality review of the diff
- [x] 3.4 Full e2e run in the sandbox passes; timings checked
- [ ] 3.5 Hand check (owner): with a real Edge window holding only sesh's page, close its tab and see the window close; open the page again, add a tab in Edge, close the web tab and see only the page's tab close and the window stay
