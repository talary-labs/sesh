## Why

Closing or restarting sesh today stops every sesh's Claude Code and terminals. The next start resumes each
conversation, but a turn that was in progress is lost, and so is anything a terminal was running. The owner restarts
sesh often, for example to pick up a new build, and runs long agent jobs that should not stop because sesh did.

## What Changes

- The seshes run in a background part of sesh, the sesh host, that keeps running when the sesh window is closed or
  restarted. It runs the conversation and the terminals of every open sesh and keeps their recent output.
- When sesh starts, it reconnects to the seshes the host still runs: each shows its output so far, including what came
  while sesh was closed, and takes typing and resizing as before. Only seshes that are not running any more are
  resumed, as today.
- Closing sesh no longer asks first, as it no longer stops anything. Closing one sesh still stops its conversation and
  terminals.
- What an agent did while sesh was closed (working, finished a turn, asked a question) shows correctly once sesh is
  back, without a burst of notifications for things that happened while it was away.
- While sesh is closed, an agent that opens a page or a file gets it opened the normal way (outside sesh), and is told
  that sesh is not running. Once sesh is back, opening in the sesh works again in the same running conversation.
- If the host stops unexpectedly, its seshes show as stopped, say why, and can be resumed with one click.
- After an update, sesh keeps using a host that still runs seshes when the two understand each other, and replaces an
  idle host. When they cannot work together, sesh says so and lets the owner choose between restarting the seshes and
  quitting.
- Restoring turned off in Settings no longer applies to seshes that are still running: they were never stopped.

## Out of scope

- A tray icon, a choice when closing sesh between keeping the seshes running and stopping them, a list of running seshes
  outside sesh, memory use shown to the owner, and desktop notifications while sesh is closed. These are the next
  change, "background seshes".
- Keeping seshes running across a reboot or sign-out.
- Reaching seshes from another computer.

## Capabilities

### New Capabilities

- `seshes-keep-running`: seshes keep running when sesh closes or restarts, sesh reconnects to them on start, and what
  happens when the background part stops or does not match the sesh version.

### Modified Capabilities

- `sesh-tabs`: closing sesh no longer asks, as it stops nothing.
- `floating-terminals`: closing sesh closes the floating windows without the question.
- `sesh-restore`: a sesh still running is reconnected, not resumed, and restoring turned off does not close it.

## Impact

The owner can quit or restart sesh at any time without losing work in progress. Seshes keep using memory and running
while sesh is closed, until each is closed in sesh. Every sesh's conversation and terminals now live outside the sesh
window's process.
