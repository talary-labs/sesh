## ADDED Requirements

### Requirement: A watch is listed as watching

The list of background work SHALL show a watch on a line of its own, with the word "watching" in place of how long it
has run. A watch and a helper waiting for work SHALL be listed while other work keeps the background icon shown, though
neither is counted as running.

#### Scenario: A watch beside running work

- **GIVEN** a sesh whose agent is free while it watches a page for changes and 1 helper agent still runs
- **WHEN** the user points at its background icon
- **THEN** the count shows 1, and the list shows "watching" on the line for the watch
