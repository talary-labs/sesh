## Context

Keep-awake (`src/main/host/keep-awake.ts`, run in the sesh host) holds off sleep while a chosen sesh's shown activity is
working or background, and drops a sesh that shows no sign of life for `QUIET_LIMIT_MS`. A sesh whose agent ended its
turn to wait for a CI run is idle, so the PC sleeps. Programs in a sesh already reach the app over the `sesh-open` pipe
(`src/main/agent-open`), with `sesh-open` and `sesh-page` as commands.

## Decisions

- **The command is `sesh-wait`**, written beside `sesh-open` and `sesh-page` by `command-files.ts` as the same script
  with `--wait` first. `client.ts` parses `sesh-wait <time> ["what for"]` and `sesh-wait --done`. The time is
  `<number>[m|h]` (a bare number is minutes, decimals allowed, at least 1 minute). Only `sesh-wait` with no arguments
  at all waits for the longest allowed: a first word that is not a time is refused rather than taken as the reason, so
  a mistyped time is never silent. The reason is every word after the time, joined, on one line and at most 200
  characters. The app normalises it again (`waitReason`), as a program may skip the command, and a kept wait with a
  longer reason is not read back. The shortest wait is 1 minute, checked on both sides. A time sesh cannot read prints
  the usage and exits with 2, as other bad arguments do.
- **Protocol.** A new `OpenKind` `wait`. The target is the time in minutes as text (empty for none) or `done`; the
  reason goes in `args`. Every answer about a wait (counted, ended, or none to end) has the new outcome `waiting`, which
  names what the answer is about rather than what came of it, as `listed` does for bookmarks and the page in view;
  failures use `problem`. The client prints any non-problem answer, so the end and no-wait answers need no outcome of
  their own. No protocol version change: an app from before this change does not know the kind, so it answers "sesh
  did not understand the request." and the command fails. Outside a sesh, or with the app closed, the client prints a
  line and exits with 1, as `sesh-page` does.
- **Handler `AgentWaits`** (`src/main/agent-open/agent-waits.ts`) turns a request into a wait and the answer text:
  until when (local clock time, and the date when it is not today), whether it was cut to the limit, and whether the
  sesh keeps the PC awake (its switch or the setting); if not, how to turn it on. A wait is refused with a problem when
  the sesh's conversation is not running.
- **State.** `Sesh.wait?: { until, startedAt, reason? }` (ms since 1970), kept in `seshes.json` so it survives a
  restart of the app while the conversation runs in the host. `SeshStore` drops a malformed or expired wait on load
  instead of dropping the record. `SeshManager` owns it: `declareWait` (only while the conversation runs) and
  `endWait`, a timer per sesh that ends it at `until`, and it is dropped when the conversation ends or stops with its
  host, when the sesh closes, and when a sesh is restored without reconnecting to a running conversation (its
  conversation had ended). A reconnected sesh keeps an unexpired wait and its timer starts again. Each change emits
  `changed` like other sesh state.
- **Shown as background work.** `BackgroundWork` gains `wait?`, filled by `SeshManager.list` while the conversation
  runs. `backgroundJobs` counts it as one job, for both the activity and the count on the mark. `shownActivity` shows
  `background` for a free agent with a wait; question, working and done still win. `waitText` gives "Waiting for
  <reason> until <time>", used in the tooltip (through `backgroundText`), in the background list's wait line and in
  the menu item's tooltip. The wait line has a button (X, "End wait") whose tooltip says it ends the wait and lets the
  PC sleep if nothing else works. It calls IPC `seshes:end-wait`; as the list shows in a portal, the button keeps its
  click from reaching the row. The sesh's right-click menu in the Active list gets "End the wait" too, so the keyboard
  reaches it.
  - Alternative: a separate wait icon. Rejected: the brief asks for the background work's place and priorities, and a
    new icon adds clutter.
- **Keep-awake.** `HostSesh` gains `waitUntil`. `hostSeshesFrame` sends the activity without the wait (so the host's
  own activity tracking while the app is away is unchanged) and the wait's end separately. `wantsAwake` counts a chosen
  sesh whose `waitUntil` is later than now and at most 12 hours off, without the quiet check. The existing 30 s check
  lets go within 30 s of the end, also while the app is closed and cannot clear the wait itself. `HostSeshes.stopped`
  drops the `waitUntil` of a sesh whose conversation stops in the host, as the app would. The host frame parser takes `waitUntil` as an
  optional finite number; `HOST_PROTOCOL` stays, as an older host ignores the field.
- **Setting `longestWait`**: one of `30m`, `1h`, `2h`, `4h`, `8h`, `12h`, default `2h`, stored as that text so the
  existing `ChoiceSetting` select can show it. `ChoiceSetting` gains an optional tooltip and per-choice help becomes
  optional, so a list of times does not repeat itself. It sits after the keep-awake setting.
- **Instructions.** `AGENT_INSTRUCTIONS` gains a paragraph: before ending a turn to wait for work outside this computer,
  run `sesh-wait <time> "<what>"` with the guess doubled, and `sesh-wait --done` when it is over or the agent carries
  on.

## Risks and trade-offs

- A wait the agent forgets to end keeps a chosen PC awake until its time is up. The limit setting bounds it and the
  user can end it from the list.
- While the app is closed, the app cannot clear a wait. The host drops the wait of a sesh whose conversation stops
  there, so it no longer keeps the PC awake. The host also ignores a wait that ends further off than the longest any
  wait may last (12 hours), which only a clock set back can cause.
- The tray menu does not show waits (out of scope).
- A new user prompt does not end a wait: working shows instead, and the agent is told to end it when it carries on.
