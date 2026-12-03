# Tasks

## 1. Floating windows in the main process

- [x] 1.1 `placement.ts`: `firstFloatBounds` and `keepOnScreen`. Verify: Vitest covers the first place beside the tabs, cascading, a small screen, a window on a screen that is gone, a window partly off screen and a window too big for the screen left.
- [x] 1.2 `FloatingWindows` registry with `float`, `dock`, `update`, `keepOnScreens`, last place per sesh, and the `changed` and `docked` events; `floatingTitle`. Verify: Vitest with stand-in windows covers float, float again (brings forward), dock, closing by the user, closing of the sesh (no dock), quitting (no dock), titles following the sesh, last place reused, last place on a missing screen, and screens removed.
- [x] 1.3 `createFloatingWindow` (same security settings as the main window, renderer with `?float=`, fixed title) and `electronScreens`, sharing window setup with `createMainWindow`. Verify: `npm run typecheck`; E2E in 3.
- [x] 1.4 IPC `floating:float`, `floating:dock`, `floating:list`, `floating:changed`, `seshes:show-requested`; `seshes:focus` restores a minimised window; wiring in `index.ts`; `AppLifecycle` quits when the main window has closed and exposes `isQuitting`. Verify: `npm run typecheck`; E2E in 3.

## 2. Renderer

- [x] 2.1 Float shortcut Ctrl+Shift+D in `SHORTCUTS` and the help dialog, with a help paragraph on floating. Verify: Vitest for shortcut matching; E2E floats with the shortcut.
- [x] 2.2 Store and sync: `floatingSeshIds`, `floating:changed`, `seshes:show-requested`; actions to float or dock, and to show a sesh bringing its floating window forward (tabs, switch shortcuts). Verify: Vitest for the store; E2E in 3.
- [x] 2.3 Tab: float and dock button with tooltip and shortcut, floating icon and `data-floating`. `SeshView`: notice with "Bring forward" and "Dock back" instead of the terminal while floating. Verify: E2E in 3 and the screenshot.
- [x] 2.4 `FloatingApp`: bar with name, folder and "Dock back", the terminal taking the keyboard, the ended note, zoom and dock shortcuts. Verify: E2E in 3 and the screenshot.

## 3. End-to-end checks

- [x] 3.1 E2E `floating.spec.ts`: float from the tab and by shortcut, float a sesh that is not shown, float an ended sesh, typing goes to the agent without a click, output during the move with no gap or repeat, a half-typed line, scroll-back after a round trip, dock by button, from the tab and by closing the window, switching to a floating sesh by tab and by Ctrl+Tab, a minimised window restored, two floating at once with titles following the sesh, copy and paste and interrupt, zoom and font, resize, size kept on a second float, closing a floating sesh's tab (cancel and confirm), and the quit count with one floating and one docked sesh. Verify: `npm run test:e2e` passes twice in a row.
- [x] 3.2 Full check: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and screenshots of the main window with a floating sesh and of the floating window. Verify: all pass; screenshots saved.

## 4. Code review follow-up

- [x] 4.1 `SeshWindows`: one place to bring a sesh's windows forward, with or without the keyboard, found through the registry; docking and screen changes go through it; switching by keyboard raises a floating window without the keyboard; `showSesh(seshId, { focus })` in the renderer; `floating:toggle` decided in main. Verify: Vitest for `SeshWindows`, `raiseWindow` and the actions; E2E Ctrl+Tab past a floating sesh keeps switching.
- [x] 4.2 Registry: a closing window no longer counts as floating; places with maximised state, recorded while moving, forgotten when a sesh closes; `snapshot` and `restore`; state kept at the start of quitting; maximised windows left alone on screen changes; first place from the main window's normal bounds; 2 pixel tolerance between screens. Verify: Vitest.
- [x] 4.3 Terminal size from the newest view only; `AppLifecycle` begins quitting once and emits `quitting`. Verify: Vitest for `TerminalHost` and `AppLifecycle`.
- [x] 4.4 Shared `seshNames` and `SeshNames`, `syncFromMain`, `dock` and `toggleFloating` actions, ended note without a shortcut in a floating window. Verify: Vitest; `npm run lint`.

## Workflow follow-up

- Owner review, a manual check on Windows with two screens at 100 % and 150 % scaling: last place on the second screen,
  unplugging it, sharp text and aligned panels after moving between them, and that Ctrl+Tab to a minimised floating
  sesh restores it without taking the keyboard. Then archive the change on its branch, squash merge into `main`, push, delete the branch.
