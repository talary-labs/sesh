## Context

The session list (`Sidebar.tsx`) stacks Active (natural height), Pinned (natural height, its pins capped at 45 % of the
window), the search and Folders (the rest). The list's layout is kept in `list-layout.json` through `ListLayoutStore`,
validated by `listLayoutPatch` and changed from the renderer with `updateListLayout`. The owner wants the sections to
work like IDE tool panels. The owner did not review a proposal for this change; the calls below are the implementer's.

## Goals / Non-Goals

**Goals:** a height per place in the stack, tabs in any combination, drag and menu ways to arrange them, all kept across
restarts, with every existing list behaviour unchanged.

**Non-Goals:** per-panel width, side by side or floating panels, closing a single panel, reordering tabs inside a group.

## Decisions

### 1. The arrangement is a list of places

`src/shared/list-panels.ts` holds the model and every change to it as pure functions:

```ts
type PanelId = 'active' | 'pinned' | 'folders'
interface PanelPlace { panels: PanelId[]; shown: PanelId; size: number }
```

The list is an ordered stack of places. A place with one panel is a plain panel; a place with more is a group of tabs,
`shown` being the chosen tab. `ListLayout.panels` holds the places. Functions: `normalisePanels`, `choosePanel`,
`joinPanel` (make a tab), `stackPanel` (above or below a place, which also takes a tab out of its group), `movePlace`
(one place up or down), `resizePair` (share of the height between two neighbours) and `placeOf`.

Alternative: a tree of splits, as IDEs use. Rejected: the list only stacks vertically, and a flat list keeps every
operation and the saved file simple.

### 2. Heights are shares, not pixels

`size` is a place's share of the list's height; shares always add up to 1. Places are drawn with
`flex: <size> 1 0` and a minimum height of 64 px (title bar and two rows), so a window resize keeps the proportions and
no panel vanishes. Out of the box: Active 0.25, Pinned 0.25, Folders 0.5.

Size rules, so a change never moves places the user did not touch:

- Joining: a panel that was alone brings its share to the group it joins; a tab taken from a group leaves the group's
  share as it was.
- Stacking: a panel that was alone keeps its share where it lands. A tab taken out of a group takes half the group's
  share.
- Resizing: only the two places beside the bar change, and their sum stays the same.

Alternative: pixel heights with the last panel taking the rest. Rejected: a smaller window would push panels off the
bottom.

### 3. Saved data is normalised, not trusted

`normalisePanels` drops unknown panel ids, a panel's second appearance and empty places; fixes a `shown` that is not in
its place; gives a missing, non-finite or non-positive size the place's default; adds a panel that is missing as a
place of its own (Active at the top, the others at the bottom); and scales the shares to add up to 1. `listLayoutPatch`
checks only the shape (an array of at most 10 places, each with at most 10 short strings), so the saved file and the
renderer's patches both go through the same normalising in `ListLayoutStore`.

The store keeps version 1. The new field is additive: a file from before panels has no `panels` and gets the default
places, keeping its width, collapsed groups and hidden things. Bumping the version would make `parseVersioned` treat
older files as corrupt and lose them, and the store has no migration step yet; adding one only to fill in a default
was not worth it. Recorded so a later breaking change bumps the version and adds the migration.

### 4. One frame for every panel

`ListPanels.tsx` draws the places, the bars between them, the title bars, the drag and drop and the panel menu.
`Sidebar.tsx` hands it each panel's title, count, buttons, body and region attributes. The panel components lose their
own headers: `ActiveSeshes` and `PinnedFolders` are now bodies, and their buttons (`ActiveActions`, `PinMenu`) go into
the title bar.

- A place with one panel shows an `h2` title (focusable, draggable). A group of tabs shows a `tablist`; each tab is a
  focusable, draggable button, and the left and right arrow keys move between tabs. The chosen panel's buttons sit at
  the right of the bar.
- The title or tab keeps the old heading ids (`active-seshes-heading`, `folders-heading`), and each panel keeps its old
  region (Active's labelled section, Pinned's "Pinned folders" region, the Folders section inside the Folders panel),
  so the existing list behaviour and its tests keep their landmarks.
- Each panel's body scrolls on its own; Pinned's 45 % cap goes.

### 5. Resizing

`PanelResizeBar` is a horizontal `separator` between two places, like the width `ResizeHandle`. On pointer down it
measures both places in pixels and follows the pointer on the window, not on the bar, since the bar moves as the places
are drawn anew; while dragging it works out the upper place's new share of the pair with
`resizePair`, keeping both at least 64 px, and the list draws that live; on release it saves through
`updateListLayout({ panels })`. Up and down arrows move it 16 px and save. Its `aria-valuenow` is the upper place's
percentage of the pair.

### 6. Drag and drop

HTML drag and drop with a custom type, as pins already use. The dragged panel is kept in a ref at `dragstart`, since a
drop target cannot read the drag data during `dragover`. Over a place, the top quarter (at most 40 px) means "stack
above", the bottom quarter "stack below", the rest "make a tab". The would-be layout is worked out with the pure
functions; when it equals the current one (dragging a lone panel onto itself) no mark shows and the drop is refused.
The mark is an overlay that ignores the pointer: an outlined, tinted place with "Make a tab" for a tab, or a thick line
on the top or bottom edge with "Stack above" or "Stack below".

### 7. The panel menu

Right-click, the menu key or Shift+F10 on a title or tab opens `ListMenu` with only the items that apply: Make a tab
with the panel above, Make a tab with the panel below, Move out of the tabs, Move up, Move down, Reset panel layout. On a
tab, Move up and Move down move the whole group, and their tooltips say so. After an item, the panel's title or tab
gets the keyboard back, found by `data-panel-title`, since moving a panel can draw its title anew.

### 8. Hidden list, search and pins

- With the list hidden, only the Active panel is drawn, alone, filling the list. The saved places are untouched.
- The search stays at the top of the Folders panel. `focusListSearch` also chooses the Folders tab. When a search is
  set and Folders is a tab that is not chosen, Pinned shows "Narrowed by the search ..." with a Clear button.
- `goToPin` (a pinned folder clicked under Folders) chooses the Pinned tab first, then focuses the pin a frame later.

## Risks / Trade-offs

- Drag and drop in a narrow list: the edge zones are small. The menu offers every arrangement too, and the marks show
  what a drop will do before the user lets go.
- Three tabs in a 200 px list: tab names shrink with an ellipsis and keep their tooltip.
- A group of tabs shows only one panel; open seshes in a hidden Active tab are out of sight. The user chose that; the
  shown sesh is still named in the header.
