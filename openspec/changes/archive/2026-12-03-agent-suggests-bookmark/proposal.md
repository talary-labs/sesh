## Why

The owner asked an agent to add a staging portal page to their bookmarks. The agent could not: agents can only list and
open bookmarks, so a page the agent reads cannot quietly point a bookmark somewhere else. The owner then had to copy the
name, address and blank from the chat into the bookmark form by hand.

## What Changes

- The agent can suggest a bookmark: a name and an address, with blanks such as a booking id.
- sesh shows the suggestion in the agent's sesh, in the same bar as its own bookmark offers, naming the bookmark and
  its address.
- The owner reviews and saves it in the bookmark form, filled in from the suggestion, or turns it down. Nothing is
  saved until the owner saves the form.
- The agent is told the suggestion is waiting for the owner, or why it was refused (no name, not a web address, a
  token in the address, or an existing bookmark already opens it).
- The agent still cannot add, change, pin or delete a bookmark by itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-opens-bookmarks`: the agent can suggest a bookmark for the owner to save; it still cannot change bookmarks.

## Impact

The `sesh-open` command, the bookmark offer bar of each sesh, and what each conversation is told about bookmarks.
