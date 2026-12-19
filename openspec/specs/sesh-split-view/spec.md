# sesh-split-view Specification

## Purpose

Showing two to six open seshes together in sesh's window as a split: how the user makes one, lays it out, resizes
and swaps its panes, takes a sesh out of it, and tells which pane has the keyboard.

## Requirements

### Requirement: A split shows two to six seshes together

sesh SHALL be able to show two to six open seshes together, as a split, in the place where it shows one sesh. Each
sesh of a split SHALL have its own pane. A pane SHALL show its sesh as sesh shows a sesh on its own: its tab bar, its
conversation, terminals and Markdown files, what its agent asked to open, and its notes. A sesh SHALL be in one split
at most. Several splits SHALL be able to exist at once, and the window SHALL show one split or one sesh at a time.

#### Scenario: Two seshes side by side

- **GIVEN** a split of seshes A and B
- **WHEN** the split is shown
- **THEN** A and B each show in a pane of their own, both in view at once
- **AND** each pane has its sesh's tab bar and shows that sesh's shown tab

#### Scenario: Both agents keep writing

- **GIVEN** a split of seshes A and B is shown, and both agents are working
- **WHEN** both agents write
- **THEN** both panes show the new output as it arrives

#### Scenario: A tab is used inside a pane

- **GIVEN** a split of seshes A and B is shown, and A has a terminal tab
- **WHEN** the user clicks the terminal tab in A's tab bar
- **THEN** A's pane shows the terminal, and B's pane is unchanged

#### Scenario: A sesh outside the split

- **GIVEN** a split of seshes A and B, and an open sesh C that is in no split
- **WHEN** the user switches to C
- **THEN** C shows on its own, filling the place the split took
- **AND** the split of A and B still exists

#### Scenario: A tab of a pane floats

- **GIVEN** a split of seshes A and B is shown
- **WHEN** the user floats A's conversation in a window of its own
- **THEN** the conversation floats as it does for a sesh shown alone, and A's pane says that it floats

### Requirement: Make a split by dropping a sesh on the shown sesh

The user SHALL be able to drag an open sesh's entry from the Active section and drop it on the sesh the window shows.
While it is dragged over that sesh, sesh SHALL mark a left, a right and a bottom zone, each saying what a drop there
does. A drop at the left or right SHALL make two columns with the dropped sesh on that side. A drop at the bottom SHALL
make two rows with the dropped sesh below. The dropped sesh SHALL hold the keyboard.

#### Scenario: Drop at the right

- **GIVEN** sesh A is shown on its own, and sesh B is open
- **WHEN** the user drags B's Active entry onto the right zone of A and drops it
- **THEN** A and B show as two columns, A at the left
- **AND** typing goes to B

#### Scenario: Drop at the left

- **GIVEN** sesh A is shown on its own, and sesh B is open
- **WHEN** the user drags B's Active entry onto the left zone of A and drops it
- **THEN** A and B show as two columns, B at the left

#### Scenario: Drop at the bottom

- **GIVEN** sesh A is shown on its own, and sesh B is open
- **WHEN** the user drags B's Active entry onto the bottom zone and drops it
- **THEN** A and B show as two rows, A above B

#### Scenario: The zones show only during the drag

- **GIVEN** sesh A is shown on its own, and sesh B is open
- **WHEN** the user drags B's Active entry over A, and then lets go outside sesh's window
- **THEN** the zones showed while B was over A, are gone after the drag, and nothing else changed

#### Scenario: The shown sesh dragged onto itself

- **GIVEN** sesh A is shown on its own
- **WHEN** the user drags A's own Active entry over A
- **THEN** no zone shows, and a drop changes nothing

#### Scenario: Files dragged onto a terminal

- **GIVEN** a sesh is shown
- **WHEN** the user drags files from the file manager over its terminal
- **THEN** no split zone shows, and dropping the files pastes their paths as before

### Requirement: Add a sesh to the shown split

While the user drags an open sesh's Active entry over a shown split, each pane SHALL mark a left and a right half, and
the split a zone along its bottom, each saying what a drop there does. A drop on a half SHALL put the sesh just before
or after that pane and keep the layout. A drop on the bottom zone SHALL put the sesh last and show the split tiled. A
sesh that was in another split SHALL leave it.

