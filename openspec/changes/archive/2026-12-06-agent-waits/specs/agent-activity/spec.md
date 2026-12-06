## ADDED Requirements

### Requirement: A declared wait shows with the background work

While a sesh waits for something outside this PC that its agent declared, and its agent is free, sesh SHALL show the
background icon for it, counting the wait as one job, also when nothing else runs. The tooltip SHALL say what it waits
for and until when, and the list of background work SHALL show the wait as its own line, with a button to end it. The
sesh's menu in the list SHALL offer to end it too. The question, working and done icons SHALL still win over it, as
over other background work.

#### Scenario: The agent waits for a CI run

- **GIVEN** a sesh whose agent declared a wait for "CI run on GitHub" until 14:30
- **WHEN** the agent finishes its turn with nothing running
- **THEN** the sesh shows the background icon with the count 1
- **AND** its tooltip says Claude is free and waits for "CI run on GitHub" until 14:30

#### Scenario: The wait in the list

- **GIVEN** a sesh showing the background icon for a declared wait
- **WHEN** the user points at the icon
- **THEN** the list shows a line "Waiting for CI run on GitHub until 14:30" with a button to end the wait

#### Scenario: The user ends the wait

- **GIVEN** a sesh showing the background icon only for a declared wait
- **WHEN** the user ends the wait from the list
- **THEN** the sesh shows no activity icon, and the wait no longer keeps the PC awake

#### Scenario: The user ends the wait from the sesh's menu

- **GIVEN** a sesh that waits for something its agent declared
- **WHEN** the user opens the sesh's menu in the list and chooses to end the wait
- **THEN** the sesh no longer waits

#### Scenario: Working wins

- **GIVEN** a sesh showing the background icon for a declared wait
- **WHEN** the user sends the agent a message
- **THEN** the sesh shows the working icon
