## 1. Main process

- [x] 1.1 `BrowserWindowControl.close` (Windows `WM_CLOSE`, fake, limited) and `WebWindows.close` replacing `forget`; `web:close` IPC; unit tests
- [x] 1.2 Remove the web windows panel's saved choice: `seshes:set-web-panel-hidden`, `SeshManager.setWebPanelHidden`, `webPanelHidden` on the sesh; old records load and drop the field; unit tests

## 2. Tab bar

- [x] 2.1 `tab-list`: tabs of a sesh including its web windows, new tabs at the end of any kind; unit tests
- [x] 2.2 Tab bar always shown; per-tab float button (pressed while floating) and close button; web tabs with a globe, outside-window mark, bring forward on click, close closes the window
- [x] 2.3 Next and previous tab keys follow the tab bar's order and skip web tabs
- [x] 2.4 "+" menu: a terminal per installed shell with the default marked, Markdown file, Web page or bookmark, pinned bookmarks for the folder

## 3. Head bar and the page box

- [x] 3.1 Head bar: icon-only Mute and Close; opening and floating buttons removed
- [x] 3.2 Page box: typed web address as the top result, opened with Enter; bookmarks and favourites as before; pages open in the sesh with save as bookmark; `searchRows` unit tests
- [x] 3.3 Ctrl+Shift+O and Ctrl+Shift+K open the page box; Web windows panel and its code removed
- [x] 3.4 Help dialog, Bookmarks window, bookmark form, shortcuts list, tooltips and empty states updated

## 4. Verify

- [x] 4.1 End-to-end: tab bar with one tab, float and dock per tab, web tab brings its window forward and closes it, "+" menu items, typed address opens a page; suites that used the header buttons and the panel moved to the tab bar
- [x] 4.2 Typecheck, lint, unit tests, build, and the full end-to-end run in Windows Sandbox
- [x] 4.3 Screenshots in `docs/screenshots/sesh-tab-bar/`
- [x] 4.5 Review fixes: tab order by open time kept across restarts; roving focus reaches web tabs; close says it closes the whole browser window; no double open on a second Enter; the "+" menu keeps the focus when shells arrive; an exact bookmark name before the address row; unit and end-to-end checks
- [ ] 4.4 Hand check on Windows with the real Edge (owner): open a page from the "+" menu and by typing an address, click its tab to bring the Edge window forward, close it from its tab and see the Edge window close; float and dock a terminal and a Markdown tab from their tabs; restart and see tabs and floating windows come back