#### Scenario: After a pane

- **GIVEN** a split of A and B in two columns is shown, and sesh C is open
- **WHEN** the user drags C's Active entry onto the right half of A's pane and drops it
- **THEN** the split shows A, C and B as three columns, in that order

#### Scenario: Before the first pane

- **GIVEN** a split of A and B in two columns is shown, and sesh C is open
- **WHEN** the user drags C's Active entry onto the left half of A's pane and drops it
- **THEN** the split shows C, A and B as three columns, in that order

#### Scenario: Across the bottom

- **GIVEN** a split of A and B in two columns is shown, and sesh C is open
- **WHEN** the user drags C's Active entry onto the bottom zone and drops it
- **THEN** A and B show as two columns with C across the bottom

#### Scenario: A sesh moves from one split to another

- **GIVEN** a split of A and B is shown, and a split of C and D exists
- **WHEN** the user drags D's Active entry onto the right half of B's pane and drops it
- **THEN** the shown split holds A, B and D
- **AND** C is a sesh on its own again

#### Scenario: A sesh of the shown split is moved

- **GIVEN** a split of A, B and C in three columns is shown
- **WHEN** the user drags A's Active entry onto the right half of C's pane and drops it
- **THEN** the split shows B, C and A, in that order

### Requirement: Make a split without dragging

The right-click menu of an open sesh's Active entry, which the keyboard can open, SHALL offer to show that sesh beside
the shown sesh. The result SHALL be the same as a drop on the right of the shown sesh, or on the right half of the pane
with the keyboard. For a sesh in a split the menu SHALL offer to take it out of the split, and for every other split
it SHALL offer to add the sesh to that split. An item that cannot be used SHALL say why.

#### Scenario: From the menu

- **GIVEN** sesh A is shown on its own, and sesh B is open
- **WHEN** the user opens the menu of B's Active entry and chooses to show it beside the shown sesh
- **THEN** A and B show as two columns, A at the left, and typing goes to B

#### Scenario: Into another split from the menu

- **GIVEN** a split of A and B, and a sesh C in no split and not shown
- **WHEN** the user opens the menu of C's Active entry and chooses to add it to the split with A and B
- **THEN** the split holds A, B and C

#### Scenario: The menu of the shown sesh

- **GIVEN** sesh A is shown on its own
- **WHEN** the user opens the menu of A's own Active entry
- **THEN** the item to show it beside the shown sesh cannot be used, and says that this sesh is the shown one

### Requirement: A split holds six seshes at most

A split SHALL hold no more than six seshes. While the user drags a seventh sesh over a split of six, sesh SHALL show,
in place of the zones, that a split holds six seshes at most, and a drop SHALL change nothing. The menu item to show a
sesh beside the shown sesh SHALL be unusable then and SHALL say the same.

#### Scenario: A seventh sesh is refused

- **GIVEN** a split of six seshes is shown, and a seventh sesh G is open
- **WHEN** the user drags G's Active entry over the split
- **THEN** sesh shows that a split holds six seshes at most, and no zone
- **AND** dropping G there leaves the split and G as they were

#### Scenario: A sesh of the full split is moved

- **GIVEN** a split of six seshes is shown
- **WHEN** the user drags the Active entry of one of its seshes over another pane
- **THEN** the zones show, as the sesh is already in the split and can be moved within it

### Requirement: Two layouts, columns and tiled

A split SHALL have two layouts. In columns, every pane is a column, side by side. Tiled, the panes are in two rows: the
top row holds half of the panes, rounded up, and the bottom row holds the rest and fills the whole width. So two panes
tiled are one above the other, three are two columns with the third across the bottom, four are two over two, five are
three over two, and six are three over three. The panes SHALL keep their order in both layouts: left to right, the top
row first.

#### Scenario: Three panes tiled

- **GIVEN** a split of A, B and C
- **WHEN** it is shown tiled
- **THEN** A and B show as two columns with C across the whole bottom

#### Scenario: Five panes tiled

- **GIVEN** a split of A, B, C, D and E
- **WHEN** it is shown tiled
- **THEN** A, B and C show in the top row, and D and E in the bottom row, each half as wide as the split

#### Scenario: Six panes in columns

- **GIVEN** a split of six seshes, in a window wide enough for six columns
- **WHEN** it is shown in columns
- **THEN** the six panes show side by side in their order

