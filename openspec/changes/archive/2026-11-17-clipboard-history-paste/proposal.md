## Why

In a sesh terminal, choosing an item from the Windows clipboard history (Win+V) pasted nothing. The clipboard history
pastes by pressing Ctrl+V for the user, and sesh did not take that key press as a paste.

## What Changes

- Choosing an item from the clipboard history pastes it into the sesh terminal, as Ctrl+V does.
- Ctrl+C and Ctrl+V sent by other tools in the same way also copy and paste.

Out of scope: other clipboard tools that paste in ways other than a Ctrl+V key press.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-terminal`: copy and paste also work when another tool sends the key press, such as the clipboard history.

## Impact

Copy and paste in every sesh terminal.
