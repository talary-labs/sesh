## Why

The session list grows with every conversation on the machine, and old work the owner no longer needs crowds out the
work they do. There is no way to put it out of the way without losing it. The folder groups also all look alike: a git
worktree, which holds one piece of work beside a repo's main checkout, looks the same as any other folder.

## What Changes

- Each folder group shows a folder icon, and a different icon when the folder is a git worktree.
- The list gets section titles: "Active", "Folders" and, when something is hidden, "Hidden".
- The user hides a single entry or a whole folder group from a menu opened with a right-click or the keyboard.
- Hidden entries and groups gather in the Hidden section at the bottom, with its own icon, and come back from the same
  menu.
- What is hidden is kept when sesh restarts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-list`: adds folder icons, section titles, hiding and the Hidden section.

## Out of scope

- Deleting a conversation. Hiding covers clutter; deleting may follow later for private content.
- Hiding open seshes. An open sesh stays in the Active section; a hidden entry that is opened returns to Hidden when it
  is closed.
- Other git information on a folder, such as its branch.

## Impact

The session list only. Nothing about seshes or conversations themselves changes.