#### Scenario: A sesh joins a tiled split

- **GIVEN** a split of A, B and C shown tiled
- **WHEN** sesh D is dropped on the right half of C's pane
- **THEN** A and B show in the top row and C and D in the bottom row

### Requirement: Switch the layout with one button

While a split is shown, the bar at the top of the window SHALL have one button, with text, an icon and a tooltip, that
switches the shown split between columns and tiled. The button SHALL show the layout the split is in, and its tooltip
SHALL say which layout a click gives. The choice SHALL
belong to that split and SHALL be kept with it. The button SHALL NOT show when no split is shown.

#### Scenario: Columns to tiled

- **GIVEN** a split of A, B and C shown as three columns
- **WHEN** the user clicks the layout button
- **THEN** A and B show as two columns with C across the bottom
- **AND** the button now shows tiled, and its tooltip says a click gives columns

#### Scenario: Back to columns

- **GIVEN** a split of A, B, C and D shown tiled, two over two
- **WHEN** the user clicks the layout button
- **THEN** A, B, C and D show as four columns, in that order

#### Scenario: Two columns to two rows

- **GIVEN** a split of A and B shown as two columns
- **WHEN** the user clicks the layout button
- **THEN** A shows above B, each as wide as the split

#### Scenario: No split shown

- **GIVEN** a sesh in no split is shown
- **WHEN** the user looks at the bar at the top of the window
- **THEN** it has no layout button

### Requirement: A split fits a small window

A pane has a least width and a least height at which its tab bar and a terminal still work. When a split set to
columns cannot give every pane its least width, sesh SHALL show it tiled until the window is wide enough again, and the
layout button SHALL say so and keep the user's choice. When a tiled split cannot give every pane its least size, every
pane SHALL still show, each with its share of the space. sesh SHALL NOT hide a pane or refuse a sesh for lack of room.

#### Scenario: Six columns in a narrow window

- **GIVEN** a split of six seshes set to columns, in a window too narrow for six panes of the least width
- **WHEN** the split is shown
- **THEN** it shows tiled, three over three
- **AND** the layout button says the window is too narrow for columns

#### Scenario: The window is made wider

- **GIVEN** a split of six seshes set to columns and shown tiled because the window is narrow
- **WHEN** the user makes the window wide enough for six panes of the least width
- **THEN** the split shows as six columns

#### Scenario: A very small window

- **GIVEN** a split of six seshes shown tiled, in a window too small to give each pane its least size
- **WHEN** the user looks at the split
- **THEN** all six panes show, each smaller than the least size, and none is hidden

### Requirement: Resize the panes

Between two panes side by side, and between the two rows, there SHALL be a bar the user can drag to share the space. A
double-click on a bar SHALL make the two sides it parts equal again. A bar SHALL NOT be dragged so far that a pane goes
below its least size. A bar SHALL also work from the keyboard, and SHALL have a tooltip saying how to use it. The
terminals in the panes SHALL fit their new size, as they do when sesh's window is resized.

#### Scenario: Drag the bar between two columns

- **GIVEN** a split of A and B in two equal columns
- **WHEN** the user drags the bar between them to the left
- **THEN** A's pane is narrower and B's pane is wider
- **AND** the text in both terminals fills its pane, with no part cut off

#### Scenario: Only the two neighbours change

- **GIVEN** a split of A, B, C and D in four equal columns
- **WHEN** the user drags the bar between B and C to the right
- **THEN** B is wider and C is narrower, and A and D keep their width

#### Scenario: Double-click makes them equal

- **GIVEN** a split of A and B where A's pane is narrower than B's
- **WHEN** the user double-clicks the bar between them
- **THEN** both panes have the same width

#### Scenario: The least size

- **GIVEN** a split of A and B in two columns
- **WHEN** the user drags the bar as far to the left as it goes
- **THEN** A's pane stops at its least width and is still usable

#### Scenario: The bar between the rows

- **GIVEN** a split of five seshes shown tiled, three over two
- **WHEN** the user drags the bar between the rows upwards
- **THEN** the two panes of the bottom row are taller, and the three of the top row are shorter

#### Scenario: Each row has its own bars

- **GIVEN** a split of A, B, C and D shown tiled, two over two
- **WHEN** the user drags the bar between A and B
- **THEN** A and B change width, and C and D do not

