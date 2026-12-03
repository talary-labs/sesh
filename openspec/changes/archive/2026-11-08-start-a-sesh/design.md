# Design

## Context

There is no app code yet. The sign-in spike (branch `spike/sign-in`) proved Electron windows, Edge window control on
Windows, and layout save and restore. This change creates the app skeleton that every later P1 change builds on
(`docs/ideas.md`, P1 delivery order), so the decisions here are made for all of P1, not only for this change.

Constraints: Windows first, Linux second, macOS later. Claude Code is the agent; it already saves every conversation
under `~/.claude/projects/<folder key>/<conversation id>.jsonl` and supports `--session-id <uuid>`, `--resume <id>` and
`--settings <file>`.

## Goals / Non-Goals

**Goals:**

- One app structure, one data model and one IPC contract that later changes extend rather than rework.
- The terminal state lives outside the window that shows it, so a terminal can later move to another window
  (`floating-terminals`) and be shown again without losing its screen.
- Every behaviour in the specs is testable on Linux without a real agent, using a fake agent.

**Non-Goals:**

- Packaging and installers (a separate task at the end of P1).
- Reading other conversations from `~/.claude/projects` (that is `sesh-list`), beyond reading titles of the
  conversations sesh started.

## Decisions

### App structure

electron-vite with three entry points and one shared folder:

| Folder | Holds |
| --- | --- |
| `src/main/` | Electron main process: app lifecycle, windows, IPC handlers, agent launching, terminals, persistence |
| `src/preload/` | `contextBridge` exposing one typed `window.sesh` API, nothing else |
| `src/renderer/` | React 19 UI |
| `src/shared/` | Types and the IPC contract used by all three |

Main process modules, each with a narrow job:

- `agent/locate.ts`: finds the `claude` executable. Order: `SESH_CLAUDE_PATH` env, the `agentPath` setting, `PATH`
  lookup, then known install locations (`~/.local/bin`, `%USERPROFILE%\.local\bin`, npm global). Returns a clear error
  for the spec's "agent not installed" message.
- `agent/launch.ts`: builds the command line for a new or resumed conversation (`--session-id`, later `--resume`) and
  the per-sesh settings file (below).
- `terminals/terminal-host.ts`: owns one node-pty process per sesh plus a headless xterm (`@xterm/headless` with
  `@xterm/addon-serialize`) that mirrors its screen. Output is batched (about every 8 ms) and sent to whichever window
  shows that sesh. A window that starts showing a sesh first gets a serialized snapshot, then live output.
- `seshes/sesh-store.ts`: the sesh records, persisted as JSON in the app's user data folder with atomic writes (write a
  temp file, then rename). Unreadable files are set aside and the store starts empty.
- `seshes/conversation-events.ts`: follows which conversation each sesh holds (below).
- `settings/settings-store.ts`: font family, font size, agent path; same atomic JSON persistence.
- `ipc.ts`: registers every handler from the shared contract in one place.

Alternatives: one big main file (rejected, every later change would touch it); a full state library in main (not needed;
plain classes with events are enough).

### Data model

```ts
interface Sesh {
  id: string                 // sesh's own id, stable for life
  folder: string             // absolute path, any folder
  title?: string             // conversation title once known
  conversationId: string     // the conversation it holds now
  pastConversationIds: string[] // held before, newest first (after /clear)
  createdAt: string; lastActiveAt: string
  open: boolean              // has a tab now
}
```

Later changes add fields (pinned folders live in settings; windows and layout per sesh in `sesh-web-pages` and
`restore-after-restart`). The store has a version number so later changes can migrate.

### Knowing the conversation a sesh holds

- A new sesh gets a fresh UUID and starts `claude --session-id <uuid>`, so sesh knows the id before the first message.
- For `/clear` and similar, sesh passes `--settings <file>` with a `SessionStart` hook whose command appends the hook's
  JSON input to a per-sesh events file: `{ cat; echo; } >> "<events file>"`. Claude Code merges hooks from `--settings`
  with the user's own. Main watches the events file; an event with a new `session_id` makes that the sesh's current
  conversation and moves the old one into `pastConversationIds`.
