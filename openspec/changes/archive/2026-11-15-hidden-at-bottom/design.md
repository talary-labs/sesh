## Context

The Folders panel's body (`Sidebar.tsx`) is the search toolbar and one `div` holding the folders section and, when
something is hidden, the Hidden section after it. The panel's `.body` scrolls, so Hidden is reached only by scrolling
past every folder group. The list layout is kept in `list-layout.json` by `ListLayoutStore`, checked by
`listLayoutPatch` and changed from the renderer with `updateListLayout`. The list-panels change added `PanelResizeBar`
for the bars between panels. The owner did not review a proposal for this change; the calls below are the implementer's.

## Goals / Non-Goals

**Goals:** a Hidden title always in view at the bottom of Folders, collapsed out of the box, expanding into a part that
scrolls on its own with a bar to share the height, kept across restarts; search counts and an empty state that points
at it.

**Non-Goals:** Hidden as a panel of its own, expanding Hidden on its own, changes to hiding and unhiding.

## Decisions

### 1. Two new layout fields

`ListLayout` gains `hiddenExpanded: boolean` (default `false`) and `hiddenSize: number` (default `0.4`), the expanded
Hidden part's share of the height it shares with the folder groups. `listLayoutPatch` accepts both (a boolean, a finite
number); `ListLayoutStore` brings the share into 0.05 to 0.95 with `clampHiddenSize`, and a share that is not a number
gets the default. Both fields are additive under version 1, as list-panels did with `panels`: a file without them, or
with values of the wrong type, loads with the defaults and keeps everything else.

Alternative: keep the expanded state in the collapsed groups list under a reserved key. Rejected: it would mix a
section's state with folder keys and still need a field for the share.

### 2. The Folders body is a split

`FoldersSplit` draws the Folders panel's body as a flex column filling the panel body: the search toolbar, the folder
groups part (`data-part="folders"`, scrolls on its own), then the Hidden section. The Hidden section is a `section`
labelled by `hidden-heading`, an `h2` holding a button with `aria-expanded`, a chevron, the eye-off icon, "Hidden" and
the count. It is always drawn, after the folder groups and outside their scrolling, so it is always at the bottom of
the panel.

- Collapsed: the folder groups take all the height; the Hidden section is its title only, and the hidden groups are not
  drawn at all.
- Expanded: a `SplitBar` sits between the two parts. The folder groups get `flex: 1 - size` and the Hidden section
  (title and groups, `data-part="hidden"`, scrolling on its own) `flex: size`. Least heights: 48 px for the folder
  groups, 84 px for Hidden (its title and about two rows).

The folders section keeps `aria-labelledby="folders-heading"` and the Hidden section keeps `hidden-heading`, so the menu's
"keyboard goes to the next row" lookup and the tests' landmarks stay as they were.

Alternative: a sticky Hidden title at the bottom of the one scroll area. Rejected: the hidden groups would still scroll
with the folders, and the owner asked for parts that scroll on their own with a bar between them.

### 3. One bar for panels and for Hidden

The pointer and keyboard handling of `PanelResizeBar` moves into a generic `SplitBar`: it measures the two parts in
pixels, follows the pointer on the window, turns a pixel height into the upper part's share with the pure
`splitPart(above, pair, minAbove, minBelow)`, and calls back while dragging and once settled. Arrow keys move it 16 px
and settle. `PanelResizeBar` is now a wrapper that measures places and applies the share with `resizePair`; the Hidden
split stores `1 - part` as `hiddenSize`. While dragging, the share is drawn from local state and saved on release, like
the panels.

### 4. The count and the search

The count is the number of hidden entries in the hidden groups after the search, which with no search is every hidden
entry. Its accessible label says "N hidden" or, while searching, "N hidden entries match the search", and the title's
tooltip adds that the count follows the search. Expanded and empty, the Hidden part says either how to hide something
(nothing hidden at all) or that no hidden entry matches the search.

The folders' empty states keep their reasons. "Only hidden entries match" and "Everything else is hidden" now say the
entries are under the Hidden title below, and while Hidden is collapsed they offer "Show hidden matches" or "Show
hidden", which expand it. Hidden is not expanded on its own while searching: the owner asked to keep today's filtering,
and expanding it under the user would undo their choice to collapse it.

### 5. Panels, tabs and the hidden list

The split lives inside the Folders panel's body, so it moves with Folders when it is stacked anywhere or a tab, and it
is not drawn while Folders is a tab that is not chosen or while the list is hidden. Nothing in `ListPanels` changes.

## Risks / Trade-offs

- A short Folders panel: with Hidden expanded, the search, both least heights and the bar need about 200 px. Below that
  the panel's own body scrolls, as any short panel does. The list-panels bars keep a panel at least 64 px, so this only
  happens when the user makes Folders very short.
- The Hidden title costs one row of the Folders panel even when nothing is hidden. Accepted: the owner wants it seen
  so it is learned.