#### Scenario: Resize with the keyboard

- **GIVEN** a split of A and B in two columns, and the keyboard is on the bar between them
- **WHEN** the user presses the left arrow key
- **THEN** A's pane is a little narrower

#### Scenario: The window is made smaller

- **GIVEN** a split of A and B where A has one third of the width
- **WHEN** the user makes sesh's window narrower
- **THEN** A still has one third of the width

### Requirement: Sizes are kept with the split

A split SHALL keep the sizes the user gave its panes while the user shows other seshes and comes back. When the split's
layout changes, or a sesh joins, leaves or is moved within it, its panes SHALL share the space equally again.

#### Scenario: Away and back

- **GIVEN** a split of A and B where A has one third of the width, and a sesh C in no split
- **WHEN** the user switches to C and back to A
- **THEN** A still has one third of the width

#### Scenario: A third sesh joins

- **GIVEN** a split of A and B where A has one third of the width
- **WHEN** sesh C joins the split as a third column
- **THEN** the three columns have the same width

### Requirement: Swap two panes

The user SHALL be able to drag a pane by its header and drop it on another pane of the split, and the two seshes SHALL
change places. While dragging, the pane under the pointer SHALL be marked as the one to swap with. The layout and the
sizes of the places SHALL stay as they were, and the dragged sesh SHALL hold the keyboard after the drop.

#### Scenario: Swap two columns

- **GIVEN** a split showing A at the left and B at the right
- **WHEN** the user drags A's pane header and drops it on B's pane
- **THEN** B shows at the left and A at the right

#### Scenario: Swap with the bottom pane

- **GIVEN** a split showing A and B as two columns with C across the bottom
- **WHEN** the user drags C's pane header and drops it on A's pane
- **THEN** C and B show as two columns with A across the bottom

#### Scenario: Sizes stay with the places

- **GIVEN** a split showing A at the left with one third of the width, and B at the right
- **WHEN** the user drags A's pane header and drops it on B's pane
- **THEN** B shows at the left with one third of the width

#### Scenario: Dropped on its own pane

- **GIVEN** a split of A and B
- **WHEN** the user drags A's pane header and drops it on A's own pane
- **THEN** nothing changes

### Requirement: A pane has a small header

Each pane of a split SHALL have a header one line high showing its sesh's colour, its name, and what its agent is
doing as its Active entry shows it. The header SHALL have a button with a tooltip that takes the sesh out of the split.
The header's tooltip SHALL say that it can be dragged onto another pane to swap them. A sesh shown on its own SHALL
have no pane header.

#### Scenario: The header names the sesh

- **GIVEN** a split of sesh A, named "Fix login", and sesh B
- **WHEN** the split is shown
- **THEN** A's pane header shows "Fix login" and A's colour

#### Scenario: The agent works in a pane

- **GIVEN** a split of A and B is shown
- **WHEN** B's agent starts working
- **THEN** B's pane header shows the working icon, as B's Active entry does

#### Scenario: A sesh on its own

- **GIVEN** a sesh in no split is shown
- **WHEN** the user looks at it
- **THEN** it has its tab bar at the top and no pane header

### Requirement: One pane has the keyboard

Exactly one pane of the shown split SHALL have the keyboard. Its header SHALL be filled with its sesh's colour, and the
other pane headers SHALL NOT be, so the pane is plain to see. The bar at the top of the window SHALL name the sesh of
that pane, and its buttons for one sesh SHALL act on that sesh. Shortcuts that act on the shown sesh SHALL act on that
sesh. Clicking in a pane or on its sesh's Active entry SHALL give that pane the keyboard.

#### Scenario: Click in another pane

- **GIVEN** a split of A and B is shown, and A has the keyboard
- **WHEN** the user clicks in B's terminal
- **THEN** typing goes to B's agent
- **AND** B's pane header is filled with B's colour and A's is not
- **AND** the bar at the top of the window names B

#### Scenario: Click an Active entry of the split

- **GIVEN** a split of A and B is shown, and A has the keyboard
- **WHEN** the user clicks B's Active entry
- **THEN** the split stays shown and typing goes to B's agent

#### Scenario: Come back to a split

