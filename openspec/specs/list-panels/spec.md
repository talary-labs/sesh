# list-panels Specification

## Purpose

The session list is made of panels (Active, Pinned and Conversations) that the user arranges: stacked with bars to
share the height, or put together as tabs in the order they choose. The arrangement is kept after a restart.

## Requirements

### Requirement: The list is made of panels

The session list SHALL show its sections Active, Pinned and Conversations as panels, each with a title bar naming it and
keeping the section's own buttons. The Hidden section SHALL stay inside the Conversations panel, at its bottom, wherever the
Conversations panel is and whether or not it is a tab. Out of the box the panels SHALL be stacked in the order Active, Pinned,
Conversations, with Conversations the tallest. A panel taller than its place SHALL scroll on its own. The title's hover text SHALL
say it can be dragged to make a tab or move it, and right-clicked for more.

#### Scenario: Out of the box

- **GIVEN** the user never changed the panels
- **WHEN** the user looks at the session list
- **THEN** it shows the panels Active, Pinned and Conversations stacked in that order
- **AND** Conversations is the tallest

#### Scenario: A long panel scrolls on its own

- **GIVEN** twenty open seshes and a short Active panel
- **WHEN** the user scrolls the Active panel
- **THEN** its entries scroll and the Pinned and Conversations panels stay where they are

#### Scenario: Help on the title

- **WHEN** the user rests the pointer on a panel's title
- **THEN** the hover text says it can be dragged to make a tab or move the panel, and right-clicked for more

#### Scenario: Conversations as a tab

- **GIVEN** Pinned and Conversations are tabs and Conversations is chosen
- **WHEN** the user looks at the Conversations tab
- **THEN** the Hidden title shows at its bottom

### Requirement: Change a panel's height

Between two stacked panels the list SHALL show a bar. Dragging it SHALL make the panel on one side taller and the panel
on the other side shorter by the same amount. The user SHALL be able to focus the bar with the keyboard and change the
heights with the up and down arrow keys. No panel SHALL become shorter than its title bar and a little of its content.
The bar SHALL have hover text saying how to use it.

#### Scenario: Drag the bar

- **GIVEN** Active, Pinned and Conversations stacked
- **WHEN** the user drags the bar between Pinned and Conversations up
- **THEN** Pinned gets shorter and Conversations gets taller by the same amount
- **AND** Active keeps its height

#### Scenario: With the keyboard

- **GIVEN** the keyboard is on the bar between Active and Pinned
- **WHEN** the user presses the down arrow
- **THEN** Active gets taller and Pinned gets shorter

#### Scenario: A panel cannot vanish

- **WHEN** the user drags a bar as far as it goes
- **THEN** the panel it shrinks still shows its title bar and some of its content

### Requirement: Put panels together as tabs

The user SHALL be able to put two or three panels in one place as tabs, in any combination, by dragging a panel's
title or tab onto another panel, or with "Make a tab with the panel above" and "Make a tab with the panel below" in the
menu on a panel's title or tab. A group of tabs SHALL show the chosen panel's content and buttons, and clicking a tab
SHALL choose it. While dragging, the list SHALL show where the panel will land and whether it becomes a tab.

#### Scenario: Drag a panel onto another

- **GIVEN** Active, Pinned and Conversations stacked
- **WHEN** the user drags Conversations' title onto the middle of Pinned
- **THEN** Pinned and Conversations are tabs in one place below Active
- **AND** the Conversations tab is chosen

#### Scenario: From the menu

- **GIVEN** Active, Pinned and Conversations stacked
- **WHEN** the user right-clicks Pinned's title and picks "Make a tab with the panel above"
- **THEN** Active and Pinned are tabs in one place, with Conversations below

#### Scenario: All three as tabs

- **GIVEN** Active and Pinned are tabs, with Conversations below
- **WHEN** the user drags Conversations' title onto the Active and Pinned tabs
- **THEN** all three are tabs in one place filling the list

#### Scenario: Choose a tab

- **GIVEN** Pinned and Conversations are tabs and Pinned is chosen
- **WHEN** the user clicks the Conversations tab
- **THEN** the folder groups and the search are shown in that place

#### Scenario: Where it lands

- **WHEN** the user drags a panel's title over another panel
- **THEN** the list marks that panel as a whole when dropping makes a tab
- **AND** marks the top or bottom edge when dropping stacks the panel there

### Requirement: Take a panel out of the tabs and move panels

The user SHALL be able to take a tab out of its group, by dragging it to the top or bottom edge of a panel, or with
"Move out of the tabs" in its menu, which stacks it right below its group. The menu SHALL also offer "Move up" and "Move
down", which move a panel, or a whole group of tabs, one place up or down the stack.

