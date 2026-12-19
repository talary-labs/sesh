## ADDED Requirements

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
