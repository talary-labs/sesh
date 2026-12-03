# Proposal

## Why

Today the open seshes are tabs along the top of the window, and the session list on the left shows them a second time
inside their folder groups. With more than a few seshes open the tabs get narrow and their names are cut off, and the
user has two places that do the same thing. The owner tried Orca, which keeps the open sessions in a list on the left,
and found that easier to read and to switch with. The top of the window is also where the tabs inside a sesh (its
terminals and, later, its tools) will go, so it needs to be free of the sesh tabs first.

## What Changes

- The open seshes move into an "Active" section at the top of the session list. The user switches sesh by clicking an
  entry there. The row of sesh tabs along the top of the window goes away. **BREAKING** for anyone used to the tabs.
- Each Active entry carries everything a tab carries today: the sesh's title and folder (full path on hover), its
  colour, whether its conversation is running or has ended, whether its terminal floats, and buttons to float or dock
  it and to close it.
- Next and previous sesh by keyboard keep working and follow the order of the Active section. Clicking a floating
  sesh's Active entry brings its floating window forward, as clicking its tab does today.
- An open sesh is listed only in the Active section, not also in its folder group. When it is closed it goes back to
  its folder group.
- The bar along the top becomes a header for the shown sesh only: its name and colour, whether it is running, buttons
  to float or dock it and to close it, and New sesh, Settings and Help as today.
- Hiding the session list hides the pinned folders, the search and the folder groups, but the Active section stays, so
  the open seshes can always be seen and switched.
- The search narrows the folder groups only. The Active section always shows every open sesh, as the pinned folders
  always show every pin.
- The "Running" filter goes away. Every running sesh is now in the Active section, which is always in view, so the
  filter would only ever hide the folder groups. **BREAKING** for anyone who used it.

## Out of scope

- Tabs inside a sesh for its terminals and tools. The header leaves room for them; they come in a later change.
- Reordering the Active section by hand, or grouping it.
- Any change to how a sesh is started, reopened, adopted, floated or closed, other than where the user does it.
- Any change to web windows, their tags or their colours, other than the colour now showing on the Active entry and the
  header instead of on a tab.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-tabs`: open seshes are entries in the Active section instead of tabs; a header names the shown sesh; closing
  puts the sesh back in its folder group. The capability keeps its name (see design.md).
- `sesh-list`: the Active section at the top; open seshes leave their folder groups; hiding the list keeps the Active
  section; search leaves the Active section alone; the Running filter is removed.
- `sesh-resume`: switching to, reopening and adopting a sesh put it in the Active section instead of a tab.
- `floating-terminals`: floating, docking, finding and closing a floating sesh are done from its Active entry and the
  header instead of its tab.
- `sesh-web-pages`: a sesh's colour shows on its Active entry and the header instead of its tab.
- `pinned-folders`: pins sit below the Active section and hide with the rest of the list.

## Impact

The renderer's window layout, session list and top bar; the end-to-end tests that find seshes by their tabs; the help
dialog's text about tabs. The main process, the saved records and the shortcuts' keys do not change.
