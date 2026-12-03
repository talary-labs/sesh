## Context

Today `TerminalHost` (in the Electron main process) owns every pseudo terminal: the conversation of each sesh and its
shell terminals. Each `Terminal` is a node-pty process plus a headless xterm mirror that serializes the screen for any
window that starts showing it. When sesh quits, `SeshManager.shutdown()` kills them all, and the next start resumes each
conversation with `claude --resume`. Hook events reach sesh through a per-sesh `conversation-events.jsonl` file, which
`writeAgentFiles` empties at every launch. Agents reach sesh through `sesh-open`, which talks to a pipe the app serves,
with a random pipe name and per-sesh tokens made fresh at each start.

Orca keeps its terminals alive after its window closes with a hidden "daemon host" Electron process. This change does
the same for sesh.

## Goals / Non-Goals

**Goals:** the conversation and terminals of every open sesh run in a separate process, the sesh host, that survives the
app quitting or restarting; the app reconnects on start; agent activity and notifications stay correct across a
reconnect; a dead or mismatched host is handled; the host is small and can grow a tray icon and notifications later.

**Non-Goals:** tray icon, close dialog, running-sesh list, memory display and notifications while the app is closed
(change 2, `background-seshes`); surviving a reboot or sign-out; a packaged build (sesh runs from `out/` today).

## Decisions

### 1. The host is sesh's own executable in Node mode, with an entry of its own

The app starts `process.execPath out/main/host.js --user-data <dir>` with `ELECTRON_RUN_AS_NODE=1`, `detached: true`,
no standard input or output and `windowsHide`, in `<userData>/host` as its working folder, and unrefs it. The working
folder matters on Windows, where a process's working folder cannot be removed or renamed: a host started in the folder
sesh was started from would pin that repo or worktree while seshes run. The host writes its own log. `host.js` is a
second main-process entry in
`electron.vite.config.ts`, like `sesh-open.js`, and imports only the terminal code, node-pty, the headless xterm and the
protocol. It never imports `electron`.

