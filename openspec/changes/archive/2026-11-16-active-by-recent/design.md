## Context

`store.seshes` holds the open seshes in open order (the main process's order, kept across restarts). `Sidebar.tsx`
passes them to `ActiveSeshes`, and `activeGroups` (`list/list-view.ts`) groups them by folder in first-seen order. The
store's `showNeighbour` (next and previous sesh) walks `store.seshes`. The arrow keys inside Active walk the rows in
the DOM. Each sesh's row under Folders comes from `listEntries`, whose `lastActiveAt` is the newest message time across
the sesh's conversations (from the transcripts, which the list watches live), or the sesh's `createdAt` when it has no
message. The record's own `Sesh.lastActiveAt` is set on start, on a conversation switch and when the conversation
exits, including when sesh stops every sesh on quit. The owner did not review a proposal for this change; the calls
below are the implementer's.

## Goals / Non-Goals

**Goals:** Active newest activity first, by sesh or by group; shortcuts follow what is shown; rows hold still under the
pointer; order kept across restarts.

**Non-Goals:** a setting for open order, moving the shown sesh up on a switch.

## Decisions

### 1. What activity is

A sesh's activity is the newest of:

- the list entry's `lastActiveAt`: the last message the user or the agent wrote in any of its conversations, or when
  it started when it has none. It updates live: the projects watcher sees the transcript change and the list entries
  are sent again, as the relative times under Folders already show;
- a new `Sesh.openedAt`, set when a closed sesh is reopened, so reopening an old sesh brings it to the top as starting
  a new one does. A sesh adopted from a conversation started elsewhere is a new record, so its `createdAt` covers it.

ISO 8601 strings in UTC compare as text. Ties keep open order (a stable sort over `store.seshes`).

Alternatives:

- `Sesh.lastActiveAt` alone. Rejected: it does not change on messages, and it is set for every sesh at once when sesh
  quits and stops them, which would scramble the order after a restart.
- Agent activity events (working, asked, done). Rejected: a turn's end is not something the user did, and the
  transcript time is what the rows under Folders already show, so both sections agree.

Restoring a sesh after a restart does not touch `openedAt` or the messages, so the order comes back as it was, which
keeps the sesh-restore requirement ("in the same order") true without a saved order.

### 2. One order for the rows and the shortcuts

`list-view.ts` gets `byRecent(seshes, entries, held)` (the open seshes newest first, or in the held order) and
`activeOrder(seshes, entries, grouped, held)` (the ids as drawn: flat, or group by group). `activeGroups` keeps its
first-seen grouping, so fed the sorted seshes its groups come out ordered by their most recent sesh with the seshes
newest first. `Sidebar` draws from `byRecent`; `showNeighbour` steps through `activeOrder`, so Ctrl+Tab goes to the row
below the shown one, as drawn. Collapsed Active groups do not change the shortcut order, as before.

### 3. Holding still while in use

The store gets `heldActiveOrder: string[] | null`, the reasons `activeHolds: { pointer, focus }` and
`holdActiveOrder(reason, on)`. `ActiveSeshes` sets `pointer` on `pointerenter` and `pointerleave` of the entries, and
`focus` on `focus` and on a `blur` whose `relatedTarget` is outside them. The keyboard reason matters because moving a
focused row in the DOM makes Chromium drop the focus to the page, which would break walking the rows with the arrow
keys. The order is taken when the first reason starts and let go when the last one ends. Holding takes `activeOrder` of
every open sesh, not only those a search leaves in view, so the shortcuts keep a whole order. It is also let go when the
entries go away under the pointer (the list collapses, or the last sesh closes), since no `pointerleave` or `blur` comes
then. While held, `byRecent` lists the held ids in their held order and puts any sesh not in it (opened meanwhile) at
the top, or, grouped by folder, at the top of its folder's group when that folder is shown already, so a whole group
does not jump up under the pointer; closed seshes simply drop out. Keeping it in the store, not in the component, makes
the shortcuts follow the held order too, so what is shown and what Ctrl+Tab does always agree. A drag from a row starts
with the pointer over Active, so it is held for the drag as well.

Alternative: animate rows to their new place. Rejected for now: costlier, and a moving target is still hard to click.

### 4. Words

The help text, the group by folder tooltip and the Settings help said "in the order you opened them"; they now say
"most recent first".

## Risks / Trade-offs

- A sesh whose agent is writing keeps jumping to the top while the pointer is elsewhere. That is the ask; holding
  under the pointer covers the case where it would get in the way.
- Ctrl+Tab cycles through a changing order when agents write between presses. The order only changes between presses,
  and each press goes to the row below the shown one as drawn at that moment.
