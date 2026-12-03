# Design

## Context

See proposal.md for why. The P0 sign-in spike (branch `spike/sign-in`, option B2) proved the approach on the work
Windows machine: sesh starts the user's normal Edge with `msedge --new-window <url>`, finds the window Edge opened by
comparing Edge's visible top-level windows before and after, and then moves, raises and minimises it with Windows'
own window functions (`EnumWindows`, `SetWindowPos`, `ShowWindow`, `SetForegroundWindow`) called through `koffi`.
Company sign-in, Dashlane and LastPass all work, because Edge runs exactly as the user started it. sesh never opens
Edge's remote debugging connection: Cloudflare's bot check rejects Edge while it is open, and Edge refuses it on the
main profile anyway. Without it sesh cannot read which page a window shows; it knows the window's title and the address
it first opened.

What exists to plug into:

- `SeshWindows.bringForward(seshId, { takeKeyboard })` (`src/main/windows/sesh-windows.ts`) is the one place that
  brings a sesh's windows forward. Its doc comment already reserves it for web pages.
- `FloatingWindows` shows how a main-process registry is built: small injected interfaces, stand-ins in Vitest, the
  Electron parts in a thin file of their own, a `changed` event broadcast to every window.
- `placement.ts` has `keepOnScreen` for windows whose screen is gone.
- `SettingsStore` persists settings.
- In the renderer, `showSesh` calls `seshes:focus` only when the switch takes the keyboard or the sesh floats. A
  keyboard switch to a docked sesh, and the neighbour shown after a tab closes, never reach the main process today.
- `koffi` is not a dependency on `main`. It was only on the spike branch.

Constraints: Windows first. On Linux under Wayland an app cannot list, raise or minimise another app's windows, so
there sesh can only start Edge.

## Goals / Non-Goals

**Goals:**

- One main-process registry owns the web windows of every sesh, so change 6 (`restore-after-restart`) can save and
  re-adopt them without touching the renderer.
- Every Windows call sits behind a small interface, so the registry's rules (which windows are touched, in what order,
  when a window leaves) are tested with stand-ins and never need Edge.
- Edge windows sesh did not open are never passed to a window function that changes them.

**Non-Goals:**

- Saving web windows to disk and re-adopting them after a restart (change 6).
- Knowing which page or tabs a window holds (needs the Edge extension, see Ideas).
- Placing new windows. Edge chooses where a new window opens, as it does when the user opens one.
- Controlling Edge windows on Linux or macOS.

## Decisions

### Opening a page

The panel's address box sends the text to the main process (`web:open`). The main process:

1. Turns the text into an address with `webAddress(text)` in `src/shared/web-address.ts`, a pure function shared with
   the renderer so the box can say "not a web address" before sending. Text with `http:` or `https:` is kept. Any
   other scheme (`file:`, `javascript:`, `edge:`) is refused. Text without a scheme that has no spaces and looks like a
   host (contains a dot, or is `localhost`, optionally with a port and path) gets `https://`. Anything else is refused.
2. Finds Edge (see below). Not found: the result is the problem `edge-not-found`, with how to install it.
3. Lists Edge's windows, starts `msedge --new-window <address>` detached with no window of its own and no inherited
   output, and lists Edge's windows every 250 ms until a new one appears, for at most 15 seconds. Starting fails or
   nothing appears in time: the result is the problem `edge-did-not-open`.
4. Records the window for the sesh and broadcasts `web:changed`. Edge's new window takes the keyboard, which is what
   the user wants after opening a page.

Opens run one at a time (a queue in the registry), so two opens never compare against the same "before" list.

When several new windows appear at once (Edge was closed and restores its last session on start), the one that is in
the foreground is taken, or else the one highest in the stacking order, which is the one Edge opened last. The others
are left alone: they are the user's.

No `--profile-directory`: Edge opens the window in the profile it last used, exactly as when the user starts Edge from
its icon. This is the open question below.

Alternative: Edge's remote debugging connection, which would give the page address and tabs. Rejected by the spike:
it breaks Cloudflare's bot check and Edge refuses it on the main profile.

### Finding Edge

`findEdge()` in `src/main/web/find-edge.ts`. On Windows it tries, in order, `msedge.exe` under
`%ProgramFiles(x86)%\Microsoft\Edge\Application`, `%ProgramFiles%\...` and `%LOCALAPPDATA%\...`. On Linux it looks for
`microsoft-edge-stable` and `microsoft-edge` on `PATH`. `SESH_EDGE_PATH` overrides both, for tests. It is called on
every open, so installing Edge while sesh runs works without a restart. The existence checks are injected, so the
search order is unit tested.

