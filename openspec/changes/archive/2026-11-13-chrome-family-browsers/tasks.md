## 1. Browser table and detection

- [x] 1.1 Add `src/shared/browsers.ts`: `BrowserId`, `BROWSER_IDS` in table order (Edge first), `isBrowserId`, display
  names, short names, download pages, title endings, and `browserByName(name)` matching ids and aliases without case.
- [x] 1.2 Add `src/main/web/find-browser.ts` with the main-process table (window process name, Windows install folders and
  program, App Paths key, `Local State` folder, Linux names) from design decision 1.
- [x] 1.3 Add `appPath(exe)` in `src/main/web/app-paths.ts`, calling `RegGetValueW` through koffi: HKCU, then HKLM, then
  HKLM 32-bit view; undefined when no value or when the registry cannot be read.
- [x] 1.4 Replace `findEdge` with `findBrowser(id, { platform, env, isFile, appPath })` and add
  `installedBrowsers(...)`. Keep `SESH_EDGE_PATH`; add `SESH_BROWSER_PATHS`. Unit tests (vitest): App Paths wins over
  install folders; install folders when App Paths is empty or points at a missing file; each browser's folders; Opera's
  `launcher.exe`; Linux names on PATH; both override variables; `installedBrowsers` keeps table order.
- [x] 1.5 Generalise `edgeProfileNames` to `browserProfileNames(id, env)` reading each browser's `Local State`. Unit tests per
  browser path, including Opera under `APPDATA`.

## 2. Window tracking per browser

- [x] 2.1 `ListedBrowserWindow` (renamed from the Edge-named types) gains `browser`; `Win32BrowserWindowControl.list()` maps the process image name through the
  table and skips other processes. Unit tests with a fake `Win32`: windows of all five browsers listed with their ids;
  a `Chrome_WidgetWin_1` window of another program skipped.
- [x] 2.2 Replace `edgeWindowTitle` with `browserWindowTitle(raw, browser, profileNames)` in `src/shared/web.ts`. Unit
  tests: each browser's ending, Edge's zero-width space, a profile name cut, a title of another browser left as it is.
- [x] 2.3 `WebWindow` and `Owned` gain `browser`. `WebWindows.open(seshId, text, browser?)` resolves the browser
  (asked for, else setting, else Edge, else any installed), starts it with `--new-window`, waits only for a new window of that browser, and
  reads profile names per browser. Problems name the browser and its download page.
- [x] 2.4 `showOpen(seshId, text, browser?)` matches per design decision 8.
- [x] 2.5 Unit tests in `web-windows.test.ts`: open in Chrome; a sesh with an Edge and a Chrome window steps both back
  and raises both; a new Brave window opened at the same time as a Chrome open is not taken; uninstalled setting falls
  back to Edge; nothing installed gives a problem naming the wanted browser; `showOpen` with and without a browser.

## 3. Setting

- [x] 3.1 Add `webBrowser: BrowserId` (default `'edge'`) at the end of `Settings` and `DEFAULT_SETTINGS`; validate it
  in `validate.ts`; settings-store test for the default and for an unknown saved value falling back to `'edge'`.
- [x] 3.2 Add the `web:browsers` request (shared IPC type, main handler, preload) returning `{ id, name }[]`.
- [x] 3.3 Settings dialog: "Browser for web pages" select listing installed browsers, help line from design decision 3,
  "(not installed)" entry and note when the saved browser is missing, tooltip on the select.

## 4. sesh-open and the agent

- [x] 4.1 Client: parse `--browser <name>` (page kind only, usage error otherwise), send it as the optional `browser`
  field, update `USAGE`. When sesh cannot be reached, say the browser was not used. Unit tests in `client.test.ts`.
- [x] 4.2 Protocol: `OpenRequest.browser?: string`; `parseRequest` accepts it missing or a string, rejects other types.
  Unit tests.
- [x] 4.3 Open server passes `browser` to `AgentPages.handle`. `AgentPages` resolves it and writes the answers from
  design decision 7, for always, ask and never. `PageRequest` gains `browser`; `accept` opens in it. Unit tests in
  `agent-pages.test.ts` for each message: opened in the named browser, not installed, unknown name, ask with a browser,
  never with a browser, already open per decision 8.
- [x] 4.4 "Ask first" bar names the browser when one was named.
- [x] 4.5 Instructions: add the browser paragraph built from `installedBrowsers()` at each sesh start (design decision
  9). Unit test for the text with one and with several browsers.

## 5. The list

- [x] 5.1 Web windows panel: muted browser short name after each title, tooltip naming the browser, empty-state line
  updated. Help dialog and `docs/ideas.md` mention the setting and `--browser`.

## 6. Restore

- [x] 6.1 `SavedWebWindow.browser?`; saved from `Owned`; missing means Edge. `stillListed` checks the browser. A gone
  window opens again in its own browser, else the setting's. Unit tests in `web-windows.test.ts` and the workspace
  store test: an old saved file without `browser` restores as Edge; a window still listed is taken back only in the same
  browser; a gone Brave window reopens in Brave; Chrome uninstalled reopens in the setting's browser; an unknown saved
  browser is dropped.

## 7. Fake browsers, end-to-end tests and checks

- [x] 7.1 Fake: `SESH_FAKE_BROWSERS`, window titles and pids per browser, browser in listings. Tests pass the variable
  through `launchSesh`'s extra environment; the existing test IPC already closes a window of any browser.
- [x] 7.2 E2E (Playwright, new `e2e/browsers.spec.ts`; row titles read apart from the browser label in
  `e2e/web-pages.spec.ts` and `e2e/restore.spec.ts`): Settings lists
  only the fake-installed browsers; choosing Chrome opens a Chrome window listed with "Chrome"; fake agent
  `/run sesh-open --browser chrome <url>` opens in Chrome while the setting is Edge; `--browser vivaldi` not installed
  opens in Edge and the output says so; `--browser firefox` says it is not supported; Ask first bar names Brave; a sesh
  with Edge and Chrome windows steps both back on switching; after a restart a Chrome window still open is taken back
  and a closed one reopens in Chrome; the SessionStart output lists the installed browsers.
- [ ] 7.3 By hand on Windows, with each browser that can be installed: detection, opening, tag placement over the tab
  strip, step back and bring forward, closing in the browser, title ending and profile name cut, Opera via
  `launcher.exe`. Correct the browser table where a browser differs.
- [x] 7.4 `npm run typecheck`, `npm run lint` and `npm test` pass; the e2e suite passes.
- [x] 7.5 Record in `docs/ideas.md`: the profile behaviour (design decision 6) and Firefox as out of scope.
