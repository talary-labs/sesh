# sesh-tabs Specification

## Purpose
Having several seshes open at once in sesh's window: how each is named, how the user moves between them, and what
closing a sesh or sesh itself does to their conversations.

## Requirements

### Requirement: Several seshes open at once

sesh SHALL hold several open seshes at the same time, each with its own entry in the Active section, and every open
sesh's conversation SHALL keep running while another sesh is shown.

#### Scenario: Work carries on in the background

- **GIVEN** two open seshes, A and B
- **WHEN** the agent in A is working and the user switches to B
- **THEN** the agent in A carries on working
- **AND** switching back to A shows everything A's agent wrote meanwhile

#### Scenario: Two seshes in the same folder

- **GIVEN** a sesh already open in a folder
- **WHEN** the user starts another sesh in the same folder
- **THEN** both are open as separate seshes, each with its own entry in the Active section and its own conversation

### Requirement: An Active entry names its sesh

Each Active entry SHALL show the sesh's folder name. Once the conversation has a title, the entry SHALL show that title
together with the folder name. The full folder path SHALL be visible on hover.

#### Scenario: A new sesh

- **WHEN** a sesh is started in a folder named "support"
- **THEN** its Active entry reads "support"

#### Scenario: The conversation gets a title

- **GIVEN** a sesh in "support"
- **WHEN** its conversation gets the title "Ticket 4821 refund"
- **THEN** its Active entry shows "Ticket 4821 refund" and "support"

#### Scenario: Same folder name in two places

- **GIVEN** seshes in two different folders both named "api"
- **WHEN** the user hovers over each Active entry
- **THEN** each shows its full folder path

### Requirement: Switch between seshes

The user SHALL be able to switch to any open sesh by clicking its Active entry or with the keyboard, including moving
to the next and previous sesh in the order of the Active section. The shown sesh SHALL be marked in the Active section
and SHALL take the keyboard at once, so the user can type to its agent without clicking.

#### Scenario: Click an Active entry

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user clicks B's Active entry
- **THEN** B is shown, its entry is marked as shown, and typing goes to its agent

#### Scenario: Next sesh by keyboard

- **GIVEN** three open seshes with the first in the Active section shown
- **WHEN** the user presses the next-sesh shortcut
- **THEN** the second sesh in the Active section is shown and typing goes to its agent

#### Scenario: Previous sesh from the first

- **GIVEN** three open seshes with the first in the Active section shown
- **WHEN** the user presses the previous-sesh shortcut
- **THEN** the last sesh in the Active section is shown

### Requirement: An Active entry shows its sesh's state

Each Active entry SHALL show whether its conversation is running or has ended, so the user can tell at a glance without
opening the sesh.

#### Scenario: An ended conversation

- **GIVEN** two open seshes
- **WHEN** the conversation in the sesh not shown ends
- **THEN** its Active entry shows that it has ended

### Requirement: Close a sesh

The user SHALL be able to close a sesh from its Active entry and from the header. Closing SHALL end its conversation if
it is still running, remove its Active entry and put the sesh back in its folder group in the list. The conversation
itself SHALL be kept, so it can be opened again later. If the conversation is still running, sesh SHALL ask first.

#### Scenario: Closing a running sesh

- **GIVEN** a sesh whose conversation is running
- **WHEN** the user closes it from its Active entry
- **THEN** sesh asks for confirmation
- **AND** after confirmation the conversation ends and the Active entry is removed

#### Scenario: Closing an ended sesh

- **GIVEN** a sesh whose conversation has ended
- **WHEN** the user closes it from its Active entry
- **THEN** the Active entry is removed without asking

#### Scenario: Back in its folder group

- **GIVEN** an open sesh in "support"
- **WHEN** the user closes it
- **THEN** it is listed under "support" as a closed sesh

#### Scenario: Closing the shown sesh

- **GIVEN** seshes A, B and C are open, in that order, and B is shown
- **WHEN** the user closes B
- **THEN** another open sesh is shown and takes the keyboard

#### Scenario: The conversation is kept

- **GIVEN** a sesh was closed
- **WHEN** the user resumes its conversation from a plain terminal
- **THEN** the conversation opens with its full history

### Requirement: Close sesh

Closing the sesh window while seshes run SHALL ask, the first time, whether to keep them running or stop them, saying
how many run and where to find them while sesh is closed, with "Remember my choice". A remembered choice SHALL apply
without asking and SHALL be changeable in Settings. Keeping them SHALL leave every conversation running; stopping them
SHALL stop every conversation and terminal, and the seshes SHALL come back resumed, with their history, when sesh
starts. With nothing running, sesh SHALL close without asking. Every conversation SHALL be kept either way.

#### Scenario: Two running seshes

