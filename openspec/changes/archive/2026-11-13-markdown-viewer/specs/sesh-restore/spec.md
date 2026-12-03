## ADDED Requirements

### Requirement: Markdown tabs come back

A sesh restored after sesh restarts SHALL get back its Markdown tabs, after its terminal tabs, in the same order and on
the same files, showing the tab it showed. A Markdown tab that floated SHALL float again at its place. A Markdown tab
whose file is gone SHALL come back saying the file cannot be found, and SHALL show the file once it is back.

#### Scenario: A plan and a floating report

- **GIVEN** a sesh had a Markdown tab for "plan.md", shown, and a Markdown tab for "report.md" floating on the second
  screen
- **WHEN** sesh is restarted
- **THEN** the sesh has both Markdown tabs, with "plan.md" shown
- **AND** "report.md" floats in its own window at its place

#### Scenario: A file that was deleted while sesh was closed

- **GIVEN** a sesh had a Markdown tab for "notes.md", and "notes.md" was deleted while sesh was closed
- **WHEN** sesh starts
- **THEN** the sesh has its "notes.md" tab, saying the file cannot be found
