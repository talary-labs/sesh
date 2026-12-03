## ADDED Requirements

### Requirement: A pin is a folder group

Each pin SHALL be shown as a folder group that looks and works like the groups under Folders: the folder's kind, name,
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
- **THEN** it says nothing has run there yet and how to start a sesh there

#### Scenario: Collapsed is kept

- **GIVEN** the user collapsed the pin for "support"
- **WHEN** sesh is closed and opened again
- **THEN** the pin for "support" is still collapsed

### Requirement: Hiding and pins

Entries the user hid one by one SHALL NOT show in a pin's group. Hiding a pinned folder's whole group under Folders SHALL
NOT empty its pin.

#### Scenario: A hidden entry in a pinned folder

- **GIVEN** a pin for "support" holding two closed seshes
- **WHEN** the user hides one of them
- **THEN** the pin lists the other one only, and the hidden one is in the Hidden section

#### Scenario: A pinned folder hidden under Folders

- **GIVEN** a pin for "support" holding two closed seshes
- **WHEN** the user hides the "support" group under Folders
- **THEN** the pin still lists both

## MODIFIED Requirements

### Requirement: A missing pinned folder is shown as missing

When a pinned folder cannot be found, because it was deleted, moved or is on a drive that is not connected, sesh SHALL
keep its pin in place and mark it as missing. sesh SHALL NOT drop the pin by itself. When the folder can be found again,
the pin SHALL work again without any step from the user.

#### Scenario: The folder was deleted

- **GIVEN** a pin for a folder that has since been deleted
- **WHEN** the user looks at the session list
- **THEN** the pin is still in its place, marked as missing, with its full path on hover

#### Scenario: Clicking a missing pin

- **GIVEN** a pin marked as missing
- **WHEN** the user clicks New sesh on it
- **THEN** sesh says the folder cannot be found and offers to unpin it
- **AND** no sesh is started

#### Scenario: The drive comes back

- **GIVEN** a pin marked as missing because its drive was not connected
- **WHEN** the drive is connected again
- **THEN** the pin is no longer marked as missing and starting a sesh from it works

### Requirement: Pinned folders are shown below the Active section

sesh SHALL show the user's pinned folders in the session list below the Active section and above the folder groups, in
the order the user set. sesh SHALL show only folders the user pinned, never a list of every repo or folder found on the
machine. The pins SHALL hide with the rest of the list when the user hides it. A search SHALL narrow each pin's entries
like the folder groups, and SHALL keep every pin in view, also those with no matching entry.

#### Scenario: Pins between the Active section and the folder groups

- **GIVEN** the user pinned "support", "vault" and "repos", and one sesh is open
- **WHEN** the user looks at the session list
- **THEN** the three pins appear below the Active section and above the folder groups, in that order

#### Scenario: Same folder name in two places

- **GIVEN** the user pinned two different folders both named "api"
- **WHEN** the user hovers over each pin
- **THEN** each shows its full folder path

#### Scenario: Pins stay visible while searching

- **GIVEN** the user has pins
- **WHEN** the user searches the session list
- **THEN** every pin is still shown above the folder groups, listing only its matching entries

#### Scenario: Pins hide with the list

- **GIVEN** the user has pins
- **WHEN** the user hides the session list
- **THEN** the pins are hidden and the Active section stays in view

## REMOVED Requirements

### Requirement: One click on a pin starts a new sesh

**Reason**: A pin is now a folder group, like those under Folders. Clicking its name collapses or expands it, so the
user can reach the folder's earlier seshes from the pin.

**Migration**: Start a new sesh in a pinned folder with the New sesh action on the pin's group (see "A pin is a folder
group").
