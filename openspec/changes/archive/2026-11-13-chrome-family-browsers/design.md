## Context

Today every web window is an Edge window. The pieces that assume Edge:

- `findEdge` (`src/main/web/find-edge.ts`) finds `msedge.exe` under Program Files and LocalAppData, or
  `microsoft-edge(-stable)` on PATH on Linux. `SESH_EDGE_PATH` overrides it. `edgeProfileNames` reads profile names from
  Edge's `Local State` so they can be cut from window titles.
- `WebWindows` (`src/main/web/web-windows.ts`) starts the program with `['--new-window', address]`, then waits for a new
  window in `control.list()` and owns it as `{ handle, pid }`.
- `Win32EdgeWindowControl` (now `Win32BrowserWindowControl`) lists visible top-level windows of class `Chrome_WidgetWin_1` whose process image matches
  `msedge.exe`. Every other call works on a handle and pid, so it is not Edge-specific.
- `edgeWindowTitle` (`src/shared/web.ts`) cuts " - Microsoft Edge" and a known profile name from a title.
- `restore-after-restart` saves each web window as `SavedWebWindow { id, seshId, address, title, handle, pid,
  bounds }` and, after a restart, takes back windows still listed with the same handle and pid, or opens them again.
- `agent-opens-pages` added `sesh-open`, the pipe protocol (`kind`, `target`), `AgentPages`, the "Ask
  first" bar and `AGENT_INSTRUCTIONS`, printed by the SessionStart hook.

Chrome, Brave, Vivaldi and Opera are all Chromium: their top-level windows are `Chrome_WidgetWin_1`, they accept
`--new-window <address>`, they hand a second start to the running browser process, and they keep profiles in a
`Local State` file of the same shape. So one window control serves all five, told apart by process image name.

The owner asked the implementer to make every decision. Each decision below says why.

## Goals / Non-Goals

**Goals:** five browsers behind one browser table; a setting listing only installed ones; `sesh-open --browser`; window
tracking, tags, stepping back, placement and restore per window's own browser; mixed browsers in one sesh; profile
behaviour unchanged.

**Non-Goals:** Firefox or other engines; choosing profiles; a browser per sesh; a browser picker in the address box;
changing what "Never open in sesh" does.

## Decisions

1. **One browser table, in shared code.** `src/shared/browsers.ts` holds `BrowserId = 'edge' | 'chrome' | 'brave' |
   'vivaldi' | 'opera'` and, per browser, its display name, download page and title ending. The main-process table
   (`src/main/web/browsers.ts`) adds where it lives:

   | Id | Name | Window process | Install paths under (Windows) | App Paths key | Local State | Title ending | Linux names on PATH |
   | --- | --- | --- | --- | --- | --- | --- | --- |
   | edge | Microsoft Edge | `msedge.exe` | Program Files (x86), Program Files, LocalAppData: `Microsoft\Edge\Application` | `msedge.exe` | `%LOCALAPPDATA%\Microsoft\Edge\User Data` | ` - Microsoft Edge` (optional zero-width space) | `microsoft-edge-stable`, `microsoft-edge` |
   | chrome | Google Chrome | `chrome.exe` | same roots: `Google\Chrome\Application` | `chrome.exe` | `%LOCALAPPDATA%\Google\Chrome\User Data` | ` - Google Chrome` | `google-chrome-stable`, `google-chrome` |
   | brave | Brave | `brave.exe` | same roots: `BraveSoftware\Brave-Browser\Application` | `brave.exe` | `%LOCALAPPDATA%\BraveSoftware\Brave-Browser\User Data` | ` - Brave` | `brave-browser`, `brave` |
   | vivaldi | Vivaldi | `vivaldi.exe` | same roots: `Vivaldi\Application` | `vivaldi.exe` | `%LOCALAPPDATA%\Vivaldi\User Data` | ` - Vivaldi` | `vivaldi-stable`, `vivaldi` |
   | opera | Opera | `opera.exe` | LocalAppData `Programs\Opera`, Program Files `Opera` (program `launcher.exe`, else `opera.exe`) | `opera.exe` | `%APPDATA%\Opera Software\Opera Stable` | ` - Opera` | `opera` |

   The title endings and Opera's paths are checked by hand on a machine with each browser (task 8.2) and corrected in
   the table if they differ. Edge stays first, as the default and the fallback.