- **GIVEN** a split of A and B, and a sesh C in no split is shown
- **WHEN** the user clicks B's Active entry
- **THEN** the split of A and B is shown and typing goes to B's agent

#### Scenario: Close from the top bar

- **GIVEN** a split of A and B is shown, and B has the keyboard
- **WHEN** the user presses the close-sesh shortcut and confirms
- **THEN** B is closed and A is not

#### Scenario: A new terminal by shortcut

- **GIVEN** a split of A and B is shown, and B has the keyboard
- **WHEN** the user presses the new-terminal shortcut
- **THEN** the terminal opens as a tab of B, in B's pane

### Requirement: Move the keyboard between panes with the keyboard

sesh SHALL have a shortcut to give the keyboard to the next pane of the shown split and one for the previous pane, in
the order of the panes (left to right, the top row first), going round at the ends. The help SHALL list both. The
next-sesh and previous-sesh shortcuts SHALL keep following the order of the Active section, and SHALL move between the
panes of a split when its seshes are next to each other there.

#### Scenario: Next pane

- **GIVEN** a split of A, B and C in three columns is shown, and A has the keyboard
- **WHEN** the user presses the next-pane shortcut
- **THEN** typing goes to B's agent

#### Scenario: Round at the end

- **GIVEN** a split of A, B and C in three columns is shown, and C has the keyboard
- **WHEN** the user presses the next-pane shortcut
- **THEN** typing goes to A's agent

#### Scenario: From the top row to the bottom row

- **GIVEN** a split of A, B, C and D shown tiled, two over two, and B has the keyboard
- **WHEN** the user presses the next-pane shortcut
- **THEN** typing goes to C's agent

#### Scenario: No split shown

- **GIVEN** a sesh in no split is shown
- **WHEN** the user presses the next-pane shortcut
- **THEN** nothing changes

#### Scenario: Listed in the help

- **WHEN** the user opens the help
- **THEN** it lists the next-pane and previous-pane shortcuts, and says how to make, lay out and leave a split

### Requirement: Take a sesh out of a split

The user SHALL be able to take a sesh out of its split from its pane header and from its Active entry's menu. The sesh
SHALL stay open, on its own. The seshes left SHALL keep their order and the split's layout, and fill the space. A split
left with one sesh SHALL end, and that sesh SHALL show on its own as before. The window SHALL keep showing what is left
of the split, and the keyboard SHALL go to a pane that is left when it was in the pane taken out.

#### Scenario: One of three columns leaves

- **GIVEN** a split of A, B and C in three columns is shown
- **WHEN** the user clicks the take-out button on B's pane header
- **THEN** A and C show as two columns
- **AND** B is still open in the Active section, on its own

#### Scenario: One of five tiled leaves

- **GIVEN** a split of A, B, C, D and E shown tiled, three over two
- **WHEN** the user takes B out of the split
- **THEN** A and C show in the top row and D and E in the bottom row

#### Scenario: One of two leaves

- **GIVEN** a split of A and B is shown, and B has the keyboard
- **WHEN** the user takes B out of the split
- **THEN** A shows on its own, with no pane header, and typing goes to A's agent
- **AND** A and B are no longer a group in the Active section

### Requirement: Closing a sesh takes it out of its split

Closing a sesh of a split, by any means sesh has to close a sesh, SHALL take it out of the split as taking it out does,
and then close it. A sesh whose conversation has ended and is still open SHALL stay in its split.

#### Scenario: A sesh of a split is closed

- **GIVEN** a split of A, B and C is shown
- **WHEN** the user closes C
- **THEN** C is closed, and A and B stay shown as a split of two

#### Scenario: A conversation ends

- **GIVEN** a split of A and B is shown
- **WHEN** A's conversation ends
- **THEN** A stays in its pane, which says the conversation has ended, as a sesh shown alone does

### Requirement: A split shows as a group in Active

In the Active section, the seshes of one split SHALL show as a group: next to each other in pane order, joined by a
line down their side, each with a small split mark whose tooltip names the others. The line of the split the window
shows SHALL be marked. An entry in a group SHALL be as high as any other. Assistive technology SHALL be told that the
entries are a group, with the names of its seshes.

#### Scenario: A split in the list

