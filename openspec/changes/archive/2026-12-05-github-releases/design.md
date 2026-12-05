# Design

## Context

sesh ran only from a clone: `npm run install:windows` installs the packages, builds and points a Start menu shortcut
at the clone's `electron.exe`. The repository is private on the GitHub Free plan, so Actions minutes are limited
(about 2000 a month, Windows minutes count double) and branch protection is not available.

## Decisions

- **GitHub Actions, two workflows.** `ci.yml` runs on every push to main, on pull requests and by hand. `nightly.yml`
  runs the end-to-end tests at 02:00 UTC. A shared composite action (`.github/actions/setup`) installs Node 24 and the
  packages.
- **Checks on Windows and Linux.** typecheck, lint, unit tests and build run on both, since both are supported.
- **electron-builder** packages an NSIS installer (one click, per user) for Windows and an AppImage for Linux.
  `appId` is `sesh.app`, the id sesh already gives its notifications, so the installer's Start menu shortcut carries
  the id Windows needs to show them. `productName` is `sesh`, so the data folder stays `%APPDATA%\sesh` and an
  installed sesh keeps the seshes of a sesh built from source.
- **No asar.** The browser extension must be a real folder for Load unpacked, and the browsers and the agent start
  helper scripts with sesh's executable. Unpacked files keep every path as it is in development. The cost is a larger
  install; electron-builder warns about it.
- **No native rebuild.** node-pty and koffi use Node-API, so the builds npm installed work in Electron as they do in
  development. Rebuilding needs Visual Studio on Windows for no gain.
- **Install scripts run by hand in CI.** Newer npm versions can skip packages' install scripts, so the setup action
  downloads Electron, prepares koffi and, on Linux, builds node-pty itself.
- **Version from the commit count.** Each package job sets `0.1.<commits on main>`, so every release is numbered higher
  than the one before without a commit back to the repo. The repo's `package.json` keeps `0.1.0`.
- **Release only after checks.** `package` needs `checks`; `release` needs `package` and runs only for pushes to main.
  It skips a tag that already exists. The release holds the installer, the AppImage and the extension zip.
- **Smoke test the package.** Each package job runs `e2e/start-a-sesh.spec.ts` against the packaged app
  (`SESH_E2E_APP`), so a path that only breaks when packaged stops the release. On Linux it starts
  the unpacked files, not the AppImage: the AppImage's sandbox helper cannot be made setuid on the runner.
- **Run lasting processes from the AppImage.** The background host and the tray's reopen start sesh from `$APPIMAGE`,
  not from the AppImage's mount, which goes away when the app that mounted it ends.
- **Nightly only when main moved.** A scheduled run compares main with the last nightly run that passed and skips
  the tests when they match. A manual run always tests. Linux runs under `xvfb-run`, a virtual screen.

## Alternatives

- **A NuGet-style package feed or GitHub Packages:** needs a token per person; releases need only repo read access.
- **End-to-end tests on every push:** about 15 billed minutes each; nightly keeps the monthly use low.
- **Branch protection:** needs a paid plan. Feature branches stay a convention.
- **Code signing:** costs a certificate. Windows SmartScreen shows "Unknown publisher" until then.

## Risks

- The end-to-end tests have run only in Windows Sandbox and on the owner's Linux laptop. GitHub runners may differ
  (no Wayland on Linux, other timings). The nightly run shows where.
- The AppImage itself has not run on CI. Ubuntu 24.04 and later block the sandbox it uses, so it may need
  `--no-sandbox`; the README says so. A hand check on Linux confirms the rest.
- An unsigned installer is blocked by SmartScreen until the user picks More info, then Run anyway.
