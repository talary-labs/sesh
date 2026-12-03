# Design

## Context

See proposal.md for why. `start-a-sesh` already put each sesh's terminal in the main process (`TerminalHost`): a
pseudo terminal plus a headless mirror. A window shows a terminal through a view with its own id; on attach it gets a
serialized snapshot (screen and scroll-back) and then live output, and attaching holds output back so nothing is lost
or repeated. Several views of one terminal can exist at once. `sesh-list` added `seshes:focus`, which brings forward the
windows showing a sesh (`TerminalHost.showing`) and sends them `terminal:focus`, and a per-window focus registry in the
renderer. `AppLifecycle` decides when sesh may close and asks in the main window while conversations run.

So moving a terminal between windows needs no change to terminals at all: the old window stops its view and the new
window starts one. This change is about the second kind of window, how the main window learns about it, and where it
is placed.

Constraints: Windows first, Linux second. On Linux sesh runs as a native Wayland app, where a window cannot place
itself: the compositor ignores the position a client asks for, and focus requests from the app may be refused. Sizes
work.

## Goals / Non-Goals

**Goals:**

- A floating window is a thin shell around the same terminal component the main window uses, so every terminal
  guarantee (keys, copy and paste, links, font, zoom, resizing) holds in it without a second implementation.
- The main process owns the floating windows and their last places, per sesh, so `restore-after-restart` (change 6)
  can save and restore them without touching the renderer.
- Placement and screen fallback are pure functions, tested without Electron.

**Non-Goals:**

- Saving last places to disk (change 6).
- Showing one terminal in two windows at once. The main window stops showing a terminal while it floats.

## Decisions

### One renderer, two modes

The floating window loads the same renderer bundle with `?float=<seshId>` in its address. `main.tsx` renders
`FloatingApp` for that sesh instead of `App`. `FloatingApp` is a slim bar (the sesh's name and folder, and a "Dock back"
button) above the existing `TerminalView`, plus the existing "conversation ended" note.

Alternative: a second renderer entry (`floating.html`). Rejected: it duplicates the Vite and CSP setup for a few lines
of difference, and both modes share almost every module anyway.

### Floating windows live in main

`src/main/windows/floating-windows.ts` holds `FloatingWindows`, the registry of floating windows by sesh id. It is the
only place that opens and closes them:

- `float(sesh)`: opens the window at the sesh's last place (fitted to the screens there now, maximised again if it was)
  or, the first time, at a first place. Does nothing when the sesh floats already.
