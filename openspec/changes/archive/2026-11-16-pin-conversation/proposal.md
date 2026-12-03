## Why

Only whole folders can be pinned. The owner often wants one conversation at hand, such as a long-running piece of
work in a busy folder, without pinning the folder and seeing everything else in it.

## What Changes

- A conversation (a Claude Code conversation that can be resumed, held by a sesh or not) can be pinned and unpinned
  from its entry, like a folder.
- A pinned conversation shows in Pinned under its folder. When the folder is not pinned, the folder shows in Pinned with
  only its pinned conversations.
- Unpinning the last pinned conversation of a folder that is not pinned takes the folder out of Pinned. When the folder
  itself is pinned, it stays, showing everything in it as before.
- Pinned conversations are kept across restarts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pinned-folders`: conversations can be pinned too, and show under their folder in Pinned.

## Out of scope

- Reordering pinned conversations; they follow the folder's usual order.
- Pinning a terminal, a web page or a Markdown file.

## Impact

The pins kept on this machine gain pinned conversations. The entries' menus and the Pinned panel change.