- **GIVEN** a split of A and B, and a sesh C in no split
- **WHEN** the user looks at the Active section
- **THEN** A's and B's entries are next to each other, joined by a line at their side, and each shows the split mark
- **AND** C's entry has no line and no mark, and looks as it does today

#### Scenario: The tooltip names the others

- **GIVEN** a split of A, B and C
- **WHEN** the user points at A's Active entry
- **THEN** its tooltip says that A is in a split with B and C

#### Scenario: The shown split is marked

- **GIVEN** a split of A and B, a split of C and D, and A has the keyboard
- **WHEN** the user looks at the Active section
- **THEN** the line of A and B is marked as shown, and the line of C and D is not
- **AND** A's entry is marked as the shown sesh

#### Scenario: Keyboard through a group

- **GIVEN** the Active section shows C, then a group of A and B, and the keyboard is on C's entry
- **WHEN** the user presses the down arrow key twice
- **THEN** A is shown, then B, as for entries outside a group

#### Scenario: A split ends

- **GIVEN** a split of A and B shows as a group
- **WHEN** the user takes B out of the split
- **THEN** the group is gone, and A and B are two entries on their own

### Requirement: Move a sesh between groups in Active

The user SHALL be able to drag a sesh's Active entry and drop it on a group there, and the sesh SHALL join that split
as its last pane, leaving the split it was in. While a sesh of a group is dragged, the Active section SHALL show a
marked place to take it out; dropped there, the sesh SHALL leave its split and be on its own. While dragging, the place
under the pointer SHALL say what a drop there does. A group left with one sesh SHALL stop being a group.

#### Scenario: Into a group

- **GIVEN** a group of A and B, and a sesh C in no split
- **WHEN** the user drags C's entry and drops it on the group
- **THEN** the group holds A, B and C, and the split shows C as its last pane

#### Scenario: From one group to another

- **GIVEN** a group of A, B and C, and a group of D and E
- **WHEN** the user drags C's entry and drops it on the group of D and E
- **THEN** the first group holds A and B, and the second holds D, E and C

#### Scenario: Out of a group

- **GIVEN** a group of A, B and C
- **WHEN** the user drags C's entry and drops it on the place marked to take it out of the split
- **THEN** the group holds A and B, and C is an entry on its own

#### Scenario: The last two part

- **GIVEN** a group of A and B
- **WHEN** the user drags B's entry and drops it on the place marked to take it out of the split
- **THEN** there is no group, and A and B are entries on their own

#### Scenario: A full group

- **GIVEN** a group of six seshes, and a sesh G in no split
- **WHEN** the user drags G's entry over the group
- **THEN** the group says that a split holds six seshes at most, and a drop changes nothing

#### Scenario: What a drop will do is said

- **GIVEN** a group of A and B, and a sesh C in no split
- **WHEN** the user drags C's entry over the group
- **THEN** the group is marked and says that C will be added to this split

### Requirement: Make a split by dropping a sesh on another in Active

The user SHALL be able to drag a sesh's Active entry and drop it on the entry of a sesh that is in no split. The two
SHALL become a split of two columns, the sesh dropped on at the left, and the split SHALL be shown with the dropped
sesh holding the keyboard. A sesh that was in a split SHALL leave it. While dragging, the entry under the pointer SHALL
be marked and SHALL say that a drop makes a split with it.

#### Scenario: Two seshes become a split

- **GIVEN** open seshes A and B, in no split
- **WHEN** the user drags B's Active entry and drops it on A's entry
- **THEN** A and B show as two columns, A at the left and B at the right
- **AND** typing goes to B, and A and B are a group in the Active section

#### Scenario: The place to drop is marked

- **GIVEN** open seshes A and B, in no split
- **WHEN** the user drags B's entry over A's entry
- **THEN** A's entry is marked and says that B will be split with it

#### Scenario: From a split onto a sesh on its own

- **GIVEN** a split of A, B and C, and a sesh D in no split
- **WHEN** the user drags C's entry and drops it on D's entry
- **THEN** D and C are a split of two, and A and B are a split of two

#### Scenario: Dropped on itself

- **GIVEN** an open sesh A
- **WHEN** the user drags A's entry and drops it on A's own entry
- **THEN** nothing changes

### Requirement: Dragging in Active never reorders

