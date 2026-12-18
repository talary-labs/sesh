# Proposal

## Why

The background icon of a sesh says that the agent still has work running. Two things made it say so when nothing ran.
A helper that waits for work was counted as working when the agent had named it. A watch, such as the one on an
artifact page, was counted for as long as the conversation lived: one showed for 68 hours. With "keep the PC awake
while a sesh works" chosen, such a count can keep the PC awake for days.

## What Changes

- A helper that waits for work shows as "idle" and is not counted, also when the agent gave it a name.
- A watch, a task that only waits for news, is listed as "watching" and is not counted as running.
- A sesh whose only background tasks are idle helpers and watches shows no background icon.

## Capabilities

### Modified Capabilities

- `agent-activity`: what counts as background work.

## Impact

The background count, the background list, and everything that asks whether a sesh still works.
