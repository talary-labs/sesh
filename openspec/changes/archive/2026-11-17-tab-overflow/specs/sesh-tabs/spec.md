## MODIFIED Requirements

### Requirement: Every tab can be reached by keyboard

In the tab bar, the arrow keys, Home and End SHALL move the focus over every tab, chip and the more button, and Enter or
Space SHALL act on the focused one as a click does. Enter, Space or the down arrow SHALL open the menu of a chip or the
more button, focusing its first entry or, in the more menu, its search box. The up and down arrows SHALL move in the
menu, and Escape SHALL close it and focus its button. The tab shortcuts SHALL reach every tab that shows inside sesh,
folded or not.

#### Scenario: Web tabs by keyboard

- **GIVEN** the conversation's tab has the focus and the sesh has a web page "notion.so"
- **WHEN** the user presses the right arrow until "notion.so" has the focus, then Enter
- **THEN** the notion.so window comes forward

#### Scenario: A chip by keyboard

- **GIVEN** a sesh with three terminals folded into a chip, and the chip has the focus
- **WHEN** the user presses Enter
- **THEN** the chip's menu opens with the focus on its first terminal
- **WHEN** the user presses Escape
- **THEN** the menu closes and the chip has the focus again

#### Scenario: The tab shortcut reaches folded tabs

- **GIVEN** a sesh showing its conversation, with three terminals folded into a chip
- **WHEN** the user presses the next tab shortcut
- **THEN** Terminal 1 is shown, beside the chip

### Requirement: Every tab floats and closes on its own

Every tab that shows inside sesh (the conversation, a terminal, a Markdown file) SHALL have its own float button with a
tooltip, on its tab or its row in a menu. While the tab floats, the button SHALL show that it is on and dock the tab
back when clicked, and the tab SHALL be marked as floating. Every tab but the conversation SHALL have its own close
button with a tooltip, in the same places. The conversation SHALL NOT be closable from its tab; closing the sesh ends
it.

#### Scenario: Float a tab that is not shown

- **GIVEN** a sesh showing its conversation, with Terminal 1 behind it
- **WHEN** the user clicks Terminal 1's float button
- **THEN** Terminal 1 opens in its own window
- **AND** Terminal 1's tab is marked as floating and its float button shows that it is on

#### Scenario: Dock from the tab

- **GIVEN** a Markdown tab floats in its own window
- **WHEN** the user clicks the float button on its tab
- **THEN** the floating window closes and the Markdown file is back in the main window

#### Scenario: The conversation has no close button

- **WHEN** the user looks at the conversation's tab
- **THEN** it has a float button and no close button

#### Scenario: Close a folded tab

- **GIVEN** a sesh with Terminal 1, Terminal 2 and Terminal 3 folded into a chip
- **WHEN** the user opens the chip's menu and clicks Terminal 2's close button
- **THEN** Terminal 2 closes, and as fewer than three are left the chip unfolds into the tabs Terminal 1 and Terminal 3

## ADDED Requirements

### Requirement: The tab bar never scrolls

The tab bar SHALL NOT scroll sideways, however many tabs a sesh has. As tabs are added, each tab SHALL get narrower,
down to a smallest width that still shows its icon and the start of its name; its full name SHALL stay in its tooltip.

#### Scenario: Tabs shrink before anything hides

- **GIVEN** a sesh with two terminals, in a wide window
- **WHEN** the window is made narrower
- **THEN** the tabs get narrower and all of them stay in the bar, with no more button

### Requirement: Tabs that do not fit go into a more menu

Tabs that do not fit at their smallest width SHALL go, from the end of the bar, into one more button at its end, before
the "+" menu, which says how many tabs it holds. Its menu SHALL list those tabs, with a search box that narrows the list
by name. The conversation and the shown tab SHALL always stay in the bar. When there is room again, tabs SHALL come back
out of the more menu.

#### Scenario: Too many tabs for the bar

- **GIVEN** a narrow window and a sesh with more tabs than fit at their smallest width
- **WHEN** the user looks at the tab bar
- **THEN** the bar does not scroll, and ends with a more button saying how many tabs are not in the bar, then the "+"
  menu
- **WHEN** the user opens the more button and types part of a hidden tab's name
- **THEN** the menu lists only the hidden tabs whose name holds what was typed
- **WHEN** the user picks one
- **THEN** that tab is shown and is in the bar

#### Scenario: The shown tab stays

- **GIVEN** the last tab of a sesh is shown, in a window too narrow for all its tabs
- **WHEN** the user looks at the tab bar
- **THEN** the shown tab is in the bar, and an earlier tab is in the more menu instead

### Requirement: Tabs of one kind fold into a chip

Once a sesh has three or more tabs of one kind, they SHALL fold into one chip in the place of the first of them,
showing the kind's icon, a name and how many tabs it holds. The conversation SHALL NOT fold. When a kind drops below
three, its chip SHALL unfold into tabs again. The kinds are: the pages of one browser window of the sesh, the pages on
one site that each have their own window (named after the site), terminals, and Markdown files.

#### Scenario: Three terminals fold

- **GIVEN** a sesh with Terminal 1 and Terminal 2
- **WHEN** the user opens a third terminal
- **THEN** the bar shows "Claude", a "Terminals (3)" chip, and Terminal 3 beside it as the shown tab

#### Scenario: Pages in their own windows fold by site

- **GIVEN** a sesh with three pages on notion.so, each in its own browser window, and one on github.com
- **WHEN** the user looks at the tab bar
- **THEN** it shows a "notion.so (3)" chip and a "github.com" tab

#### Scenario: Back to tabs

- **GIVEN** a sesh with three terminals folded into a chip
- **WHEN** the user closes one of them
- **THEN** the chip is gone and the two terminals show as tabs

### Requirement: A browser window's chip names its browser only when needed

The chip of a browser window's pages SHALL read "Web" while the sesh has pages in one browser window, and SHALL name
its browser, numbering a browser's second and later windows, when the sesh has pages in more than one. Its tooltip
SHALL name the browser and the sesh's tab group.

#### Scenario: A browser window's pages fold

- **GIVEN** the browser extension reports six pages of a sesh in one Edge window
- **WHEN** the user looks at the tab bar
- **THEN** it shows one "Web (6)" chip for them, whose tooltip names Edge and the sesh's tab group

#### Scenario: Pages in several browser windows

- **GIVEN** the browser extension reports four pages of a sesh in one Edge window, three in a second Edge window and
  three in a Chrome window
- **WHEN** the user looks at the tab bar
- **THEN** it shows the chips "Edge (4)", "Edge window 2 (3)" and "Chrome (3)"

### Requirement: A chip lists its tabs

A chip SHALL open a menu listing its tabs, where each can be shown, floated or docked, and closed, as on its tab. While
a tab of a chip is shown, it SHALL show in the bar next to its chip.

#### Scenario: Pick a page from a chip

- **GIVEN** a "Web (6)" chip holding pages of an Edge window
- **WHEN** the user opens the chip and picks a page
- **THEN** that page is selected in Edge and its window comes forward

#### Scenario: Show a folded terminal

- **GIVEN** a sesh showing its conversation, with three terminals folded into a chip
- **WHEN** the user opens the chip and picks Terminal 2
- **THEN** Terminal 2 is shown, in the bar next to the chip