#### Scenario: Move out of the tabs

- **GIVEN** Pinned and Conversations are tabs below Active
- **WHEN** the user right-clicks the Pinned tab and picks "Move out of the tabs"
- **THEN** Active, Conversations and Pinned are stacked in that order

#### Scenario: Drag a tab out

- **GIVEN** Pinned and Conversations are tabs below Active
- **WHEN** the user drags the Conversations tab to the bottom edge of the tabs
- **THEN** Active, Pinned and Conversations are stacked in that order

#### Scenario: Move a panel up

- **GIVEN** Active, Pinned and Conversations stacked
- **WHEN** the user picks "Move up" on Conversations
- **THEN** the order is Active, Conversations, Pinned

#### Scenario: Nothing to move to

- **GIVEN** Active is the top panel
- **WHEN** the user opens the menu on Active's title
- **THEN** it offers neither "Move up" nor "Make a tab with the panel above"

### Requirement: The panel layout is kept

The order of the panels, which panels are tabs together, the chosen tab of each group and each place's height SHALL be
kept when sesh is closed and opened again. A saved layout that names a panel sesh does not know SHALL ignore it, and one
that misses a panel SHALL show it in its place out of the box, so every panel always shows exactly once.

#### Scenario: Kept across a restart

- **GIVEN** the user made Pinned and Conversations tabs below Active, chose Pinned and made Active taller
- **WHEN** sesh is closed and opened again
- **THEN** the list shows Active, then Pinned and Conversations as tabs with Pinned chosen, and Active as tall as before

#### Scenario: A layout from before panels

- **GIVEN** a saved list layout from a version of sesh without panels
- **WHEN** sesh starts
- **THEN** the panels show out of the box, and the list keeps its width, its collapsed groups and what was hidden

### Requirement: Reset the panel layout

The menu on every panel's title and tab SHALL offer "Reset panel layout", which puts the panels back as they are out of
the box: stacked in the order Active, Pinned, Conversations, with their first heights. It SHALL NOT change anything else, such
as the list's width, collapsed groups or what is hidden.

#### Scenario: Reset

- **GIVEN** all three panels are tabs
- **WHEN** the user picks "Reset panel layout"
- **THEN** Active, Pinned and Conversations are stacked again in that order
- **AND** the collapsed folder groups stay collapsed

### Requirement: Panels and the hidden list

Hiding the list SHALL keep the Active panel in view on its own, filling the list's height, wherever it was and whether
or not it was a tab. Showing the list again SHALL bring back the panels as they were.

#### Scenario: Active was a tab

- **GIVEN** Active and Pinned are tabs, with Pinned chosen
- **WHEN** the user hides the list
- **THEN** only the Active panel shows, listing the open seshes

#### Scenario: Show the list again

- **GIVEN** the list is hidden
- **WHEN** the user shows it again
- **THEN** the panels are back in the same order, tabs and heights

### Requirement: The search with panels

The search box SHALL be at the top of the session list, above every panel, and SHALL stay in view however the panels
are stacked or joined as tabs. It SHALL narrow every panel. The search shortcut SHALL show the list if it is hidden and
put the keyboard in the search box. A panel SHALL no longer need to say that a search in another panel narrows it.

#### Scenario: Pinned narrowed while Conversations is another tab

- **GIVEN** Pinned and Conversations are tabs, Pinned is chosen, and the user types "refund" in the search box
- **WHEN** the user looks at the Pinned tab
- **THEN** the pins list only matching entries, and the search box with "refund" is in view above the panels

#### Scenario: The search shortcut

- **GIVEN** Pinned and Conversations are tabs and Pinned is chosen
- **WHEN** the user presses the search shortcut
- **THEN** the keyboard is in the search box at the top of the list, and Pinned stays chosen

### Requirement: Each panel counts its matches

While a search is typed, each panel's title, or its tab, SHALL show how many of its entries match, with hover text
saying so. A panel with no matches SHALL say so in its place, naming the search: no open sesh, no pinned conversation,
or nothing in the folder groups matches it. Without a search, the panels show their usual titles and counts.

#### Scenario: Counts while searching

- **GIVEN** one open sesh, one pinned conversation and three entries in the folder groups match "refund"
- **WHEN** the user types "refund"
- **THEN** the titles show 1 for Active, 1 for Pinned and 3 for Conversations

#### Scenario: A panel with no matches

- **GIVEN** no open sesh matches "invoice" but a closed one in the folder groups does
- **WHEN** the user types "invoice"
- **THEN** the Active panel says no open sesh matches "invoice"
- **AND** the Conversations panel lists the closed sesh

