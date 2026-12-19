## ADDED Requirements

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
