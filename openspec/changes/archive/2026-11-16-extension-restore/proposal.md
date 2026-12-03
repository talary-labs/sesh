## Why

A sesh's pages live in its browser tab groups. When the browser restarts (the PC restarted, or the owner closed the
browser), the groups are gone, and sesh brings back each window it opened on the first page that window ever showed.
Pages the owner moved on to, tabs added to the group, and groups in other windows are lost.

## What Changes

- sesh keeps, with its open seshes, the tabs of each sesh's group: their pages and their order, as they change.
- When the browser comes back without a sesh's groups, sesh brings each group back in a window of its own: its tabs in
  their order, each on the page it was on, in a group named and coloured after the sesh.
- A tab the browser still lists as recently closed comes back whole, with its back and forward history. Any other tab
  comes back as a new tab on its page, with no history.
- When the browser brought the sesh's groups back by itself (it reopens its last session), sesh takes those groups and
  opens nothing more.
- Only seshes that are open again, and only sesh's own groups, come back. Without the extension, windows come back as
  before.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `browser-extension`: a sesh's groups come back with their pages after the browser restarts.

## Out of scope

- Bringing back history for tabs the browser no longer lists as recently closed: extensions cannot rebuild it.
- Bringing back the owner's own tabs and groups.
- Bringing back the groups of seshes that are not open.

## Impact

The extension asks for one more browser permission (recently closed tabs), so the owner reloads it once. sesh keeps a
little more in its saved workspace.
