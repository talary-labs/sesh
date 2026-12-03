## ADDED Requirements

### Requirement: Pin a conversation

The user SHALL be able to pin a conversation from its entry, and unpin it from there or from Pinned. A pinned
conversation SHALL be shown in Pinned under its folder. A conversation SHALL be pinned at most once. Pinned
conversations SHALL be kept across restarts.

#### Scenario: Pin a conversation

- **GIVEN** a conversation in the folder "api", which is not pinned
- **WHEN** the user pins the conversation from its entry
- **THEN** Pinned shows the "api" folder with only that conversation in it

#### Scenario: Kept across restarts

- **GIVEN** a pinned conversation
- **WHEN** sesh restarts
- **THEN** it is still pinned, under its folder

### Requirement: A folder in Pinned for its conversations only

A folder that is not pinned but holds pinned conversations SHALL show in Pinned after the pinned folders, with only
those conversations. Unpinning its last pinned conversation SHALL take the folder out of Pinned. When the folder itself
is pinned, it SHALL show everything in it, and unpinning a conversation in it SHALL leave the folder in Pinned.

#### Scenario: The last conversation is unpinned

- **GIVEN** the folder "api" is not pinned, and one of its conversations is
- **WHEN** the user unpins that conversation
- **THEN** "api" is no longer in Pinned

#### Scenario: The folder is pinned too

- **GIVEN** the folder "api" is pinned, and one of its conversations is pinned
- **WHEN** the user unpins the conversation
- **THEN** "api" stays in Pinned, showing everything in it

#### Scenario: Unpinning the folder

- **GIVEN** the folder "api" is pinned, and one of its conversations is pinned
- **WHEN** the user unpins the folder
- **THEN** "api" stays in Pinned with only the pinned conversation