The user SHALL NOT be able to change the order of the Active section by dragging: a drop there only makes a split,
moves a sesh into a group, or takes it out of one. While the user drags a sesh, the entries SHALL NOT change places by
themselves. A click on an entry without a drag SHALL switch to its sesh as today.

#### Scenario: An agent writes during a drag

- **GIVEN** open seshes A, B and C, shown in the Active section as C, B, A
- **WHEN** the user is dragging C and A's agent writes a message
- **THEN** the entries stay in the order C, B, A until the drag ends

#### Scenario: A click still switches

- **GIVEN** open seshes A and B, with A shown
- **WHEN** the user clicks B's Active entry without dragging
- **THEN** B is shown, and no split is made

#### Scenario: A sesh in no split dropped beside the entries

- **GIVEN** open seshes A and B, in no split
- **WHEN** the user drags B's entry and drops it in the Active section on no entry
- **THEN** nothing changes

### Requirement: Maximise one pane

The user SHALL be able to maximise a pane of a split: it fills the place of the whole split, and the other panes are
hidden. The hidden seshes SHALL stay in the split and keep running. The split's layout and pane sizes SHALL NOT change.
Each pane header SHALL have a button to maximise it, with a tooltip. A double-click on the pane header and one shortcut,
listed in the help, SHALL do the same for the pane with the keyboard. The maximised pane SHALL have the keyboard.

#### Scenario: Maximise from the pane header

- **GIVEN** a split of A, B and C in three columns is shown
- **WHEN** the user clicks the maximise button on B's pane header
- **THEN** B's pane fills the place of the whole split, and A's and C's panes are not in view
- **AND** typing goes to B's agent
- **AND** A, B and C are still one group in the Active section

#### Scenario: Maximise by shortcut

- **GIVEN** a split of A and B is shown, and A has the keyboard
- **WHEN** the user presses the maximise shortcut
- **THEN** A's pane fills the place of the whole split

#### Scenario: Maximise by double-click

- **GIVEN** a split of A and B is shown
- **WHEN** the user double-clicks B's pane header
- **THEN** B's pane fills the place of the whole split

#### Scenario: The hidden agents keep working

- **GIVEN** a split of A and B with A maximised, and B's agent is working
- **WHEN** B's agent writes
- **THEN** B's Active entry shows that its agent works, and B's output is there when B is shown again

### Requirement: Show all panes again

While a pane is maximised, its header SHALL say that it is maximised and which pane of how many it is, and SHALL have a
"Show all" button with a tooltip. That button, the maximise shortcut and a double-click on the header SHALL show every
pane of the split again, with the layout and the pane sizes it had before. In the Active section the group SHALL still
show all its seshes, with the maximised one marked.

#### Scenario: The marker

- **GIVEN** a split of A, B and C
- **WHEN** the user maximises B
- **THEN** B's pane header says "Maximised, 2 of 3" and has a "Show all" button

#### Scenario: Show all brings the split back as it was

- **GIVEN** a split of A and B where A has one third of the width, and B is maximised
- **WHEN** the user clicks "Show all"
- **THEN** A and B show as two columns again, and A has one third of the width

#### Scenario: The shortcut toggles

- **GIVEN** a split of A and B with A maximised
- **WHEN** the user presses the maximise shortcut
- **THEN** A and B both show again

#### Scenario: Marked in Active

- **GIVEN** a split of A, B and C with B maximised
- **WHEN** the user looks at the Active section
- **THEN** the group shows A, B and C, and B's entry has the maximised mark
- **AND** the tooltips of A's and C's entries say that they are hidden while another pane is maximised

### Requirement: Move between panes while one is maximised

While a pane of a split is maximised, showing another sesh of the same split SHALL maximise that sesh instead: by a
click on its Active entry, by the next-pane and previous-pane shortcuts, and by the next-sesh and previous-sesh
shortcuts. Showing a sesh outside the split and coming back SHALL find the split still maximised. A sesh that joins the
split from the Active section SHALL show every pane again. A maximised sesh that leaves the split or closes SHALL show the panes that are left.

#### Scenario: Click another sesh of the group

- **GIVEN** a split of A, B and C with A maximised
- **WHEN** the user clicks C's Active entry
- **THEN** C's pane fills the place of the split, and its header says "Maximised, 3 of 3"

#### Scenario: Next pane by shortcut

