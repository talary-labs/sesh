## Context

Pins can be dragged since `list-sections-alike`: the folder header (`FolderHeader` in `FolderGroup.tsx`) is
`draggable` with the folder as `application/x-sesh-pin` data, and each `<li>` in `PinnedFolders.tsx` takes `dragover`
and `drop`, drawing a 2 px accent border above or below. The e2e test "moves pins with the buttons, the keyboard and
dragging" drags a header by its middle, and it passed in the last full run after `pin-controls`, so dragging still
works. What is missing is that the user can tell.

## Decisions

- **The whole header stays the drag source.** The header `<div>` is draggable, so a drag that starts on the name, the
  count or a button in it drags the pin. A click that does not move still toggles the folder.
- **A grip as a hint, not a separate handle.** A `GripVertical` icon at the left of the header, before the pin icon,
  shown like the other header actions on `:hover` and `:focus-within` (by opacity, so the layout does not move). It is
  a plain element with a `title`, not a button: it does nothing on its own, and the keyboard way is Alt+Up and Alt+Down
  on the folder, which the tooltip names. The cursor is `grab` on it.
- **The dragged row is dimmed** by state in `PinnedFolders`: the `<li>` sees `dragstart` as it bubbles from the header
  and keeps the dragged pin's place until `dragend`.
- **The drop line** is a 2 px accent line with a dot at its left, drawn by a pseudo-element on the row so nothing below
  moves. No line shows for a drop that would leave the pin where it is (just above or below itself), and those drops do
  not move it.
- **Leaving the list clears the line**: `dragleave` on the `<ul>` towards something outside it clears it, and so does
  hovering a folder that is here for its conversations only. `dragend` clears everything, so a drop outside the list or
  Escape cancels.
- **The place is worked out by pure functions** in `list/pins.ts` (the line's place from the pointer, and whether a drop
  moves the pin), so unit tests cover the edges and the e2e test checks the real drag.

## Alternatives

- A drag handle as the only drag source: the owner asked for the whole header.
- Moving rows live while dragging: more motion and harder to follow; a line is enough for a short list.
