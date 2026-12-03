## ADDED Requirements

### Requirement: Show a Markdown file in the file manager

Each Markdown tab SHALL have a button, in the tab bar and in the tab list menu, that shows the tab's file in the
system's file manager, in its folder and selected. Its tooltip SHALL name the file manager. When the file no longer
exists, the button SHALL open nothing and sesh SHALL tell the user that the file cannot be found.

#### Scenario: Show a plan in File Explorer

- **GIVEN** a sesh with a Markdown tab for "C:\work\plan.md"
- **WHEN** the user clicks the tab's "Show in File Explorer" button
- **THEN** File Explorer opens "C:\work" with "plan.md" selected

#### Scenario: The file was deleted

- **GIVEN** a sesh with a Markdown tab whose file was deleted
- **WHEN** the user clicks the tab's "Show in File Explorer" button
- **THEN** nothing opens and sesh says the file cannot be found
