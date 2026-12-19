## Context

The layout of the list's panels is a list of places, each with its panels in tab order, a chosen panel and a share of
the height (`src/shared/list-panels.ts`). The moves are pure functions; `ListPanels.tsx` calls them on drag and from
the panel menu and saves the result through the list layout, which is already kept across restarts. The order of the
tabs is therefore already stored: only moves that change it were missing.

## Goals / Non-Goals

**Goals:** order tabs by dragging and from the menu, with a clear mark, with no change to the stored form.

**Non-Goals:** new drop zones for places, changes to stacking or to the bars.

## Decisions

- Two pure moves are added. `placeTab(places, id, target, side)` puts `id` just before or after the tab `target`:
  within one group it only reorders and keeps the chosen tab; from another place it joins as `joinPanel` does (chosen,
  bringing its share when it was alone). `moveTab(places, id, step)` swaps a tab with its neighbour, for the menu.
- Each tab button handles the drag over itself: the pointer's side of the tab's middle gives `before` or `after`. It
  stops the event there, because the tab strip lies in the top edge of its place, where the place reads a drop as
  "stack above". The empty part of the strip and the body still reach the place's own handler, so they behave as today.
- The drop state gets an optional `beside: { tab, side }`. The drop itself still happens in the place's handler, which
  now applies `placeTab` when `beside` is set.
- The mark is a 3 px line in the accent colour at the tab's left or right edge, drawn with a pseudo-element from a
  `data-insert` attribute. The place's large "Make a tab here" mark is not shown at the same time.
- A drop that changes nothing (a tab on itself, or beside the neighbour it is already next to) is refused, as for
  places, so no mark shows.
- "Move left" and "Move right" are always listed for a tab in a group and disabled at the ends with a tooltip that
  says why, as asked. The other items of the menu stay listed only when they change something.
- No shortcut is added. The menu opens with the menu key or Shift+F10 on a tab, as before.

## Risks / Trade-offs

- [Stacking a panel above a group by dropping on its tabs no longer works] → The empty part of the strip, the top edge
  beside it and the menu still do it.
