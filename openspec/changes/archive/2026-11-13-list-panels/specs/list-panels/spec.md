## ADDED Requirements

### Requirement: The list is made of panels

The session list SHALL show its sections Active, Pinned and Folders as panels, each with a title bar naming it and
keeping the section's own buttons. The Hidden section SHALL stay inside the Folders panel. Out of the box the panels
SHALL be stacked in the order Active, Pinned, Folders, with Folders the tallest. A panel taller than its place SHALL
scroll on its own. The title's hover text SHALL say it can be dragged to make a tab or move it, and right-clicked for
more.

#### Scenario: Out of the box

- **GIVEN** the user never changed the panels
- **WHEN** the user looks at the session list
- **THEN** it shows the panels Active, Pinned and Folders stacked in that order
- **AND** Folders is the tallest

#### Scenario: A long panel scrolls on its own

- **GIVEN** twenty open seshes and a short Active panel
- **WHEN** the user scrolls the Active panel
- **THEN** its entries scroll and the Pinned and Folders panels stay where they are

#### Scenario: Help on the title

- **WHEN** the user rests the pointer on a panel's title
- **THEN** the hover text says it can be dragged to make a tab or move the panel, and right-clicked for more

### Requirement: Change a panel's height

Between two stacked panels the list SHALL show a bar. Dragging it SHALL make the panel on one side taller and the panel
on the other side shorter by the same amount. The user SHALL be able to focus the bar with the keyboard and change the
heights with the up and down arrow keys. No panel SHALL become shorter than its title bar and a little of its content.
The bar SHALL have hover text saying how to use it.

#### Scenario: Drag the bar

- **GIVEN** Active, Pinned and Folders stacked
- **WHEN** the user drags the bar between Pinned and Folders up
- **THEN** Pinned gets shorter and Folders gets taller by the same amount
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

- **GIVEN** Active, Pinned and Folders stacked
- **WHEN** the user drags Folders' title onto the middle of Pinned
- **THEN** Pinned and Folders are tabs in one place below Active
- **AND** the Folders tab is chosen

#### Scenario: From the menu

- **GIVEN** Active, Pinned and Folders stacked
- **WHEN** the user right-clicks Pinned's title and picks "Make a tab with the panel above"
- **THEN** Active and Pinned are tabs in one place, with Folders below

#### Scenario: All three as tabs

- **GIVEN** Active and Pinned are tabs, with Folders below
- **WHEN** the user drags Folders' title onto the Active and Pinned tabs
- **THEN** all three are tabs in one place filling the list

#### Scenario: Choose a tab

- **GIVEN** Pinned and Folders are tabs and Pinned is chosen
- **WHEN** the user clicks the Folders tab
- **THEN** the folder groups and the search are shown in that place

#### Scenario: Where it lands

- **WHEN** the user drags a panel's title over another panel
- **THEN** the list marks that panel as a whole when dropping makes a tab
- **AND** marks the top or bottom edge when dropping stacks the panel there

### Requirement: Take a panel out of the tabs and move panels

The user SHALL be able to take a tab out of its group, by dragging it to the top or bottom edge of a panel, or with
"Move out of the tabs" in its menu, which stacks it right below its group. The menu SHALL also offer "Move up" and "Move
down", which move a panel, or a whole group of tabs, one place up or down the stack. Menu items that cannot apply SHALL
not be offered, for example "Move up" on the top panel.

#### Scenario: Move out of the tabs

- **GIVEN** Pinned and Folders are tabs below Active
- **WHEN** the user right-clicks the Pinned tab and picks "Move out of the tabs"
- **THEN** Active, Folders and Pinned are stacked in that order

#### Scenario: Drag a tab out

- **GIVEN** Pinned and Folders are tabs below Active
- **WHEN** the user drags the Folders tab to the bottom edge of the tabs
- **THEN** Active, Pinned and Folders are stacked in that order

#### Scenario: Move a panel up

- **GIVEN** Active, Pinned and Folders stacked
- **WHEN** the user picks "Move up" on Folders
- **THEN** the order is Active, Folders, Pinned

#### Scenario: Nothing to move to

- **GIVEN** Active is the top panel
- **WHEN** the user opens the menu on Active's title
- **THEN** it offers neither "Move up" nor "Make a tab with the panel above"

### Requirement: The panel layout is kept

The order of the panels, which panels are tabs together, the chosen tab of each group and each place's height SHALL be
kept when sesh is closed and opened again. A saved layout that names a panel sesh does not know SHALL ignore it, and one
that misses a panel SHALL show it in its place out of the box, so every panel always shows exactly once.

#### Scenario: Kept across a restart

- **GIVEN** the user made Pinned and Folders tabs below Active, chose Pinned and made Active taller
- **WHEN** sesh is closed and opened again
- **THEN** the list shows Active, then Pinned and Folders as tabs with Pinned chosen, and Active as tall as before

#### Scenario: A layout from before panels

- **GIVEN** a saved list layout from a version of sesh without panels
- **WHEN** sesh starts
- **THEN** the panels show out of the box, and the list keeps its width, its collapsed groups and what was hidden

### Requirement: Reset the panel layout

The menu on every panel's title and tab SHALL offer "Reset panel layout", which puts the panels back as they are out of
the box: stacked in the order Active, Pinned, Folders, with their first heights. It SHALL NOT change anything else, such
as the list's width, collapsed groups or what is hidden.

#### Scenario: Reset

- **GIVEN** all three panels are tabs
- **WHEN** the user picks "Reset panel layout"
- **THEN** Active, Pinned and Folders are stacked again in that order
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

The search box SHALL stay at the top of the Folders panel and SHALL keep narrowing both the folder groups and the pinned
folders, as before. When a search narrows the pinned folders and the search box is not in view, because Folders is a
tab that is not chosen, the Pinned panel SHALL say it is narrowed by the search and offer to clear it. The search
shortcut SHALL bring the Folders panel into view and put the keyboard in the search box.

#### Scenario: Pinned narrowed while Folders is another tab

- **GIVEN** Pinned and Folders are tabs and the user searched for "refund" in Folders
- **WHEN** the user chooses the Pinned tab
- **THEN** the pins list only matching entries and Pinned says it is narrowed by the search "refund"
- **AND** clearing it there shows every entry again

#### Scenario: The search shortcut

- **GIVEN** Pinned and Folders are tabs and Pinned is chosen
- **WHEN** the user presses the search shortcut
- **THEN** the Folders tab is chosen and the keyboard is in the search box
