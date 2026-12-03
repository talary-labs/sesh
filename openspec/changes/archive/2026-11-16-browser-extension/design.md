## Context

sesh owns browser windows by their native handle (`WebWindows`, `BrowserWindowControl`). It sees their titles, not
their tabs; `close-web-tab` reads the tab strip through UI Automation only to close one tab. A browser extension sees
every tab and tab group of every window of its browser profile, with ids that stay the same while the browser runs,
and can open, group, select and close tabs. It cannot name a window's native handle, and it can only talk to a program on this computer through
native messaging: the browser starts a program the current user registered and talks to it over its standard input and
output.

## Goals / Non-Goals

**Goals:**

- The extension sends sesh every window's tabs (id, address, title, selected, group) and groups (id, name, colour) and
  their changes; sesh opens, groups, selects and closes tabs through it.
- Each sesh has one tab group per browser window it uses, named after it in its colour, and its tab bar lists exactly
  the tabs in its groups (the owner decided this on 2026-11-16, over showing every tab of the windows sesh opened).
- The agent can ask which page the owner is looking at, as a setting allows.
- Everything works as today when the extension is missing.

**Non-Goals:**

- Collapsing other seshes' groups on switch, Move to sesh and exact restore (later changes).
- Page contents: the extension asks for the `tabs` and `tabGroups` permissions only, never host permissions or
  scripting.
- Linux: the extension and its host are registered on Windows only in this change (sesh cannot see browser windows on
  Linux anyway).

## Decisions

### Extension: Manifest V3, plain JavaScript, in `resources/browser-extension`

A service worker (`background.js`) connects to the native host `app.sesh.tabs` with `chrome.runtime.connectNative`.
It sends a `hello` with the browser (from the user agent: `Edg/` is Edge, else Chrome) and then a full `tabs` snapshot
(windows with their tabs and groups), debounced by 100 ms after any tab, group or window event (created, removed,
updated title, address or group, activated, moved, attached, detached, window focus). A snapshot rather than single events keeps both sides simple: a sesh holds a handful
of windows, so a snapshot is a few kilobytes at most, and a lost message can never leave sesh out of step.

The snapshot logic is a separate module (`snapshot.js`) the unit tests import. The manifest carries a fixed public
`key`, so the unpacked extension always gets the same id, which the host's registration names in `allowed_origins`.

While connected, the open port keeps the service worker alive. When the port closes (sesh quit, or the host could not
start), the worker connects again after 5 s, and on any tab event or browser start.

The browser's window, tab and group ids are only unique within one run of one profile: Beta, Dev and Canary builds,
which report themselves as the same browser, and a browser restarted later can all reuse them. So the extension names
its run, `instance`, a random id kept in `chrome.storage.session` (the `storage` permission), which lasts while the
browser runs and survives the service worker restarting. Keys are `<instance>:<id>`, and every keyed request goes only
to the connection with that instance. The hello carries it; the extension sends the hello again on every `sync`.

### Native host: a small C# relay, `sesh-tabs-host.exe`

The browser starts the host and talks to it in native messaging frames (a 4-byte length, then JSON). The host only
copies bytes between its standard streams and sesh's named pipe (`localPipePath('sesh-tabs', userData)`, baked into
its source), so sesh reads and writes the frames itself. While sesh is not running, the host keeps only the browser's
first message, the hello, and drops the rest (sesh asks for the tabs with `sync` once it is reached), and tries the
pipe once a second (one attempt each time: .NET Framework's `Connect` with a timeout spins the CPU
while the pipe does not exist); when the pipe closes, it exits, and the extension starts it again. The pipe is opened
for overlapped I/O: on a synchronous handle, Windows holds a write to sesh until the pending read from sesh returns,
which stopped every report after the first in the sandbox's real Edge.

sesh builds it with the .NET Framework C# compiler, the same way it builds `sesh-open.exe` (`findCsc`, built under a
name that hashes its source), into `userData/browser-extension/`, writes the host manifest beside it, and registers it
for the current user under `HKCU\Software\Microsoft\Edge\NativeMessagingHosts\app.sesh.tabs` and
`HKCU\Software\Google\Chrome\NativeMessagingHosts\app.sesh.tabs` with `reg.exe`, only when the value differs.

Alternatives:

- Electron's own executable in Node mode, as `sesh-open` runs: no compiler needed, but the browser keeps the host
  running for as long as it runs, so this checkout's `electron.exe` would be in use all day and `npm install` could not
  update Electron (the known limit `sesh-host` already has, now permanent). A relay of a few kilobytes avoids that.
- The host speaking the protocol itself: more C#, untestable from the TypeScript tests. The relay keeps every decision
  in TypeScript.

When the compiler is missing, sesh registers nothing and Settings says the extension cannot connect on this computer.

### A tab group per sesh

The owner chose that a sesh's tabs are the tabs in its browser tab groups, so a window can hold several seshes' groups
and the owner's own tabs, and membership is plain to see in the browser. Group membership alone decides; sesh does not
link windows by title (an earlier draft of this change did, and the owner turned it down).

