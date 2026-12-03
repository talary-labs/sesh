# Proposal

## Why

The owner starts most seshes in the same handful of folders: the support folder, the second-brain vault, the root
folder above all repos, and a few key repos. Picking one of those through a folder picker every time is slow, and a list
of every repo on the machine buries them. Tools built around git solve this by listing every repo in a sidebar, which is
exactly what sesh set out to avoid.

This change gives sesh a short list of pinned folders, chosen by the user, so the usual places to start a sesh are one
click away.

## What Changes

- **Pinned folders at the top of the session list.** A short list of folders the user chose, in the user's order, shown
  above the seshes. Each pin shows the folder's name, with its full path on hover.
- **One click starts a sesh.** Clicking a pin starts a new sesh in that folder, the same as choosing the folder by hand.
  A pin can be used again and again: each click starts another sesh.
- **Pin a folder** from the folder picker when starting a sesh, from a folder group in the session list, or with an
  "add pin" action that picks a folder without starting a sesh. A folder is pinned once, never twice.
- **Unpin and reorder.** The user can remove a pin and move pins up and down. Unpinning touches only the pin: the
  folder, its seshes and their conversations are left as they are.
- **Pins are kept** across closing and reopening sesh and across a restart of the machine.
- **A missing folder is shown as missing.** If a pinned folder has been deleted, moved, or is on a drive that is not
  connected, its pin stays in the list, marked as missing. It is never dropped silently. Starting a sesh from it says
  the folder cannot be opened. The pin works again as soon as the folder is back.

**Out of scope for this change:**

- session templates with a starting folder, starting prompt and usual windows (Ideas in `docs/ideas.md`)
- custom names or icons for pins
- pins that open an existing sesh rather than starting a new one
- pins shared across machines or with the phone (phone access is P2)
- git details on a pin, such as its branch (P3)

## Capabilities

### New Capabilities

- `pinned-folders`: the user's short list of pinned folders shown in the session list: starting a sesh from a pin,
  pinning, unpinning, reordering, keeping pins across restarts, and showing pins whose folder is missing.

### Modified Capabilities

None. Starting a sesh in a folder (`sesh-launch`) keeps its behaviour; a pin is another way to choose the folder.

## Impact

- Builds on the session list and its folder groups from the `sesh-list` change, which comes before this one.
- Adds one small setting the user owns: the list of pins and their order, kept on the machine.
- Nothing changes for seshes, conversations or folders themselves.
