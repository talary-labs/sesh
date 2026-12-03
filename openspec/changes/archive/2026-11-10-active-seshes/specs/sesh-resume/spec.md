## MODIFIED Requirements

### Requirement: Clicking an open sesh switches to it

Clicking an open sesh's entry in the Active section SHALL show that sesh. It SHALL NOT open a second entry for it or
start a second copy of its conversation.

#### Scenario: Switch from the list

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user clicks B in the Active section
- **THEN** B is shown and typing goes to B's agent
- **AND** there is still only one entry for B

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
- **THEN** the list shows one entry for it, in the Active section, shown as running
- **AND** its folder group no longer lists it

### Requirement: Clicking an outside conversation adopts it

Clicking a conversation in the list that is not part of a sesh SHALL start a new sesh in that conversation's folder,
holding that conversation, add it to the end of the Active section, show it and resume the conversation where it left
off. From then on the list SHALL show it as that sesh, not as a separate conversation.

#### Scenario: Adopt a conversation from a plain terminal

- **GIVEN** a conversation started from a plain terminal in "vault" and since quit
- **WHEN** the user clicks it in the list
- **THEN** a new sesh opens in "vault" with that conversation resumed and its earlier messages visible
- **AND** the list shows one entry for it, in the Active section

#### Scenario: An adopted sesh is kept

- **GIVEN** a conversation was adopted into a sesh and the sesh was then closed
- **WHEN** the user looks at the list
- **THEN** it is listed in its folder group as a closed sesh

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