- **Opening.** While the extension is connected in the browser a page opens in, `WebWindows.open` asks the extension
  instead of starting the browser: `open` with the sesh's group (the one in the focused window first) adds the page as
  the group's last tab; without a group, `open` with a name and colour makes a new window with the page in a new group.
  The reply names the window, tab and group. For a new window sesh still finds the native window as before (a new
  window of that browser) and owns it, keeping tags, stepping back and restore, and records the extension's window key
  with it (`extensionWindow`, also saved). When the extension does not answer within 15 s, or fails, the page opens the
  normal way. So the page is not open twice, an open given up on is taken back: on the timeout sesh sends
  `cancel-open`, and when the connection drops the extension gives up on every open still running. The extension
  closes what such an open made (its new window, or its tab), whether it finishes after the cancel or finished just
  before it (the last 20 answers are kept for that). A late answer finds nothing waiting in sesh, so its group is never
  taken.
- **Owners.** `SeshGroups` keeps which group key is which sesh's, and saves it with the workspace (`groups`), so after
  sesh restarts each group is its sesh's again, also two seshes of the same name and a group the owner renamed. Only a
  group whose key was not saved (a browser restart gives new ids) is taken back by name: a group nobody owns whose name
  is exactly one open sesh's name. A group gone from its instance's report is forgotten at once, and the groups of an
  instance not reported for an hour (a browser closed or restarted) are forgotten too, so later ids never inherit a
  sesh. A connection counts only once it has reported, so a report that has not come yet never looks like every group
  gone. Exact restore is a later change.
- **Names and colours.** A sesh's groups take its name and the browser group colour nearest its colour (a fixed table
  from the ten sesh colours to the nine group colours). sesh asks for a look once per group and look, so a name the
  owner gives a group stays until the sesh's own name changes.
- **Tab bar.** `WebWindows.all()` gives, for each window sesh opened through the extension, the sesh's group tabs in it
  (none when the owner moved them all out, and the window then shows no tab); and for each other window holding tabs of
  a sesh's groups (a group the owner dragged to another window), an entry `<seshId>@<window key>` with those tabs.
  Windows sesh opened without the extension, or whose browser's extension is not connected, show as one tab each, as
  before.

### Tabs in the tab bar

`WebWindow` gains `tabs?: BrowserTab[]` (id, title, address, selected). The renderer shows one web tab per browser tab
for a window with `tabs`, ordered as the browser orders them, and one web tab per window otherwise. A browser tab's web
tab id is `<seshId>/w<windowId>/<tabId>`.

`web:show-tab(windowId, tabId)` and `web:close-tab(windowId, tabId)` take the web window's id and the extension's tab
id. The main process only acts when the window is an open sesh's and the tab is among the sesh's group tabs in it in the
latest snapshot, so the renderer can never reach another tab. Showing sends `show-tab` (the extension selects the tab
and focuses its window) and, for a window sesh owns, activates the native window as before. Closing sends `close-tab`;
the tab leaves the bar when the next snapshot arrives, and when it was the last tab the browser closes the window.

### "This page" for the agent: `sesh-page`

`sesh-page` is written beside `sesh-open` and runs the same client with `--this-page`. It sends a request of a new kind,
`this-page`, over the existing `sesh-open` channel, so the sesh's token says which sesh asks. sesh picks the tab of
the sesh's groups the owner looked at last (the browser's `lastAccessed`, else a selected one). Without the extension
it picks the sesh's window highest in the stacking order, its title and the address it opened on, with a note that the
page may have moved on.

The setting `agentThisPage` (`always`, `ask`, `never`; default `ask`) decides. With `ask`, sesh adds an agent request
of kind `this-page` naming the page, and the answer waits for the owner, up to 2 minutes. The request bar shows "The
agent wants to know which page you are looking at", with Tell the agent and Dismiss. The client waits up to 150 s for
an answer. The instructions every conversation gets mention `sesh-page` and that the agent then reads the page with
the Claude browser extension.

### Settings and status

`extension:status` returns the browsers connected now; `extension:changed` follows it. Settings shows the status, the
install steps (open `edge://extensions` or `chrome://extensions`, turn on Developer mode, Load unpacked, pick the
folder), Open folder and Copy path buttons for the extension folder, and the `agentThisPage` choice.

### Fake extension for the end-to-end tests

The tests connect to sesh's tabs pipe themselves and speak the protocol, standing in for the extension and the host:
they keep windows, tabs and groups, do what sesh asks, and open a new window through the fake Edge so sesh finds it.
The real extension and host are checked once in the sandbox's Edge, loaded with `--load-extension`.

## Risks / Trade-offs

- After a browser restart, a group of the owner's own named exactly like an open sesh is taken by that sesh.
- If the connection drops just after the extension sent an answer that never reached sesh, the page can still open
  twice.
- The pipe accepts any program of the same user, as `sesh-open`'s does. Such a program could feed sesh made-up tab
  lists or receive close requests for tab ids; it gains nothing it could not already do as that user.
- A browser that starts the host while sesh is not running keeps one small host process waiting.
- Each browser profile runs the extension separately, so each is its own connection. A new window opens in the profile
  that connected last.
