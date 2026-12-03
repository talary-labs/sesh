## Why

The pin buttons on folder groups are big, show on every folder in Active and Conversations, and work differently in each
panel. Pinning a conversation is only in a row's menu in some panels, and Active has no menu at all. The owner wants one
place for each pin control, the same in every panel, and a quick way to open a folder in the file manager.

## What Changes

- Active and Conversations show no pin buttons and no pinned marks on folder groups.
- A pinned folder's group under Conversations lists its entries like any other folder group.
- Right-click on a folder group in any panel (Active grouped by folder, Pinned, Conversations and its Hidden part)
  offers Pin folder or Unpin folder, and Open in File Explorer (the file manager on Linux).
- Right-click on a sesh or conversation row in any panel, Active included, offers Pin conversation or Unpin
  conversation, and Open folder in File Explorer.
- The shown sesh's header gets a pin switch for its conversation, beside the keep-awake switch: one pin icon, lit when
  pinned.
- In Pinned, every folder group and every row gets a small pin icon at its left. It is lit when that folder or
  conversation is pinned itself, and unlit when it shows only because of its folder or one of its conversations.
  Clicking it pins or unpins that folder or conversation.
- The Pin menu in the Pinned title bar stays, for folders with no seshes yet.
- Help, tooltips and empty texts that mention the old pin buttons say where the controls are now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pinned-folders`: pin controls move to the right-click menus, the sesh header and the pin icons in Pinned; folders can
  be opened in the file manager.
- `sesh-list`: a pinned folder's group under Conversations is a plain folder group, listing its entries.

## Out of scope

- Reordering pinned conversations.
- Opening a folder in anything other than the system's file manager (a terminal, an editor).
- Pinning from the keyboard with a shortcut of its own.

## Impact

The list's folder groups, row menus, the Active panel, the Pinned panel and the sesh header change. A new request lets
the window open a folder that sesh already knows in the file manager.
