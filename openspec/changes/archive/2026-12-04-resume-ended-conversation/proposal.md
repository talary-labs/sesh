## Why

When the user quits the agent inside a sesh, for example to restart it and get an update, the sesh shows that the
conversation has ended and offers only to close the sesh. To carry on, the user must close the sesh and open it again
from the session list, which also ends the sesh's other terminals.

## What Changes

- A sesh whose conversation has ended offers to resume that conversation in place.
- Resuming keeps the sesh's other tabs, terminals and Markdown files as they are.
- The same offer shows in a floating window whose conversation has ended, and in a sesh restored with an ended conversation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-launch`: a sesh whose conversation has ended can resume it in place.
- `floating-terminals`: a floating window whose conversation has ended offers the same.
- `sesh-restore`: a sesh restored with an ended conversation can resume it too.

## Impact

The ended-conversation note in the main window and in floating windows, and how a sesh starts its conversation again.

## Out of scope

- Starting a new conversation in the sesh instead of resuming the old one.
- Resuming a conversation that runs in a Claude Code outside sesh. The usual "in use elsewhere" check still applies.
