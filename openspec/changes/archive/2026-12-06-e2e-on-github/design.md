# Design

## Context

GitHub's runners differ from the owner's PC and from Windows Sandbox: a temp folder spelled with an 8.3 short name
(`RUNNER~1`), a 1024 by 768 screen on Windows, no window manager under `xvfb` on Linux, fewer and slower cores.

## Decisions

- **Markdown change check.** `readMarkdown` returns `seen` (`ino:size:mtime:ctime`) for the check that skips a read, apart
  from the `stamp` (`size:mtime`) the tab uses to load pictures again. A rename over the file moves `ctime`, so the read
  happens; the content is sent on only when it differs, so a change of attributes alone (a sync tool, a pin) reloads
  nothing. `ino` is imprecise on NTFS and network drives, so it only adds to what `ctime` tells.
- **Profile check.** `outsideProfile` compares `realpathSync.native` of both folders, which spells out short names.
  A folder that cannot be resolved is compared as given.
- **The executable that lasts.** `lastingExecutable` (beside `appLaunch`) gives `$APPIMAGE` when sesh runs from an
  AppImage, for the host, the tray's reopen and the native messaging host. The AppImage's mount goes when sesh quits.
- **Harness: one end of sesh.** `SeshApp.whenEnded()` is Playwright's close event on Windows, which waits for every
  process of sesh, so the data folder is free for the next start. On Linux the detached host and its agents inherit the
  two extra channels Playwright opens to sesh, so close can wait for them; there it is the exit of sesh's process, then
  its process group being empty. `kill()` on Linux ends that group at once, as `taskkill /T` does on Windows.
- **Packaged app under test.** Playwright gives a development build its Chromium switches through a loader a packaged
  app does not run; the harness passes the three that keep a covered window drawing.
- **Fake agent.** A hook that ends before reading its input gives EPIPE on the write; the fake agent accepts that, as
  Claude Code does.
- **Nightly runners.** Linux runs `openbox` on a 1920 by 1080 `xvfb` screen, waiting for the window manager to answer.
  Windows sets 1920 by 1080 with `Set-DisplayResolution`.
- **One retry on GitHub only.** `retries: 1` when `GITHUB_ACTIONS` is set. A test that passes the second time is
  reported as flaky. The owner's runs and the sandbox keep no retry, so a flake there still fails.

## Alternatives

- **Hash the Markdown text to detect a change:** reads the file on every check; the times tell as much for less.
- **Close Playwright's extra channels in the host:** changes the product for the tests' sake.
- **More retries, or retries everywhere:** hides real races where the tests are the gate.

## Risks

- `browser-extension.spec.ts` "after the browser and sesh restart" failed 2 times in about 170 runs on the Windows
  runner and was not caught with logging on. The retry keeps the nightly run useful until its cause is found.