### The registry: `WebWindows`

`src/main/web/web-windows.ts` holds `WebWindows`, the only place that knows which Edge windows belong to which sesh.

- Each window has an id of sesh's own (a UUID), the sesh id, the address it was opened on, its title once known, and
  the native handle with the Edge process id. Handles never leave the main process. The renderer sees
  `WebWindow { id, seshId, title?, address }` from `src/shared/web.ts`.
- `open(seshId, text)`, `bringForward(windowId)`, `forget(windowId)`, `windowsOf(seshId)`, `all()`.
- `switchTo(seshId)`: steps the other open seshes' windows back (when the setting is on) and brings this sesh's
  windows forward. See below.
- `update(open)`: called with the open seshes on every `seshes:changed`. Updates the tags' names and colours, and
  handles seshes that closed (see below).
- Event `changed` with every window, which `index.ts` broadcasts as `web:changed`.

It takes an `EdgeWindowControl` (the platform's window functions), `findEdge`, a `start(exe, args)` function and a
clock, so its rules are tested with stand-ins.

### Window control behind an interface

`EdgeWindowControl` in `src/main/web/edge-window-control.ts`:

| Method | What it does |
| --- | --- |
| `canControl` | Whether this system lets sesh raise and minimise other apps' windows |
| `list()` | Edge's visible top-level windows, top of the stacking order first, with handle, process id and title |
| `isOpen(w)` | The handle still names a visible window of the same Edge process |
| `title(w)` | The window's title |
| `stepBack(w)` | Minimise without activating |
| `raise(w)` | Restore if minimised and put on top, without activating |
| `activate(w)` | Restore if minimised, put on top and give it the keyboard |
| `placement(w)` / `setPlacement(w, p)` | The window's normal bounds, in screen pixels |
| `watch(w, events)` | Calls back when the window moves, changes title, is minimised, restored or destroyed |
| `frame(w)` | The window's outer bounds and DPI in screen pixels, and whether it is minimised, for placing its tag |
| `attachTag(tag, w)` / `placeTag(tag, r)` | Makes a tag an owned window of the Edge window and stacks it just above it; moves a tag |
| `stop()` | Removes every hook, as sesh quits |

`list()` also says which window is in the foreground, so an open can prefer it.

`win32-edge-window-control.ts` is the Windows one, built on `src/main/web/win32.ts`, which loads `user32.dll` and
`kernel32.dll` through `koffi` the first time it is needed, as the spike did:

- `list()`: `EnumWindows`, keeping windows that are visible, of class `Chrome_WidgetWin_1` (every Electron app uses it
  too), have a title, and whose
  process (`GetWindowThreadProcessId`, `OpenProcess`, `QueryFullProcessImageNameW`) is `msedge.exe`.
- `isOpen`: `IsWindow`, `IsWindowVisible` and the same process id, so a handle Windows reuses for another window is
  not mistaken for ours.
- `stepBack`: `ShowWindow(SW_SHOWMINNOACTIVE)`.
- `raise`: `ShowWindow(SW_SHOWNOACTIVATE)` when `IsIconic`, which restores a window to its last size and place
  (maximised again if it was), then `SetWindowPos(HWND_TOP, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)`.
- `activate`: `AllowSetForegroundWindow` for Edge's process, `ShowWindow(SW_RESTORE)` when `IsIconic`, then
  `SetForegroundWindow`. Windows lets the foreground app hand the foreground on, and sesh is the foreground app right
  after the user's click.
- `placement` / `setPlacement`: `GetWindowPlacement` / `SetWindowPlacement`, so a minimised or maximised window's
  normal place can be read and fixed without showing it.
- `watch`: one `SetWinEventHook` (out of context) per Edge process for `EVENT_OBJECT_LOCATIONCHANGE`,
  `EVENT_OBJECT_NAMECHANGE`, `EVENT_OBJECT_DESTROY`, `EVENT_SYSTEM_MINIMIZESTART` and `EVENT_SYSTEM_MINIMIZEEND`,
  filtered to `OBJID_WINDOW` and to the handles sesh owns. Out-of-context hooks are delivered through the message loop
  of the thread that set them, which is Electron's main thread. The `koffi` callback is registered once and kept alive
  for the life of the app.

`limited-edge-window-control.ts` is the one for every other system: `canControl` is false, `list()` is empty, nothing
can be watched. See "Systems that cannot control windows".

Alternative: `node-window-manager` or a native addon of sesh's own. Rejected: `koffi` needs no compiler or rebuild
for Electron (it is Node-API with prebuilt binaries), the spike already proved every call with it, and sesh needs about
twenty functions.

Alternative: run the window calls in a PowerShell or small helper process. Rejected: each switch would wait on another
process, and a hook needs a long-lived message loop anyway.

### Titles and closed windows

The hook's name change event updates the title; the destroy event removes the window. A check every 2 seconds
(`isOpen` and `title` for each owned window) backs the hook up, because Edge's browser process can change and a missed
event must not leave a window in the list for long. When Edge quits altogether, every window fails `isOpen` and the
list empties.

`edgeWindowTitle(raw, profileNames)` (pure, in `src/shared/web.ts`) removes Edge's own ending from the title (" - Microsoft Edge",
which Edge writes with a zero-width space, and a profile name before it). A page title can itself contain " - ", so the
profile part is only removed when it is one of the user's Edge profile names, which `edgeProfileNames` in
`find-edge.ts` reads from Edge's `Local State` file (`profile.info_cache`, both `name` and `shortcut_name`: Edge
writes the shortcut name, such as "Work", even with one profile). Until a window has a title, the list shows the
address it was opened on.

