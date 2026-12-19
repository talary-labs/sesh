# floating-splits Specification

## Purpose

A split of seshes in a window of its own, apart from sesh's main window: floating and docking it, what its window
shows, how it shows in the Active section, and which of its seshes count as looked at.

## Requirements

### Requirement: Float a split in a window of its own

The user SHALL be able to float the shown split in a window of its own, from a button with text, an icon and a tooltip
in the bar at the top of the main window, from a shortcut listed in the help, and from the menu of an Active entry of
the split. The window SHALL show the split with the same seshes, layout and pane sizes, and the pane that had the
keyboard SHALL keep it. The seshes SHALL keep running, with their screens as they were.

#### Scenario: Float from the top bar

- **GIVEN** a split of A and B is shown in the main window, and A has the keyboard
- **WHEN** the user clicks "Float split"
- **THEN** a new window shows A and B as panes, in the same layout and sizes
- **AND** A's pane has the keyboard there, and what A's agent wrote before is still on its screen

#### Scenario: Float by shortcut

- **GIVEN** a split of A and B is shown in the main window
- **WHEN** the user presses the float-split shortcut
- **THEN** the split floats in a window of its own

#### Scenario: No split shown

- **GIVEN** a sesh in no split is shown in the main window
- **WHEN** the user looks at the bar at the top
- **THEN** it has no "Float split" button, and the shortcut does nothing

### Requirement: The main window shows something else

While a split floats, the main window SHALL NOT show any of its seshes. When the split that floats was the one the main
window showed, the main window SHALL show another open sesh that is in no floating split, or, when there is none, say
that every open sesh floats and how to bring one back. Floating a split the main window did not show SHALL leave the
main window as it is.

#### Scenario: Another sesh takes its place

- **GIVEN** a split of A and B is shown in the main window, and a sesh C is open in no split
- **WHEN** the user floats the split
- **THEN** the main window shows C

#### Scenario: Every open sesh floats

- **GIVEN** a split of A and B is shown in the main window, and no other sesh is open
- **WHEN** the user floats the split
- **THEN** the main window says that every open sesh is in a split that floats, and how to dock one back

#### Scenario: A split that was not shown

- **GIVEN** the main window shows C, and a split of A and B exists
- **WHEN** the user floats the split of A and B from the menu of A's Active entry
- **THEN** the split floats, and the main window still shows C

### Requirement: Several splits float at once

Any number of splits SHALL be able to float at the same time, each in a window of its own, while the main window shows
another split or a single sesh. Each window SHALL be moved and resized on its own, on any screen.

#### Scenario: Two floating splits and the main window

- **GIVEN** a split of A and B, a split of C and D, and a sesh E in no split
- **WHEN** the user floats both splits
- **THEN** one window shows A and B, another shows C and D, and the main window shows E

#### Scenario: On another screen

- **GIVEN** a floating split and a second screen
- **WHEN** the user moves the split's window to the second screen
- **THEN** it stays there while the user works in the main window

### Requirement: A floating split works as a docked one

In its window a floating split SHALL offer what a split in the main window offers: the layout button, the bars between
panes, swapping two panes, taking a sesh out, Maximise and Show all, one pane with the keyboard, and the shortcuts for
the next pane, the previous pane and Maximise. Shortcuts that act on the shown sesh SHALL act on the sesh of the pane
with the keyboard in that window.

#### Scenario: The layout button

- **GIVEN** a floating split of A and B in two columns
- **WHEN** the user clicks the layout button in its window
- **THEN** A shows above B in that window

#### Scenario: Maximise in the floating window

- **GIVEN** a floating split of A and B
- **WHEN** the user presses the maximise shortcut in its window, with the keyboard in A's pane
- **THEN** A's pane fills that window, and says "Maximised, 1 of 2"

#### Scenario: Typing goes to the pane with the keyboard

- **GIVEN** a floating split of A and B, and B's pane has the keyboard
- **WHEN** the user types in the split's window
- **THEN** the text goes to B's agent

#### Scenario: A tab of a pane floats on its own

- **GIVEN** a floating split of A and B
- **WHEN** the user floats A's conversation from A's tab bar
- **THEN** the conversation floats in its own window as today, and A's pane says that it floats

### Requirement: A floating split's window has the split's own bar

A floating split's window SHALL have a bar with the names of its seshes, the layout button, and a "Dock back" button
with text, an icon and a tooltip. It SHALL NOT have the session list, nor the main window's buttons to start a sesh,
for notifications, for Do not disturb, for settings or for help. The window's title SHALL name the split's seshes.

#### Scenario: What the window shows

- **GIVEN** a floating split of "shop-api" and "docs-site"
- **WHEN** the user looks at its window
- **THEN** its bar names "shop-api" and "docs-site" and has the layout button and "Dock back"
- **AND** it has no session list and no New sesh, Notifications or Settings button

### Requirement: Dock a floating split back

The user SHALL be able to dock a floating split back from the "Dock back" button in its window, from the float-split
shortcut pressed in that window, from the menu of an Active entry of the split, and by closing the window. Docking
SHALL NOT close any sesh. The split SHALL be a split of the main window again, with its layout and sizes, and the main
window SHALL keep showing what it showed, unless it showed no sesh, in which case it shows one.

#### Scenario: Dock back from the button

- **GIVEN** a floating split of A and B, and the main window shows C
- **WHEN** the user clicks "Dock back" in the split's window
- **THEN** the window closes, A and B are still open, and the main window still shows C
- **AND** a click on A's Active entry shows the split of A and B in the main window

#### Scenario: Closing the window docks