- **GIVEN** two seshes with running conversations, and no remembered choice
- **WHEN** the user closes sesh
- **THEN** sesh asks whether to keep the two seshes running or stop them
- **WHEN** the user chooses to keep them
- **THEN** sesh closes and both conversations keep running

#### Scenario: Remembered

- **GIVEN** the user chose to keep seshes running and to remember the choice
- **WHEN** the user closes sesh with a sesh running
- **THEN** sesh closes without asking and the sesh keeps running

#### Scenario: Stop them

- **GIVEN** two seshes with running conversations
- **WHEN** the user closes sesh and chooses to stop them
- **THEN** both conversations stop
- **AND** both seshes come back with their conversations resumed when sesh starts

#### Scenario: Nothing running

- **GIVEN** no sesh has a running conversation
- **WHEN** the user closes sesh
- **THEN** sesh closes without asking

#### Scenario: No notification area

- **GIVEN** a desktop that shows no icons by the clock
- **WHEN** sesh asks whether to keep seshes running
- **THEN** the question says how to stop them later: open sesh and close or stop them there

### Requirement: Nothing open yet

When no sesh is open, sesh SHALL show a way to start one, so the first step is obvious.

#### Scenario: First start

- **WHEN** sesh starts with no open seshes
- **THEN** it shows how to start a sesh in a folder

#### Scenario: The last sesh is closed

- **GIVEN** one open sesh
- **WHEN** the user closes it
- **THEN** sesh shows how to start a sesh, and the Active section says no sesh is open

### Requirement: Open seshes are listed in the Active section

sesh SHALL list every open sesh as one entry in an Active section, newest activity first. A sesh's activity SHALL be
the newest of the last message the user or its agent wrote in its conversations and when the user started or reopened
it; switching to a sesh SHALL NOT count. The Active section SHALL be at the top of the session list unless the user
moved its panel. When the user has the Active section grouped by folder, the groups SHALL be in the order of their
most recent sesh, and the seshes in each group newest activity first. sesh SHALL NOT show a row of sesh tabs along the
top of the window. When no sesh is open, the Active section SHALL say so and how to open one.

#### Scenario: Three open seshes

- **GIVEN** the user started seshes A, B and C, in that order, and wrote nothing since
- **WHEN** the user looks at the session list
- **THEN** the Active section shows C, B and A, in that order, at the top of the list
- **AND** there are no sesh tabs along the top of the window

#### Scenario: A sesh is opened

- **GIVEN** seshes A and B are open
- **WHEN** the user opens sesh C
- **THEN** C appears at the top of the Active section

#### Scenario: A message moves a sesh up

- **GIVEN** seshes A and B are open, B above A
- **WHEN** the user sends a message to A's agent
- **THEN** A moves above B

#### Scenario: Switching is not activity

- **GIVEN** seshes A and B are open, B above A
- **WHEN** the user switches to A without writing anything
- **THEN** B stays above A

#### Scenario: Grouped by folder

- **GIVEN** the Active section is grouped by folder, and the user started A in "support", B in "vault" and C in
  "support", in that order, and wrote nothing since
- **WHEN** the user looks at the session list
- **THEN** the Active section shows the group "support" holding C then A, then the group "vault" holding B

#### Scenario: Nothing open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the session list
- **THEN** the Active section says no sesh is open and how to start one or reopen one from the list

### Requirement: A header names the shown sesh

The top of sesh's window SHALL show a head bar for the shown sesh only: its title and folder, its colour, whether its
conversation is running or has ended, and small buttons with tooltips, among them Do not disturb for this sesh and
close. New sesh, Do not disturb for all seshes, Notifications, Settings and Help SHALL be at its right end, and are all
it offers when no sesh is open. Buttons that open, float or dock a tab SHALL NOT be on the head bar.

#### Scenario: Switching changes the header

- **GIVEN** seshes A and B are open, A is shown
- **WHEN** the user switches to B
- **THEN** the header shows B's title, folder and colour, and nothing of A

#### Scenario: Close from the header

- **GIVEN** a sesh whose conversation has ended is shown
- **WHEN** the user closes it from the header
- **THEN** the sesh is closed, exactly as closing it from its Active entry

#### Scenario: Only the sesh's own buttons

- **GIVEN** a sesh is shown
- **WHEN** the user looks at the head bar
- **THEN** it shows the Do not disturb and close buttons for the sesh, then New sesh, Do not disturb, Notifications,
  Settings and Help
- **AND** it shows no button to open a terminal, a Markdown file, a web page or a bookmark, and none to float or dock

#### Scenario: No sesh open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the header
- **THEN** it offers New sesh, Do not disturb, Notifications, Settings and Help, and no sesh name or sesh buttons

### Requirement: A tab bar shows everything a sesh has open

Under the head bar, the shown sesh SHALL always show a tab bar, even when it has only its conversation. The tab bar SHALL
list the conversation first, then the sesh's terminals, Markdown files and web pages in the order they opened, so a new
tab of any kind is added at the end, and SHALL keep that order after a restart. Each tab SHALL show an icon for its kind
and its name, and have a tooltip.