On Windows the app starts the host with `CreateProcessW` (through koffi, which sesh already uses) rather than Node's
`spawn`: with handle inheritance off, `DETACHED_PROCESS`, a new process group and `CREATE_BREAKAWAY_FROM_JOB` (retried
without it when the job refuses). Node always starts children with handle inheritance on, and the Electron app holds
inheritable handles of whoever started it (Playwright's pipes, for one), so a host started by `spawn` kept them open and
the end-to-end tests never saw the app close. Leaving the job matters too: libuv puts its children in a job that ends
them with the parent. Elsewhere the host is started with `spawn(..., { detached: true })`. Plain `spawn` stays as the
Windows fallback if the native call fails.

Alternative considered: Electron app mode without windows. It is what change 2 needs for a tray icon and Windows
notifications, but it costs a browser process plus GPU and network service processes (roughly 80 to 120 MB more than
Node mode, which is about 40 MB plus the terminals). Change 1 uses none of it. Because the host core never imports
`electron`, change 2 can switch the entry to app mode (or add a small app-mode part) by changing how the host is
started; the build check in decision 6 then replaces any idle Node-mode host by itself. Change 2 should measure both
and choose then.

Packaging note: a packaged sesh cannot run a script path with its executable. When sesh is packaged, the main entry
should check for a `--sesh-host` argument and run the host instead.

Known limit: the host runs the same `electron.exe` as the app, from the checkout sesh runs from, and keeps it open while
seshes run. On Windows, `npm install` (or anything that replaces Electron) in that checkout then fails. Until change 2's
tray offers to stop the host, the way out is to close every sesh in sesh and quit sesh: the host then exits by itself
within a second.

### 2. One host per user data folder, found by a pipe named after it

The pipe is `\\.\pipe\sesh-host-<hash>` on Windows and `<userData>/host/sesh-host-<hash>.sock` elsewhere, where
`<hash>` is the first 16 hex characters of the SHA-256 of the user data folder's full path (lower-cased on Windows).
Test instances and the owner's sesh therefore never share a host. `<userData>/host` is made with mode 0700, so outside
Windows no other user can make the socket first (the shared temp folder would allow that). The `sesh-open` socket
lives there too.

Listening on the pipe is the lock. On Windows libuv creates the first pipe instance exclusively, so a second host fails
with `EADDRINUSE` and exits. Elsewhere a host that finds the socket file tries to connect to it, and removes it only
when nothing answers.

Files live in `<userData>/host/`: `host.json` (the host's pid, protocol, build and a secret token) and `host.log`.

### 3. App and host prove to each other that they know the token

A Windows named pipe made by Node grants read access to everyone, and the pipe namespace is machine-wide, so another
local user could create the pipe first, for example after a crash left a stale `host.json`. The pipe alone is
therefore trusted by neither side. The host makes a random 32-byte token at start and writes it to `host.json`. Neither
side ever sends the token itself; they prove they know it, both ways, with fresh nonces:

1. The host sends `challenge {nonce}` as the first frame on every connection.
2. The app sends `hello {protocol, nonce, proof}`, where `proof` is HMAC-SHA-256(token, "app:" + host nonce).
3. The host checks the proof in constant time. On a wrong proof or any other first frame it closes the connection;
   it has sent nothing but the challenge.
4. The host sends `welcome {..., proof}`, where `proof` is HMAC-SHA-256(token, "host:" + app nonce). The app checks it
   before it sends anything else: no `start` (with its environment, which can hold API keys) and no keystroke goes to
   something on the pipe that cannot prove it is the host.

Before the proof the host accepts lines of at most 1 KB, so a stranger cannot make it buffer much.

Who can read `host.json`: mode 0600 outside Windows. On Windows the mode means nothing; the file is private because
the user data folder is in the user's profile (`%APPDATA%\sesh`), whose ACL lets only the user (and administrators)
read it. When `SESH_USER_DATA` puts it outside the profile, sesh says so in a notice. Not done: a DACL on the pipe
itself and checking the pipe server's user with `GetNamedPipeServerProcessId`. Mutual proof makes both unnecessary for
keeping secrets, and Node offers neither.

The host runs commands only from `start` frames, which carry exactly what the app's `TerminalHost.start` carried before
(the agent or shell command line the app already chose, its folder and environment). No frame carries a shell string
to run on its own.

### 4. The protocol: JSON lines, validated on both ends

Each frame is one line of JSON. Every incoming frame is parsed by a pure function (`parseAppFrame` in the host,
`parseHostFrame` in the app) that checks every field's type and size, in the style of `src/main/validate.ts`, and
returns undefined for anything else. A line over 16 MB closes the connection. The app splits typed or pasted input
into `write` frames of at most 256 KB (never splitting a character), and the host refuses larger ones, so no write
comes near the limit even when JSON escapes every character. The line reader searches only new text for line ends, so
a long line costs linear time.

App to host: `hello {protocol, nonce, proof}`, `stop`, `list {id}`, `start {id, tabId, command, cwd, env, cols, rows,
busyUnknown, meta}`, `attach {id, tabId, viewId}`, `detach {viewId}`, `write {tabId, data}`, `resize {tabId, cols,
rows}`, `snapshot {id, tabId}`, `busy {id, tabId}`, `close {tabId}`.

Host to app: `challenge {nonce}`, `welcome {protocol, build, pid, running, proof}`, `reply {id, ok, value | error}`,
`output {viewId, data}`, `exit {tabId, exitCode, signal}`.

`challenge`, `hello`, `welcome` and `stop` must never change shape, so any app can always learn a host's version and
stop it.

`meta` is a small string map the host keeps with a terminal and gives back in `list`: the shell's id and name, so a
reconnected tab keeps its name even if the workspace file was not saved at the last moment.

### 5. Inside the host

`HostTerminals` keeps a `Terminal` (unchanged: pty, mirror, batched output, ordered attach) per tab id, and a viewer per
view id that sends `output` frames on the connection that attached it. `HostServer` owns the pipe, the hello check,
frame dispatch and replies.

Lifetime:

- A terminal that exits sends `exit` to every connection. It is kept (so its last screen can still be shown) while an
  app is connected, and disposed when no app is connected, either at once or when the last app disconnects.
- When no app is connected and no terminal runs, the host exits after a second. A host no app connects to within 30
  seconds also exits when nothing runs.
- `stop` kills every terminal's process tree (with the existing `killTrees`) and exits.
- `start` for a tab that already has a terminal ends that terminal first. The app is the authority on what a tab runs,
  so a stray earlier process is never left running beside the new one.
- Several apps may connect (the old app still closing while the new one starts); each gets its own views and every exit.

Backpressure: when more than 4 MB waits to be sent on a connection (an app that is hung, or slower than its
terminals), the host stops sending that connection's output and marks its views stale. On `drain` it attaches each
stale view again and sends a terminal reset (`ESC c`) followed by the fresh screen, then live output. The host's memory
for a slow app is therefore bounded by the 4 MB, not by how much its terminals write.

### 6. Starting, versions and replacing the host

`connectHost` (app side) tries to connect and prove the token from `host.json`. When nothing listens it starts the
host and retries every 100 ms for up to 15 seconds (a host that is still writing `host.json`, or whose old file is
stale, simply fails the proof and is retried). The challenge and welcome must come within 5 seconds, so a host that
accepts but never answers cannot hang the app's start; every request times out after 15 seconds. When the host cannot
be reached, the app shows a notice that says what to do, and tries again at the next request.

The welcome carries `protocol` (an integer, raised whenever a frame changes) and `build` (SHA-256 of `host.js` as the
host read it at start). The app compares them with its own (it hashes the `host.js` next to it). `hostDecision`, a pure
function, decides:

| protocol | build | running terminals | decision |
| --- | --- | --- | --- |
| same | same | any | use it |
| same | different | none | replace it |
| same | different | some | use it (compatible) |
| different | any | none | replace it |
| different | any | some | ask |

Replacing sends `stop`, waits for the connection to close, starts a new host and connects again; a second mismatch is an
error. Asking shows a native message box (it can come before any window). "Stop and resume the seshes" says plainly
that every running sesh is stopped now and whatever Claude Code or a terminal is doing is cut off; it stops the old
host and starts a new one, after which restoring resumes each sesh as after a reboot. "Quit sesh", the default, quits
without touching the host, so the work carries on and the older sesh can still reach it.

The protocol version starts at 1. A test-only variable, `SESH_HOST_PROTOCOL`, makes a host claim another protocol, so
the end-to-end tests can start an "old" host.

### 7. The app side keeps `TerminalHost`'s interface

`TerminalHost` keeps its methods, so `SeshManager` and IPC barely change; it now forwards to the host. Views (per window,
newest view decides the size, views dropped when a window is destroyed) stay in the app, because only the app knows
windows. `input` is still emitted in the app for agent activity.

`start` stays synchronous for `SeshManager`: the tab is known at once and the frame is queued behind the connection.
If the host cannot start the process, the reply is an error and `TerminalHost` emits `exit` with exit code -1 for that
tab, which shows as an unexpected end. Before, this path returned a "could not start" problem; it is rare (the agent and
shell paths are checked before), and keeping `start` synchronous avoids making every launch path async.

All requests wait for the connection, so the UI can ask for a terminal before the host is ready.

### 8. Start of the app: reconnect, then resume the rest

`index.ts` waits for the host, asks it for `list`, then `SeshManager.restore(saved, running, resumeStopped)`:

- A sesh marked open whose conversation tab runs in the host is reconnected: no agent files are written (so its events
  file is not emptied), its watcher follows the events file, its running terminal tabs come back by number with their
  names from `meta`, and its Markdown tabs and shown tab come from the workspace.
- The other seshes are restored as today when restoring is on, and closed when it is off.
- A terminal in the host whose sesh is not open, or whose conversation does not run, is closed in the host.

Agent activity: the watcher reads the whole events file once, synchronously, at start. Events read in that first read
update the activity and follow conversation switches (a `/clear` while away) but give no `attention`, so nothing
that happened while the app was away is notified, and the activity ends where the agent is: working, a question, or a
finished turn (`done`, as the user has not seen it). Later events notify as usual.

### 9. Quitting no longer asks and no longer stops anything

`SeshManager.shutdown()` stops its watchers and calls `TerminalHost.leave()`, which closes the connection. The host
drops that connection's views. `AppLifecycle` no longer asks before the main window closes, and the "Quit sesh?" dialog
and its IPC event are removed: they said quitting stops Claude Code, which is no longer true. Change 2 adds a close
dialog that offers to stop them.

### 10. A dropped connection, and a host that dies

A connection can close while the host runs on (the host closes it on a frame it refuses, for one). Treating that as a
dead host would mark every sesh stopped while its process runs on, and Try again would then start a second Claude Code
beside it. So when the connection closes without `leave()`, `TerminalHost` first checks whether the host's process
(the pid from its welcome) still runs. If it does, it connects again without starting a host (up to five tries, 200 ms
apart), and when the same pid answers it asks for `list`: tabs the host no longer has end (exit code -1), tabs that
ended meanwhile get their exit, and every view is attached again and shown afresh (reset, then the current screen).
Requests made meanwhile wait for the new connection.

Only when the process is gone, or does not answer, does `TerminalHost` emit `exit` with `hostLost` for every tab it
knows and forget them; the next connection starts a new host. `SeshManager` turns a lost conversation into the existing "could
not be restored" state with the message "The sesh host stopped unexpectedly, so this conversation stopped. Try again to
resume it.", keeping what it needs (terminals, Markdown tabs, shown tab) to bring the sesh back, and emits the `ended`
attention. "Try again" resumes it, terminals included. Shell tabs of the lost host close, as an ended shell's tab does.

### 11. `sesh-open` while the app is closed

The `sesh-open` channel stays in the app. Its pipe is now named after the user data folder (`sesh-open-<hash>`) instead
of being random, and a sesh's token is an HMAC-SHA-256 of its id with a secret kept in `<userData>/open-secret` (0600).
Both are stable across restarts, so the `SESH_OPEN_PIPE` and `SESH_OPEN_TOKEN` a running agent was started with work
again once the app is back. A reconnected sesh is admitted with `admit(seshId)`.

While the app is closed, the pipe does not answer, and `sesh-open` does what it does outside a sesh, now saying
"sesh is not running": pages open in the normal browser, Markdown in the default program, bookmarks report the problem.

Alternative considered: the host serves the channel and holds requests until the app is back. Rejected for now: an
agent would wait an unknown time on a page it asked for, and the host would need the app's settings. Change 2 can move
the channel into the host if it wants pages to queue.

## Risks / Trade-offs

- Seshes now keep running, and using memory, after the owner closes sesh, with nothing on screen to show it until change
  2's tray icon. Mitigation: the next start shows them all; closing a sesh still stops it.
- Two apps on one user data folder would share one host and both take up the same seshes, and one could close the
  other's tabs. sesh now takes Electron's single-instance lock (per user data folder): a second start quits and brings
  the running sesh's window forward. Dev builds keep the owner's user data folder; the owner's daily sesh is a dev build.
- The `sesh-open` secret is written to a temporary file and then hard-linked into place, which fails if the file exists;
  so two starts at once both end up with the same secret. A file that holds no secret is replaced.
- A start failure in the host shows as an unexpected end (exit code -1) rather than a named problem (decision 7).
- Every end-to-end test now starts a second process. The harness kills the host of each test's user data folder at
  teardown.
