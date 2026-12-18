# Developing sesh

How to run, test and change sesh. Where the code lives is in [code-map.md](code-map.md); how work is delivered is in
[CLAUDE.md](../CLAUDE.md).

## What you need

- Node.js 24 LTS (recommended) or Node.js 20.19 or later.
- Claude Code, installed and signed in once from a terminal. sesh finds `claude` on your `PATH` or in the usual install
  folders. If it cannot, set the path in sesh's Settings.
- On Linux, a C++ toolchain and Python 3 (`build-essential` and `python3` on Debian and Ubuntu). npm builds the
  terminal library (node-pty) from source there. Windows and macOS get a ready-made build.

## First run

```sh
npm install
npm run dev
```

If npm skips the install scripts of `koffi`, `node-pty` or `electron`, run them by hand from their folders in
`node_modules` (for Electron: `node node_modules/electron/install.js`).

On Linux, Electron's sandbox helper must be owned by root and setuid, or Electron refuses to start. After every fresh
`npm install`, run:

```sh
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

sesh runs as a native Wayland app on Linux. Do not force X11: on the development laptop its windows did not appear
under X11.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Runs sesh with live reload of the UI |
| `npm run build` | Builds the app into `out/` |
| `npm start` | Runs the built app |
| `npm run install:windows` | Installs or updates sesh for daily use on Windows: packages, build and a Start menu shortcut |
| `npm run typecheck` | Type checks the main process, the UI and the tests |
| `npm run lint` | ESLint and Prettier checks (`npm run format` fixes formatting) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Builds, then runs the end-to-end tests (Playwright) on this desktop |
| `npm run test:e2e:sandbox` | Runs the end-to-end tests in Windows Sandbox |
| `npm run test:e2e:timings` | Reports the end-to-end tests' time from `sandbox-results/results.json` (or a path given) |
| `npm run extension:zip` | Packs the browser extension into `out/browser-extension/sesh-tabs-<version>.zip` for an Edge Add-ons or Chrome Web Store upload (its manifest without the `key`) |

## End-to-end tests

The end-to-end tests open real sesh windows for a moment each. They never start the real Claude Code: they use a fake
agent (`e2e/fake-agent/claude.mjs`) and their own temporary folders, so your sesh data and `~/.claude` are left alone.

Up to 4 tests run at a time (half the cores). Tests that use the system clipboard are tagged `@clipboard` and run one at
a time, since they share it.

To keep your screen focus and clipboard while they run, run them in Windows Sandbox with `npm run test:e2e:sandbox`. It
starts a sandbox that copies the repo (with `node_modules`), builds and runs the tests, then shuts down. The results
and the log are in `sandbox-results/`. To run part of the suite, add Playwright arguments after `--`, for example
`npm run test:e2e:sandbox -- e2e/start-a-sesh.spec.ts`. Windows Sandbox needs Windows Pro or Enterprise; enable it once
in an admin PowerShell, then restart:

```powershell
Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All
```

The sandbox uses the host's Node, Git and PowerShell 7 from `C:\Program Files`, read only. Run `npm install` on the host
first.

After a run, `npm run test:e2e:timings` prints the total time and the slowest tests, flags tests over 10 s and fixed
waits in `e2e/`, and compares the run with `e2e/timings-baseline.json`, the last full run merged to main.
`-- --save-baseline` makes the run the new baseline and adds a line to `e2e/timings-history.md`.

## Packaging and releases

`npx electron-builder --win --dir` (after `npm run build`) packages sesh into `dist/win-unpacked/`;
`electron-builder.yml` holds the settings. Do not start the packaged app on a machine where sesh is in daily use: it
shares sesh's data folder.

GitHub Actions run two workflows from `.github/workflows/`:

- `ci.yml`, on every push to main and every pull request: typecheck, lint, unit tests and build, on Windows and Linux.
  On main it then packages the Windows installer and the Linux AppImage, starts the unpacked app of each
  package once with `e2e/start-a-sesh.spec.ts` (on Linux the files inside the AppImage, not the AppImage itself), and publishes a release numbered `<major>.<minor>.<commits on main>`, the first two from `package.json`, with both and the extension zip.
- `nightly.yml`, at 02:00 UTC: the end-to-end tests on Windows and Linux, skipped when main has not changed since the
  last nightly run that passed. Run it by hand from the Actions tab to test now. Linux runs under a virtual
  screen with a window manager (`openbox`); both systems use a 1920 by 1080 screen. On GitHub only, a test that fails
  runs once more and is reported as flaky when it then passes.

Stored build files count against the account's 0.5 GB of Actions storage for every hour they are kept, so the workflow
stores none. It creates the release hidden (a draft), each package job adds its files to it, and it is published when
all three files are there. A run that fails removes its hidden release. Test traces are kept for 7 days.
A push that changes only `docs/`, `openspec/`, Markdown files or the license since the last release runs the checks but
packages and releases nothing. Start the workflow by hand from the Actions tab to package anyway: that run leaves its release hidden, to publish or
delete on the Releases page.

## Environment variables

| Variable | Use |
| --- | --- |
| `SESH_E2E_APP` | A packaged sesh for the end-to-end tests to start instead of the build in `out/` |
| `SESH_USER_DATA` | Folder for sesh's own data (seshes, settings, the list's layout and its index of conversations) instead of the usual one |
| `SESH_CLAUDE_PATH` | Full path of the agent program to start, ahead of the setting and the search |
| `SESH_RELEASE_NOTES_DIR` | A folder holding release notes (as `docs/release-notes` does) for What's new to read in place of the public repo, so nothing is loaded from the network; the end-to-end tests use the repo's own notes |
| `SESH_FAKE_VERSION` | The version sesh takes itself to be for What's new, such as `1.0.30`, for tests of which notes show and of the dot after an update |
| `CLAUDE_CONFIG_DIR` | Claude Code's data folder. sesh lists the conversations in its `projects` folder and never changes them. Defaults to `~/.claude` |
