# Design

## Context

See proposal.md for the why. Today a sesh record has `muted`, the settings have `quietNotifications`, and the notifier
skips the toast for either. The sesh host gets `quiet` and a `muted` per sesh in its `seshes` frame. Nothing keeps a
window back: an agent's page opens through the browser extension with its tab selected and its window focused, or
through the browser's command line, which activates the new window.

## Goals / Non-Goals

**Goals:**

- One concept with two scopes (all, one sesh), one code path, one question "is it on for this sesh now".
- A timed Do not disturb ends in the main process and is honoured by the host while the app is closed.
- No second store for "what arrived": the notification history is the list.

**Non-Goals:**

- Following the system's focus mode, a schedule, or detecting a screen share.
- Changing what the user does on purpose.

## Decisions

### State: a period per scope

`DoNotDisturb = { since: number; until?: number }` (milliseconds since 1970; no `until` means until turned off), in
`src/shared/do-not-disturb.ts` with the durations, `isDoNotDisturbOn` and the time-left text.

- All seshes: a new versioned store `do-not-disturb.json` holds `{ all?, lastForAll, lastForSesh }`. Not in the
  settings: the settings dialog saves a draft by comparing fields with `!==`, and a period is an object that changes
  on its own.
- One sesh: `doNotDisturb?` on the sesh record, where `muted` was, so it travels with the sesh as mute did.

Alternative considered: one store for both scopes, keyed by sesh id. Rejected: the record already travels to the UI and
the host with the sesh, and a second place would need its own clean-up when a sesh is forgotten.

### Migration

- `sesh-store` reads a record with `muted: true` as `doNotDisturb: { since: <load time> }` and never writes `muted`
  back.
- `settings-store` remembers whether the saved file had `quietNotifications: true` (the field is no longer a setting).
  The Do not disturb store, when its own file does not exist yet, starts with `all: { since: now }` in that case and
  saves at once, so the old field is read once only.

### The service

`DoNotDisturbService` (`src/main/notifications/do-not-disturb.ts`) owns turning on and off, expiry and the end list.

- `isOnFor(seshId)`: all or the sesh's own period is on now. The notifier, the agent's page and Markdown opens and the
  web windows' own reopening of a group ask it. The paths the user starts (IPC from a click, the tray, a toast click, a
  shortcut) do not ask: every caller of `SeshWindows.bringForward` today is one of those, so `bringForward` itself
  stays as it is. This was checked caller by caller.
- One timer for the nearest `until`. `start()` runs after the seshes are restored and the host's missed notifications
  are taken, and ends what already passed, so the end list sees the notifications given while sesh was closed.
- Tests shorten the 15 minute choice with `SESH_DND_SHORT_MS`, as other timers are shortened.

### The end list reuses the notification history

A background open adds a history entry of a new kind `opened` (preview: the address or path). When a period ends, the
service takes the history entries with `at >= since` of the seshes that are no longer covered (the unread ones, and
every `opened` or `held` one, as looking at a sesh does not show those), and emits `ended` with them. The UI opens a
dialog "While Do not disturb was on" with the same rows as the Notifications panel. A sesh still covered by the other
scope loses nothing: the earlier `since` is written into the period that still covers it (the sesh's own record, or
the one for all seshes), so it also outlives a restart. The service keeps what it emitted until a window takes it
(`do-not-disturb:take-ended`, asked for when the main window starts to listen), so a list due at start-up is not lost.
When no sesh window has the keyboard, one toast says it ended and how many entries there are.

Alternative considered: a separate collected list. Rejected: it would repeat the history and its read state.

### Background opens

- Extension: `open` gets `background: true`. A tab in an existing group is created not active and the window is not
  focused. A new window is created with `state: 'minimized'` (a window created only "not focused" is still shown on
  top). Extension version 0.4.0, which says message version 2 in its `hello`. sesh keeps that version with the
  connection. An extension that says less cannot open in the background: its pages are held, as below, and the user
  is told once per browser to restart the browser or reload the extension.
- No extension, Windows: the browser's command line always shows and activates the new window. Once sesh finds the
  new window it minimises it. A window that has the keyboard is minimised the plain way (`SW_MINIMIZE`), so Windows
  hands the keyboard to the window below, which is the one that had it. The page is in front for the moment it takes
  to find the window.
- No way to open in the background (the setting opens pages or files outside sesh, or the system does not let sesh
  see browser windows and the extension is not connected, as on Linux, or the connected extension is an older one, or
  a Markdown file's sesh is not open in the app): the page or file is held as an agent request, as with Ask first,
  with a history entry. A request for something that opens outside sesh is marked, and opens outside once the user
  says yes.
- Markdown: `openMarkdown` gets `show: false`, which adds the tab and leaves `shownTabId`.
- `showOpen` (a page already open) and the Markdown "already open" path skip the raise.
- The web windows' own reopening of a lost group the old way (`openOldWay`) minimises the window in the same way.

### The host

The `seshes` frame keeps `quiet` and `muted` as "on now" for an older host, and adds optional `quietUntil` and a per
sesh `mutedUntil`. The host's notifier compares them with the clock, so a timed Do not disturb stops when its time
passes while the app is closed. `HOST_PROTOCOL` stays 2: the added fields are optional both ways, and raising it would
make a busy older host ask the user to stop their seshes.

### UI

`DoNotDisturbControl`: a split button (toggle, then a chevron that opens a menu of the durations and "Turn off"), used
for all seshes in the head bar's app group and for the shown sesh in place of the bell. The floating window header has
no mute button today and gets none.
The label is "Do not disturb" with the time left when on. A hook re-renders at each minute boundary of the time left.
The Notifications panel and Settings lose the quiet mode checkbox; Settings points to the button instead.

## Risks / Trade-offs

- [An older host keeps a timed Do not disturb as "on" until the app comes back] → It is replaced as soon as it is idle;
  only the end time is lost, never a notification (they are in the history).
- [Without the extension on Windows the page shows for a moment before it is minimised] → The Help dialog says so; the
  extension gives a true background open.
- [A minimised new window may stay minimised when its sesh is already shown] → The sesh's web tab and the taskbar
  restore it.
- [An older extension would still focus] → sesh reads its message version, holds the page instead, and tells the
  user once to restart the browser or reload the extension.
- [Requests are kept for open seshes only, so a file held for a sesh that is not open goes when the open seshes next
  change] → Its history entry stays and reopens the sesh.
