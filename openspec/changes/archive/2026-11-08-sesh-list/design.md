# Design

## Context

The first change (`start-a-sesh`, archived) built the app skeleton this change extends: the main process owns all state,
the renderer mirrors it through typed IPC channels declared in `src/shared/ipc.ts`, terminals live in the main process
with a headless mirror and windows attach to them by view id, `SeshManager.start` and `SeshManager.launch` run the
agent, and stores write JSON atomically in the user data folder.

What exists that this change builds on:

- `SeshStore` already keeps every sesh record, open or closed, across restarts. `SeshManager` resets every record to
  closed at start up (restoring is change 6).
- Each sesh follows its conversation with a `SessionStart` hook passed through `--settings`, so `/clear` moves the old
  conversation id into `pastConversationIds`.
- `JsonLinesFollower` reads a JSON-lines file in chunks, and `transcript.ts` reads titles (`ai-title`,
  `custom-title`) from a transcript.

Claude Code keeps every conversation at `<claude home>/projects/<folder key>/<conversation id>.jsonl`, where claude
home is `CLAUDE_CONFIG_DIR` or `~/.claude`. Records seen in real transcripts (Claude Code 2.1.x):

- `user` and `assistant` records carry `cwd` (the real folder), `timestamp`, `sessionId`, `isMeta`, `isSidechain` and
  `message.content` (a string, or a list of blocks of type `text`, `image` or `tool_result`).
- `ai-title` and `custom-title` records carry the title. Other types (`attachment`, `queue-operation`, `last-prompt`,
  `file-history-snapshot`, `mode`, `system` and more) are not needed by the list.
- Files of 0 bytes, or with no typed prompt, are conversations that were opened and quit.
- Files reach several MB. The folder key is lossy (every non alphanumeric character becomes `-`), so it is never
  decoded: the folder comes from `cwd`.
- A running Claude Code writes `<claude home>/sessions/<pid>.json` holding its `pid` and `sessionId`, and removes it on
  exit. This is how sesh can tell that a conversation is in use outside sesh.

See proposal.md for why the list is wanted, and the `sesh-list` and `sesh-resume` specs for what it must do.

## Goals / Non-Goals

**Goals:**

- A conversation index in the main process that never blocks terminal output, even on a first run with hundreds of MB
  of transcripts, and that starts warm on later runs.
- One list model computed in main from seshes and the index; grouping, ordering and filtering done by small pure
  functions in the renderer, so search and filter never round-trip to main.
- Reopening and adopting reuse `SeshManager.launch`, so a resumed sesh follows `/clear` and titles exactly as a new one.

**Non-Goals:**