#### Scenario: Only the conversation

- **GIVEN** a sesh with no terminals, Markdown files or web pages
- **WHEN** it is shown
- **THEN** the tab bar shows one tab, "Claude", and the "+" menu button

#### Scenario: New tabs go at the end

- **GIVEN** a sesh with a web page "notion.so" open
- **WHEN** the user opens a terminal
- **THEN** the tabs read "Claude", "notion.so", "Terminal 1"

#### Scenario: The order survives a restart

- **GIVEN** a sesh with the tabs "Claude", "notion.so", "Terminal 1"
- **WHEN** sesh restarts and brings the sesh back
- **THEN** the tabs read "Claude", "notion.so", "Terminal 1" again

#### Scenario: Each sesh has its own tabs

- **GIVEN** sesh A has a terminal and sesh B has only its conversation
- **WHEN** the user switches from A to B
- **THEN** the tab bar shows only "Claude"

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

### Requirement: Open a new tab from the tab bar's menu

At the end of the tab bar, a "+" button with a tooltip SHALL open a menu listing: a new terminal with each installed
shell, the default one marked; a Markdown file; "Web page or bookmark"; and the pinned bookmarks that apply to the
sesh's folder. Each item SHALL have a tooltip, naming its keyboard shortcut where it has one. The menu SHALL work with
the keyboard and close on Escape.

#### Scenario: The menu's items

- **GIVEN** PowerShell 7 is the default shell and "Release dashboard" is a pinned bookmark for every folder
- **WHEN** the user opens the "+" menu
- **THEN** it lists a terminal for each installed shell with PowerShell 7 marked as the default, a Markdown file, Web
  page or bookmark, and "Release dashboard"

#### Scenario: One click to a pinned bookmark

- **GIVEN** "Release dashboard" is pinned
- **WHEN** the user picks it in the "+" menu
- **THEN** the page opens in the shown sesh as a web tab

### Requirement: The Active order holds still while in use

While the pointer is over the Active section, or the keyboard is in it, its entries SHALL NOT change places, so the
user does not click or step onto a row that moved. A sesh opened meanwhile SHALL still show: at the top, or at the top
of its folder's group when grouped by folder. When the pointer and the keyboard have both left, the order SHALL catch
up.
The next and previous sesh shortcuts SHALL follow the order the Active section shows.

#### Scenario: Pointing at the list while an agent writes

- **GIVEN** seshes A and B are open, B above A, and the pointer is over the Active section
- **WHEN** A's agent writes a message
- **THEN** B stays above A while the pointer stays
- **AND** A moves above B once the pointer leaves the Active section

#### Scenario: Moving with the arrow keys while an agent writes

- **GIVEN** seshes A and B are open, B above A, the keyboard is on B's entry and the pointer is elsewhere
- **WHEN** A's agent writes a message
- **THEN** B stays above A and keeps the keyboard

#### Scenario: Next sesh follows what is shown

- **GIVEN** the Active section shows C, B and A, and B is shown
- **WHEN** the user presses the next sesh shortcut
- **THEN** A is shown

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

### Requirement: A split has one place in the Active section

The seshes of one split SHALL be next to each other in the Active section, in the order of their panes, at the place
their sesh with the newest activity would have. The rest of the order SHALL follow activity as before. When the Active
section is grouped by folder, the splits SHALL come first, newest activity first, and the folder groups SHALL hold the
seshes that are in no split. A search SHALL show the seshes of a split that match, still as a group.

#### Scenario: A split stays together

- **GIVEN** the Active section is a flat list showing D, C, B and A, in that order
- **WHEN** the user makes a split with A at the left and C at the right
- **THEN** the Active section shows D, then A and C together, then B

#### Scenario: A message moves the whole split

- **GIVEN** a split of A and C, and the Active section shows D, then A and C together, then B
- **WHEN** the user sends a message to C's agent
- **THEN** the Active section shows A and C together, then D, then B

#### Scenario: Grouped by folder

- **GIVEN** a split of A in "support" and B in "vault", a sesh C in "support" in no split, and the Active section is
  grouped by folder
- **WHEN** the user looks at the Active section
- **THEN** it shows the split of A and B first, then the group "support" holding C
- **AND** there is no "vault" group, as B is in the split

#### Scenario: A sesh leaves its split

- **GIVEN** a split of A and C shown together in the Active section
- **WHEN** the user takes C out of the split
- **THEN** A and C are each at the place their own activity gives them

#### Scenario: A search matches one sesh of a split

- **GIVEN** a split of "Fix login" and "Write docs"
- **WHEN** the user searches the list for "login"
- **THEN** the Active section shows the split's group holding "Fix login" only
