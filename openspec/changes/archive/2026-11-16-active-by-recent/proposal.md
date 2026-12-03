## Why

The Active section lists the open seshes in the order they were opened. With many seshes open, the one the user or
its agent just worked in can be anywhere in the list, and the user has to look for it. The owner wants the Active
section ordered by most recent activity, so the busiest seshes are at the top.

## What Changes

- Not grouped: the open seshes are listed newest activity first.
- Grouped by folder: the folder groups are ordered by their most recent sesh, and the seshes in each group newest
  activity first.
- A sesh's activity is the newest of: the last message the user or its agent wrote in its conversations, and when the
  user started or reopened it. So a sesh just started or reopened goes to the top, and a sesh whose agent is writing
  moves up as it writes. Switching to a sesh or looking at it is not activity.
- While the pointer is over the Active section, its order holds still, so a row does not move away from under the
  pointer; it catches up when the pointer leaves.
- The next and previous sesh shortcuts follow the order the Active section shows.
- After a restart, the seshes come back in the same order, since their activity is kept.
- Help and tooltips that say "in the order you opened them" now say the new order.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-tabs`: the Active section's order is newest activity first, by sesh or by folder group, holding still under
  the pointer.

## Impact

The Active section, the next and previous sesh shortcuts, the help text, and the end-to-end tests that relied on open
order.

## Out of scope

- A setting to go back to open order.
- Ordering the folder groups under Folders or Pinned differently; they already list newest first.
- Moving the shown sesh to the top when the user switches to it.