- `dock(seshId)`: closes the window. Closing a floating window in any way the user can (the Dock back button, the tab,
  the shortcut, the window's close button) is docking.
- `update(open)`: called with the open seshes on every `seshes:changed`. Updates window titles, closes the windows of
  seshes that closed without docking them, and forgets their places.
- `keepOnScreens()`: called when a screen is removed or changes; moves windows that are off every screen. Maximised
  windows are left to the system.
- `snapshot()` and `restore(saved, open)`: every sesh's place (normal bounds and whether maximised) and whether it
  floats, and taking that back after a restart. This is all change 6 needs to save and load.
- Events: `changed` with the floating sesh ids, and `docked` with a sesh id.

A window stops counting as floating as soon as it starts closing (its `close` event), not when it is gone, so floating
it again at once opens a new window instead of reaching the one that is going. Its place is recorded then, and also
half a second after it stops moving or resizing, so a place survives a crash.

The registry takes its window factory, its screens and the main window's bounds as small interfaces, so its logic is
tested with stand-ins. `createFloatingWindow` (Electron) and `electronScreens` are the real ones. The first place is
computed from the main window's normal bounds, which stay right while it is minimised or maximised.

Alternative: windows owned by the renderer (`window.open`). Rejected: the main process needs the windows anyway for
titles, focus, screens and quitting, and the security settings of the main window apply only to windows main creates.

### One place brings a sesh forward

`src/main/windows/sesh-windows.ts` holds `SeshWindows`: the main window plus the floating registry. Its
`bringForward(seshId, { takeKeyboard })` is the one way to bring a sesh's windows forward. It raises the sesh's floating
window if it floats, found in the registry so it works while the window is still loading; otherwise it raises the main
window and sends it `seshes:show-requested`. With `takeKeyboard` the window becomes active and gets `terminal:focus`.
`seshes:focus`, docking back and (later) web pages of a sesh and notification clicks all go through it. It also watches
screen changes and keeps the floating state from the moment quitting begins (`AppLifecycle` emits `quitting` before any
window closes), because by the time sesh has quit the windows are gone.

"Raise without the keyboard" (`raise-window.ts`) uses `showInactive` and `moveTop`. Where showing a minimised window
inactive does not restore it (Linux), it is restored the usual way, which may make it active.

### How the main window learns what floats

A new event `floating:changed` with the ids of the seshes that float, and `floating:list` for the state at start. The
renderer store keeps `floatingSeshIds`.

Alternative: a `floating` flag on `OpenSesh` in `seshes:changed`. Rejected: `SeshManager` would have to know about
windows, and the flag changes for reasons unrelated to the sesh record. A separate event keeps `SeshManager` unchanged.

A `SeshView` whose sesh floats does not mount `TerminalView`. Its view is stopped (the controller detaches on unmount),
and the main area shows where the terminal is, with "Bring forward" and "Dock back". Docking mounts `TerminalView`
again, which attaches and gets the full snapshot, scroll-back included. The agent keeps running throughout, so text the
user typed but did not send stays in the agent's input line.

### Docking and focus

On `docked`, `SeshWindows` brings the sesh forward with the keyboard: the main window becomes active and shows it, and
the remounted terminal takes the keyboard.

In the renderer, `showSesh(seshId, { focus })` is the one way to show a sesh. A click on a tab, "Bring forward", the
session list and starting a sesh pass `focus: true`: the sesh's window comes forward and its terminal takes the
keyboard. Ctrl+Tab, the other switch shortcuts and arrow keys in the tab bar pass `focus: false`: a floating window
comes to the front without the keyboard, so the user can keep switching from the main window. Other seshes' floating
windows are left alone.

While a terminal moves, both windows show it for a moment. Its size follows only its newest view, so a late size change
from the window it left does not shrink it back.

### Closing and quitting

- Closing a sesh's tab goes through the existing confirmation. When `SeshManager.close` emits `changed`, `update`
  closes the sesh's floating window without docking.
- `AppLifecycle` keeps asking in the main window when it closes while conversations run (the count already includes
  floating seshes). When the main window has closed, it now quits, which closes every floating window. It exposes
  `isQuitting`, so a floating window that closes during quitting is not docked, and quitting begins only once.

### Placement

`src/main/windows/placement.ts`, pure functions on rectangles:

- `firstFloatBounds(main, workArea, cascade)`: about 60 % of the screen's work area (at most 960 by 680), against the
  right side of the main window and below its tab bar, clamped into the work area of the screen the main window is on.
  Each window already floating shifts it 32 pixels down and right, so two first floats do not cover each other.
- `keepOnScreen(bounds, workAreas, fallback)`: bounds whose centre is on a screen (allowing 2 pixels, for the gaps
  mixed scaling leaves between screens on Windows) are kept. Otherwise the window moves to the screen it overlaps most,
  or to the primary screen, shrunk to fit if needed and moved fully inside.

Text stays sharp on screens with different scaling because Chromium re-renders a window at the scale factor of its
screen and the xterm WebGL renderer redraws on `devicePixelRatio` changes; nothing in sesh needs to handle it.

### Window title and names

`seshNames(sesh)` in `src/shared/sesh-names.ts` names a sesh everywhere: the title with the folder's name beside it, or
the folder's name alone before the agent gives a title. Tabs and the floating window's bar show it through a small
`SeshNames` component, and `seshLabel` puts it on one line ("title · folder") for the floating window's title, which the
main process sets while the window ignores the page's own `<title>`.

### Shortcut and controls

- Ctrl+Shift+D floats the shown sesh, or docks it back when it floats. The main process decides which (`floating:toggle`),
  so a renderer a moment behind cannot get it wrong. In a floating window the same keys dock it. It is listed in the
  help dialog.
- Each tab gets a float button (icon only, shown on the shown tab and on hover) whose tooltip names the shortcut. While
  a sesh floats, its tab shows a floating icon beside its status, and the button docks it back.
- The floating window handles the zoom shortcuts and Ctrl+Shift+D; every other key goes to the terminal. Its "Close
  sesh" button, once the conversation has ended, names no shortcut, since the floating window has no tab.

### IPC additions

| Channel | Kind | Purpose |
| --- | --- | --- |
| `floating:toggle` | invoke | Float an open sesh, or dock it back when it floats |
| `floating:dock` | invoke | Dock a floating sesh back into the main window |
| `floating:list` | invoke | The ids of the seshes that float now |
| `floating:changed` | event | The ids of the seshes that float, after any change |
| `seshes:show-requested` | event | To the main window: show this sesh |

`seshes:focus` gains a `takeKeyboard` argument.

### Testing

- Vitest: placement and screen fallback, the registry with stand-in windows (float, dock, close by user, float while
  closing, close of the sesh, quitting, titles, last place and maximised state, places recorded while moving, screens
  removed, snapshot and restore), `SeshWindows` (bringing forward with and without the keyboard, docking, the state at
  quit), raising windows, `AppLifecycle` with a stand-in Electron, resizing from the newest view, the shortcut, names,
  `syncFromMain` and the renderer actions.
- Playwright E2E with the fake agent: float from the tab and by shortcut, typing in the floating window, output during
  the move, a half-typed line, round trip with scroll-back, dock by button and by closing the window, switching to a
  floating sesh, two floating at once, closing a floating sesh's tab (cancel and confirm), the quit count, the window
  title, size kept on a second float, resize, zoom and font in a floating window.

## Risks / Trade-offs

- [Wayland ignores window positions and may refuse focus requests] → sizes are still kept and tested; positions and
  screen fallback are covered by unit tests and need a manual check on Windows with two screens.
- [Detaching the main view while floating means a dock rebuilds the terminal from a snapshot] → the snapshot already
  carries the screen and 10,000 lines of scroll-back; this is the path every first attach takes.
- [A floating window cannot show sesh's dialogs] → actions that need confirmation (closing a running sesh) stay in the
  main window; the floating window only docks, zooms, and closes an ended sesh, which needs no confirmation.
