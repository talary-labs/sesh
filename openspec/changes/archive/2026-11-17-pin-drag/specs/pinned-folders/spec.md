## MODIFIED Requirements

### Requirement: Reorder pins

The user SHALL be able to move a pin to any place in the list. The new order SHALL be shown at once and kept. The user
SHALL be able to move a pin by dragging it, from the keyboard and with buttons on the pin.

#### Scenario: Move a pin to the top

- **GIVEN** pins "support", "vault" and "repos", in that order
- **WHEN** the user moves "repos" to the top
- **THEN** the pins read "repos", "support", "vault"

#### Scenario: Move a pin from the keyboard

- **GIVEN** pins "support" and "vault", in that order, and the keyboard is on "vault"
- **WHEN** the user presses Alt+Up
- **THEN** the pins read "vault", "support"
- **AND** the keyboard stays on "vault"

## ADDED Requirements

### Requirement: Drag a pinned folder to reorder it

The user SHALL be able to drag a pinned folder by any part of its header and drop it before or after another pinned
folder. While a pin is dragged, sesh SHALL dim it and SHALL show one line where it would land. Dropping a pin outside
the pinned folders, or where it already is, SHALL leave the order as it was. A folder shown in Pinned only for its
pinned conversations SHALL NOT be draggable and SHALL NOT be a place to drop.

#### Scenario: Drag by the folder's name

- **GIVEN** pins "support", "vault" and "repos", in that order
- **WHEN** the user drags "repos" by its name and drops it on the top half of "support"
- **THEN** the pins read "repos", "support", "vault"

#### Scenario: Where it lands

- **GIVEN** pins "support", "vault" and "repos", in that order
- **WHEN** the user drags "support" over the bottom half of "vault"
- **THEN** a line shows between "vault" and "repos"
- **AND** "support" is dimmed

#### Scenario: Dropped outside the pins

- **GIVEN** pins "support" and "vault", in that order
- **WHEN** the user drags "vault" and drops it outside the pinned folders
- **THEN** no line shows, nothing is dimmed, and the pins still read "support", "vault"

#### Scenario: A folder shown for its pinned conversations

- **GIVEN** the pinned folder "support" and the folder "api", in Pinned only for one pinned conversation
- **WHEN** the user drags "support" over "api"
- **THEN** no line shows over "api", and dropping there leaves the order as it was
- **AND** "api" shows no drag handle and cannot be dragged

### Requirement: A pinned folder shows it can be dragged

Each pinned folder's header SHALL show a drag handle while the pointer is over the header or the keyboard is in it. Its
tooltip SHALL say that dragging reorders the pinned folders and that Alt+Up and Alt+Down do the same.

#### Scenario: The drag handle

- **WHEN** the user points at a pinned folder's header
- **THEN** a drag handle shows on it, with a tooltip saying to drag to reorder the pinned folders, or to use Alt+Up and
  Alt+Down

#### Scenario: From the keyboard

- **WHEN** the keyboard moves to a pinned folder
- **THEN** its drag handle shows
