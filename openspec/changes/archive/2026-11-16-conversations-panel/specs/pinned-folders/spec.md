## MODIFIED Requirements

### Requirement: A pin is a folder group

Each pin SHALL be shown as a folder group that looks and works like the groups under Conversations: the folder's kind, name,
full path on hover and entry count, and, when expanded, every sesh and conversation in that folder, open ones included,
newest activity first. Clicking the pin's name SHALL collapse or expand it and SHALL NOT start a sesh. The group SHALL
offer New sesh, which starts a new sesh in the folder each time. A pin with nothing in it yet SHALL say how to start one.

#### Scenario: A pin lists its folder's seshes

- **GIVEN** a pin for "support", which holds a closed sesh, an open sesh and a conversation started outside sesh
- **WHEN** the user looks at the pinned folders
- **THEN** the "support" pin lists all three, newest activity first
- **AND** the open sesh is marked as open

#### Scenario: Start a sesh from a pin

- **GIVEN** a pin for the support folder
- **WHEN** the user starts a new sesh from the pin's group
- **THEN** a new sesh opens with a new conversation running in the support folder
- **AND** the new sesh is shown, takes the keyboard and is listed in the pin's group

#### Scenario: A sesh is already open in the folder

- **GIVEN** a pin for the vault and an open sesh already running in the vault
- **WHEN** the user starts a new sesh from the pin's group
- **THEN** a second sesh opens in the vault, with its own conversation

#### Scenario: Clicking the pin's name

- **GIVEN** an expanded pin for "support"
- **WHEN** the user clicks its name
- **THEN** the pin collapses to its name and count, and no sesh is started

#### Scenario: An empty pinned folder

- **GIVEN** a pin for a folder with no seshes or conversations
- **WHEN** the user looks at the pin
- **THEN** it says there are no conversations in this folder and how to start a sesh there

#### Scenario: Collapsed is kept

- **GIVEN** the user collapsed the pin for "support"
- **WHEN** sesh is closed and opened again
- **THEN** the pin for "support" is still collapsed

### Requirement: Hiding and pins

Entries the user hid one by one SHALL NOT show in a pin's group. Hiding a pinned folder's whole group under Conversations SHALL
NOT empty its pin.

#### Scenario: A hidden entry in a pinned folder

- **GIVEN** a pin for "support" holding two closed seshes
- **WHEN** the user hides one of them
- **THEN** the pin lists the other one only, and the hidden one is in the Hidden section

#### Scenario: A pinned folder hidden under Folders

- **GIVEN** a pin for "support" holding two closed seshes
- **WHEN** the user hides the "support" group under Conversations
- **THEN** the pin still lists both
