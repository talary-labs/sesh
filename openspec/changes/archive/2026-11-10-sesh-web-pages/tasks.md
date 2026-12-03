# Tasks

## 1. Windows window functions

- [x] 1.1 Add `koffi` as a dependency; `win32.ts` loads `user32.dll` and `kernel32.dll` on first use with the functions the design lists (`EnumWindows`, `GetWindowThreadProcessId`, `GetClassNameW`, `GetWindowTextW`, `IsWindow`, `IsWindowVisible`, `IsIconic`, `ShowWindow`, `SetWindowPos`, `SetForegroundWindow`, `AllowSetForegroundWindow`, `GetWindowPlacement`, `SetWindowPlacement`, `GetDpiForWindow`, `SetWindowLongPtrW`, `SetWinEventHook`, `UnhookWinEvent`, `OpenProcess`, `QueryFullProcessImageNameW`, `CloseHandle`). Verify: `npm run typecheck`; `npm run build`; the app starts on Windows and on Linux without loading it there.
- [x] 1.2 `EdgeWindowControl` interface; `win32-edge-window-control.ts` (`list`, `isOpen`, `title`, `stepBack`, `raise`, `activate`, `placement`, `setPlacement`, `watch`); `limited-edge-window-control.ts`. Verify: `npm run typecheck`; a throwaway script run under Electron on Windows lists the open Edge windows with titles, minimises one without taking the keyboard and raises it again.
- [ ] 1.3 Prove the tag before building on it: a tag window owned by a real Edge window through `SetWindowLongPtrW`, repositioned from the location change hook. Verify by hand on Windows: it follows a drag to the second screen, hides while Edge is minimised, stays above its Edge window only, never takes the keyboard or a click, and sesh stays responsive while Edge is busy. If not, switch to the unowned fallback in design.md and record why there.

## 2. Pure functions and records

- [x] 2.1 `webAddress` in `src/shared/web-address.ts`. Verify: Vitest covers `https://` kept, `http://` kept, `notion.so` and `localhost:3000/x` made secure, `file:`, `javascript:` and `edge:` refused, text with spaces and empty text refused.
- [x] 2.2 `edgeWindowTitle` in `src/shared/web.ts`, with `WebWindow` and `OpenWebProblem`. Verify: Vitest covers the Edge ending with and without the zero-width space and with a profile name, and a title with " - " inside it kept.
- [x] 2.3 `SESH_COLOURS` and `pickColour` in `src/shared/sesh-colours.ts`. Verify: Vitest covers first free colour, least used when all are taken, and that the palette has ten distinct colours.
- [x] 2.4 `tagBounds` and `pointerNearTag` in `src/main/web/tag-bounds.ts`. Verify: Vitest covers a normal window, a maximised one (top above the screen edge), a window narrower than the tag, and 100 %, 150 % and 200 % scaling; the pointer inside, within the margin and outside.
- [x] 2.5 `findEdge` with injected checks, `SESH_EDGE_PATH` override. Verify: Vitest covers the Windows search order, the Linux names on `PATH`, the override, and not found.
- [x] 2.6 `Sesh.colour`: given on start and adopt, kept on reopen unless an open sesh has it, given to old records when opened; `SeshEntry.colour` in the session list. Verify: Vitest in `sesh-manager.test.ts`, `sesh-store.test.ts` (a version 1 file without colours loads) and `sesh-list.test.ts`.
- [x] 2.7 `Settings.stepBackOtherWebWindows` (default on) and `Sesh.webPanelHidden` (default shown, per sesh). Verify: Vitest for `SettingsStore` and `SeshStore`, including files written before this change.

## 3. Web windows in the main process

