## Context

On Windows the native host is `sesh-tabs-host.exe`, a C# relay sesh builds with the .NET Framework compiler and
registers under `HKCU`. It copies native messaging frames between the browser and sesh's named pipe, keeping only the
extension's hello until sesh is reached. On Linux there is no such compiler, `BrowserExtension.start` stops with "it
works on Windows only for now", and `localPipePath` already gives a Unix socket in sesh's private host folder.

## Goals / Non-Goals

**Goals:**

- The same relay behaviour on Linux, with nothing extra to install.
- Registration for Edge, Chrome and Chromium for the current user.

**Non-Goals:**

- macOS (its browsers' folders differ, and sesh is not built for it yet).
- Snap and Flatpak browsers, whose sandbox does not start host programs from the user's folders.

## Decisions

### The host: sesh's own executable in Node mode

The relay is a small TypeScript entry, `tabs-host.ts`, built to `out/main/tabs-host.js` beside `sesh-open.js`. sesh
writes `userData/browser-extension/sesh-tabs-host`, a shell script that runs
`ELECTRON_RUN_AS_NODE=1 exec <sesh executable> <tabs-host.js> <socket>`, as the `sesh-open` command runs. The browser
starts the script; the relay connects to the socket, trying once a second, keeps only the first frame (the hello) until
then, copies frames both ways, and exits when either side closes. Frames from the browser longer than 8 MiB end it, as
on Windows. The script is written only when its text changes.

The relay is built to need no other file of sesh's (it keeps its own copy of the frame limit, which a unit test holds
equal to the protocol's), and sesh copies it into `userData/browser-extension/tabs-host.js`, which the script runs.
When sesh runs from an AppImage (`APPIMAGE` is set to an absolute path), the script runs the AppImage itself: an
AppImage's executable and files live in a mount that goes away when sesh quits, while the browser may start the host at
any time.

Alternatives:

- Python or `socat`: not on every Linux system.
- The C# relay: needs Mono or .NET, rarely installed.
- On Windows this choice was turned down because the browser keeps the host running and Windows locks a running
  `electron.exe`, so `npm install` could not update Electron. Linux does not lock a running program's file (replacing
  it makes a new file), so that does not apply here.

The relay logic is a function over two streams and a connect function, so the unit tests run it with in-memory streams
and a real socket.

### Registration

The host description (`app.sesh.tabs.json`, the same as on Windows, naming the script) goes into
`$XDG_CONFIG_HOME` (read from sesh's own environment, and only when it is an absolute path, as the XDG rules say; else
`~/.config`) `/<browser>/NativeMessagingHosts/` for `google-chrome`, `chromium` and
`microsoft-edge` always (made when missing, so a browser installed later finds it), and for `google-chrome-beta`,
`google-chrome-unstable`, `microsoft-edge-beta` and `microsoft-edge-dev` when their folder exists. Each file is written
only when its text differs. Chromium reports itself like Chrome, so Settings names it Google Chrome.

Before listening, sesh makes its host folder (private to the user) so the socket can be made there.

### Other systems

`BrowserExtension.start` registers on Windows and Linux; elsewhere the problem reads "it works on Windows and Linux
only for now".

### A zip for the stores (toward idea 27)

`npm run extension:zip` (`scripts/extension-zip.mjs`) writes `out/browser-extension/sesh-tabs-<version>.zip` for an
Edge Add-ons or Chrome Web Store upload. The zipped manifest leaves out `key`, which the stores refuse as they give the
extension its own id; the folder sesh loads unpacked keeps it. The zip is written with Node's own `zlib` (deflate and
CRC-32), so no package is added, in a fixed order with a fixed date, so the same files give the same zip. A listed
extension gets a new id, which the host's `allowed_origins` would then have to name as well; that belongs with idea 27.

## Risks / Trade-offs

- A packaged sesh whose Electron has the "run as Node" switch turned off could not run the relay. sesh's `sesh-open`
  command needs it too, so both would fail together, and the build keeps it on.
- The extension folder path in Settings is inside sesh's install; on Linux an AppImage mounts it at a new path on every
  start, so the owner would load it again after each start. The Linux build is not packaged yet.
