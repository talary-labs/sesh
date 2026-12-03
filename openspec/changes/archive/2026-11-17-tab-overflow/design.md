## Context

`SeshTabs` renders every tab of the shown sesh in a flex row that scrolls sideways (`overflow-x: auto`). The tab list
comes from `seshTabs()` in `tab-list.ts`, in opening order. Web tabs come from `WebWindow`s: a window the browser
extension reports holds the sesh's group tabs in that window (`window.tabs`), any other window is one tab. The
extension names a sesh's group after the sesh, so the group name says nothing in the sesh's own bar. Web tabs are never
the shown tab: the shown tab is always one that shows inside sesh. The next and previous tab shortcuts already step
through the tab list in data, not in the DOM, so folding does not change them.

## Goals / Non-Goals

**Goals:** no sideways scrolling; tabs shrink, fold by kind and overflow into a searchable menu; keyboard and tooltips
as before. **Non-Goals:** reordering, more rows, settings for folding, floating windows.

## Decisions

### Two pure steps, then the component

1. `foldTabs(tabs)` in `tab-bar-layout.ts` turns the tab list into bar entries: a tab, or a chip of tabs. A chip takes
   the place of its first tab, so the order of the bar still follows opening order.
2. `fitEntries(entries, widths, available, pinned)` picks which entries stay in the bar and which go into the more
   menu.

Both are pure and unit tested; `SeshTabs` only measures and renders. The alternative, measuring rendered tabs and
hiding the ones that overflow, needs a render to measure before it can decide and flickers as tabs open.

### When a kind folds: from three tabs

Two terminals or two pages sit fine as tabs and a chip of two saves little room. Three is where the bar starts to fill
with one kind and a chip saves at least two tab widths. One threshold for every kind keeps it easy to predict.

- **Extension windows:** one chip per `WebWindow` with reported tabs, so one per browser window holding the sesh's
  group. The extension names that group after the sesh, so the group name would repeat the sesh's own name in its bar.
  Decided with the owner's lead: the chip reads "Web (6)" while the sesh has pages in one browser window, and only
  when it has pages in more than one browser or window does each chip name its browser: "Edge (4)", "Chrome (2)",
  "Edge window 2 (3)". The tooltip names the browser and the group. The chip uses the web icon, as the icon set has no
  browser logos and adding brand logos was left out.
- **Pages in their own window** (no extension): one chip per site, by host name without a leading "www.", named after
  the host ("notion.so (3)"). Folding all of them into one "Web pages" chip was considered, but pages of one site are
  what piles up (an agent opening several issues or docs), and a per-site chip keeps unrelated sites one click away.
- **Terminals** fold into "Terminals", **Markdown files** into "Markdown". The conversation never folds.

### The shown tab next to its chip

When the shown tab is in a chip, the bar renders the chip and then that tab, so the shown tab is always in the bar and
its float and close buttons stay where they were. Its entry in the chip's menu is marked as shown.

### Widths and fitting

Each tab has `flex: 0 1 auto` with a label max width, so tabs shrink together as the bar narrows. Each entry's smallest
width is set inline from constants in `tab-bar-layout.ts` (a tab button's smallest width plus each of its small
buttons), so the CSS and the fitting use the same numbers. The tabs container is `flex: 1` and `overflow: hidden`; a
`ResizeObserver` on it gives the width available. If every entry fits at its smallest width, nothing hides. Otherwise
the width of the more button is set aside, the conversation and the shown tab (and its chip) are kept, and the other
entries are kept in order while they fit. The rest, from the end of the bar, go into the more menu. Keeping the last
tabs and hiding earlier ones was considered, but hiding from the end keeps every entry in the same place as tabs open,
and new tabs are shown as they open, so the newest stays in view anyway.

### One menu component for chips and the more button

`TabListMenu` is a button (`aria-haspopup="menu"`) with a menu of rows, one per tab: a `menuitem` that shows the tab
(as a click on its tab does), then its float and close buttons where the tab has them. The more menu adds a search box
at the top that filters by name, case-insensitive. Up and down arrows move between rows (from the search box, down
goes to the first row), left and right move between a row's buttons, Escape closes and puts the focus back on the menu
button, and a click outside closes it. Picking a row closes the menu. The row buttons carry the same `data-tab-id`,
`data-float-tab` and `data-close-tab` attributes as on tabs, so tests find them the same way.

### Menu roles

Each row is a `group` named after its tab, holding three menu items: the tab itself, its float button (a
`menuitemcheckbox`, checked while it floats) and its close button. Up and down move between the rows' first items,
left and right within a row. The menu is rendered through a portal into a host beside the tab list, not inside it, as
a tab list may hold only tabs; it stays inside the sesh's section, so it goes with the sesh. The toggle has
`aria-controls` while open, and the "no tab has that in its name" note sits outside the menu.

### Keyboard over the bar

The bar's roving focus takes every `[role="tab"]` and every chip and more button (`data-roving`). Chips and the more
button are `button`s, not `tab`s: they do not select anything themselves. Enter, Space and the down arrow open their
menu.

## Risks / Trade-offs

- [A bar narrower than the conversation tab, the shown tab, its chip and the more button together] -> those always
  stay, so in such a bar (a window close to its smallest width) the end of the bar is clipped. It never scrolls.

- [The menu sits under a tab bar that does not scroll, so it could pass the window's right edge] -> it aligns to the
  right edge when the button is near it, as the "+" menu does.
- [Tests that read every web tab's label from the bar now see a chip once there are three] -> such tests open the chip
  and read its rows, through one harness helper.
