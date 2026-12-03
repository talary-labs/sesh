## MODIFIED Requirements

### Requirement: Clicking an open sesh switches to it

Clicking any row of an open sesh, in the Active section, under Pinned, under Folders or under Hidden, SHALL show that
sesh. It SHALL NOT open a second entry for it or start a second copy of its conversation.

#### Scenario: Switch from the list

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user clicks B in the Active section
- **THEN** B is shown and typing goes to B's agent
- **AND** there is still only one Active entry for B

#### Scenario: Switch from its folder group

- **GIVEN** two open seshes, A shown and B behind it, with B in the folder "support"
- **WHEN** the user clicks B in the "support" group under Folders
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
