# Design

## Context

The first two changes (`start-a-sesh` and `sesh-list`, archived) built what this change extends:

- The main process owns all state. The renderer mirrors it through typed IPC channels declared in `src/shared/ipc.ts`,
  exposed by the preload script as `window.sesh`, and every handler validates its input (`src/main/validate.ts`).
- Small stores keep JSON in the user data folder through `StoreFile` (atomic write, a corrupt file set aside, a file
  from a newer sesh never overwritten). `SettingsStore` holds font, size and agent path; `ListLayoutStore` holds the
  list's width, hidden flag and collapsed groups in its own file.
- `SeshManager.start(folder)` checks that the folder is usable and returns a `LaunchResult`. A folder that cannot be
  opened is the `folder-unavailable` problem. The renderer's `launch()` action shows the sesh or a problem dialog.
- `folderKey()` (`src/shared/folders.ts`) makes one key for the same folder written two ways (trailing separator, and
  on Windows case and slash direction). `folderName()` gives the last part of a path.
- The sidebar (`Sidebar.tsx`) shows the toolbar (search, running filter, hide) and the folder groups. `FolderGroup`
  rows are memoised with a comparison of what they show.

See proposal.md for why pins are wanted and the `pinned-folders` spec for what they must do.

## Goals / Non-Goals

**Goals:**

- Pins live in the main process like every other piece of state, are saved on every change, and reach every window
  through one event.
- A pin whose folder is gone is marked as missing within seconds, and unmarked within seconds of the folder coming back,
  without the user doing anything and without ever blocking the main process on a slow or disconnected drive.
- Every pin action can be done with the mouse and with the keyboard alone.

**Non-Goals:**

- Names, icons or git details on pins, pins that reopen an existing sesh, pins shared across machines (proposal, out of
  scope).
- Watching folders with file system events. A handful of pins is checked by polling (see below).

## Decisions

### Where pins are kept: their own file

Pins are saved in `pinned-folders.json` in the user data folder as `{ version: 1, folders: string[] }`, in the user's
order. The user data folder is per machine, which is what the
proposal asks for.

