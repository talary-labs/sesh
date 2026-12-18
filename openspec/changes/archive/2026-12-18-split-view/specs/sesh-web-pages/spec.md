# Spec Delta

## MODIFIED Requirements

### Requirement: Other seshes' web windows step back

When the user switches to a sesh, the web windows of every other open sesh SHALL be minimised, so only the shown sesh's
windows stay in view. This SHALL also happen when the shown sesh owns no web windows. When the shown sesh is in a
split, the other seshes of that split are shown too: their web windows SHALL NOT be minimised, and the windows of every
open sesh outside the split SHALL be. A pane hidden while another is maximised is not shown.

#### Scenario: Switching from A to B

- **GIVEN** sesh A and sesh B each own web windows, and A is shown
- **WHEN** the user switches to sesh B
- **THEN** sesh A's windows are minimised
- **AND** sesh B's windows come forward

#### Scenario: A sesh with no web windows

- **GIVEN** sesh A owns web windows and sesh B owns none
- **WHEN** the user switches to sesh B
- **THEN** sesh A's windows are minimised

#### Scenario: Switching to a split

- **GIVEN** a split of A and B, and a sesh C in no split, each owning web windows, with C shown
- **WHEN** the user switches to A
- **THEN** C's windows are minimised
- **AND** A's and B's windows are in view

#### Scenario: Moving between panes

- **GIVEN** a split of A and B is shown, each owning web windows, and A has the keyboard
- **WHEN** the user gives B's pane the keyboard
- **THEN** A's windows are not minimised

## ADDED Requirements

### Requirement: Web windows follow the pane with the keyboard

When a split is shown, the web windows of the sesh whose pane has the keyboard SHALL come forward, as switching to a
sesh brings its windows forward. Giving another pane the keyboard SHALL bring that sesh's web windows forward, in front
of the web windows of the split's other seshes, and the keyboard SHALL stay in the pane. Where the user's browser shows
each sesh's pages as a named group of tabs, the groups of every sesh in the shown split SHALL be open.

#### Scenario: The other pane's windows come forward

- **GIVEN** a split of A and B is shown, A has the keyboard, and a web window of A covers a web window of B
- **WHEN** the user clicks in B's pane
- **THEN** B's web window comes in front of A's
- **AND** typing goes to B's agent

#### Scenario: A sesh joins the shown split

- **GIVEN** sesh A is shown, and sesh B's web windows are minimised
- **WHEN** the user makes a split of A and B
- **THEN** B's web windows come back into view

#### Scenario: A sesh leaves the shown split

- **GIVEN** a split of A and B is shown, each owning web windows, and A has the keyboard
- **WHEN** the user takes B out of the split
- **THEN** B's web windows are minimised, as those of any sesh that is not shown

#### Scenario: Windows kept in view by the setting

- **GIVEN** the user turned off stepping back other seshes' windows
- **WHEN** the user takes B out of the shown split
- **THEN** B's web windows are not minimised

#### Scenario: A pane is maximised

- **GIVEN** a split of A and B is shown, each owning web windows
- **WHEN** the user maximises A
- **THEN** B's web windows are minimised, as those of any sesh that is not in view
- **AND** they come back into view when the user shows all panes again
