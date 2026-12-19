## ADDED Requirements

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
