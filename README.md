# sesh

A desktop home for [Claude Code](https://docs.claude.com/en/docs/claude-code) sessions. sesh is built for Claude Code
and tested only with it: it has not been tried with any other agent.

You start a session around one task, in whatever folder suits it, and sesh keeps it in view with its terminals, web
pages and Markdown files, keeps it running when you close the app, and brings it back after a reboot.

![The sesh window: a list of open seshes on the left, and the shown sesh's conversation and tabs on the right](docs/images/main-window.png)

Five seshes in three folders: one working, one with background work, one asking a question and one finished.

The session is the thing you see and work with. A folder is just where a session runs, and git is something a session
does when its task needs it.

Status: version 1, in daily use on Windows. Linux works; macOS comes later.

## Install

You need [Claude Code](https://docs.claude.com/en/docs/claude-code), installed. Run `claude` once in a terminal to sign
in.

Download sesh from the newest release on the repository's
[Releases page](https://github.com/talary-labs/sesh/releases).

### Windows

1. Download `sesh-<version>-win-x64.exe` and run it.
2. Windows may say it protected your PC, because the installer is not signed. Click More info, then Run anyway.
3. Start sesh from the Start menu. Windows shows sesh's notifications only when sesh starts from there.

### Linux

1. Download `sesh-<version>-linux-x86_64.AppImage`.
2. Make it runnable with `chmod +x sesh-*.AppImage`, then run it. Some systems need FUSE 2 first (`libfuse2` on
   Debian and Ubuntu).
3. On Ubuntu 24.04 and later, sesh may stop at once with a message about the SUID sandbox helper. The system blocks
   the sandbox an AppImage uses. Start it with `--no-sandbox`, which turns off Chromium's sandbox for sesh's own
   windows, or install from source instead.

### Open web pages in sesh's tab groups (optional)

sesh opens pages in Edge or Chrome. With sesh's browser extension, each sesh's pages sit in one named tab group.

1. In sesh, open Settings. Under Browser extension, click Copy path.
2. In Edge, go to `edge://extensions` (in Chrome, `chrome://extensions`). Turn on Developer mode and keep it on: with
   it off, the browser turns the extension off.
3. Click Load unpacked. Paste the path into the folder box and click Select Folder.

Within a few seconds Settings says Connected. Each release also has the extension as a zip, `sesh-tabs-<version>.zip`
(the extension's own version), for a browser store upload.

### Update

1. Right-click the sesh icon by the clock and pick "Quit sesh (stop all seshes)".
2. Download the newest release and install it as above. Your seshes and settings stay.
3. Start sesh from the Start menu.
4. In `edge://extensions`, click Reload on the sesh extension.

## Install from source

To work on sesh, install it from a clone. You need [Git](https://git-scm.com) and
[Node.js 24 LTS](https://nodejs.org).

On Windows, for daily use from the clone:

```powershell
git clone https://github.com/talary-labs/sesh.git
cd sesh
npm run install:windows
```

This installs the packages, builds sesh and adds "sesh" to the Start menu, in place of an installed release. To update,
quit sesh from the icon by the clock, run `git pull`, then run `npm run install:windows` again.

To run with live reload, on Windows or Linux:

```sh
npm install
npm run dev
```

Linux needs a C++ toolchain and one more step after `npm install`; see [docs/development.md](docs/development.md).

## Support for other agents

sesh works with Claude Code only. It starts Claude Code, reads its hooks and its conversation files to show what each
session is doing, and resumes its conversations. Another agent would run as a plain terminal in a sesh: its tabs, web
pages and splits would work, but not its status, notifications, titles, resume or background work.

Support for other agents is not planned for now, as the owner uses Claude Code and has no need for another. It is
possible: each agent would need its own way to be started, read and resumed. If you want it, open an issue and say
which agent.

## Read more

- [docs/vision.md](docs/vision.md): why sesh exists and what it aims to do.
- [docs/release-notes](docs/release-notes/README.md): what each release added, in pictures.
- [docs/ideas.md](docs/ideas.md): every idea, its priority, and what has been decided.
- [docs/code-map.md](docs/code-map.md): where each part of the code lives and how the parts talk.
- [docs/development.md](docs/development.md): scripts, tests and environment variables.
- `openspec/specs`: what sesh must do, as requirements with scenarios.
- [CLAUDE.md](CLAUDE.md): how changes are delivered.

## Support

sesh is a personal tool, maintained in spare time, with no promise of support or fixed dates. Bugs and ideas are
welcome as issues; see [CONTRIBUTING.md](CONTRIBUTING.md). Report a security problem in private; see
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE).
