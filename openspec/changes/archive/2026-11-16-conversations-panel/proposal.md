## Why

The Folders panel lists every sesh and conversation on the computer, grouped by folder. Its name says folders, but what
the owner looks for there is a conversation. Grouping by folder is fixed, while the Active panel has an on/off switch
for the same grouping. And an empty folder group with a search typed says "Nothing in this folder matches the search.",
which read as wrong to the owner.

## What Changes

- The Folders panel is named Conversations, in its title, its tab, help, tooltips and menus.
- Conversations gets a group-by-folder switch in its title bar, the same as Active's: one icon that lights up when on.
  On (the default, as today) shows folder groups; off shows one list of every sesh and conversation, newest first,
  each row naming its folder. The Hidden part follows the same switch. The choice is kept, and is also in Settings.
- An empty folder group says "No conversations in this folder.", and with a search typed "No conversations in this
  folder match the search."

## Out of scope

- Pinning a single conversation (a later change).
- What the search matches, and the panel's place and height.

## Capabilities

### Modified Capabilities

- `sesh-list`: the folder groups' panel is named Conversations, can be shown as one list, and its empty folder text
  changes.
- `list-panels`: the panels are Active, Pinned and Conversations.

## Impact

Saved panel layouts keep working: only the name shown changes. A new setting defaults to grouped, so nothing looks
different until the owner turns grouping off.