A tab dragged out of a sesh's window makes a new window with a new handle. sesh never sees it as its own, and the
original window stays in the list.

### Switching seshes

`SeshWindows.bringForward(seshId, { takeKeyboard })` gains one step at its start: `web.switchTo(seshId)`. The order
inside a switch is:

1. When the setting is on, every owned window of every other open sesh is stepped back (minimised without
   activating). This happens also when the shown sesh owns no windows.
2. This sesh's windows are raised without activating, bottom first, in the stacking order they had when the user left
   the sesh, so they stack the same way again. That order is read from `list()` when the sesh's windows are stepped
   back or when another sesh is shown.
3. The window showing the sesh's terminal (main or floating) is raised as today, with or without the keyboard.

Raising the terminal's window last keeps the keyboard with the conversation, and keeps it in front of the sesh's Edge
windows where they overlap. Stepping the others back first is the order the spike found to work best.

Every change of the shown sesh must reach `bringForward`. `showSesh` therefore always calls `seshes:focus` (with
`takeKeyboard` as today), not only when the sesh floats. A shown sesh the store changes by itself (the neighbour shown
after a tab closes, the first sesh after one starts) is reported the same way, without the keyboard, by a store
subscription in `useMainProcessSync` that skips the id `showSesh` has just reported. `bringForward` already accepts a
repeat for the sesh that is shown.

A window whose saved normal place is no longer on any screen (its screen was unplugged) is moved with `keepOnScreen`
from `placement.ts` before it is raised or activated, using the screens' work areas in screen pixels
(`screen.dipToScreenRect`). Windows itself moves visible windows off a removed screen; this covers minimised windows,
whose normal place Windows leaves alone.

### Bringing one window forward from the list

`web:bring-forward` calls `activate`: the window is restored if minimised and takes the keyboard, because the user
picked it to use it. Other windows are not touched.

### Forgetting, closing a sesh, quitting

- Forget removes the window from the registry and its tag. Nothing is done to the Edge window.
- Closing a sesh does nothing to its Edge windows. They stay in the registry, marked as belonging to a closed sesh:
  their tags are removed, they are never stepped back or raised, and the closed-window checks keep running on them.
  When the sesh is reopened in the same run, those still open in Edge belong to it again and get their tags back.
  Taking them back after a restart is change 6's re-adoption.
- Quitting sesh does nothing to Edge windows. The tags are sesh's own windows and close with it.

### The tag on each web window

Each owned Edge window gets a small tag: a frameless, transparent Electron window (`createTagWindow` in
`src/main/web/tag-window.ts`) showing the sesh's name (`seshNames(sesh).name`: the title, or the folder's name until there
is a title) on a pill in the sesh's colour. It loads the same renderer bundle with `?tag=<windowId>`, like floating windows
use `?float=`, and `main.tsx` renders a tiny `TagApp`.

The tag is made an owned window of the Edge window with `SetWindowLongPtrW(tag, GWLP_HWNDPARENT, edge)`, after it is
shown, and is then stacked directly above the Edge window (`GetWindow(GW_HWNDPREV)` and `SetWindowPos`): showing it
first put it above every window, which the 1.3 proof showed over another app covering its Edge window. Windows then
keeps it above its Edge window in the stacking order, hides it while the Edge window is minimised and shows it again
when it is restored, without sesh doing anything. Owned windows do not move with their owner, so the location change
event repositions the tag with `SetWindowPos(SWP_NOACTIVATE | SWP_NOZORDER)` in screen pixels, at the size from
`tagBounds(edgeRect, dpi, screenTop)` (pure, in `src/main/web/tag-bounds.ts`): centred on the top edge of the Edge
window (or the top of its screen, for a maximised window whose top lies above it), in the
strip above the address bar, at most 240 by 22 device-independent pixels scaled by the Edge window's DPI
(`GetDpiForWindow`).

