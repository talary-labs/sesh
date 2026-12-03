## Context

`agent-activity` already follows what each sesh's agent does. Its per-sesh hook file appends Claude Code hook events
to `conversation-events.jsonl`; `ConversationWatcher` reads them, and `SeshManager` turns them into the sesh's
activity (`idle`, `working`, `question`, `done`) with `activityAfter`. `SeshWindows.isLookingAt` says whether the user
looks at a sesh, and `SeshWindows.bringForward` is the one path that switches to a sesh and raises its windows.

This change adds desktop notifications and a history on top of that state. It reads no new hook events and adds no
second event stream.

## Goals / Non-Goals

**Goals:** one desktop notification per "needs you" moment, with a useful plain-text preview; one click to the sesh; a
persistent history panel with unread count, done and clear; per-sesh mute; quiet mode.

**Non-Goals:** phone notifications; actions inside the toast (answer, allow); notifications from the Action Center
after sesh has quit (that needs a COM activator registered with Windows); sound choices.

## Decisions

### 1. The moments come from activity transitions in `SeshManager`

`SeshManager` emits a new `attention` event `(seshId, attention)` when:

- the activity changes to `done` (a `Stop`, kind `done`, or a `StopFailure`, kind `failed`);
- the activity changes to `question` from anything else (kind `permission` for `PermissionRequest` and a
  `permission_prompt` notification, kind `question` for the rest: `AskUserQuestion`, `ExitPlanMode`, elicitation
  dialogs, `agent_needs_input`);
- the conversation's terminal exits unexpectedly (non-zero code or a signal), kind `ended`, unless sesh is shutting
  down. A sesh the user closes is removed before its terminal exits, so it gives none.

Because only transitions count, a permission reported twice (`PermissionRequest`, then the `permission_prompt`
notification) gives one notification. `Stop` while the user looks at the sesh already turns into `idle`, not `done`, so
it gives none, which matches the "not the sesh you look at" rule for free. Questions do not have that rule in
`activityAfter` (looking does not answer), so the notifier checks `isLookingAt` itself.

Alternative considered: a separate reader of `conversation-events.jsonl` for notifications. Rejected: it would repeat
the interrupt and stale-event rules that `SeshManager` already applies.

### 2. The preview text

`Notifier` builds the preview by kind. Claude Code's docs recommend `last_assistant_message` over the transcript,
whose format is undocumented and which is written asynchronously, so the transcript is the fallback:

- Finished turn: `Stop` input's `last_assistant_message` (the `Stop` input is copied whole into the events file);
  else the transcript; else nothing.
- Failed turn: `StopFailure` input's `last_assistant_message`, which holds the API error's text, else its `error`.
  Never the transcript, whose last message is older than the failure.
- Question: the transcript (the `question` fields of an `AskUserQuestion` tool use, or the plan of `ExitPlanMode`),
  else the `message` of the `Notification` input that caused it.
