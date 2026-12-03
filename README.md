# sesh

A desktop home for AI agent sessions. You start a session around one task, in whatever folder suits it, and sesh keeps
it in view with its terminals, web pages and Markdown files, keeps it running when you close the app, and brings it
back after a reboot. Claude Code runs each session.

The session is the thing you see and work with. A folder is just where a session runs, and git is something a session
does when its task needs it.

Status: early, in daily use by its owner on Windows. Linux works; macOS comes later.

## Install on Windows

You need:

- [Git](https://git-scm.com) and [Node.js 24 LTS](https://nodejs.org).
- [Claude Code](https://docs.claude.com/en/docs/claude-code), installed. Run `claude` once in a terminal to sign in.

Then, in a terminal:

```powershell
git clone https://github.com/talary-labs/sesh.git
cd sesh
npm run install:windows
```

This installs the packages, builds sesh and adds "sesh" to the Start menu. Start sesh from the Start menu. Windows
shows sesh's notifications only when sesh starts from there.

### Open web pages in sesh's tab groups (optional)

sesh opens pages in Edge or Chrome. With sesh's browser extension, each sesh's pages sit in one named tab group.

1. In sesh, open Settings. Under Browser extension, click Copy path.
2. In Edge, go to `edge://extensions` (in Chrome, `chrome://extensions`). Turn on Developer mode and keep it on: with
   it off, the browser turns the extension off.
3. Click Load unpacked. Paste the path into the folder box and click Select Folder.

Within a few seconds Settings says Connected.

### Update

1. Right-click the sesh icon by the clock and pick "Quit sesh (stop all seshes)".
2. In the sesh folder, run `git pull`, then `npm run install:windows`.
3. Start sesh from the Start menu.
4. In `edge://extensions`, click Reload on the sesh extension.

## Run from source

To work on sesh, or on Linux:

```sh
npm install
npm run dev
```

Linux needs a C++ toolchain and one more step after `npm install`; see [docs/development.md](docs/development.md).

## Read more

- [docs/vision.md](docs/vision.md): why sesh exists and what it aims to do.
- [docs/ideas.md](docs/ideas.md): every idea, its priority, and what has been decided.
- [docs/code-map.md](docs/code-map.md): where each part of the code lives and how the parts talk.
- [docs/development.md](docs/development.md): scripts, tests and environment variables.
- `openspec/specs`: what sesh must do, as requirements with scenarios.
- [CLAUDE.md](CLAUDE.md): how changes are delivered.