- **GIVEN** a floating split of A and B
- **WHEN** the user closes its window with the window's close button
- **THEN** A and B are still open and running, as a split of the main window

#### Scenario: The main window showed nothing

- **GIVEN** every open sesh is in the floating split of A and B
- **WHEN** the user docks the split back
- **THEN** the main window shows the split of A and B

### Requirement: A floating split is marked in the Active section

In the Active section, the group of a split that floats SHALL be marked as floating, and each of its entries SHALL show
a floating mark with a tooltip saying that its split floats and that a click brings that window forward. Clicking an
entry of a floating group SHALL bring the split's window forward and give that sesh's pane the keyboard, and the main
window SHALL keep showing what it shows.

#### Scenario: The mark

- **GIVEN** a floating split of A and B
- **WHEN** the user looks at the Active section
- **THEN** the group of A and B is marked as floating, and A's and B's entries each show the floating mark

#### Scenario: Click a sesh of a floating group

- **GIVEN** a floating split of A and B with the keyboard in A's pane, and the main window shows C
- **WHEN** the user clicks B's Active entry
- **THEN** the split's window comes forward and typing goes to B's agent
- **AND** the main window still shows C

### Requirement: Drop a sesh on a floating split

While the user drags a sesh's Active entry, every floating split's window SHALL show the same drop zones as a split in
the main window, and a drop there SHALL add the sesh to that split at the place the zone says. The limit of six seshes
SHALL hold there too. Dragging a sesh into, between and out of groups in the Active section SHALL work for floating
splits as for docked ones.

#### Scenario: Dropped on a floating split's window

- **GIVEN** a floating split of A and B, and a sesh C shown in the main window
- **WHEN** the user drags C's Active entry onto the right half of B's pane in the split's window and drops it
- **THEN** the floating split shows A, B and C, and typing goes to C's agent in that window
- **AND** the main window no longer shows C

#### Scenario: Dragged out in Active

- **GIVEN** a floating split of A, B and C
- **WHEN** the user drags C's Active entry onto the place marked to take it out of the split
- **THEN** the floating split shows A and B, and C is a sesh on its own that the main window can show

### Requirement: A floating split left with one sesh ends

When a floating split is left with one sesh, because the others were taken out or closed, its window SHALL close and
that sesh SHALL be a sesh on its own, shown by the main window as any other. Closing the last seshes of a floating
split SHALL close its window.

#### Scenario: One of two is taken out

- **GIVEN** a floating split of A and B
- **WHEN** the user takes B out of the split
- **THEN** the split's window closes, and A and B are each a sesh on its own in the main window's Active section

#### Scenario: One of three is closed

- **GIVEN** a floating split of A, B and C
- **WHEN** the user closes C
- **THEN** the split's window shows A and B

### Requirement: Floating again reuses the last place

A split that is docked and floated again SHALL open its window where it last was, at the same size, maximised if it
was. A split floated for the first time SHALL open a window as large as the main window, a step down and to the right
of it, so each new one is in view. A window SHALL always open fully on a screen that is connected.

#### Scenario: Float, dock and float again

- **GIVEN** a floating split whose window the user moved to the second screen and made smaller
- **WHEN** the user docks it back and floats it again
- **THEN** its window opens on the second screen at that place and size

#### Scenario: The screen is gone

- **GIVEN** a split whose window was last on the second screen, and that screen is unplugged
- **WHEN** the user floats the split
- **THEN** its window opens fully on a screen that is connected

### Requirement: Seshes in view in a floating split are looked at

While a floating split's window is the active window, the user looks at every sesh in view in it: every pane, or the
maximised pane alone. Those seshes SHALL raise no desktop notification and show no done icon for a turn that finishes
meanwhile. The web windows of the seshes in view in any floating split SHALL stay in view when the user switches seshes
in the main window. A floating split's window SHALL NOT come forward by itself during Do not disturb.

#### Scenario: A turn finishes in the active floating split

- **GIVEN** a floating split of A and B whose window is the active window, with the keyboard in A's pane
- **WHEN** B's agent finishes its turn
- **THEN** no desktop notification is shown, and B shows no done icon

#### Scenario: A turn finishes in a floating split behind

- **GIVEN** a floating split of A and B, and the main window is the active window, showing C
- **WHEN** B's agent finishes its turn
- **THEN** a desktop notification is shown for B, and B shows the done icon

#### Scenario: Web windows of a floating split stay in view

- **GIVEN** a floating split of A and B, each owning web windows, and seshes C and D in no split
- **WHEN** the user switches from C to D in the main window
- **THEN** C's web windows are minimised, and A's and B's are not

### Requirement: A split is changed only from the window that shows it

The layout of a split, the sizes of its panes, which panes are swapped and which pane is maximised SHALL change only
from the window that shows the split: the main window for a docked split, and the split's own window for a floating
one. From the Active section of the main window the user SHALL still be able to add a sesh to any split, take a sesh
out of it, float it and dock it back.

#### Scenario: The maximise shortcut in the main window

- **GIVEN** a floating split of A and B, and the main window shows C
- **WHEN** the user presses the maximise shortcut in the main window
- **THEN** the floating split still shows both panes

#### Scenario: The layout button of one floating split

- **GIVEN** two floating splits, both in two columns
- **WHEN** the user clicks the layout button in the window of the first
- **THEN** the first shows its panes one above the other, and the second still shows two columns

#### Scenario: Taken out from the Active section

- **GIVEN** a floating split of A, B and C, and the main window shows D
- **WHEN** the user opens the menu of C's Active entry in the main window and takes C out of the split
- **THEN** the floating split shows A and B
