# sesh-resume Specification

## Purpose
Carrying on with earlier work in one click from the session list: switching to a sesh that is open, reopening a closed
sesh with its conversation picking up where it left off, and taking a conversation started outside sesh into a sesh.

## Requirements

### Requirement: Clicking an open sesh switches to it

Clicking any row of an open sesh, in the Active section, under Pinned, under Conversations or under Hidden, SHALL show that
sesh. It SHALL NOT open a second entry for it or start a second copy of its conversation.

#### Scenario: Switch from the list

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user clicks B in the Active section
- **THEN** B is shown and typing goes to B's agent
- **AND** there is still only one Active entry for B

#### Scenario: Switch from its folder group

- **GIVEN** two open seshes, A shown and B behind it, with B in the folder "support"
- **WHEN** the user clicks B in the "support" group under Conversations
- **THEN** B is shown and typing goes to B's agent
- **AND** there is still only one Active entry for B

### Requirement: Clicking a closed sesh reopens it

Clicking a sesh in its folder group that is not open SHALL open it, add it to the end of the Active section, show it and
resume the conversation it holds, in the sesh's folder, where it left off. The conversation's earlier messages SHALL be
visible, and the user SHALL be able to send the next message straight away.

#### Scenario: Reopen a closed sesh

- **GIVEN** a sesh titled "Ticket 4821 refund" in "support" that was closed yesterday
- **WHEN** the user clicks it in the list
- **THEN** it appears in the Active section, named "Ticket 4821 refund" and "support", and is shown
- **AND** its conversation shows its earlier messages and accepts a new one

#### Scenario: A sesh whose conversation was replaced

- **GIVEN** a closed sesh that held conversation 1 and then conversation 2
- **WHEN** the user clicks it in the list
- **THEN** the sesh reopens with conversation 2 resumed

#### Scenario: The same sesh is reopened, not a copy

- **GIVEN** a closed sesh in the list
- **WHEN** the user reopens it
- **THEN** the Active section shows one entry for it, shown as running
- **AND** its folder group still lists it once, now marked as open

### Requirement: Clicking an outside conversation adopts it

Clicking a conversation in the list that is not part of a sesh SHALL start a new sesh in that conversation's folder,
holding that conversation, add it to the end of the Active section, show it and resume the conversation where it left
off. From then on the list SHALL show it as that sesh, not as a separate conversation.

#### Scenario: Adopt a conversation from a plain terminal

- **GIVEN** a conversation started from a plain terminal in "vault" and since quit
- **WHEN** the user clicks it in the list
- **THEN** a new sesh opens in "vault" with that conversation resumed and its earlier messages visible
- **AND** the Active section shows one entry for it, and the "vault" group lists it as that open sesh, not as a separate
  conversation

#### Scenario: An adopted sesh is kept

- **GIVEN** a conversation was adopted into a sesh and the sesh was then closed
- **WHEN** the user looks at the list
- **THEN** it is listed in its folder group as a closed sesh

### Requirement: A conversation in use elsewhere

When sesh can tell that a conversation is still running outside sesh, it SHALL say so before reopening or adopting it,
and SHALL only go ahead if the user confirms.

#### Scenario: Still open in a plain terminal

- **GIVEN** a conversation is running in a plain terminal outside sesh
- **WHEN** the user clicks it in the list
- **THEN** sesh says the conversation is in use elsewhere and asks whether to open it anyway

#### Scenario: The user declines

- **GIVEN** sesh has said a conversation is in use elsewhere
- **WHEN** the user declines
- **THEN** no sesh is opened and the list is unchanged

### Requirement: A resumed conversation stays ordinary

Reopening or adopting a conversation SHALL NOT change, move or remove the conversation, so it can still be opened outside
sesh with its full history afterwards.

#### Scenario: Opened outside after adopting

- **GIVEN** a conversation that was adopted into a sesh and whose sesh was then closed
- **WHEN** the user resumes that conversation from a plain terminal
- **THEN** it opens with its full history, including the messages sent in sesh

### Requirement: Something that cannot be reopened

When a sesh or conversation cannot be reopened because its folder is gone, sesh SHALL say so in plain words, SHALL NOT
leave an empty or broken sesh in the Active section, and the entry SHALL stay in its folder group. When a conversation
started outside sesh can no longer be found, sesh SHALL say so and open nothing.

#### Scenario: The folder is gone

- **GIVEN** a closed sesh whose folder has since been deleted
- **WHEN** the user clicks it in the list
- **THEN** sesh says the folder no longer exists
- **AND** nothing is added to the Active section and the sesh stays in its folder group

#### Scenario: An outside conversation is gone

- **GIVEN** a conversation started outside sesh that was removed from the machine after the list showed it
- **WHEN** the user clicks it in the list
- **THEN** sesh says the conversation can no longer be found and nothing is added to the Active section

### Requirement: A sesh with nothing to resume starts its conversation afresh

A closed sesh whose conversation has nothing saved, because no message was ever sent in it or because it was removed
from the machine, SHALL reopen in its folder with an empty conversation, so every sesh in the list can be opened.

#### Scenario: A sesh closed before its first message

- **GIVEN** a sesh that was started and closed before any message was sent
- **WHEN** the user clicks it in the list
- **THEN** it opens in the Active section, in its folder, with a new conversation ready for the first message
- **AND** the list still shows one entry for it

#### Scenario: The conversation is gone

- **GIVEN** a closed sesh whose conversation has since been removed from the machine
- **WHEN** the user clicks it in the list
- **THEN** it opens in the Active section, in its folder, with an empty conversation
