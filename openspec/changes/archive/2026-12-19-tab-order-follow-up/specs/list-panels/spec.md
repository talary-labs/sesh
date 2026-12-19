## MODIFIED Requirements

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

## ADDED Requirements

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
