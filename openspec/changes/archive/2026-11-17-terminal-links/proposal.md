## Why

In a running sesh, some links in the conversation showed a warning before they opened, and then often did not open at
all. The agent writes some links as text that points to an address (a "named" link, such as "the guide"). Those links
did not go the way plain web addresses go. The warning is not needed: the user already Ctrl+clicks on purpose.

## What Changes

- Every web link in a conversation, plain or named, opens in the user's browser on Ctrl+click.
- No warning or question shows before a link opens.
- Hovering a named link shows the address it opens, as plain links already do.
- Only web addresses open; any other kind of link does nothing.

Out of scope: opening links as windows of the sesh instead of in the user's browser.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-terminal`: links open in the browser, named links included, without a warning.

## Impact

The conversation view of every sesh.
