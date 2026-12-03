## Why

When Claude finishes its turn but has left work running in the background (helper agents, or shell commands it started
to run on their own), the sesh shows no activity at all. The owner cannot tell that work still goes on, so they may
close a sesh too early, or wait on a sesh that is in fact still busy. Worse, a helper's own work could make the sesh
look as if Claude itself were working.

## What Changes

- A new activity, **background**: Claude is free, but work it started still runs. It shows a calm, slow, muted spinner
  that looks different from the working spinner, with the number of background jobs still running beside it.
- Its tooltip names each kind of work and how many are running, such as "Claude is free. 3 helper agents and 1
  background command are still running". Only the kinds that are running are named.
- Pointing at the spinner, or reaching its row or tab with the keyboard, shows a small list like the one Claude Code
  shows under its prompt: Claude, then one line per helper agent or other background task with its name, what it does
  and how long it has run (or "idle" for a helper waiting for work), then how many background shells still run.
  Screen readers read the same list.
- A helper waiting for work is listed as idle and not counted as running.
- It shows only when nothing more important does. The order is: question, working, done, background, nothing.
- It shows everywhere the activity shows today: every row of the sesh in the session list and its conversation tab.
- A helper's own work no longer shows Claude as working. A helper asking a question or for permission still shows the
  question, and once answered the sesh goes back to what it showed before.
- Background work starting or ending does not notify the user on its own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-activity`: adds the background activity, its count, tooltip and list, where it sits in the order of
  activities, and how helpers' own work and questions show.

## Out of scope

- Stopping background work from sesh.
- Tokens used per helper (see design.md for why).
- One line per background shell; shells are counted.
- Notifications when background work ends.
- Background work of conversations that run outside sesh.

## Impact

The agent's hooks report more events, sesh counts the shells running under a conversation while it has background
commands, and the activity icon gains a fourth look with a list beside it.