2. **Detection: App Paths first, then the known install folders.** `findBrowser(id)` returns the program to start, or
   undefined. On Windows it reads the default value of `SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\<exe>` in
   HKCU, then HKLM, then HKLM's 32-bit view, through `RegGetValueW` added to the existing koffi bindings in
   `src/main/web/win32.ts`, and takes the path when the file exists. When that finds nothing it tries the install
   folders from the table. On Linux it looks for the table's names on PATH. `installedBrowsers()` returns the ids found,
   in table order.
   - Why App Paths: it is how Windows itself finds `chrome.exe` when a program asks to run it by name, every one of
     these installers writes it (per user in HKCU for per-user installs, in HKLM for machine installs), and it covers a
     browser installed to a folder the user chose. The known folders back it up for an installer that skipped it, and
     keep detection working when the registry cannot be read.
   - Alternative: `HKLM/HKCU\SOFTWARE\Clients\StartMenuInternet`. Rejected as the main source: the subkey names are
     chosen by each vendor and change between per-user and machine installs (Vivaldi and Chrome add a suffix per
     install), so mapping a key to a browser needs guessing, and it lists browsers outside the Chrome family too.
   - Alternative: known folders only. Rejected: misses custom install folders.
   - Alternative: running `reg.exe query`. Rejected: a process per lookup, slower, and the koffi bindings are already
     loaded.
   - Detection runs each time Settings asks for the list and each time a page opens, so a browser installed or removed
     while sesh runs is seen without a restart. It is a few registry reads and file checks.
   - `SESH_EDGE_PATH` keeps overriding Edge. For tests, `SESH_BROWSER_PATHS` (`chrome=C:\x\chrome.exe;brave=...`)
     overrides any browser; a path to a missing file means that browser is not installed.

