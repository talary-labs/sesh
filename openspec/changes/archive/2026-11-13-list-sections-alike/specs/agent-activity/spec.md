## MODIFIED Requirements

### Requirement: Activity shows on the sesh's entry and its conversation tab

The activity icon of an open sesh SHALL show on every row of that sesh in the session list (its entry in the Active
section, which lists every open sesh, and its rows under Pinned, Folders and Hidden) and on its conversation tab. Each
icon SHALL have a tooltip saying what it means. A sesh whose conversation is not running (ended, or not restored) SHALL
show no activity icon, only what it showed before. The icons SHALL be small and still, apart from the working icon's
spin, so the list stays calm.

#### Scenario: Shown on the entry and the tab

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** the first sesh's Active entry shows the done icon in place of its running mark
- **AND** once the user switches to it, its conversation tab shows no activity icon

#### Scenario: Shown on every row of the sesh

- **GIVEN** an open sesh in the pinned folder "support", so it shows in the Active section and under Pinned
- **WHEN** its agent works on a turn
- **THEN** both rows show the working icon

#### Scenario: Tooltip

- **GIVEN** a sesh showing the question icon
- **WHEN** the user rests the pointer on the icon's entry
- **THEN** the tooltip says the agent is waiting for an answer or permission

#### Scenario: The conversation ends

- **GIVEN** a sesh showing the working icon
- **WHEN** its conversation ends
- **THEN** the sesh shows that its conversation ended, and no activity icon

#### Scenario: A sesh opens

- **WHEN** the user starts, reopens or restores a sesh
- **THEN** it shows no activity icon until its agent works
