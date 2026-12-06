## Why

An agent ended its turn to wait for a CI run on GitHub. To sesh the conversation looked finished and idle, so
keep-awake let the PC sleep, and the work stood still until the user came back. The agent knew it was waiting for
something outside this PC, but had no way to tell sesh.

## What Changes

- The agent can tell sesh that its sesh waits for something outside this PC, with what it waits for and for how long,
  and can tell sesh when the wait is over. Its answer says until when sesh counts the wait, and whether this sesh keeps
  the PC awake at all.
- A setting caps how long one wait may last, 2 hours unless changed. A longer wait is cut to it; a wait without a time
  gets it.
- A wait ends when its time is up, when the agent says it is over, when the user ends it, when the conversation ends
  and when the sesh closes. It survives a restart of sesh while the conversation keeps running.
- A sesh chosen to keep the PC awake keeps it awake while it waits, also with the sesh window closed.
- The wait shows with the sesh's background work: what it waits for and until when, with a way for the user to end it.
- Every conversation in a sesh is told to declare such a wait before ending its turn, with room to spare in its guess.

## Capabilities

### New Capabilities

- `agent-waits`: the agent declares and ends a wait for work outside the PC; the longest wait setting; when a wait
  ends.

### Modified Capabilities

- `keep-awake`: a wait counts as work for a chosen sesh, until it ends, however quiet the sesh is.
- `agent-activity`: the wait shows with the background work, and the user can end it there.

## Impact

The command the agent runs inside a sesh, the instructions every conversation gets, the sesh record, keep-awake in the
app and while the app is closed, the background activity in the session list and on the conversation tab, and the
Settings dialog.

## Out of scope

- sesh checking for itself whether the outside work (a CI run, a deploy) has finished.
- Waking the agent when the wait ends. The agent still carries on only when the user or a tool prompts it.
- More than one wait per sesh at a time.
- Showing the wait in the tray menu.
