## MODIFIED Requirements

### Requirement: The list is made of panels

The session list SHALL show its sections Active, Pinned and Folders as panels, each with a title bar naming it and
keeping the section's own buttons. The Hidden section SHALL stay inside the Folders panel, at its bottom, wherever the
Folders panel is and whether or not it is a tab. Out of the box the panels SHALL be stacked in the order Active, Pinned,
Folders, with Folders the tallest. A panel taller than its place SHALL scroll on its own. The title's hover text SHALL
say it can be dragged to make a tab or move it, and right-clicked for more.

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

#### Scenario: Folders as a tab

- **GIVEN** Pinned and Folders are tabs and Folders is chosen
- **WHEN** the user looks at the Folders tab
- **THEN** the Hidden title shows at its bottom