- Restoring open seshes after a restart (change 6). Seshes still start closed.
- Showing whether a conversation outside sesh is running in the list (the list's "running" means running inside sesh).
- Deleting, renaming or archiving anything. sesh never writes to claude home.

## Decisions

### Conversation index (`src/main/conversations/`)

Modules, each with one job:

- `transcript-summary.ts` (pure): `TranscriptSummary` is plain data built record by record: `cwd`, `firstPrompt`,
  `aiTitle`, `customTitle`, `lastMessageAt`. A prompt is a `user` record that is not `isMeta` or `isSidechain`, whose
  content is a string or holds `text` or `image` blocks, and whose text does not start with a tag such as
  `<command-name>` or `<local-command-stdout>` (slash commands and their output). The first prompt's text, with
  whitespace collapsed and cut to 200 characters, is what an untitled entry shows. `lastMessageAt` is the newest
  `timestamp` of any `user` or `assistant` record. `cwd` is the latest folder the records name: a conversation resumed
  in another folder (even after its transcript was copied to that folder's project directory) carries on there, so that
  is where it can be resumed from. A conversation is listed only when it has a prompt.
- `conversation-index.ts`: `ConversationIndex` holds one entry per transcript file: its size, modification time, the
  byte offset read up to (the end of the last complete line, so a line still being written is read whole next time),
  and its summary. `scanAll()`, `scanFolder(dir)` and `scanFile(file)` `stat` files (async); a file whose size or
  modification time changed is queued. Transcripts are large and mostly tool output, so little of each is parsed:
  1. From the start (or from the saved offset), every `user`, `assistant` and title line is parsed until the first
     prompt is found. After that only title lines are parsed; other lines are skipped by a cheap substring check.
  2. The newest message time and the latest folder come from a read of the file's last 64 KB (growing up to 4 MB when
     the tail holds no whole message line).

  One file is read at a time, 256 KB per async read through `JsonLinesFollower`, so the event loop is free between
  chunks. A file that shrank is read again from the start. A file that cannot be read is logged and skipped; the rest
  of the queue carries on. A transcript that a scan's listing missed is checked again before it is forgotten, so two
  scans running at once cannot drop each other's files. Where the agent keeps one conversation in two project folders,
  the newest file stands for it (`conversations()`, `get(id)`). The index emits `changed` once per batch of reads.
- `index-cache.ts`: the index is saved to `conversation-index.json` in the user data folder (version 1). Saving is
  debounced (5 s after the last change, at most 60 s after the first) and written without blocking; on quit it is
  written synchronously. On start the cache fills the index at once, then a full scan checks every file against it. An
  unreadable or newer cache is ignored without a notice: it is only a cache.
- `projects-watcher.ts`: `fs.watch` (not recursive) on the projects folder and on each project folder. An event naming
  a transcript reads just that file after a 300 ms debounce; an event without a usable name rescans its folder; an
  event on the projects folder watches new project folders and reads them. A full scan every 60 s, never two at once,
  catches anything watching missed (network drives). A projects folder created after sesh started is looked for every
  5 s. Watching a few hundred folders costs a few hundred inotify watches on Linux and is cheap on Windows; recursive
  watching was rejected because it also watches every per-conversation subfolder (subagents, tool results).
- `conversation-lookup.ts`: answers the sesh manager's questions from the index: a conversation's folder and title, and
  whether its transcript exists. A conversation the index has not read yet (written a moment ago) is looked for in every
  project folder, asynchronously.
- `running-elsewhere.ts`: `isRunningElsewhere(claudeHome, conversationId)` reads `<claude home>/sessions/*.json` and
  answers true when a file names the conversation and its `pid` is alive (`process.kill(pid, 0)`).

`JsonLinesFollower` gains an async `readNextAsync()`, a chunk size option, a start offset and `lineEndOffset`, sharing
its line handling with the existing sync `readNew()` used by `ConversationWatcher`.

Titles have one source: the index. `ConversationWatcher` now only follows the per-sesh events file (which conversation
the sesh holds); `SeshManager` takes the title of each open sesh's conversation from the index whenever it changes.

Alternatives considered:

- A worker thread for scanning. It would keep parsing off the main thread completely, but needs a separate bundle entry
  and message protocol. Async chunked reads with a line filter keep each slice of main-thread work to a millisecond or
  two (except for the first prompt's line), which is enough; a worker can be added behind the same `ConversationIndex`
  interface if profiling shows a need.
- Using the file's modification time as last activity. Cheaper, but titles and other non-message records are appended
  after the last message, which would reorder the list for no visible reason. The spec asks for the newest message.
- Parsing every message line for the newest time. Correct, but almost every heavy line (tool output) is a message line,
  so it parses nearly the whole file. Messages are appended in order, so the tail holds the newest one.

### The list model (main, `src/main/list/`)

`SeshList` combines every sesh record, the status of the open ones and the index into `ListEntry[]`, through the pure
function `buildListEntries`, and broadcasts `list:changed` (coalesced to one event per 50 ms) when seshes or the index
change, and only when the entries differ from the last ones sent (most transcript changes are tool output that changes
nothing the list shows).

```ts
type ListEntry =
  | { kind: 'sesh'; seshId; folder; title?; firstPrompt?; lastActiveAt; state: 'running' | 'ended' | 'closed' }
  | { kind: 'conversation'; conversationId; folder; title?; firstPrompt?; lastActiveAt }
```

- Every sesh is one entry, open or closed, with or without messages (a closed sesh with no messages reopens with its
  conversation started afresh, see below). Its title is the index title of its current
  conversation, then the title saved on the record. Its last activity is the newest `lastMessageAt` over its current
  and past conversations, or its creation time when none has a message yet.
- Every indexed conversation with a prompt and a `cwd` that no sesh holds (now or before) is a `conversation` entry.
- Folders are grouped by `folderKey()` (`src/shared/folders.ts`): a trailing separator is ignored, and Windows paths
  ignore case and slash direction, so a folder from the folder picker and the same folder from the agent's `cwd` are
  one group. Collapsed groups are saved by folder key. `groupByFolder` can also be given folders with no entries (for
  pinned folders, change 3).

### Reopening and adopting (`SeshManager`)

- `start(folder)`, `reopen(seshId, force)` and `adopt(conversationId, force)` share one private `launchChecked()` that
  checks, in this order: the folder is usable (`folder-unavailable`); a conversation to resume is not running elsewhere
  unless forced (`in-use-elsewhere`); the agent can be found. It then calls `launch()`. Resuming runs
  `claude --resume <id> --settings <file>` in the sesh's folder, with the same hook file as a new sesh.
- Reopening a sesh whose conversation the agent does not keep (no message was ever sent in it, or it was removed) runs
  `claude --session-id <the same id>`, so every sesh in the list can be opened. Whether the transcript exists is checked
  asynchronously, so `reopen` and `adopt` return promises; each checks again after the wait that a second click has not
  opened the sesh meanwhile.
- Adopting takes the conversation's folder and title from the lookup and creates a sesh record, saved only once the
  launch succeeds, so a failure leaves nothing behind. An unknown conversation is `conversation-missing`. Adopting a
  conversation a sesh already holds reopens (or shows) that sesh instead. The IPC layer only validates the id.
- The per-sesh events file is emptied at every launch, so a reopened sesh does not replay the conversation switches of
  its earlier runs.
- Start, reopen and adopt (and later restore) return one union, `LaunchResult`:
  `{ outcome: 'opened', seshId } | { outcome: 'problem', problem } | { outcome: 'in-use-elsewhere' }`, replacing the
  first change's `{ ok }` result. `LaunchProblem` (was `StartSeshProblem`) gains `conversation-missing`.
- Resume keeps the conversation file as Claude Code writes it. sesh never copies, moves or edits it.

### IPC additions (`src/shared/ipc.ts`)

| Channel | Kind | Purpose |
| --- | --- | --- |
| `list:entries` | invoke | Current `ListEntry[]` |
| `list:changed` | event | New `ListEntry[]` |
| `list:layout` / `list:update-layout` | invoke | Sidebar width, hidden flag and collapsed folders |
| `seshes:reopen` | invoke | `[seshId, force]` to `LaunchResult` |
| `seshes:adopt` | invoke | `[conversationId, force]` to `LaunchResult` |
| `seshes:focus` | invoke | Brings forward the windows showing a sesh and sends them `terminal:focus` |
| `terminal:focus` | event | Give the sesh's terminal in this window the keyboard |

Focus goes through the main process, which knows which windows show a sesh's terminal (`TerminalHost.showing`), so it
keeps working when a terminal moves to its own window (`floating-terminals`). In the renderer, each `TerminalView`
registers its terminal in a small focus registry by sesh id; nothing looks terminals up in the DOM.

The list layout is a small `ListLayoutStore` (`list-layout.json`, same atomic `StoreFile`), kept apart from settings so
the Settings dialog cannot overwrite a collapse made while it was open. Every handler validates its input as before.

### Renderer

- `App.tsx` stays a layout shell: the sidebar on the left, the tab bar and sesh views on the right. `App` and `Sidebar`
  read the store through shallow selectors, and `FolderGroup` and `ListEntryRow` are memoised with comparisons of what
  they show, so a list update draws only the rows that changed and never the sesh views. Virtualising the list is left
  until a list of thousands of entries shows a need.
- The store gains `listEntries` and `listLayout`; `useMainProcessSync` subscribes to `list:changed`. Search text and
  the running filter are store state, so updates from main never reset them. They are not saved across restarts.
- `src/renderer/src/list/` holds pure, unit tested logic: `groupByFolder` (groups ordered by newest activity, entries
  newest first), `filterGroups` (search on title, first prompt and full folder path, case-insensitive; running filter
  keeps only running entries and drops empty groups), `entryLabel` and `relativeTime`.
- Components in `src/renderer/src/components/list/`: `Sidebar` (width, resize handle, hide), `ListToolbar` (search box
  and running filter toggle), `FolderGroup` (header and entries), `ListEntryRow`, `ListEmpty` (the three empty states).
- Actions in `actions.ts`: `openEntry` (always asks main, which shows an open sesh, reopens a closed one or adopts a
  conversation; asks first when the conversation is in use elsewhere), `newSeshIn(folder)`, `updateListLayout`. A
  failed IPC call becomes a notice, and a layout change main did not keep is replaced by main's layout.

UX (CLAUDE.md):

- Group header: a chevron button with the folder name (the full path in its tooltip), the entry count, a green running
  count when anything runs (shown while collapsed too), and an icon button "New sesh in this folder" with the path in its
  tooltip.
- Entry: a status icon (filled green dot running, stop icon ended, dashed circle closed sesh, terminal icon for a
  conversation started outside sesh), the title or first prompt, and the relative time. Open seshes use normal text and
  closed ones muted text. The shown sesh has a highlighted background and `aria-current`. Each entry's tooltip says what
  clicking does.
- Toolbar: a search box (placeholder "Search titles, messages and folders", tooltip with its shortcut), a "Running" toggle button
  with text and icon, and a "Hide list" icon button. When hidden, the tab bar shows a "List" button to bring it back.
- Empty states: nothing on the machine ("No seshes yet" with a Start a sesh button and its shortcut); running filter
  with nothing running ("Nothing is running" with how to turn the filter off); search with no match ("Nothing matches"
  with a Clear search button, and a Show everything button when the running filter is on too).
- Shortcuts, in the help dialog with the others: Ctrl+Shift+F focuses the search box (showing the list first if hidden),
  Ctrl+Shift+B shows or hides the list. Escape in the search box clears it, then returns focus to the shown sesh.
- The resize handle is a `role="separator"` that also moves with the arrow keys. Width is kept between 200 and 600 px.
- The help dialog gains a short paragraph on the list: what the icons mean and that clicking reopens or adopts.

### Testing

- Vitest, all with temp folders and never the real claude home: transcript summary parsing (prompt rules, titles,
  newest message, a folder that changes midway, empty files); the index (first scan, growth read from the offset, a
  line still being written, the tail read on a large file, a file that cannot be read, two scans at once, one
  conversation in two folders, removal, cache debounce and round trip); the watcher; the lookup; `SeshList` sending
  only real changes; `buildListEntries`; running-elsewhere detection (live, gone and other users' processes); the
  resume command line; `SeshManager.reopen` and `adopt` with a stand-in terminal host (folder gone, nothing to resume,
  in use elsewhere, adopting a held or unknown conversation, titles from the index); renderer grouping with folder
  keys, filtering, labels, relative time, the focus registry and `openEntry`.
- Playwright E2E with the fake agent and fixture transcripts written into the test's own claude home
  (`CLAUDE_CONFIG_DIR`). The fake agent writes `user` and `assistant` records for each line it answers, and supports
  `--resume <id>`: it prints the earlier prompts from the transcript and carries on appending to it.

The harness already points `CLAUDE_CONFIG_DIR` at a temp folder, which both sesh and the agent read, so no extra
`SESH_CLAUDE_PROJECTS` variable is added: a second variable could point sesh at a different place from where the agent
writes.

## Risks / Trade-offs

- [The first scan of a large claude home takes a few seconds] → the cache makes later starts instant; entries appear as
  files are read; terminal output keeps priority because each slice of work is small.
- [Claude Code changes its transcript records] → parsing is defensive (unknown records are skipped), the folder comes
  from `cwd`, and unit tests pin the shapes relied on.
- [`--resume` in some Claude Code version starts a new conversation id] → the `SessionStart` hook reports the new id and
  the sesh follows it, as it does for `/clear`.
- [A stale `sessions/<pid>.json` whose pid was reused by another process] → sesh asks for confirmation it did not need;
  the user can still go ahead.
- [A conversation whose newest message line is larger than 4 MB keeps the newest time read before it] → the time can be
  a little old for that conversation; nothing else is affected.
- [Reopening a sesh whose transcript was removed starts an empty conversation without saying so] → the same path makes
  a sesh closed before its first message open normally, which is far more common; the spec describes both.
- [`fs.watch` events are missed on some file systems] → the 60 s full scan.

## Migration Plan

None. The sesh store keeps version 1; the new cache and layout files start empty.
