## Context

Folder groups share one header (`FolderHeader` in `src/renderer/src/components/list/FolderGroup.tsx`), which draws a
pin toggle button in every panel. Row and group menus (`ListMenu`, items built by `menuItems` in `Sidebar.tsx`) exist
for Pinned, Conversations and Hidden, not for Active. Conversation pins already exist (`pins:add-conversation`,
`pins:remove-conversation`, `pinned-conversations.json`). Under Conversations a pinned folder's group showed only its
header, with a pin where the chevron goes, and led to its pin.

## Goals / Non-Goals

**Goals:** one way to pin in each place: menus everywhere, a header switch, pin icons in Pinned; open a folder in the
file manager; no pin buttons or marks in Active and Conversations.

**Non-Goals:** reordering conversation pins, a keyboard shortcut for pinning, other "open with" targets.

## Decisions

### Menus in every panel

`MenuSection` takes in `active`. `MenuTarget` gains a third kind, `{ kind: 'sesh', sesh, section: 'active' }`, for an
Active row: an Active row is an open sesh, which may not have a list entry yet. The group target takes only the group's
key, folder and name, so an Active group (which has no entries) can be a target too.

Items, in order:

- Group: Pin folder or Unpin folder; Hide or Unhide (Conversations and Hidden); Unpin its conversations (a folder in
  Pinned for its conversations only); Start a sesh here; Open in File Explorer.
- Row: Hide or Unhide (not in Active); Pin conversation or Unpin conversation; Open folder in File Explorer.

The pin item for a row is worked out from its conversation ids (a sesh's current one first, then those it held), so a
list entry and an open sesh share one helper. A sesh counts as pinned when any of its conversations is.

### Header switch

`PinSwitch` beside `KeepAwakeSwitch` in `SeshHeader.tsx`, the same on/off rule: one `Pin` icon, `aria-pressed`, lit by
the `[aria-pressed='true']` style of `Button`, a tooltip for each state. It reads the pins from the store itself.

### Pin icons in Pinned

A small `PinToggle` button: `aria-pressed` when the folder or conversation is pinned itself. Folder groups in Pinned put
it before the name button of their header (a `lead` slot on `FolderHeader`). Rows in Pinned put it before the row's
button, in the same `li`, as a button cannot hold another button. The icons line up in one column at the left. The rows
in Pinned get less left padding so the colour dot of a closed sesh still fits between the icon and the label.

Unlit icons are dimmed and lit ones use the accent colour, so a folder pinned for one conversation reads at a glance.

A row whose sesh has no conversation yet has a disabled icon whose tooltip says so; so does the header switch.
Screen readers hear a short name ("Pin folder", "Pin conversation") and the pressed state; the longer text is the
tooltip.

### A folder shows the same in Active and Conversations, pinned or not

Decided with the owner: pinning changes only Pinned. Under Conversations a pinned folder used to show only its header,
with a pin where the chevron goes, leading to its pin. Without pin marks that header would look like a folder that will
not open, and the list with grouping off already listed a pinned folder's entries. So the requirement that hid them goes:
a pinned folder's group in Active and Conversations lists its entries and expands like any other.

Pinned keeps the rule from `pin-conversation`: a folder there only because some of its conversations are pinned lists
only those conversations; a pinned folder lists everything in it.

In code, `drawGroups` no longer gives pinned folders a `null` expanded state, and `FolderHeader` loses the "listed under
Pinned" case. `goToPin` goes; `pinFolder` still points out an already pinned folder in Pinned.

### Menus while the list is hidden

The menu is drawn while the list is hidden, as Active stays in view. Hiding the list closes a menu opened on any other
panel's row or group, as that row is gone.

### Open in the file manager

New request `shell:open-folder (folder) -> string | null`, the error text or null. The main process only opens a folder
it knows: the folder of a list entry, an open sesh or a pin, compared with `folderKey`. It opens its own copy of the
path, never the renderer's string, and refuses anything else as invalid input. `shell.openPath` opens it. With the
browsers in memory (`SESH_FAKE_EDGE=1`) the folder is added to the addresses opened outside sesh instead, so the
end-to-end tests can see it without a file manager window.

The renderer shows a notice when the error text is not empty. The item's label is "File Explorer" on Windows and "the
file manager" elsewhere ("Finder" on macOS), from `window.sesh.platform`.

Alternative considered: letting the renderer pass any path. Refused: a compromised page could open any path, and
`openPath` also runs files.

## Risks / Trade-offs

- Rows of a pinned folder now show twice, under Pinned and Conversations, as Active already does for open seshes. The
  owner can hide the folder under Conversations if it gets long.
- Pinning is now one right-click away in Active and Conversations instead of one click. The header switch and the pin
  icons in Pinned keep the common cases to one click.
