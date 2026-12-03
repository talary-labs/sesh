## MODIFIED Requirements

### Requirement: A question is shown while the agent waits for the user

When the agent of an open sesh asks the user a question, or waits for the user's permission to do something, sesh SHALL
show a question icon for that sesh instead of any other activity icon. A turn that ends with a message whose last
sentence is a question SHALL count as a question, not as a finished turn. A turn that fails SHALL NOT count as a
question. The question icon SHALL stay until the agent carries on, the user sends a new message, or the conversation
ends. Looking at the sesh SHALL NOT clear it.

#### Scenario: The agent asks a question

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent asks the user to choose between options
- **THEN** the sesh shows the question icon

#### Scenario: The agent ends its turn with a question

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent ends its turn with the message "Option 2 fits. Do you want me to build it?"
- **THEN** the sesh shows the question icon, not the done icon

#### Scenario: A question earlier in the message

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent ends its turn with the message "Is it done? Yes. All tests pass."
- **THEN** the sesh shows the done icon

#### Scenario: The agent needs permission

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent waits for the user's permission to run a command
- **THEN** the sesh shows the question icon

#### Scenario: Looking does not answer

- **GIVEN** a sesh showing the question icon
- **WHEN** the user switches to that sesh
- **THEN** the sesh still shows the question icon
