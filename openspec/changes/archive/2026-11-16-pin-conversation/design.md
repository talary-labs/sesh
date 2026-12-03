## Context

Pins are folders (`src/main/pins`): `PinStore` keeps them in `pinned-folders.json`, `PinnedFolders` adds the missing
check and emits `pins:changed`. The renderer turns each pin into a folder group holding every entry of that folder
(`pinGroups` in `src/renderer/src/list/list-view.ts`) and shows them in the Pinned panel. List entries are a sesh
(`seshId`, with every conversation it held in `conversationIds`) or a conversation no sesh holds (`conversationId`).
The `conversations-panel` change reworks the Folders panel and its spec at the same time, so the renderer part of this
change waits for it to merge.

## Goals / Non-Goals

**Goals:** pin and unpin one conversation; show it under its folder in Pinned; a folder pinned only for its
conversations shows only them, and leaves with the last one.

**Non-Goals:** reordering pinned conversations, pinning other tabs, changing folder pins.

## Decisions

### Kept beside the folder pins

`PinStore` keeps a second file, `pinned-conversations.json` (version 1, field `conversations`), a list of
`{ conversationId, folder }` in the order they were pinned. A separate file leaves the folder pins' format and their
existing installs alone. A conversation id is pinned at most once; entries that are not a pin, or repeat one, are left
out when read.

The folder is kept with the pin because a conversation's folder is what Pinned groups it under, and a conversation that
is no longer listed (deleted, or its folder gone) must still show where it was, marked missing like a folder.

### One list of pins

`PinnedFolders.list()` stays the one source for the Pinned panel. Each `Pin` gains:

- `conversationIds`: the conversations pinned in that folder, when any is.
- `onlyConversations: true`: the folder is not pinned itself.

The list is the pinned folders in the user's order, then the folders that hold only pinned conversations, in the order
their first conversation was pinned. Their folders get the same missing check. Unpinning a folder that still holds a
pinned conversation keeps it in the list as `onlyConversations`; unpinning its last conversation takes it out.

IPC: `pins:add-conversation (conversationId, folder)` returns `AddPinResult`; `pins:remove-conversation
(conversationId)`. Both validate their strings like the other pin calls.

Alternative considered: a pin kind on one list (`{ kind: 'folder' } | { kind: 'conversation' }`). That would make every
reader of `Pin` tell kinds apart, and reordering would have to decide where a conversation pin goes between folders.

### In the list

- An entry's menu (and its right-click) gets "Pin" or "Unpin". For a sesh it pins the conversation the sesh holds now
  (`conversationIds[0]`). An entry counts as pinned when its conversation, or any conversation the sesh held, is pinned,
  so a sesh that was cleared still shows under its pin.
- `pinGroups` gives an `onlyConversations` pin only the entries whose conversations are pinned; a whole-folder pin shows
  everything, as now, with its usual empty text. Rows get no pin mark: the menu says Pin or Unpin, and a mark on every
  pinned row would clutter a busy folder.
- The group of an `onlyConversations` folder is drawn as not pinned (`pinned` false), so its header's pin button pins
  the folder, and its menu offers "Pin the folder" and "Unpin its conversations". It has no place among the pins, so it
  cannot be moved by buttons, keys or dragging; it stays after the pinned folders until the folder is pinned.
- `pinnedKeys` leaves such folders out, so their groups under Conversations do not show as pinned.
- A pinned conversation the user hid under Conversations still shows in a folder pinned for it: it was pinned, which
  says it should be at hand. A pinned conversation that is no longer listed (its transcript deleted) has no row; when
  none of a folder's pinned conversations is left, its group says so and offers Unpin.
- Only the pinned folders count as places: Move down, Alt+Down and dragging stop at the last pinned folder, and the
  folders here for their conversations take no drop.
- Unpinning a folder's last pinned conversation forgets its missing mark, as unpinning a folder does.
- The header of such a folder says it is here for its pinned conversations; its pin button says it pins the whole
  folder. The Pinned panel's hint and title say a conversation can be pinned on its own, from its menu.
- "Pin conversation" is left out for a sesh with no conversation yet.
- Tooltips say what pinning a conversation does.

## Risks / Trade-offs

- A pinned conversation whose transcript was deleted has no entry; its folder group in Pinned then shows nothing for it.
  The entry menu cannot unpin it, so the group header offers "Unpin its conversations".
- Two installs that share a user data folder would share the file, as they do the folder pins.