3. **Setting `webBrowser: BrowserId`, default `'edge'`.** Added at the end of `Settings` and `DEFAULT_SETTINGS`, and
   checked in `validate.ts` against the table, so merging with other changes that add settings (markdown-viewer) is a
   plain both-sides merge. Settings shows "Browser for web pages", a select fed by a new `web:browsers` request
   (the main process returns `{ id, name }[]`), with a help line saying only installed browsers are listed, windows
   already open stay in their browser, and the agent can still open one page in another installed browser. When the
   saved browser is not installed, the select shows it with "(not installed)" and a note says pages open in Edge (or
   the first browser installed) until it is back.
   - Which browser a page opens in: the one asked for when installed, else `effectiveBrowser(setting, installed)` in
     `src/shared/browsers.ts`: the setting's when installed, else Edge, else the first installed, so a computer without
     Edge still opens pages. The renderer uses the same function, so the web windows panel, the Ask first bar and
     Settings name the browser pages will really open in. When none is installed, the problem names the browser that was wanted ("Google Chrome was not found. Install it
     from <download page> and try again.").

4. **Browser windows, each with its `browser`.** The Edge-named window types and files become `Browser*`
   (`BrowserWindowControl`, `ListedBrowserWindow`, `Win32BrowserWindowControl` and so on), in a commit of its own.
   `ListedBrowserWindow` gains `browser: BrowserId`; `Win32BrowserWindowControl.list()` keeps the `Chrome_WidgetWin_1` class check and maps the process image name to a
   browser through the table, skipping any process not in it (so Electron apps such as VS Code, which also use that
   class, are never listed). `WebWindow` and the main process's `Owned` gain `browser`. Opening starts the chosen
   program and waits for a new window **of that browser**, so a window another browser opens at the same moment is not
   taken. Opera's `launcher.exe` starts `opera.exe`; matching on the window's process, not on the program started, covers
   that.
   - Opera GX also runs as `opera.exe`; its windows are treated as Opera. Detection only lists Opera's own install, so
     GX is never started by sesh.

5. **Titles per browser.** `edgeWindowTitle` becomes `browserWindowTitle(raw, browser, profileNames)`: it cuts that
   browser's ending, then a trailing ` - <profile>` when the name is one of that browser's profile names. Profile names
   come from each browser's `Local State` (`profile.info_cache[*].name` and `shortcut_name`), read when a window of that
   browser is first taken and cached per browser, as `edgeProfileNames` does today for Edge.

6. **Profiles: no change.** sesh passes no `--profile-directory`, for Edge today and for every browser now. A Chromium
   browser that is running opens `--new-window` in the profile of its last active window; one that is not running opens
   its last used profile (`Local State` `profile.last_used`). That is what the owner gets opening a window by hand, with
   that profile's logins. Recorded in `docs/ideas.md`.
   - Alternative: a profile choice per browser in Settings, passed as `--profile-directory`. Rejected for now: out of
     scope, and it needs a profile list per browser in the UI. A later change can add it to the same table.

7. **`sesh-open --browser <name>`.** The client takes `--browser <name>` with `--kind page` (the default). `--browser`
   with another kind is a usage error. Names are matched without case against each id and a few aliases (`msedge`,
   `microsoft-edge`, `google-chrome`, `brave-browser`). The request line gains an optional `browser` string holding the
   name exactly as given, so sesh can name an unknown browser back ("Firefox"). `PROTOCOL_VERSION` stays 1: the field is
   optional and the client and sesh ship together. `parseRequest` accepts a missing `browser` or a string.
   - `AgentPages.handle(seshId, target, browser?)` resolves the browser (decision 3) and passes it on to
     `WebWindows.open(seshId, address, browser)`. When a browser was named, the answer's message says the browser it opened
     in, and when the name could not be used, why: "Opened <address> in Microsoft Edge, in a web window of this sesh.
     Vivaldi is not installed, so the user's usual browser was used." or "... "firefox" is not a browser sesh can open
     pages in (it can: edge, chrome), so the user's usual browser was used." The outcome stays `opened`, so the exit code
     is 0. Without a named browser the messages are as before.
   - "Ask first": `PageRequest` gains `browser?: BrowserId` (the resolved one, only when named). The bar reads "The agent
     wants to open <address> in Brave" when a browser was named; accepting opens it there.
   - "Never open in sesh": unchanged, the page opens the normal way. The message adds that the named browser was not
     used because the page opened outside sesh.
   - Fallback when sesh cannot be reached: unchanged, opens the normal way; the printed line says the browser name was
     not used.
   - Alternative: answer `problem` for a browser that is not installed. Rejected: the owner asked for a fallback, and an
     agent that gets a page is better off than one that has to retry.
   - Alternative: start the named browser outside sesh under "Never". Rejected: "Never" means "the normal way", and
     keeping it so leaves the setting easy to explain.

8. **Already open, per browser.** `WebWindows.showOpen(seshId, address, browser?)`: with a browser, it matches only
   windows of that browser; without one, any window of the sesh on that address. When the agent names a browser it
   wants that browser, for example to compare how a page looks.

9. **The instruction text names the installed browsers.** `AGENT_INSTRUCTIONS` gains a second paragraph built when each
   sesh starts, from `installedBrowsers()`: "To open a page in a particular browser, run `sesh-open --browser <name>
   <address>`. Browsers on this computer: edge, chrome. Without `--browser`, pages open in the browser the user chose.
   If the browser you name is not installed, the page opens in the user's browser and the command says so." It stays a
   separate exported function appended to the existing text, so markdown-viewer's own paragraph merges beside it.
   `SeshManager` takes an `agentInstructions()` option, and `writeAgentFiles` writes what it returns.

10. **The list says each window's browser.** Each entry in the web windows panel shows the browser's short name as a
    muted label after the title ("Chrome"), and its tooltip names the browser. Always shown, so the
    list looks the same whether a sesh holds one browser or several. The empty state's help line says pages open in the
    browser chosen in Settings, and the address box and its button name that browser.

11. **Restore per browser.** `SavedWebWindow`
    gains `browser?: BrowserId`; a saved window without one is Edge, so a workspace saved before this change still
    restores. `stillListed` also checks the listed window's browser. A window that is gone is opened again in its own
    browser when installed, else in the setting's (decision 3), and the restored window records the browser it is in
    now. The workspace file's version does not change: the field is optional.

12. **Fake browsers for tests.** `SESH_FAKE_BROWSERS=edge,chrome` (default `edge`) lists the browsers the fake has
    installed; `SESH_EDGE_PATH` keeps working for "Edge is missing". The fake's `start` opens a window titled
    `<host> - <ending>` with a pid per browser (Edge 1, Chrome 2, and so on) and that browser in the listing. The e2e
    tests pass the variable through `launchSesh`'s extra environment, so the harness needs no new option, and the
    existing test-only IPC (close, retitle) already works for a window of any browser. Each list row marks its title
    (`data-web-window-title`) so tests can read it without the browser label.

## Risks / Trade-offs

- [A browser changes its window title ending, or localises it] → The title then keeps the ending, which is cosmetic.
  Endings are in one table and checked by hand.
- [Two browsers open windows at the same moment] → Only windows of the started browser are candidates (decision 4).
- [Opera's install layout differs between versions] → App Paths is tried first; the known folders are a fallback. If
  Opera is not found on a machine where it is installed, the table is corrected.
- [A Chromium browser not in the table] → Not listed, not detected, never touched. Adding one is a row in the table.
- [The agent names a browser for every page] → The instruction says to name one only when the page needs it.
- [Merging with markdown-viewer] → Both add a setting at the end, a client flag, and an instruction paragraph; each is
  kept separate so the merge is both-sides.
