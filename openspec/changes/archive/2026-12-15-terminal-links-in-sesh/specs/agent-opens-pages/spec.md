## ADDED Requirements

### Requirement: A page the user just clicked is not opened twice

When the agent or a tool opens a page that the user opened from a link in the same sesh's terminal less than two seconds
before, sesh SHALL NOT open it again, under every setting, and SHALL tell the agent the user opened it.

#### Scenario: The agent's program opens the link the user clicked

- **GIVEN** the user Ctrl+clicked a link in a sesh's terminal
- **WHEN** the agent's program opens the same page the standard way a moment later
- **THEN** the page is open once
- **AND** the program is told the user opened it

#### Scenario: Later, or in another sesh

- **GIVEN** the user Ctrl+clicked a link in a sesh's terminal
- **WHEN** the agent opens the same page two seconds later or more, or an agent in another sesh opens it
- **THEN** it is handled as any page the agent opens
