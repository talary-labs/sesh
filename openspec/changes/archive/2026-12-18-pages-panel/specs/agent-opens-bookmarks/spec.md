## ADDED Requirements

### Requirement: sesh gives the browser's history to the agent only when the owner allows it

Settings SHALL have an option that lets sesh give the browser's history to the agent, off at first. Only while it is
on, and while the history is shown to the owner at all, sesh SHALL list for the agent the visited pages the Pages
panel lists, by name and address, most used first, narrowed by words. While it is off, sesh SHALL tell the agent that
the owner has not allowed it, and SHALL give it no page of the history.

#### Scenario: Not allowed

- **GIVEN** the owner has not turned the option on
- **WHEN** the agent asks for the pages of the history
- **THEN** it is told the owner has not allowed it, and no page is listed

#### Scenario: Allowed

- **GIVEN** the owner turned the option on
- **WHEN** the agent asks for the pages of the history with a word
- **THEN** it gets the visited pages that match, without sign-in pages, search results or addresses that hold a secret

### Requirement: The option does not claim to lock the history

The option SHALL say that it only decides what sesh gives the agent, and that it is not a lock: the agent runs as the
owner on this computer, so sesh cannot stop it from reading the browser's own files.

#### Scenario: The option's words

- **WHEN** the owner reads the option in Settings
- **THEN** it says that sesh does not give the history to the agent while it is off, and that this is not a lock
