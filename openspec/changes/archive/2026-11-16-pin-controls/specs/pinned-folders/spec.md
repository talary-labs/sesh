## MODIFIED Requirements

### Requirement: Pin a folder from its folder group

Right-clicking a folder group in any panel (Active grouped by folder, Pinned, Conversations and its Hidden part), or
opening its menu from the keyboard, SHALL offer Pin folder when the folder is not pinned and Unpin folder when it is.
Folder groups in Active and Conversations SHALL NOT show a pin button or a mark that the folder is pinned.

#### Scenario: Pin a folder group

- **GIVEN** a folder group for "billing-api" under Conversations that is not pinned
- **WHEN** the user right-clicks it and picks Pin folder
- **THEN** "billing-api" appears as the last pin
- **AND** its group under Conversations looks as before, with no pin button or mark

#### Scenario: Unpin from Active

- **GIVEN** the Active panel is grouped by folder and "support" is pinned
- **WHEN** the user right-clicks the "support" group in Active and picks Unpin folder
- **THEN** the "support" pin is gone

#### Scenario: From the keyboard

- **GIVEN** the keyboard is on a folder group under Conversations
- **WHEN** the user presses the menu key
- **THEN** the group's menu opens with Pin folder or Unpin folder

### Requirement: Pin a conversation

The user SHALL be able to pin and unpin a conversation from the right-click menu of its row in any panel, Active
included, from the pin switch of its sesh's header, and from its pin icon in Pinned. For a sesh, the conversation is
the one the sesh holds now; the sesh counts as pinned when any conversation it held is pinned. A pinned conversation SHALL
be shown in Pinned under its folder. A conversation SHALL be pinned at most once. Pinned conversations SHALL be kept
across restarts.

#### Scenario: Pin a conversation

- **GIVEN** a conversation in the folder "api", which is not pinned
- **WHEN** the user right-clicks its row and picks Pin conversation
- **THEN** Pinned shows the "api" folder with only that conversation in it

#### Scenario: Pin from Active

- **GIVEN** an open sesh in "api", listed in Active
- **WHEN** the user right-clicks its Active row and picks Pin conversation
- **THEN** Pinned shows the sesh under "api"
- **AND** its Active row's menu now offers Unpin conversation

#### Scenario: Kept across restarts

- **GIVEN** a pinned conversation
- **WHEN** sesh restarts
- **THEN** it is still pinned, under its folder

### Requirement: A folder in Pinned for its conversations only

A folder that is not pinned but holds pinned conversations SHALL show in Pinned after the pinned folders, with only
those conversations. Unpinning its last pinned conversation SHALL take the folder out of Pinned. When the folder itself
is pinned, it SHALL show everything in it, and unpinning a conversation in it SHALL leave the folder in Pinned. This
SHALL hold however the conversation or the folder was pinned: from a menu, the sesh header or a pin icon in Pinned.

#### Scenario: Only the pinned conversations show

- **GIVEN** the folder "api" holds three conversations and is not pinned
- **WHEN** the user pins one of them from the sesh header
- **THEN** Pinned shows "api" with only that conversation

#### Scenario: The last conversation is unpinned

- **GIVEN** the folder "api" is not pinned, and one of its conversations is
- **WHEN** the user unpins that conversation
- **THEN** "api" is no longer in Pinned

#### Scenario: The folder is pinned too

- **GIVEN** the folder "api" is pinned, and one of its conversations is pinned
- **WHEN** the user unpins the conversation
- **THEN** "api" stays in Pinned, showing everything in it

#### Scenario: A pinned conversation is hidden

- **GIVEN** the folder "api" is not pinned, and one of its conversations is
- **WHEN** the user hides that conversation under Conversations
- **THEN** it still shows under "api" in Pinned

#### Scenario: A pinned conversation is gone

- **GIVEN** the folder "api" is in Pinned only for one pinned conversation
- **WHEN** that conversation is deleted outside sesh
- **THEN** the "api" group says its pinned conversations are no longer listed and offers to unpin them

#### Scenario: Unpinning the folder

- **GIVEN** the folder "api" is pinned, and one of its conversations is pinned
- **WHEN** the user unpins the folder
- **THEN** "api" stays in Pinned with only the pinned conversation

## ADDED Requirements

### Requirement: A pin switch in the sesh header

The header of the shown sesh SHALL have a pin switch for the sesh's conversation, beside the keep-awake switch. It SHALL
be one pin icon, lit while the conversation is pinned, with a tooltip saying what clicking does. Clicking it SHALL pin or
unpin the conversation.

#### Scenario: Pin the shown sesh

- **GIVEN** the shown sesh's conversation is not pinned
- **WHEN** the user clicks the pin switch in its header
- **THEN** the switch lights up
- **AND** Pinned shows the sesh under its folder

#### Scenario: Unpin the shown sesh

- **GIVEN** the shown sesh's conversation is pinned
- **WHEN** the user clicks the lit pin switch
- **THEN** the switch is no longer lit and the conversation is no longer pinned

### Requirement: Pin icons in Pinned

In Pinned, every folder group and every row SHALL have a small pin icon at its left. The icon SHALL be lit when that
folder or conversation is pinned itself, and unlit when it shows only because its folder is pinned or because one of
its conversations is. Clicking the icon SHALL pin or unpin that folder or conversation. Each icon SHALL be reachable
from the keyboard and have a tooltip saying what clicking does.

#### Scenario: A conversation in a pinned folder

- **GIVEN** the folder "support" is pinned and none of its conversations is
- **WHEN** the user looks at "support" in Pinned
- **THEN** the folder's pin icon is lit and each row's pin icon is unlit

#### Scenario: Pin a conversation from its icon

- **GIVEN** the folder "support" is pinned and holds the conversation "Refund", not pinned
- **WHEN** the user clicks the pin icon of "Refund" in Pinned
- **THEN** its icon lights up
- **AND** unpinning the folder later leaves "support" in Pinned with only "Refund"

#### Scenario: A folder in Pinned for its conversation only

- **GIVEN** the folder "api" is not pinned and one of its conversations is
- **WHEN** the user looks at "api" in Pinned
- **THEN** the folder's pin icon is unlit and the conversation's pin icon is lit
- **AND** clicking the folder's icon pins the folder, so everything in it shows

### Requirement: Open a folder in the file manager

Right-clicking a folder group in any panel SHALL offer Open in File Explorer, and right-clicking a sesh or conversation
row in any panel SHALL offer Open folder in File Explorer. On Linux the items SHALL name the file manager instead. Each
SHALL open the folder in the system's file manager. When the folder cannot be opened, sesh SHALL say so. sesh SHALL only
open folders it lists or has pinned.

#### Scenario: Open a folder group

- **GIVEN** a folder group for "support" under Conversations
- **WHEN** the user right-clicks it and picks Open in File Explorer
- **THEN** the "support" folder opens in File Explorer

#### Scenario: Open a sesh's folder

- **GIVEN** an open sesh in "vault", listed in Active
- **WHEN** the user right-clicks its row and picks Open folder in File Explorer
- **THEN** the "vault" folder opens in File Explorer

#### Scenario: The folder is gone

- **GIVEN** a pin for a folder that has been deleted
- **WHEN** the user picks Open in File Explorer on it
- **THEN** sesh says the folder could not be opened