- Permission: the transcript (the tool's name and its command, file, address or description), else the
  `Notification` message, else the tool's name. The `PermissionRequest` hook now records the tool's name, read from
  the head of its input the same way as `PreToolUse`; its input stays dropped, as it can be large.
- Unexpected end: the exit code.

The transcript is read after a short pause (300 ms), from its tail (`<claude home>/projects/*/<conversation id>.jsonl`,
found by `searchTranscript` for a plain conversation id, read with `readTailLines`). For a question or a permission
the message must be the transcript's latest: a `user` record after it (a tool result or an answer) means the waiting
message is not written yet, and for a permission the tool must be the one the hook named. So an earlier, already
allowed tool is never shown.

The transcript path in hook inputs is not used: the conversation id comes from sesh's own record, so sesh only reads
files under the Claude home it already indexes.

The text is cleaned in one place (`previewText`): control characters, zero-width marks and direction overrides
dropped, runs of white space made one space, cut to 300 characters at a word boundary when one is near, with `…` at
the end. The sesh's title and folder go through it too, cut to 100. The hook commands stay small and never hold
Claude up.

After the pause `Notifier` checks again that the sesh is open, the user is not looking at it and sesh is not
quitting (`Notifier.stop`, called on quit before the history is flushed).

### 3. Plain text only

Toasts get the text through Electron's `Notification` (title and body are text nodes in the toast XML, not markup).
The panel renders the preview as a React text child, never as HTML or Markdown, so links are not links. The history
file stores the cleaned text only.

### 4. Desktop notifications through Electron's `Notification`

`ElectronToasts` shows `new Notification({ title, body, icon: resources/icon.png, silent: false })`, keeps a reference
until it is clicked or fails, at most the last 50 (otherwise garbage collection drops the click handler, and a toast
clicked later in the Action Center would do nothing), and calls back on click.

- Title: the sesh's title, or its folder's name while it has none.
- Body: what happened and the folder on the first line ("Finished its turn in C:\dev\app"), the preview below.
- Click: `windows.bringForward(seshId, { takeKeyboard: true })`, which also counts as looking at the sesh. A sesh
  closed since is opened again first, as from the session list; when it cannot be, the main window comes forward. The
  entry is marked read.

**Windows application identity.** Toasts need an AppUserModelID that matches a Start menu shortcut. sesh calls
`app.setAppUserModelId('sesh.app')` on Windows before anything else. The owner's shortcut
`%APPDATA%\Microsoft\Windows\Start Menu\Programs\sesh.lnk` must carry the property
`System.AppUserModel.ID = sesh.app`. At start sesh checks that shortcut with `shell.readShortcutLink`: when it exists,
its target is the Electron running sesh, and its id differs, sesh sets the id with
`shell.writeShortcutLink(path, 'update', { ...link, appUserModelId: 'sesh.app' })`. It touches no other shortcut and never
creates one, and it does nothing under the end-to-end tests. Windows reads the id when the shortcut is used to start an
app, so the first start after the update may still show toasts under the old name; the next one is right.

Alternative considered: a packaged installer that creates the shortcut. Not yet: sesh runs from its source folder.

### 5. The history

`NotificationHistory` keeps `SeshNotification[]` in `notifications.json` (`VersionedStore`, version 1), newest first,
at most 200 (the oldest go). Each entry: `id`, `seshId`, `title`, `folder`, `colour`, `kind`, `preview`, `at` (ISO
time), `read`, `done`. Title and folder are copied in, so an entry still reads well after its sesh is gone.

- An entry is added for every moment except those of the sesh the user looks at. Mute and quiet mode only stop the
  toast.
- `read` turns true when the toast or the entry is clicked, the entry is marked done, or the user looks at its sesh
  (the same calls that mark a `done` activity seen: `onShown` and `browser-window-focus`).
- `done` from the entry's Done button or Mark all done; Clear done removes the done ones.
- Saves are debounced (500 ms) like other stores and flushed on quit.

### 6. Mute and quiet mode

- Mute is a field of the sesh record (`muted?: boolean`), so it outlives closing and restarts. `seshes:set-muted`
  changes it; the header shows a bell switch beside the shown sesh's name.
- Quiet mode is a setting, `quietNotifications` (off by default), in the settings dialog and as a checkbox in the
  panel.

### 7. UI

- Top bar: a Notifications button (bell icon, text, unread count as a badge, tooltip with `Ctrl+Shift+N`).
- Panel: a wide dialog listing entries newest first. Each entry is a button with the sesh's colour stripe, a kind icon
  (tick, question mark, shield, alert), the sesh's title and folder, the relative time and the preview clamped to four
  lines, plus a Done button. Unread entries are bold. The footer has Quiet mode, Mark all done, Clear done and Close.
  The empty state explains what will appear.
- Clicking an entry: the panel closes; an open sesh is shown with `showSesh(..., { focus: true })`; a closed one is
  opened as from the session list (`openEntry`), so in-use and missing-folder problems get their usual dialogs.

### 8. Test seam

With `SESH_FAKE_NOTIFICATIONS=1` (set by the end-to-end harness) toasts are recorded in memory instead of shown, and two
IPC channels, offered only then, return what was shown and click one. Real toasts cannot be seen from Playwright.

## Risks / Trade-offs

- [The transcript may not have the waiting message yet after 300 ms] The preview falls back to the notification's
  message or the tool's name; the notification still says what happened. A finished turn uses the `Stop` input's
  last message, so it rarely needs the transcript.
- [The shortcut id is only read by Windows at launch] Documented; the hand check starts sesh twice.
- [A toast clicked in the Action Center after sesh quit does nothing] Accepted for now (Non-Goals).
- [History file growth] Capped at 200 entries of at most 300 characters of preview.