#### Scenario: Counts on tabs

- **GIVEN** Pinned and Conversations are tabs
- **WHEN** the user types "refund"
- **THEN** each tab shows its own number of matches

### Requirement: Put the tabs of a group in order

The user SHALL be able to drag a tab onto another tab of the same group: dropped on that tab's left half it goes just
before it, and on its right half just after it. While the tab is dragged over another tab, a line SHALL show where it
will land. The chosen tab SHALL stay chosen. A drop that would change nothing SHALL show no line and do nothing.

#### Scenario: Drag a tab before another

- **GIVEN** a group with the tabs Active, Pinned and Conversations in that order, with Active chosen
- **WHEN** the user drags the Conversations tab onto the left half of the Active tab
- **THEN** a line shows at the left of the Active tab while dragging
- **AND** after the drop the tabs are Conversations, Active and Pinned, and Active is still chosen

#### Scenario: Drag a tab after another

- **GIVEN** a group with the tabs Active, Pinned and Conversations in that order
- **WHEN** the user drags the Active tab onto the right half of the Pinned tab
- **THEN** the tabs are Pinned, Active and Conversations

#### Scenario: A drop that changes nothing

- **GIVEN** a group with the tabs Active and Pinned in that order
- **WHEN** the user drags the Active tab over the left half of the Pinned tab
- **THEN** no line shows, and the order stays as it is

### Requirement: Join a group at a chosen position

A panel or a tab dragged from another place onto a tab of a group SHALL join that group just before or after that tab,
by the half it is dropped on, and SHALL be the chosen tab. A drop on the rest of the group SHALL do what it did before:
on the body it joins as the last tab.

#### Scenario: Join in the middle

- **GIVEN** a group with the tabs Active and Pinned, and Conversations in a place of its own
- **WHEN** the user drags the Conversations title onto the left half of the Pinned tab
- **THEN** the tabs are Active, Conversations and Pinned, and Conversations is chosen

#### Scenario: Join at the end as before

- **GIVEN** a group with the tabs Active and Pinned, and Conversations in a place of its own
- **WHEN** the user drags the Conversations title onto the body of the group
- **THEN** the tabs are Active, Pinned and Conversations

### Requirement: Order the tabs without a mouse

The panel menu of a tab in a group SHALL have "Move left" and "Move right", which swap the tab with the tab at that
side. At the first tab "Move left", and at the last tab "Move right", SHALL be shown but not usable, and say why. The
chosen tab SHALL stay chosen. The tooltip of a title or tab SHALL say that a panel can be dropped on a tab to put it
before or after that tab.

#### Scenario: Move right from the menu

- **GIVEN** a group with the tabs Active, Pinned and Conversations in that order
- **WHEN** the user opens the panel menu of the Active tab with the keyboard and chooses "Move right"
- **THEN** the tabs are Pinned, Active and Conversations

#### Scenario: At the end

- **WHEN** the user opens the panel menu of the last tab of a group
- **THEN** "Move right" is shown but cannot be chosen

### Requirement: The order of the tabs is kept

The order of the tabs in each group SHALL be kept after sesh restarts, with the rest of the panel layout.

#### Scenario: After a restart

- **GIVEN** the user put the tabs of a group in the order Conversations, Active, Pinned
- **WHEN** sesh is closed and started again
- **THEN** the tabs are in that order

### Requirement: The panel menu offers what applies

Panel menu items that cannot apply SHALL not be offered, for example "Move up" on the top panel. The one exception is
"Move left" and "Move right" of a tab in a group: both SHALL always be listed for such a tab, and the one that cannot
apply at an end of the group SHALL be shown but not usable, and say why.

#### Scenario: A tab at the end of its group

- **GIVEN** a group with the tabs Active and Pinned in that order
- **WHEN** the user opens the menu on the Pinned tab
- **THEN** "Move left" can be chosen, and "Move right" is listed but cannot be chosen

### Requirement: The top edge of a group of tabs stacks above it

A panel dragged to the very top edge of a group of tabs SHALL be stacked above the group, also when the pointer is over
one of its tabs and however short the group is. The list SHALL mark the top edge while the panel is held there. Below
that edge, a tab SHALL take the panel before or after itself as before.

#### Scenario: A short group whose tabs fill the strip

- **GIVEN** Active and Pinned are tabs in a short place at the top, and Conversations is below them
- **WHEN** the user drags the Conversations title to the very top of the Pinned tab
- **THEN** the list marks the top edge of the group
- **AND** after the drop Conversations is stacked above the tabs