- **GIVEN** a split of A, B and C with A maximised
- **WHEN** the user presses the next-pane shortcut
- **THEN** B's pane fills the place of the split, and typing goes to B's agent

#### Scenario: Away and back

- **GIVEN** a split of A and B with A maximised, and a sesh C in no split
- **WHEN** the user switches to C and then clicks B's Active entry
- **THEN** B's pane fills the place of the split, maximised

#### Scenario: A sesh joins

- **GIVEN** a split of A and B with A maximised, and a sesh C in no split
- **WHEN** the user drags C's Active entry onto the group of A and B in the Active section
- **THEN** the split holds A, B and C, and shows all three

#### Scenario: A sesh is dragged over a maximised split

- **GIVEN** a split of A, B and C with B maximised, and a sesh D in no split
- **WHEN** the user drags D's Active entry over the split
- **THEN** sesh shows no drop zone, and says to show all panes to add a sesh
- **AND** a drop there changes nothing

#### Scenario: The maximised sesh is taken out

- **GIVEN** a split of A, B and C with B maximised
- **WHEN** the user takes B out of the split
- **THEN** A and C show as a split of two, both in view

### Requirement: The layout button waits while the window is too narrow

While a split set to columns is shown tiled because the window is too narrow, the layout button SHALL show tiled, and a
click on it SHALL change nothing. The split SHALL show as columns again once the window is wide enough.

#### Scenario: A click in a narrow window

- **GIVEN** a split of six seshes set to columns and shown tiled because the window is narrow
- **WHEN** the user clicks the layout button
- **THEN** the split still shows tiled
- **AND** it shows as six columns once the window is wide enough

### Requirement: A maximised split takes no drop

While a pane is maximised, the split SHALL offer no place to drop a sesh on it, and a drop SHALL change nothing. For a
sesh from outside the split it SHALL say to show all panes to add a sesh. For a hidden sesh of the same split it SHALL
say to show all panes to move it. The maximised pane SHALL NOT be dragged by its header to swap it.

#### Scenario: A hidden sesh of the split is dragged over it

- **GIVEN** a split of A, B and C with B maximised
- **WHEN** the user drags A's Active entry over the split
- **THEN** sesh shows no drop zone, and says to show all panes to move this sesh
- **AND** a drop there changes nothing

#### Scenario: The maximised pane's header

- **GIVEN** a split of A and B with A maximised
- **WHEN** the user tries to drag A's pane header
- **THEN** no drag starts, and the split stays as it is

### Requirement: A pane dragged into Active works as its Active entry

The user SHALL be able to drag a pane by its header into the Active section, and a drop there SHALL do what a drop of
that sesh's Active entry does. On another split's group the sesh SHALL join that split as its last pane. On the entry
of a sesh in no split the two SHALL become a split. On the place marked to take it out, or in the Active section on no
entry, the sesh SHALL leave its split and be on its own. On its own group a drop SHALL change nothing.

#### Scenario: Onto another group

- **GIVEN** a split of A, B and C is shown, and a group of D and E is in the Active section
- **WHEN** the user drags C's pane header onto the group of D and E and drops it
- **THEN** the shown split holds A and B, and the other split holds D, E and C

#### Scenario: Onto the place to take it out

- **GIVEN** a split of A, B and C is shown
- **WHEN** the user drags C's pane header onto the place marked to take it out of the split and drops it
- **THEN** A and B show as a split of two, and C is an entry on its own

#### Scenario: Onto empty space in Active

- **GIVEN** a split of A and B is shown
- **WHEN** the user drags B's pane header into the Active section and drops it on no entry
- **THEN** there is no split, and A and B are entries on their own

#### Scenario: Onto a sesh in no split

- **GIVEN** a split of A, B and C is shown, and a sesh D is in no split
- **WHEN** the user drags C's pane header onto D's Active entry and drops it
- **THEN** D and C are a split of two, and A and B are a split of two

#### Scenario: Onto its own group

- **GIVEN** a split of A and B is shown
- **WHEN** the user drags A's pane header onto the group of A and B and drops it
- **THEN** nothing changes

#### Scenario: Onto a full group

- **GIVEN** a split of A and B is shown, and a group of six seshes is in the Active section
- **WHEN** the user drags A's pane header over the group of six
- **THEN** the group says that a split holds six seshes at most, and a drop changes nothing