The tag window is not focusable, skips the taskbar and Alt+Tab, has no shadow, and ignores the mouse
(`setIgnoreMouseEvents(true)`), so clicks go to Edge underneath and it never takes the keyboard.

The tag gets out of the way of the pointer. While any tag is shown, the registry reads the pointer position
(`screen.getCursorScreenPoint()`) every 100 ms; when it is within 24 device-independent pixels of a tag, that tag fades
out (`setOpacity(0)`), and it fades back in once the pointer leaves. The check is a pure function
(`pointerNearTag(point, bounds, margin)` in `tag-bounds.ts`). A click-through window gets no mouse events, so polling is
the only way to know; it stops when no tag is shown.

Alternative: change Edge's window title. Not possible: Edge rewrites its title from the page. The Edge extension's tab
groups could do it natively later (Ideas).

Alternative: a tag window that is not owned and is re-stacked above the Edge window whenever the stacking order
changes. Kept as the fallback if owning across processes misbehaves (see Risks): it needs a reorder hook and is
visibly late on every change.

### A colour per sesh

`Sesh` gains `colour?: number`, an index into `SESH_COLOURS` in `src/shared/sesh-colours.ts`: ten colours chosen to
be told apart from each other and to read on both the light and dark backgrounds, each with a text colour for the
tag. `pickColour(inUse)` (pure) returns the first colour no open sesh has, or the least used one when all ten are taken.

- `SeshManager.start` and `adopt` give the new sesh a colour.
- `reopen` keeps the sesh's colour, unless an open sesh already has it; then it gets a free one and keeps that from
  then on. A record from before this change has no colour and gets one the same way when it is opened.
- The field is optional, so `seshes.json` keeps version 1 and older files load unchanged.
- The tab shows the colour as a bar along its top edge; the session list shows a dot before a sesh entry
  (`SeshEntry` gains `colour?`); the tag uses it as its background.

### The web windows panel

`WebWindowsPanel` sits on the right of `SeshView`, beside the terminal (or beside the floating notice while the
terminal floats; a floating window shows no panel). From top to bottom:

- The address box with an "Open" button (icon and text). Enter opens. A "not a web address" or Edge problem shows under
  the box. While a page opens, the button shows it is busy and the box is disabled for that sesh.
- One row per window: the title (or the address), a click brings it forward, and a "Forget" icon button. Tooltips on
  both say what they do and that forgetting leaves the window open in Edge.
- With no windows: one line saying the sesh has no web windows and that an address can be typed above.
- A hide button in the panel's header; while hidden, a small "Web windows" button with the count stays at the right
  edge of the sesh to show it again. The terminal fits the space either way (the existing fit on resize).

Each sesh remembers whether its panel is hidden, as `Sesh.webPanelHidden` on its record in `SeshStore` (default shown),
so the choice survives closing and reopening the sesh. The panel has a fixed width of 260 pixels.

A new shortcut, Ctrl+Shift+O ("Open a web page for the shown sesh"), shows the panel if hidden and puts the keyboard in
the address box. Ctrl+O belongs to the agent, so Shift is needed, as for the other shortcuts. It is listed in the help
dialog, which gains a short paragraph on web windows.

### The setting

`Settings` gains `stepBackOtherWebWindows: boolean`, default `true`, normalised by `SettingsStore` and shown in the
settings dialog as a checkbox: "Minimise other seshes' web windows when switching". `WebWindows` reads it on every
switch, so a change applies at once.

### Systems that cannot control windows

With the limited control (Linux, macOS), opening still finds and starts Edge, and the window is recorded with its
address as its name. There is no handle, so there is no tag, no title, no close detection and nothing to raise or step
back; Forget removes the row. sesh shows no message about this: it is simply how web windows work on such systems.

### IPC additions

| Channel | Kind | Purpose |
| --- | --- | --- |
| `web:open` | invoke | Open an address for a sesh; resolves to `opened` with the window, or a problem |
| `web:list` | invoke | Every owned web window, for the state at start |
| `web:bring-forward` | invoke | Bring one window forward and give it the keyboard |
| `web:forget` | invoke | Forget one window; it stays open in Edge |
| `web:changed` | event | Every owned web window, after any change |
| `tag:state` | invoke | For a tag window: the name and colour to show |
| `tag:changed` | event | To a tag window: its name or colour changed |
| `seshes:set-web-panel-hidden` | invoke | Hide or show an open sesh's panel; kept on its record |
| `web:test-close`, `web:test-retitle`, `web:test-quit-edge` | invoke | With `SESH_FAKE_EDGE=1` only: close, retitle, quit Edge |

