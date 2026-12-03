# agent-sees-page Specification

## Purpose
The agent asks sesh which page the owner is looking at, and is told its title and address as the owner allows.

## Requirements

### Requirement: The agent asks which page the owner is looking at

A program in a sesh SHALL be able to ask sesh which page the owner is looking at in that sesh: the tab of the sesh's
groups the owner looked at last. sesh SHALL answer with the page's address and title only.

#### Scenario: The owner looks at a ticket

- **GIVEN** the setting allows it, the extension is connected, and the owner last looked at Deskly ticket 4821 in
  the sesh's group
- **WHEN** the agent in that sesh asks which page the owner is looking at
- **THEN** it is told the ticket's address and title

### Requirement: What the agent is told when sesh knows less

Without the extension connected, the page SHALL be the selected one of the sesh's web window the owner used last, its
address the one the window was opened on, and the answer SHALL say the page may have moved on since. A sesh with no web windows SHALL get an answer saying so. Outside a sesh, or while sesh
is not running, the command SHALL say it cannot tell.

#### Scenario: Without the extension

- **GIVEN** the setting allows it, the extension is not connected, and a sesh's Edge window was opened on a Deskly
  ticket list
- **WHEN** the agent asks which page the owner is looking at
- **THEN** it is told the window's title and the address it was opened on, and that the page may have moved on

#### Scenario: No pages

- **GIVEN** the setting allows it, and a sesh owns no web windows
- **WHEN** the agent asks which page the owner is looking at
- **THEN** it is told the sesh has no web pages open

### Requirement: The owner chooses whether the agent is told

A setting SHALL choose whether sesh tells the agent which page the owner is looking at: always, after asking the owner
(the default), or never. When asking, sesh SHALL show the request in the sesh, naming the page it would tell, with a
choice to tell the agent or not; the agent SHALL wait for the answer for up to two minutes and then be told the owner
did not answer.

#### Scenario: Ask first

- **GIVEN** the setting is Ask first, and the owner last looked at a pull request in the sesh's group
- **WHEN** the agent asks which page the owner is looking at
- **THEN** the sesh shows the request with the pull request's title
- **AND** when the owner chooses to tell the agent, the agent is told its address and title

#### Scenario: The owner says no

- **GIVEN** the setting is Ask first
- **WHEN** the agent asks and the owner dismisses the request
- **THEN** the agent is told the owner chose not to share the page

#### Scenario: Never

- **GIVEN** the setting is Never
- **WHEN** the agent asks which page the owner is looking at
- **THEN** the agent is told the owner's settings do not allow it, and nothing is shown
