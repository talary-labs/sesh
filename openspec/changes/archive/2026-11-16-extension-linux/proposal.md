## Why

sesh runs on Linux, but its browser extension only reaches sesh on Windows. On Linux, Settings says the extension works
on Windows only, so seshes there get none of its tab features: tab groups, the tab list, exact tab close, collapse,
Move to sesh and restore.

## What Changes

- On Linux, sesh makes itself reachable by its extension in Edge, Chrome and Chromium for the current user, without
  administrator rights, as it does on Windows.
- Settings stops saying the extension works on Windows only; on Linux it shows whether the extension is connected, like
  on Windows. Other systems still say they are not supported yet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `browser-extension`: the extension also connects on Linux, in Edge, Chrome and Chromium.

## Out of scope

- macOS.
- Browsers installed as sandboxed packages that cannot start helper programs (for example a Snap or Flatpak browser).
- Moving, raising or minimising browser windows on Linux: sesh cannot see other apps' windows there, as today.

## Impact

A small helper is written into sesh's data folder on Linux and named in each browser's per-user settings folder.
