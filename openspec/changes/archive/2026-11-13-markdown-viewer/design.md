## Context

This change builds on `agent-opens-pages`, `restore-after-restart` and `refactor-quality`, all on `main`. On Windows
`BROWSER` names a small compiled launcher (`browser-launcher.ts`) that runs `sesh-open`; the agent runs `sesh-open`
itself (the bash script or the `.cmd`).

What exists:

- Tabs: a tab id is the sesh id for the conversation and `<seshId>/t<n>` for a terminal (`src/shared/tabs.ts`).
  `SeshManager` keeps per open sesh `terminals: TerminalTab[]`, `shownTabId` and `nextTerminalNumber`, and sends them to
  the renderer in `OpenSesh`. `SeshTabs` draws the row: conversation, then terminals.
- Floating: `FloatingWindows` floats any tab id; the floating renderer (`?float=<tabId>`, `FloatingApp`) shows a
  terminal for it. `tabWindowTitle` names the window.
- Restore: `workspace.json` (version 1) keeps per sesh `shownTab: 'conversation' | number` and `terminals`, and floats by
  tab id. `SeshManager.restore()` rebuilds terminals, then the shown tab.
- Agent opens: `sesh-open` sends `{ kind, target }` over the pipe; `OpenServer` calls one handler per kind; `AgentPages`
  handles `page` under `settings.agentPages` and keeps Ask first requests, drawn by `AgentPageRequests` above the
  terminal. The SessionStart hook prints `AGENT_INSTRUCTIONS`.
- No Markdown library is in `package.json`. The renderer's CSP is `img-src 'self' data:` and `script-src 'self'`.

The owner asked for every decision to be made by the implementer. Each decision says why.

## Goals / Non-Goals

**Goals:** a Markdown tab that is a third kind of sesh tab, reusing tab, float and restore plumbing; the `markdown` kind
on the existing channel with its own setting; safe rendering of untrusted files.

**Non-Goals:** editing; syntax highlighting, Mermaid, maths; raw HTML; remote images; a file tree or a "recent files"
list.

## Decisions

### 1. Markdown tabs are a third kind of tab, after the terminals

Tab id `<seshId>/m<n>`, `n` counting up per open sesh and never reused, like terminals. `src/shared/tabs.ts` gains
`markdownTabId`, `isMarkdownTab` and `MarkdownTab { id, number, path, name }` (`name` is the file's
base name). `OpenSesh` gains `markdown: MarkdownTab[]`. `SeshManager` keeps `markdown` and `nextMarkdownNumber` per
sesh, with `openMarkdown(seshId, path): tabId`, `closeMarkdown(tabId)`, and `hasTab` knowing the new
kind. `SeshTabs` draws Markdown tabs after the terminals with a `FileText` icon, the file name as label, the full path in
the tooltip, and a close button that never asks. Next and previous tab move through all tabs.

- Why after the terminals: keeps `OpenSesh.terminals` and restore's terminal order untouched. Alternative: one ordered
  list of mixed tabs (opening order). Rejected for now: it reshapes `OpenSesh`, the tab row and the workspace file for
  little gain; can come later.
- Same path twice in one sesh: compared after `path.resolve`, case-insensitively on Windows and macOS; the existing
  tab is shown.
- `namedTabs(open)` lists a sesh's terminal and Markdown tabs with their labels, in the tab row's order. Floating
  windows, window titles and next or previous tab use it, so they need no change for a later kind of tab.

### 2. Reading and watching in the main process

A `MarkdownFiles` service in `src/main/markdown/` owns one `WatchWithFallback` per open Markdown tab (debounce 150 ms,
poll 2 s, so a missed event is caught and a deleted file is noticed when it returns). It watches the file's folder, not
the file, because editors and the agent save by writing a new file and renaming it over the old one, which ends a watch
on the file itself. On change it reads the file and emits `markdown:changed` with `{ tabId, content }` where content is
`{ state: 'shown', path, text }`, `{ state: 'missing', path }`, `{ state: 'too-large', path, bytes }` or
`{ state: 'unreadable', path, message }`. It skips the emit when the text did not change. The renderer asks
`markdown:read(tabId)` when a view mounts (also in a floating window) and listens for changes.