- [x] 3.1 `WebWindows` registry: `open` (queue, before and after lists, foreground first, 15 second limit, problems), `bringForward`, `forget`, `windowsOf`, `all`, `changed` event. Verify: Vitest with a stand-in control covers each open outcome in design.md, the same address in two seshes, and that a refused open adds nothing.
- [x] 3.2 `switchTo`: step back other open seshes' windows when the setting is on, raise this sesh's windows in the remembered order, move a window whose screen is gone, do nothing on a limited system. Verify: Vitest covers A to B, B with no windows, setting off, an unowned window never touched, a forgotten window never touched, stacking order kept, a window on a removed screen, a limited system with no calls and no message.
- [x] 3.3 Closed windows and titles: destroy and name change events, the 2-second check, Edge quit, a handle reused by another process; `update(open)` for closed seshes (windows kept without tags, never stepped back or raised) and reopened ones (windows still open belong again). Verify: Vitest with a stand-in clock and control covers close, a window closed in Edge while its sesh is closed, and reopen.
- [x] 3.4 Tag windows: `createTagWindow`, owned by the Edge window, placed with `tagBounds`, name and colour following the sesh, fading out while the pointer is near (100 ms pointer check, only while a tag is shown), removed on forget, close, sesh closed, back on reopen. Verify: Vitest for the registry's tag calls and the pointer check with a stand-in factory and clock; by hand in 6.2.
- [x] 3.5 `SeshWindows.bringForward` calls `web.switchTo` before raising the terminal's window. Verify: Vitest in `sesh-windows.test.ts` checks the order with and without the keyboard, and for a floating sesh.
- [x] 3.6 IPC `web:open`, `web:list`, `web:bring-forward`, `web:forget`, `web:changed`, `tag:state`, `tag:changed`, with input checks in `validate.ts`; wiring in `index.ts` (control by platform, `update` on `seshes:changed`, hooks and check stopped on quit). Verify: `npm run typecheck`; Vitest for the input checks.

## 4. Renderer

- [x] 4.1 Store and sync: `webWindows`, `web:changed`; every change of the shown sesh reaches `seshes:focus` once (`showSesh` always, the store's own changes through a subscription). Verify: Vitest for the store, `syncFromMain` and the actions (keyboard switch to a docked sesh now calls focus without the keyboard; no double call).
- [x] 4.2 `WebWindowsPanel`: address box with Open button and problems, rows with bring forward and Forget, empty state, hide and show with the count, tooltips on every control. Verify: E2E in 5; screenshot.
- [x] 4.3 Colour on the tab (bar along its top) and the session list (dot before a sesh entry). Verify: E2E in 5; screenshot in light and dark.
- [x] 4.4 `TagApp` for `?tag=`: the pill with the name and colour, updated on `tag:changed`. Verify: by hand in 6.2.
- [x] 4.5 Shortcut Ctrl+Shift+O in `SHORTCUTS`, the help dialog paragraph on web windows, the setting's checkbox in the settings dialog. Verify: Vitest for shortcut matching; E2E opens the box with the shortcut.

## 5. End-to-end checks

- [x] 5.1 `SESH_FAKE_EDGE=1` in-memory control and start, and the test-only channels `web:test-close` and `web:test-retitle`. Verify: `npm run typecheck`; not reachable without the variable.
- [x] 5.2 E2E `web-pages.spec.ts`: open from the box and by shortcut, `notion.so`, not an address, Edge not found, the same address in two seshes, titles and a title change, a window closed in Edge, all closed (Edge quit), forget, hide and show the panel, the empty state, colours on tabs and list entries differ for three seshes, the setting kept after a restart. Verify: `npm run test:e2e` passes twice in a row.
- [x] 5.3 Full check: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and screenshots of a sesh with its panel, with the panel hidden, and of a tagged Edge window. Verify: all pass; screenshots saved. Done 2026-11-10: 294 unit and 73 end-to-end tests pass, three runs in a row on
  Windows; screenshots in `docs/screenshots/sesh-web-pages/`. The app has one dark theme, so 4.3 has one screenshot.
  The tagged Edge window screenshot needs the real Edge and is left to 6.2.

## 6. Manual checks on Windows with the real Edge

- [ ] 6.1 Sign-in: an Azure DevOps page opens signed in with the company account; Dashlane and LastPass offer to fill a sign-in page; a Deskly ticket opens. Verify: each scenario of "Open a web page for a sesh" holds.
- [ ] 6.2 Switching on two screens at 100 % and 150 %: windows on both screens come forward in place, minimised ones are restored, the other sesh's are minimised, Ctrl+Tab keeps typing in the conversation, an everyday Edge window and a dragged-out tab are never touched, the setting off leaves the other sesh's windows, a window whose screen was unplugged comes back on a connected screen, tags follow drags and minimise, and the tag name changes when the conversation gets a title. Verify: each scenario in the spec ticked off; note memory use with ten tagged windows.
- [ ] 6.3 Lifetimes: closing a sesh and quitting sesh leave every Edge window open where it was; closing a window and quitting Edge empty the list. Verify: the scenarios of "Web windows outlive their sesh" and "A window closed in Edge leaves the sesh".

## Workflow follow-up

- Owner review of design.md and its open questions before implementing. After implementing, the manual checks in 6,
  then archive the change on its branch, squash merge into `main`, push, delete the branch.
