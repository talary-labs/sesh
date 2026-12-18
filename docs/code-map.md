# Code map

Where each part of sesh lives, and how the parts talk. Read [vision.md](vision.md) for what sesh is and the words it
uses (a **sesh** is one task's session; its **conversation** is the Claude Code session inside it).

## The processes

```
 Browser extension ── native messaging host ──┐
 (resources/browser-extension)                │ pipe
                                              ▼
 UI (src/renderer) ── IPC via preload ──▶ Main process (src/main) ◀── pipe ── sesh-open (the agent's command)
                                              │
                                              │ pipe (src/main/host/protocol.ts)
                                              ▼
                                       sesh host (src/main/host)
                                       runs every terminal and Claude Code;
                                       outlives the app and shows the tray icon
```

- **Main process** (`src/main/index.ts` builds everything): windows, seshes, the session list, saved data, web
  windows. One per user.
- **UI** (`src/renderer`): React. It reaches main only through `window.sesh`, which `src/preload/index.ts` builds. The
  contract (every channel, its arguments and result) is `src/shared/ipc.ts`; main checks every input in
  `src/main/ipc/validate.ts` and answers in `src/main/ipc/handlers.ts`.
- **sesh host** (`src/main/host/main.ts`, built as `host.js` and run by sesh's own executable as an Electron app with no
  windows, for its tray icon and notifications): runs every terminal, the agent's included, so seshes keep running when the app closes. The app connects over a local pipe;
  frames are in `src/main/host/protocol.ts`, the app's side is `host-connection.ts`. While no app is connected the host
  follows each sesh's agent events, notifies and shows the tray icon (`src/main/host/tray`).
- **sesh-open** (`src/main/agent-open/sesh-open.ts`, built as `sesh-open.js`): the command the agent runs to open a
  page, a Markdown file or a bookmark in its sesh, to ask which page the user is looking at (`sesh-page`), or to say
  it waits for work outside this PC (`sesh-wait`). It talks to
  `open-server.ts` in main over a pipe.
- **Browser extension** (`resources/browser-extension`): puts a sesh's pages in a tab group in Edge or Chrome and
  reports the tabs. The browser starts a native messaging host that relays to main's pipe
  (`src/main/web/extension/tabs-server.ts`); setting it up is `native-host.ts`.
- **The agent's events**: sesh starts Claude Code with hooks (`src/main/agent/launch.ts`) that append what the agent
  does to a file per sesh; `src/main/seshes/conversation-events.ts` and `agent-activity.ts` read it.

## Domains

| Domain | Main process | UI | Shared types |
| --- | --- | --- | --- |
| Seshes: start, reopen, close, records | `src/main/seshes` | `src/renderer/src/sesh` | `src/shared/sesh.ts`, `sesh-names.ts`, `sesh-colours.ts` |
| Conversations: Claude Code's transcripts and names | `src/main/conversations` | | |
| The agent: finding and starting Claude Code | `src/main/agent` | | `src/shared/activity-*.ts` |
| What the agent asks of sesh (`sesh-open`) | `src/main/agent-open` | `src/renderer/src/sesh/AgentRequestsBar.tsx` | `src/shared/agent-requests.ts` |
| Terminals | `src/main/terminals` (app side), `src/main/host` (where they run) | `src/renderer/src/terminal` | `src/shared/terminal.ts`, `shells.ts` |
| The sesh host and tray | `src/main/host`, `src/main/host/tray` | | `src/shared/memory.ts` |
| A sesh's tabs | | `src/renderer/src/tabs` | `src/shared/tabs.ts` |
| Web windows and pages | `src/main/web` | | `src/shared/web.ts`, `web-address.ts`, `browsers.ts` |
| The browser extension | `src/main/web/extension`, `resources/browser-extension` | `src/renderer/src/settings/ExtensionSection.tsx` | `src/shared/extension.ts` |
| Markdown files | `src/main/markdown` | `src/renderer/src/markdown` | `src/shared/markdown.ts` |
| Split view: several seshes shown together | `src/main/splits`, and `src/main/windows/floating-splits.ts` for splits that float | `src/renderer/src/split`, the groups in `src/renderer/src/list/ActiveSeshes.tsx`, and `src/renderer/src/floating/FloatingSplitApp.tsx` for a floating split's window | `src/shared/splits.ts` |
| Floating windows | `src/main/windows` | `src/renderer/src/floating` | `src/shared/floating.ts` |
| Bookmarks | `src/main/bookmarks` | `src/renderer/src/bookmarks` | `src/shared/bookmarks` |
| The Pages panel: bookmarks, favourites and the browser's history by site | `src/main/pages` (`browser-history.ts` reads a copy of the browser's history file, `pages.ts` lists, pins and opens) | `src/renderer/src/pages` | `src/shared/pages.ts` (the noise filter, the score, the grouping and the search) |
| What's new: the release notes inside sesh | `src/main/release-notes` | `src/renderer/src/whats-new` | `src/shared/release-notes.ts` |
| Notifications and Do not disturb | `src/main/notifications` (`do-not-disturb.ts` turns it on and off, ends a timed one and says what arrived) | `src/renderer/src/notifications` | `src/shared/notifications.ts`, `do-not-disturb.ts` |
| The session list (panels, search, hiding) | `src/main/list` | `src/renderer/src/list` | `src/shared/sesh-list.ts`, `list-panels.ts` |
| Pinned folders and conversations | `src/main/pins` | `src/renderer/src/list` (pin views and actions) | `src/shared/pins.ts`, `folders.ts` |
| Restore after a restart | `src/main/restore` | | |
| Settings | `src/main/settings` | `src/renderer/src/settings` | `src/shared/settings.ts` |
| App lifecycle, notices, warnings log | `src/main/app` | `src/renderer/src/components` (dialogs) | |
| Saved files (JSON, versioned stores, watching) | `src/main/persistence` | | |

Other UI folders: `src/renderer/src/components` holds the building blocks every domain uses (button, dialog, empty
state, the help dialog); `hooks` the app-wide hooks; `tag` the small label window that names a browser window's sesh.
`App.tsx` lays out the main window; `store.ts` is the UI's state, filled from main by `sync-from-main.ts`;
`actions.ts` and `shortcuts.ts` are what the user can do.

## Tests

- Unit tests sit beside their code as `*.test.ts` (Vitest). `src/main/test` holds their shared helpers.
- End-to-end tests are `e2e/*.spec.ts` (Playwright), one file per feature, sharing `e2e/harness.ts`. They use a fake
  agent (`e2e/fake-agent`) and fake browsers, tray and notifications, so nothing real is touched. `e2e/sandbox` runs
  them in Windows Sandbox. See [development.md](development.md).
