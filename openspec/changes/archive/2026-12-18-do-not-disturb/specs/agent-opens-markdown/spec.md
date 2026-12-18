# Spec Delta

## ADDED Requirements

### Requirement: A Markdown file opens in the background during Do not disturb

While Do not disturb is on for a sesh, a Markdown file its agent or a tool opens SHALL get its tab in the sesh without
the sesh showing that tab: the tab the user sees stays shown and keeps the keyboard. A file that is already open SHALL
stay as it is. The agent SHALL be told the file opened in the background. Where the file would open outside sesh (the
setting says so, or the sesh is not open in sesh's window), sesh SHALL NOT open it then: it SHALL hold the file as a
question for the user, with an entry in the notification history, and tell the agent so.

#### Scenario: A file opens behind the conversation

- **GIVEN** Do not disturb is on for a sesh that shows its conversation
- **WHEN** its agent opens a Markdown file
- **THEN** the sesh has a new tab for the file
- **AND** the sesh still shows its conversation

#### Scenario: A file that would open outside sesh

- **GIVEN** Do not disturb is on for a sesh, and the user's settings open the agent's Markdown files outside sesh
- **WHEN** its agent opens a Markdown file
- **THEN** no program opens the file
- **AND** the sesh asks the user whether to open it, and the agent is told so

#### Scenario: A file already open

- **GIVEN** Do not disturb is on for a sesh that has a Markdown file open in a tab it does not show
- **WHEN** its agent opens that file again
- **THEN** the sesh still shows the tab it showed before
