# Proposal

## Why

The background icon of a sesh says that the agent still has work running, and "keep the PC awake while a sesh works"
relies on it. The agent can write code that makes many steps in one go and leave that code running when its turn ends.
sesh did not count that code: it took it for a background command, looked for the command's program, found none, and
showed nothing. The sesh then looked free, and the PC could go to sleep while the code still ran.

## What Changes

- Code the agent left running when its turn ended counts as background work, as one of the other background tasks.
- It is listed with the background work, with what it does and how long it has run.
- Background commands are counted as before.

Out of scope: showing what the code does step by step, and stopping it from sesh.

## Capabilities

### Modified Capabilities

- `agent-activity`: what counts as background work.

## Impact

The background count, the background list, and everything that asks whether a sesh still works, such as keeping the PC
awake.