`OpenWebProblem` is `not-a-web-address`, `edge-not-found` or `edge-did-not-open`, each with a plain message. The
renderer store keeps `webWindows`, and `syncFromMain` applies `web:changed`.

### Wiring

`index.ts` creates `WebWindows` with the Windows control on `win32` and the limited one elsewhere, passes it to
`SeshWindows` and `registerIpc`, calls `web.update(open)` on `seshes:changed`, and broadcasts `web:changed`. On
`will-quit` it stops the 2-second check and removes the hooks.

### Testing

- Vitest, pure functions: `webAddress`, `edgeWindowTitle`, `pickColour`, `tagBounds`, `findEdge` with stand-in
  checks, settings normalising the new field, `SeshStore` with `webPanelHidden`.
- Vitest, `WebWindows` with a stand-in control: open picks the new window, the foreground one when several appear,
  times out, refuses non-addresses and a missing Edge without adding anything, runs opens one at a time; the same
  address in two seshes gives two windows; switching steps back only owned windows of other open seshes, also when the
  shown sesh has none, never with the setting off, raises in the remembered order, moves a window whose screen is gone;
  a window never listed is never passed to a changing call; destroy event and the 2-second check remove windows; titles
  follow; forget; a closed sesh's windows lose their tags and come back on reopen; the limited control only opens
  and lists.
- Vitest, `SeshWindows`: web windows are switched before the terminal's window is raised, with and without the
  keyboard. `SeshManager`: colours on start, adopt and reopen.
- Playwright E2E with `SESH_FAKE_EDGE=1` (the harness always sets it, so no test touches the real Edge), which swaps in
  an in-memory control, a fake start and tags that open no window (titles from the
  address; `web:test-close` and `web:test-retitle`, test-only channels like `terminal:snapshot`): opening from the box
  and with the shortcut, an address without its beginning, not an address, Edge not found (`SESH_EDGE_PATH` to a
  missing file), the list with titles and title changes, a window closed in Edge, forget, hide and show the panel, the
  empty state, the colour on tabs and list entries, the setting kept after a restart.
- Manual check on Windows with the real Edge: the scenarios that need it (see tasks).

## Risks / Trade-offs

- [An Edge window the user opens during the up to 15 seconds sesh waits could be taken for the new one] → opens are
  queued and the foreground window is preferred; the window is usually found within a second. The user can forget a
  wrong window.
- [Owning a window across processes joins the two apps' input queues, so a hung Edge could stall sesh's window
  handling] → the tag is proved first in its own task on the work machine; the fallback is the unowned tag re-stacked
  on reorder events.
- [Each tag is an Electron window with its own renderer process] → tags are tiny and static; with many web windows the
  memory cost is checked in the manual test. A shared single process or a plain native window can replace it later
  without changing the registry.
- [A missed hook event leaves a closed window listed or a tag in the wrong place] → the 2-second check removes closed
  windows; the next location event or switch puts the tag back.
- [Edge opens the page in the profile it last used, which may not be the work profile] → this is what starting Edge
  from the taskbar does, so it is the user's own profile; the owner chose no profile setting.
- [On Wayland sesh cannot see Edge's windows at all] → windows are listed by address and never closed by themselves;
  this is less than the spec asks (see the problems reported with this design).
- [Edge in full screen (F11) still shows the tag on top] → acceptable; the tag ignores the mouse.
- [`GetWindowPlacement` gives a window's normal place in workspace coordinates, which differ from screen pixels when a
  task bar sits at the top or left] → the off-screen check can then misjudge by the task bar's size; acceptable for
  now, as the check only acts on places with no screen at all.
- [Windows closes an owned tag window together with its Edge window] → the tag wrapper checks `isDestroyed` before
  every call.

## Open Questions

All decided by the owner:

- **Edge profile.** No setting. Pages open the way starting Edge from the taskbar does: in the profile Edge last used.
- **Where the tag sits.** Top centre, and it fades out while the pointer is near it.
- **A closed sesh's windows.** Reopening the sesh in the same run takes back those still open.
- **The web windows panel.** Each sesh remembers on its own whether its panel is hidden.
- **Systems that cannot move Edge windows.** sesh shows no message there.