- Size limit 5 MB: far above any document a person reads, small enough to render at once.
- Text decoded as UTF-8, with a leading byte order mark dropped.
- Watching stops when the tab closes or its sesh closes.
- A check from the poll reads nothing when the file's size and time of change are as before, so an open tab costs one
  `stat` every 2 s.
- Alternative: reading in the renderer through a preload `fs`. Rejected: the renderer has no file access today and
  should not gain it.

### 3. Rendering: `react-markdown` with `remark-gfm`, no raw HTML

`react-markdown` turns Markdown into React elements, never into an HTML string, so nothing reaches `innerHTML`.
`remark-gfm` adds tables, task lists, strikethrough and autolinks. Raw HTML in the file is not parsed into elements
(`react-markdown`'s default without `rehype-raw`); it shows as text. Code blocks are plain `<pre><code>`. Styles live in
`MarkdownView.module.css` using the app's colour tokens, so light and dark follow sesh. Reading width is capped at about
80 characters and centred.

- Why these: small, widely used, maintained, React-native, safe by default. Alternatives: `marked` or `markdown-it`
  producing HTML plus `DOMPurify` (an HTML string and a sanitizer to keep right; more to get wrong); `rehype-raw` with
  `rehype-sanitize` to draw safe HTML (more surface, and agents rarely write HTML; can be added later).
- The scroll position is kept across updates because React updates the same DOM in place; no extra work beyond not
  remounting the view on change.

### 4. Links

`react-markdown`'s `urlTransform` keeps only `http:` and `https:` addresses, local paths and `#` anchors; every other
scheme (`javascript:`, `file:`, `data:`, `vbscript:` and the rest) becomes an empty link. A custom `a` component
handles clicks (`preventDefault` always):

- `http`/`https`: `web:open` for the tab's sesh, as if the owner typed it in the sesh's address box. The owner clicked
  it, so "Pages the agent opens" does not apply.
- `#heading`: scrolls to the heading (ids made from heading text, GitHub style, by a small local slug helper).
- A relative or absolute path ending `.md` or `.markdown` (with an optional `#anchor` that is ignored): resolved against
  the Markdown file's folder and opened with `markdown:open` in the same sesh (brought forward if open).
- Anything else: not clickable; tooltip "sesh opens only web pages and Markdown files from here".

The main window's existing `will-navigate` and `setWindowOpenHandler` guards stay as a second line.

### 5. Pictures: a `sesh-md` protocol limited to two folders

Images use a custom `img` component. A relative or absolute local path becomes
`sesh-md://image/?tab=<tabId>&src=<path as written>` (the tab id cannot be the host: it holds a slash, and hosts are
lower-cased). The main process registers the `sesh-md` scheme (privileged as standard and secure) and its handler:

- resolves the path against the tab's file folder and requires it, as written, to lie inside the Markdown file's folder
  or the sesh's folder before anything reads it; then follows links with `realpath` and checks again, so links and
  `..` cannot escape (a name that only starts with two dots, such as `..logo.png`, is inside);
- refuses device paths (`\\.\pipe\x`, `\\?\C:\x`) always, so a network path is served only from a share that the file
  or the sesh folder is itself on;
- serves it only when the extension is one of `png`, `jpg`, `jpeg`, `gif`, `webp`, `svg`, `bmp`, `ico`, and it is at
  most 20 MB, with `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` and
  `X-Content-Type-Options: nosniff`, so a picture is only ever shown as a picture;
- the address carries the file's write stamp, so pictures load again, and one that failed is tried again, each time the
  file is written;
- answers 404 otherwise; the `img` component shows the alt text in a small frame with the tooltip "Picture not shown:
  sesh shows only pictures from this file's folder or the sesh's folder".

The CSP becomes `img-src 'self' data: sesh-md:`. Web (`http`/`https`) pictures are never requested, so a file cannot
track when it is read; they show their alt text with the tooltip "Pictures from the web are not loaded". SVG is safe in
`<img>`: scripts in it do not run there.

- Alternative: allow any local picture. Rejected: a file could show any picture on the disk. Alternative: load web
  pictures (badges). Rejected for now: tracking, and the CSP would have to open to the web.

### 6. Opening from the header: `markdown:pick-and-open`

A "Markdown" button with the `FileText` icon after the Terminal button and its shell menu. Tooltip: "Open a Markdown
file as a tab of this sesh. sesh shows it formatted and updates it when it changes (Ctrl+Shift+M)". Shortcut
`new-markdown` `Ctrl+Shift+M` (by `code` `KeyM`; Claude Code does not use it). The main process shows
`dialog.showOpenDialog` with `defaultPath` the sesh's folder, `openFile`, filters "Markdown" (`md`, `markdown`) and "All
files", then `SeshManager.openMarkdown`. Files outside the folder are allowed; the user chose them. Only one picker is
open at a time, shared with the folder pickers.

### 7. Floating

`FloatingApp` picks the view by tab kind: terminal or conversation as today, `MarkdownView` for a Markdown tab.
`tabWindowTitle` gives "plan.md · <sesh label>". Nothing else changes in `FloatingWindows`, which is keyed by tab id.
Closing a Markdown tab or its sesh closes its floating window as for terminals.

### 8. Restore

`SavedSesh` gains optional `markdown: [{ number, path }]`, and `shownTab` accepts `{ markdown: number }` as well as
`'conversation' | number`. The workspace version stays 1: an older sesh ignores the new field and reads the object
`shownTab` as the conversation, which is harmless. `SeshManager.restore()` reopens Markdown tabs after terminals with
their numbers (so tab ids and saved floats match) and continues `nextMarkdownNumber` after the highest. A missing file
is not dropped: the tab comes back and the watcher shows "cannot be found" until it returns. Ended or problem seshes do
not restore Markdown tabs, as for terminals. `FloatingWindows.restore()` already takes every tab of an open sesh, so a
floating Markdown tab floats again.

### 9. The `markdown` kind on the channel

`OpenKind` becomes `'page' | 'markdown'`. The request target for `markdown` is an absolute path.

- **Command line**: `sesh-open --kind markdown <path>` and the short form `sesh-open --markdown <path>`. Without a kind,
  a target without an `http` or `https` scheme that ends in `.md` or `.markdown` (before any `?` or `#`), or a `file:`
  URL to one, is sent as `markdown`. Why: the agent and tools need not remember a flag. The page kind would have taken
  `plan.md` as a host name, so a site under the `.md` domain now needs its `https://`; nothing else changes meaning.
- **Path**: the client resolves the target against its own working directory with `path.resolve` before sending, since
  sesh does not know where the agent runs. On Windows a Git Bash drive path (`/c/dev/x.md`) is turned into `c:/dev/x.md`
  first by the client itself, rather than relying on Git Bash converting arguments, which it does not do in every case.
  sesh refuses a target that is not a full path.
- **Checks**, in the client and again in sesh: the extension is `.md` or `.markdown`, else `problem` "Only Markdown
  files (.md, .markdown) open in sesh's viewer."; the file exists and is a file, else `problem` "<path> was not found.".
- **Fallback** when sesh cannot be reached or answers `not-open`: open the file the normal way (`openNormally` gains the
  file case: on Windows `rundll32 url.dll,FileProtocolHandler <path>` opens a file with its associated program; `open`
  and `xdg-open` take a path).

### 10. `AgentMarkdown`: the handler and its setting

New setting `agentMarkdown: AgentPagesChoice` (same three values), default `'always'`, parsed like `agentPages`. Settings
shows "Markdown files the agent opens" under "Pages the agent opens", with the same three option labels and a help line:
"Always: opens as a Markdown tab of the sesh. Ask first: the sesh asks you. Never: opens in the program your computer
uses for Markdown files."

`src/main/agent-open/agent-markdown.ts` (`AgentMarkdown`), mirroring `AgentPages`:

- `never`: `shell.openPath(path)` (fakeable as `openOutside`), answered `opened-outside`.
- already open in the sesh: shows that tab, answered `already-open`.
- the sesh closed meanwhile: answered `not-open`, so the command opens the file the normal way.
- `always`: `SeshManager.openMarkdown`, answered `opened` "Opened <path> as a Markdown tab of this sesh.".
- `ask`: kept as a request, answered `asked`.

The tab opened for the shown sesh becomes its shown tab, so the owner sees it at once (that is why the agent opened
it). For another sesh the tab is added and becomes that sesh's shown tab, but the shown sesh does not change.

**Shared Ask first bar.** Requests gain `kind: 'page' | 'markdown'`. Rather than a second store and bar, `AgentPages`
and `AgentMarkdown` share one `AgentRequests` list (moved out of `AgentPages`). A request is
`{ id, seshId, kind, target }` (`AgentRequest` in `src/shared/agent-requests.ts`; `target` replaces `address`). Since a
later kind (bookmarks) will join, everything about requests is named for requests, not pages: the IPC channels are
`agent-requests:list|open|dismiss|changed`, the preload namespace is `agentRequests`, the renderer's bar is
`AgentRequestsBar`, and the setting type is `AgentOpenChoice`. The settings keys in the file stay `agentPages` and
`agentMarkdown`. `agent-requests:open` takes the request and routes it by kind to `AgentPages.accept` or
`AgentMarkdown.accept`, and resolves to why it did not open, or null. The bar reads "The agent wants to open <address>" for a
page and "The agent wants to open the Markdown file <name>" (full path in the tooltip) for a file, with "Open in sesh"
and "Dismiss". Why shared: one place to look, one keep-only-open-seshes rule.

### 11. What the agent is told

`AGENT_INSTRUCTIONS` gains a paragraph: "When the user should read a Markdown file (a plan, notes, a report or a README
you wrote or found), run `sesh-open <file.md>`. sesh shows it formatted as a tab of this session and updates it as the
file changes, so open it once and keep editing it." The text is the same whatever the settings, since sesh applies them.