- The title comes from the conversation's transcript (`ai-title` / `custom-title` records), read when the transcript
  changes. The transcript path is found from the hook event (`transcript_path`) or by searching
  `~/.claude/projects/*/<id>.jsonl`.

Alternatives: watching `~/.claude/projects` for new transcripts in the folder (ambiguous with two seshes in one folder);
a node-based hook script (needs Node on PATH, which the native Claude installer does not provide).

### Terminal in the renderer

- `@xterm/xterm` 6 with `addon-webgl` (falls back to the DOM renderer on context loss), `addon-fit`, `addon-web-links`
  (opens via the main process with `shell.openExternal`, only `http(s)`), and `addon-unicode11` for emoji width.
- Copy and paste per the spec, using a custom key handler: Ctrl+C copies when there is a selection, otherwise passes
  through; Ctrl+V and Ctrl+Shift+V paste using xterm's paste (bracketed paste); right-click menu with Copy and Paste.
- Resize: fit addon on container resize (ResizeObserver), then the new size goes to the pty and the headless mirror.
- Default font: "Cascadia Code", then "Cascadia Mono", "Consolas", "DejaVu Sans Mono", monospace. Size 14.
- App shortcuts avoid keys the agent uses (Claude Code uses Ctrl+T, Ctrl+R, Ctrl+O and others): new sesh
  Ctrl+Shift+T, close Ctrl+Shift+W, next and previous Ctrl+Tab and Ctrl+Shift+Tab (also Ctrl+PageDown/PageUp), zoom
  Ctrl+= / Ctrl+- / Ctrl+0 and Ctrl+wheel, as in Windows Terminal.

### Renderer state and UI

- React 19 function components, plain CSS modules, a small `zustand` store mirroring main's sesh list and settings
  (main is the source of truth; the renderer subscribes to change events).
- Components: `App`, `TabBar`, `SeshView` (one per open sesh, all kept mounted and hidden when not shown, so terminals do
  not re-initialise on switch), `TerminalView`, `EmptyState`, `SettingsDialog`, `ConfirmDialog`.

### Electron security

`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, a strict Content-Security-Policy, and IPC handlers
that validate their input. Only `http(s)` links are opened externally.

### Linux specifics

Electron runs as a native Wayland app by default (the spike showed X11 mode failing on the dev laptop). The sandbox
helper needs the `chrome-sandbox` root/4755 fix in development, which the README states.

### Testing

- Unit tests with Vitest for main-process logic: locating the agent, the stores (atomic write, unreadable file),
  conversation events, transcript title parsing, command-line building.
- End-to-end tests with Playwright's Electron support, run against a **fake agent**: a small Node script, selected with
  `SESH_CLAUDE_PATH`, that prints a banner with the `--session-id` it got, echoes input, can simulate `/clear` by running
  the `SessionStart` hook from the settings file with a new id, and exits on `/exit`.
- `npm run typecheck`, `npm run lint` (ESLint with typescript-eslint, Prettier) and `npm test` must pass before merge.

### Tooling versions

Electron 41, electron-vite 6, Vite 8, React 19, TypeScript in strict mode. Development on Node 24 LTS is recommended;
Node 20.19+ works. The old `electron-rebuild` postinstall is dropped: node-pty uses Node-API and ships Windows and macOS
binaries, and builds from source on Linux during install.

## Risks / Trade-offs

- [Hooks from `--settings` might not merge with the user's own hooks in some Claude Code version] → fall back to the
  launch id; a unit test documents the expected command; the fake agent exercises the event path.
- [On Windows, Claude Code runs hook commands through Git Bash; if a machine lacks it the hook fails silently] → the
  sesh keeps the id it started with; only `/clear` tracking is lost. Check on the work machine.
- [WebGL renderer problems on some GPUs] → automatic fallback to the DOM renderer on context loss.
- [Fonts: Cascadia Code is not on Linux by default] → fallback chain; the setting lets the user choose.
- [E2E tests open real windows on the developer's screen] → acceptable for now; can move to a virtual display later.

## Migration Plan

None. First version.
