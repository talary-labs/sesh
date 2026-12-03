# Proposal

## Why

After the first change, sesh can start seshes, but a sesh is lost once its tab is closed, and the conversations already
on the machine (started from a plain terminal, or before sesh existed) cannot be seen at all. Other tools list repos, not
sessions, and when you filter them to what is running you get a flat list of names with no sign of where each one runs.
With a hundred folders, that is how running work gets lost.

This change gives sesh its session list: every sesh and every conversation on the machine, grouped by the folder it runs
in, so the user can find any piece of work again and carry on with it in one click.

## What Changes

- **A list on the left of sesh's window.** It shows every sesh, and every conversation already on the machine that is
  not yet in a sesh, including ones started outside sesh. Each entry shows its title and when it was last active.
  Conversations with no messages in them are not listed.
- **Grouped by folder.** Entries are grouped by the exact folder they run in. The most recently active entry comes first
  in its group, and the group with the most recent activity comes first in the list. Each group can be collapsed and
  expanded, so a hundred folders stay usable.
- **Open and running at a glance.** The list shows which seshes are open in a tab and which have a running conversation.
- **A running filter that keeps the grouping.** Turned on, the list shows only seshes with a running conversation, still
  under their folders.
- **Search.** Typing narrows the list to entries whose title or folder matches, still grouped by folder. Search works
  together with the running filter.
- **One click to carry on.** Clicking a sesh that is open switches to its tab. Clicking a sesh that is not open opens it
  in a new tab and resumes its conversation where it left off. Clicking a conversation started outside sesh takes it
  into a new sesh (it is adopted) and resumes it the same way.
- **Start a sesh from a folder's group.** Each group offers a way to start a new sesh in that folder, without choosing
  the folder again.
- **Keeps itself up to date.** The list changes on its own when a conversation is started, gets a title, gets new
  messages or ends, wherever that happened.

**Out of scope for this change** (each is a later change or P2 in `docs/ideas.md`):

- pinned folders for starting seshes (change 3, `pinned-folders`)
- reopening what was open after a restart (change 6, `restore-after-restart`)
- renaming or archiving seshes, notes or tags on a sesh (P2)
- conversations started on the phone, and phone access (P2)
- showing that a sesh is waiting for input or that a tool needs the user (P2)
- deleting conversations from the list
- agents other than Claude Code

## Capabilities

### New Capabilities

- `sesh-list`: the list of seshes and conversations grouped by folder: what it shows, its order, open and running state,
  collapsing groups, the running filter, search, starting a sesh from a group, and keeping itself up to date.
- `sesh-resume`: carrying on with earlier work: switching to an open sesh, reopening a closed sesh with its conversation
  resumed, and adopting a conversation started outside sesh into a new sesh.

### Modified Capabilities

None. The list and resuming add to what `sesh-launch` and `sesh-tabs` already promise without changing it.

## Impact

- sesh's window gains a list beside the tabs; the tabs and terminals from the first change stay as they are.
- sesh reads the conversations the agent already keeps on the machine. It does not change, move or delete them, so they
  can still be opened outside sesh.
- sesh now remembers every sesh it has started (its folder, its title and the conversations it held) after its tab is
  closed and after sesh itself is closed.
