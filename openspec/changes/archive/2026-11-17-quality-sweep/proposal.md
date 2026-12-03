## Why

sesh grew fast: many changes landed in a few days. The code still works, but a newcomer has a hard time finding where
each part of sesh lives, some code is repeated or no longer used, some comments no longer say what the code does, the
end-to-end tests take longer than they need to, and the README has grown into a long design note. The owner asked for
one pass over the whole code base to put this right before more features land.

## What Changes

- The code is grouped by what it is about (seshes, conversations, terminals, the background host, web pages and the
  browser extension, bookmarks, notifications, the session list, settings, the agent), so each part is in one place
  with a clear name.
- A short code map says where each part lives and how the pieces of sesh talk to each other.
- Repeated code is shared, code nothing uses is removed, and comments that no longer match the code are corrected.
- The end-to-end tests take less time without checking less. No test is deleted or skipped; tests that could go are
  listed for the owner to decide.
- The README becomes short: what sesh is, how to install and run it, and where to read more. The details move to the
  docs folder.

Nothing the user sees or does changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Behaviour does not change, so no requirement changes.

## Out of scope

- New features and bug fixes.
- Deleting or skipping tests (listed only, for the owner to decide).
- Changes to the ideas list.

## Impact

Source folders and file names, the docs folder, the README and the end-to-end tests. No setting, saved file or user
data changes.
