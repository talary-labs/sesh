## ADDED Requirements

### Requirement: Two saves right after each other are both shown

A Markdown tab SHALL show the text of the last save when its file is saved twice right after each other, also when the
second save leaves the file's size and time as the first left them.

#### Scenario: Two saves of the same size

- **GIVEN** a Markdown tab shows "plan.md"
- **WHEN** the file is saved with the text "# One", and at once again with the text "# Two", which has the same size
- **THEN** the tab shows "# Two" within a few seconds
