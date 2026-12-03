## ADDED Requirements

### Requirement: Working is shown while the agent works

While the agent of an open sesh works on a turn, sesh SHALL show a small spinning working icon for that sesh. The turn
starts when the user sends a message and lasts until the agent finishes, asks the user something, or is interrupted.

#### Scenario: The user sends a message

- **GIVEN** an open sesh whose agent is idle
- **WHEN** the user sends the agent a message
- **THEN** the sesh shows the working icon

#### Scenario: The agent carries on after an answer

- **GIVEN** a sesh showing the question icon
- **WHEN** the user answers and the agent carries on with its turn
- **THEN** the sesh shows the working icon again

### Requirement: A question is shown while the agent waits for the user

When the agent of an open sesh asks the user a question, or waits for the user's permission to do something, sesh SHALL
show a question icon for that sesh instead of any other activity icon. The question icon SHALL stay until the agent
carries on, the user sends a new message, or the conversation ends. Looking at the sesh SHALL NOT clear it.

#### Scenario: The agent asks a question

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent asks the user to choose between options
- **THEN** the sesh shows the question icon

#### Scenario: The agent needs permission

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent waits for the user's permission to run a command
- **THEN** the sesh shows the question icon

#### Scenario: Looking does not answer

- **GIVEN** a sesh showing the question icon
- **WHEN** the user switches to that sesh
- **THEN** the sesh still shows the question icon

### Requirement: Done is shown until the user looks

When the agent of an open sesh finishes a turn, sesh SHALL show a done icon for that sesh until the user looks at it.
The user looks at a sesh by switching to it, or by bringing sesh's window to the front while it shows that sesh. When the
user is looking at the sesh as the turn finishes, no done icon SHALL be shown. Once seen, the sesh SHALL show no activity
icon until the agent works again.

#### Scenario: A turn finishes in another sesh

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** the first sesh shows the done icon

#### Scenario: Switching clears Done

- **GIVEN** a sesh showing the done icon
- **WHEN** the user switches to that sesh
- **THEN** the sesh shows no activity icon

#### Scenario: Watching the turn finish

- **GIVEN** the user is looking at a sesh whose agent is working
- **WHEN** its agent finishes the turn
- **THEN** the sesh shows no activity icon

### Requirement: An interrupted turn stops showing Working

When the user interrupts the agent of an open sesh while it works or asks a question, sesh SHALL stop showing the
working or question icon for that sesh, and show no activity icon. If the agent carries on working, the working icon
SHALL show again.

#### Scenario: The user interrupts

- **GIVEN** a sesh showing the working icon
- **WHEN** the user interrupts the agent from its conversation
- **THEN** the sesh shows no activity icon

### Requirement: Activity shows on the sesh's entry and its conversation tab

The activity icon of an open sesh SHALL show on its entry in the Active section, which lists every open sesh, and on its
conversation tab. Each icon SHALL have a tooltip saying what it means. A sesh whose conversation is not running (ended,
or not restored) SHALL show no activity icon, only what it showed before. The icons SHALL be small and still, apart from
the working icon's spin, so the list stays calm.

#### Scenario: Shown on the entry and the tab

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** the first sesh's Active entry shows the done icon in place of its running mark
- **AND** once the user switches to it, its conversation tab shows no activity icon

#### Scenario: Tooltip

- **GIVEN** a sesh showing the question icon
- **WHEN** the user rests the pointer on the icon's entry
- **THEN** the tooltip says the agent is waiting for an answer or permission

#### Scenario: The conversation ends

- **GIVEN** a sesh showing the working icon
- **WHEN** its conversation ends
- **THEN** the sesh shows that its conversation ended, and no activity icon

#### Scenario: A sesh opens

- **WHEN** the user starts, reopens or restores a sesh
- **THEN** it shows no activity icon until its agent works