### 12. Tests

- Unit (vitest): tab id helpers; `SeshManager` open, already open, close, hasTab, snapshot and restore with Markdown
  tabs; workspace parse of `markdown` and `{ markdown: n }`; `MarkdownFiles` with a temp folder (change, delete and
  return, rename over, too large, unreadable); client argument parsing, detection by extension, path resolution, file
  fallback; protocol kind; `AgentMarkdown` for each choice and each problem; shared requests; settings parsing; the
  image path check (inside, outside, `..`, symlink out, wrong extension, too large); the link classifier and slug helper.
- End-to-end (Playwright, `e2e/markdown.spec.ts`): the header button with a stubbed open dialog opens a tab with a
  formatted table; the file changes on disk and the tab updates; delete and return; close tab; float and dock back; a
  web link opens a fake Edge window; a script stays text; a picture beside the file shows and one outside does not;
  the agent (fake agent `/run sesh-open plan.md`) opens a tab under Always, Ask first (open and dismiss) and Never (a
  recorder replaces `shell.openPath` with `SESH_FAKE_EDGE=1`); the setting is kept; restore brings back a Markdown tab
  and a floating one; the SessionStart text mentions Markdown.

## Risks / Trade-offs

- [A file names a path on another computer] → On Windows, reading `\\host\share\x` or `//host/share/x` signs in to that
  host with the user's credentials, so a file could leak them the moment its tab shows. sesh never touches such a path
  because a file names it: links and pictures that start with two slashes or backslashes in any mix (also
  percent-encoded) are nothing in the renderer; the picture handler refuses any path outside the two folders before
  reading it; and `markdown:open` from a link refuses network and device paths. The agent may open a file on the
  network share its sesh folder is on, never another share or a device, and that check runs before the file is looked
  at. A file the user picks in the file picker may be anywhere: the user chose it. `sesh-open` itself runs as the
  agent, which can already read any path it likes.
- [Raw HTML shows as text] → Ugly for READMEs that use `<details>` or `<img>`. Accepted; `rehype-raw` with
  `rehype-sanitize` can be added later.
- [Badges and web pictures do not load] → Shown as their alt text. Accepted for privacy.
- [Opening a tab steals the keyboard from the conversation] → Only for the shown sesh, and only under Always. The owner
  can pick Ask first. Revisit if it proves annoying.
- [Watching a folder with many busy files] → One debounced read per change of any file in the folder; reads only happen
  when the file's text could have changed, and an unchanged text is not sent.
- [Never opens a program the owner did not expect] → It is the program their computer uses for `.md`, the same one a
  double-click opens.
- [Git Bash path forms] → Covered by `path.resolve` after Git Bash's own conversion; a by-hand check on Windows is in
  the tasks.