Alternative considered: a `pinnedFolders` field in `settings.json` (the first change's design suggested it). Rejected
for the same reason the list layout has its own file: the Settings dialog saves the whole settings object, so a pin
added or moved while the dialog is open would be lost when the user clicks Save. Pins are also not edited in that
dialog, and keeping them apart means a corrupt pins file never costs the user their font or agent path (and the other
way round).

Each folder is kept exactly as the user picked it (the path shown on hover). Comparison always goes through
`folderKey()`, so `C:\Repos\api` and `c:/repos/api/` are one pin. Reading a saved file is lenient: entries that are not
strings, empty, or repeat a folder already read are dropped; anything else wrong with the file is the usual
"could not be read" notice.

### A small versioned store

`PinStore` and `ListLayoutStore` both keep one value in a versioned JSON file. Their shared part is
`src/main/persistence/versioned-store.ts`: `VersionedStore<T>` takes the file, a label for messages, the version, the
field that holds the value, a parse function and the initial value. It loads through `StoreFile` (so a corrupt file is
set aside and a newer one never overwritten), and `set(next)` writes only when the value changed and says whether it did.
The later stores of P1 (restoring what was open, a notification history) can use it too.

### Main process: `src/main/pins/`

- `pin-list.ts` (pure, unit tested): `addPin(folders, folder)` appends at the end unless the key is there;
  `removePin(folders, folder)`; `movePin(folders, folder, toIndex)` with the index clamped to the list. All three compare
  by `folderKey()` and return a new array, so the store tells a change by comparing lists.
- `pin-store.ts`: `PinStore` is a `VersionedStore<string[]>` applying the pure operations; each returns whether anything
  changed. Saved after every change (pins change a few times a day, not many times a second, so no debounce).
- `pinned-folders.ts`: `PinnedFolders` (an `EventEmitter` with `changed: [Pin[]]`) combines the store with a missing
  check. `list()` returns `Pin[]` (below); `add`, `remove` and `move` change the store and emit `changed`; `add` checks
  the new folder at once, through the same per-folder check as the timer. `markMissing(folder)` marks a pin missing at
  once (below).

```ts
/** src/shared/pins.ts */
interface Pin {
  /** The folder as the user picked it. */
  folder: string
  /** The folder could not be found at the last check. */
  missing: boolean
}
type AddPinResult = { outcome: 'pinned' } | { outcome: 'already-pinned' }
```

### Missing folders: polled with async `stat`

Every 5 seconds `PinnedFolders` checks each pin with `fs.promises.stat` and marks it missing when the call fails or the
path is not a folder. Each folder is checked on its own:

- A map of checks still running, by folder key, allows one check per folder at a time. A folder whose last check has not
  answered is skipped, so a drive that hangs never piles up `stat` calls. That matters beyond pins: async file calls
  share the few threads of Node's pool with the conversation index and the projects watcher, and a pile of hung calls
  would stop the session list from updating.
- Each answer is applied as it comes. A deleted local folder is marked at the next tick even while a network share is
  still hanging.
- A check that has not answered after 10 seconds marks its folder missing until it answers.
- `changed` is emitted only when a mark actually changed. Pins are never removed by the check.

The check function, the interval and the slow limit are injected, so unit tests drive them with a stand-in and a fake
clock. `SESH_PIN_CHECK_MS` sets the interval for the end-to-end tests (200 ms), the way `SESH_USER_DATA` sets the user
data folder.

Alternatives considered:

- `fs.watch` on each pinned folder's parent. It misses drives being connected and disconnected, behaves differently on
  network shares, and a deleted parent ends the watch. Polling a handful of `stat` calls is simpler and cheap.
- Checking only when the user clicks. The spec asks for a missing pin to be marked before it is clicked.

Clicking a pin always asks the main process to start a sesh, even when the pin is marked missing: `SeshManager.start`
already checks the folder, so a folder that came back since the last check simply works ("the pin works again without
any step"), and one that is still gone returns `folder-unavailable`. The `seshes:start` handler then marks that folder
missing at once if it is pinned (`markMissing`), so its pin shows the mark without waiting for the next check. For a
pin, that problem opens the missing pin dialog (below) instead of the general problem dialog.

### IPC additions (`src/shared/ipc.ts`)

| Channel | Kind | Purpose |
| --- | --- | --- |
| `pins:list` | invoke | Current `Pin[]` |
| `pins:pick-folder` | invoke | The folder picker titled "Pin a folder", resolves to the folder or null |
| `pins:add` | invoke | `[folder]` to `AddPinResult` |
| `pins:remove` | invoke | `[folder]`, matched by folder key |
| `pins:move` | invoke | `[folder, toIndex]` |
| `pins:changed` | event | New `Pin[]` |

`pins:move` validates `toIndex` as a whole number from 0; folders are validated as paths like `seshes:start`. The two
folder pickers share one helper in `ipc.ts` and differ only in their title and button label.

Starting a sesh from a pin reuses `seshes:start`. No new launch path is added.

### Renderer

- Store: `pins: Pin[]`, kept in step by `useMainProcessSync` like the list entries, and `listHighlight`: something in
  the list to point out (for now a pin, by folder key) with a short message. `highlightInList` sets it and clears it
  after 4 seconds; the timer lives in the store. This is deliberately general and small: the notifications feature
  planned after P1 (a notification history) is expected to absorb it.
- `actions.ts` gains two shared helpers: `ask(request)` turns a failure of the main process into a notice (used by
  `launch()` and every pin action), and `pickFolderOnce(show)` keeps to one folder picker at a time across "New sesh"
  and both pin pickers.
- Pin actions (`pin-actions.ts`):
  - `startFromPin(folder)`: `launch()` with `seshes:start`; a `folder-unavailable` problem opens the `missing-pin`
    dialog. `launch()` gains an optional way to choose the dialog for a problem, so this needs no second launch path.
  - `pinFolder(folder)`: `pins:add`; on `already-pinned` highlights the existing pin ("already pinned").
  - `pickAndPin()`: `pins:pick-folder`, then `pinFolder`. Cancelling does nothing.
  - `pickPinAndStart()`: the usual "Start a sesh in this folder" picker, then `pinFolder` and `newSeshIn`. A folder that
    is already pinned still starts its sesh, and the existing pin is pointed out.
  - `unpinFolder(folder)`, `movePin(folder, toIndex)`. Failures of the main process become notices through `ask`.
- `src/renderer/src/list/pins.ts` (pure, unit tested): `pinnedKeys(pins)` for the folder groups, and `pinKeyAction(key)`
  mapping Alt+Up, Alt+Down and Delete on a focused pin to move up, move down and unpin.
- Components in `src/renderer/src/components/list/`:
  - `PinnedFolders` at the top of the sidebar, above the search box, so it is clearly not narrowed by search or the
    running filter. A header "Pinned" with a "Pin" button (pin icon and text) that opens a small menu with "Pin a
    folder" and "Pin a folder and start a sesh". Then the pins, or the empty hint. The list of pins scrolls on its own
    once it is taller than about a third of the sidebar, so the seshes stay visible.
  - `PinRow`: a button with a folder icon and the folder's name, the full path and what clicking does in its tooltip. On
    hover or keyboard focus it shows three small icon buttons: Move up, Move down and Unpin, each with a tooltip naming
    its key. A missing pin shows a warning icon and muted, struck-through name, and its tooltip says the folder cannot be
    found. Pins can also be dragged to a new place (HTML drag and drop on the rows). A dragged pin carries its folder,
    and its place is looked up by folder key at the drop, so a list that changed during the drag (another window) still
    moves the right pin.
  - `FolderGroup` gains a pin toggle beside "New sesh in this folder". When the folder is pinned the toggle is always
    shown (a filled pin, tooltip "Pinned. Click to unpin"), so the group shows its state; otherwise it appears on hover
    and keyboard focus like the new sesh button. The memo comparison gains `pinned` and the handler.
- `MissingPinDialog`: "The folder cannot be found", the full path, that no sesh was started, and two buttons: Keep pin
  (focused, so Enter keeps it: the folder may come back) and Unpin.
- Help dialog: one short paragraph on pins (click starts a new sesh, how to pin from the header or a folder group, what
  the warning icon means) and an "On a focused pin" key table (`PIN_KEYS` in `shortcuts.ts`, like the terminal keys).

The pin menu is a small in-app menu (`role="menu"`, Escape and a click outside close it, arrow keys move between its
two items, and closing it gives the keyboard back to the Pin button) rather than a native popup menu, so it looks like the rest of the sidebar and the end-to-end tests can drive
it.

Alternatives considered for pinning "in the same step" as choosing a folder to start a sesh:

- A checkbox in the folder picker. The native pickers on Windows and Linux do not take extra controls.
- Asking "Pin this folder?" after every new sesh. It adds a step to the common case.
- Two separate buttons in the header. Two similar pin buttons are clutter in a narrow sidebar.

Alternative considered for showing pinned folders: giving each pinned folder an empty group in the list below. Rejected:
it repeats the pins a second time and adds groups with nothing in them. The pin toggle on groups that do exist covers
"the group shows whether its folder is pinned". The unused `extraFolders` parameter of `groupByFolder`, added for this
by `sesh-list`, is removed.

### Testing

- Vitest: `pin-list` (add at the end, already pinned by folder key on Windows and Linux paths, remove, move to the top,
  to the end and out of range); `PinStore` (round trip, order kept, a lenient read of a bad entry, the newer-version
  rule through `StoreFile`); `VersionedStore` (round trip, no write without a change, an unusable value);
  `PinnedFolders` (missing marked and cleared, `changed` only on a real change, one check per folder at a time, a hung
  folder not delaying others and marked missing after the slow limit, `markMissing`) with a stand-in check and fake
  timers; IPC validation of the move
  index; renderer `pinnedKeys`, `pinKeyAction`, and the pin actions (start from a pin opening the missing pin dialog,
  already pinned pointed out, cancel adds nothing, one picker at a time).
- Playwright E2E (`e2e/pinned-folders.spec.ts`) with the fake agent: the empty hint; pin from a folder group; pin with
  the Pin menu (and cancel); pin and start; already pinned; click a pin starts a new sesh each time; pins stay while
  searching and filtering; reorder with the buttons, the keyboard and dragging; unpin keeps the seshes; a missing pin
  (folder deleted, then created again) and unpinning it from the dialog; pins and order kept after a restart.

## Risks / Trade-offs

- [A pin on a disconnected network drive makes `stat` hang for a long time on Windows] → one check per folder at a
  time, so it holds at most one thread of Node's pool and never delays other pins; after 10 seconds it shows as missing;
  starting a sesh from it fails the usual way.
- [A `stat` that never answers leaves that folder unchecked] → it stays marked missing, which is what the user sees for
  a drive that is gone; on Windows such calls do end with an error after the network timeout, and checking resumes.
- [Up to 5 seconds between a folder disappearing and its pin being marked] → clicking it before then still fails safely,
  marks the pin missing at once and opens the missing pin dialog.
- [Two windows (after `floating-terminals`) change pins at once] → the main process applies each change in turn and
  broadcasts the result, so every window ends up with the same list.
- [A folder pinned under one spelling and opened under another] → every comparison uses `folderKey()`.

## Migration Plan

None. The pins file starts empty. `list-layout.json` keeps its format; only the code that reads and writes it moved to
`VersionedStore`.
