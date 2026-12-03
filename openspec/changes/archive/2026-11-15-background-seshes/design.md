## Context

`sesh-host` moved every sesh's terminals into the sesh host, a detached sesh executable in Node mode
(`ELECTRON_RUN_AS_NODE`) that outlives the app. The app talks to it over a pipe with mutual proof of a token
(`src/main/host/protocol.ts`), reconnects on start, and replays each sesh's `conversation-events.jsonl` silently.
Nothing shows the seshes while the app is closed, and nothing notifies.

## Goals / Non-Goals

**Goals:** a close question with a remembered choice; a tray icon with the running seshes, their activity and memory,
Open and Stop; Stop all and Quit; notifications while the app is closed, joining the app's history without duplicates;
an update path for a busy host of an older build; a plainer Linux variant.

**Non-Goals:** memory of web windows and of sesh itself; notification actions; starting with the computer.

## Decisions

### 1. The tray and notifications live in the host, which now runs in Electron app mode

Tray icons and Windows notifications are Electron main-process APIs, so whatever shows them must be an Electron app.
Measured in Windows Sandbox (Electron 42, idle, five seconds after start; working set and private bytes of the whole
process tree):

| Mode | Processes | Working set | Private |
| --- | --- | --- | --- |
| Node mode (today's host, no terminals) | 1 | 40 MB | 25 MB |
| App mode, defaults | 3 | 186 MB | 97 MB |
| App mode, hardware acceleration and GPU off | 3 | 146 MB | 55 MB |
| The same with a tray icon | 3 | 147 MB | 55 MB |

The host now starts in app mode with hardware acceleration off and `--disable-gpu` (about 107 MB more working set,
30 MB more private memory than Node mode). The tray itself costs nothing measurable.

Alternative considered: keep the host in Node mode and add a second, app-mode tray process. It would let tray changes
update without stopping seshes, and a Chromium crash could not take the terminals with it. Rejected: the tray must show
whenever seshes run, so the memory is the same; and it adds a second process to start, lock, version and stop, which
needs the same sesh data the host already gets. The approved "Restart sesh host" item covers updates.

App mode details: the host sets its own Chromium data folder (`<userData>/host/chromium`, never the app's), the
application id `sesh.app` (so its toasts show as sesh), never takes the single-instance lock, never opens a window, and
exits with `app.exit`. The host core (`HostTerminals`, `HostServer`) still imports no Electron; the Electron parts are
in `src/main/host/tray/` and the entry, which loads them only in app mode. Started with `ELECTRON_RUN_AS_NODE`, as the
end-to-end mismatch test starts its "old host", the same entry still runs as a Node-mode host without a tray.

How the host starts: the app runs sesh's executable with `--sesh-host --user-data <folder>` (in development, with the
app's `index.js` before them, as Electron needs a script there). The app's entry checks for `--sesh-host` first, before
the single-instance lock and any app set-up, and hands over to `host.js`. So development and a packaged build start the
host the same way; a packaged Electron runs only its own entry and would otherwise have just raised the app. `host.js`
stays its own file, so its hash still says which host build runs.

### 2. The app tells the host about its seshes; the host follows them only while the app is away

New frames, protocol 2 (the version check replaces an idle protocol-1 host by itself and asks about a busy one):

- App to host `seshes {seshes, quiet, claudeHome, launch, updateWaiting}`: for each open sesh its id, title, folder,
  colour, conversation id, events file, how far the app has read it, muted flag and shown activity (working,
  question, done, background or none);
  how to start the app again (`launch {file, args, cwd, env}`); and whether a newer host build waits. Sent on connect and
  whenever any of it changes.
- Host to app `usage {bytes: {tabId: number}}` every 5 seconds while the app is connected.
- Host to app `command {name: 'show' | 'restart-host' | 'quit', seshId?}`, from the tray.
- App to host `missed {id}`, answered with the notifications the host gave while the app was away, which it then forgets.
- Exit frames carry `stopped: true` for a terminal stopped from the tray.

While an app is connected, the app's own activity is the truth: the tray shows what the app sent. When the last app
disconnects, the host starts a `ConversationWatcher` per sesh where the app's reading stopped, beginning from the
activity the app last sent, and applies the same `activityAfter` and `attentionKind` the app uses. When the app
quits, it reads each events file to its end and sends one last `seshes` frame with those offsets before it lets go of
the host, so a line half written, or written while the app was closing, is neither skipped nor read twice. (After an
app crash the last offsets sent are older, and the host may notify an event the app already did; the end of the file
is used only for a sesh the app gave no offset for.) When an app connects again, the host stops its watchers; the app
replays the file silently as before, so nothing is notified twice.

### 3. Notifications from the host

The host reuses `Notifier` (`src/main/notifications/notifier.ts`) with the same rules (muted, quiet), the same preview
from the transcript and the same `ElectronToasts`. Its history is a list kept in memory that the app takes with
`missed` on connect and adds to its `NotificationHistory` unread. `isLookingAt` is always false while the app is away.
A click shows sesh on that sesh: with an app connected, the host sends `command show`; otherwise it starts the app with
`launch` plus `--show-sesh=<id>`, and the app opens that sesh once restored. The app also handles it from a second
start (`second-instance`). The id is one argument with its switch, as Chromium may reorder switches and loose arguments
on the way to `second-instance`, and is taken only when it is a well-formed id, never anything that reads as a switch.
An id the app does not know (a sesh removed since) raises the main window instead. `ELECTRON_RUN_AS_NODE` and `ELECTRON_RENDERER_URL` are dropped from the launch
environment.

### 4. The tray

`trayModel(state)` is a pure function from the host's state (running seshes with activity, title, folder and memory,
whether an update waits, the platform) to a menu description and the icon's look; `ElectronTray` renders it with
`Tray` and `Menu.buildFromTemplate`. Its menu:

1. "Open sesh" (first only on Linux, where any click opens the menu)
2. Header, disabled: "sesh: 2 seshes running · 1.4 GB"
3. One item per running sesh: activity mark, title, folder, memory ("api · working · 640 MB"), with a submenu Open /
   Stop this sesh. Over 2 GB, the memory reads "2.5 GB (large)".
4. "Restart sesh host" when an update waits
5. "Open sesh" (Windows), "Stop all seshes", "Quit sesh (stop all seshes)"

Activity marks are text on every platform (Linux cannot show menu icons reliably, and one look is simpler): working
"●", question "?", done "✓", background "◌". The mapping lives in one place (`src/shared/activity-marks.ts`), keyed by
`ShownActivity`, so `background-work-icon`'s "background" slots in.

The icon is `resources/icon.png` scaled to 16 px; with something to see (a question, or a turn done and unseen) a small
orange dot is drawn into its corner from the bitmap. Left click opens sesh (Windows). The tray shows while the host
has a running terminal or a connected app, and is destroyed otherwise.

"Quit sesh" asks with a native message box when any sesh's activity is "working". "Stop this sesh", "Stop all" and
"Quit" end the terminals with `kill` (not `dispose`), so their exits reach the app, marked `stopped`. The app shows such
a sesh like one whose host stopped, with the message "Stopped from the sesh icon. Try again to resume it." With no app
connected, nothing is written: the workspace still says the sesh was running, so the next start resumes it. "Quit"
also sends `command quit` to a connected app, which then quits without the close question.

A terminal being stopped is listed as ended at once: on Windows its pseudo console can take a moment to report the end,
and an app started meanwhile must resume its sesh rather than take up the one going (a new start for the tab ends
what is left of the old one).

The controller shows the tray again only when its look changed, and `ElectronTray` holds back a new menu while one is
open (Electron's `menu-will-show` and `menu-will-close`), as on some Linux desktops replacing the menu closes it.

For the end-to-end tests, `SESH_FAKE_TRAY=1` makes the host write the model to `<userData>/host/fake-tray.json` instead,
and accept a test-only `tray {item, seshId}` frame that runs a menu item. `SESH_FAKE_NOTIFICATIONS=1` already works for
the app; the host writes its toasts to `<userData>/host/fake-toasts.jsonl`.

### 5. Memory per sesh

The host owns the pids. Every 5 seconds, only while the tray shows or an app is connected, it takes one process
snapshot and sums the private bytes of each terminal's process tree.

- Windows: `CreateToolhelp32Snapshot` (already used by `child-processes.ts`) for the tree, then `OpenProcess` with
  `PROCESS_QUERY_LIMITED_INFORMATION` and `K32GetProcessMemoryInfo` (`PrivateUsage`) per process in the trees. Private
  bytes, not the working set, so shared system DLLs are not counted once per process.
- Linux: `ps` for parents and `/proc/<pid>/statm` resident pages minus shared pages, times the page size read once with
  `getconf PAGESIZE` (16 or 64 KB on some ARM kernels).
- `processTreeBytes(roots, processes, memoryOf)` is pure and tested.

A sesh's memory is the sum over its tabs (`seshIdOfTab`). The app shows it in the Active row's tooltip ("Memory: 640
MB"), and above 2 GB also as a small orange label in the row, so it stands out.

### 6. The close question

`AppLifecycle.guard` asks the renderer (`app:close-requested` with the running count) when seshes run and the setting
`whenClosingWithSeshes` is `ask` (the default). The dialog: "2 seshes are still running" / "They can keep working while
sesh is closed. The sesh icon by the clock shows them." with [Keep them running] [Stop them] [Cancel] and "Remember my
choice". On Linux the text adds "If your desktop shows no icons there, open sesh again to stop them." The answer comes
back through `app:close-answered`; "Remember" saves the setting. `keep` quits; `stop` stops the host (every terminal,
then the host exits) and quits; the next start resumes the seshes, as after a reboot. The setting is in Settings with
its three choices explained.

### 7. "Restart sesh host"

When `connectHost` keeps a busy host of another build, the app sets `updateWaiting` in its `seshes` frame and shows a
notice with a "Restart sesh host" button. Both it and the tray item stop the host and resume every sesh (the existing
host-lost path, followed by `retry` for each). From the tray with no app connected, the host starts the app with
`--restart-host`.

## Risks / Trade-offs

- The host takes about 107 MB more working set than in Node mode, for as long as seshes run.
- Tray changes reach a busy host only through "Restart sesh host".
- On GNOME without an extension, no icon shows; the close question says how to stop seshes, and the Active panel lists
  them when sesh opens.
- Notifications are given by the host only while no app is connected; a hung app that is still connected suppresses
  them.
