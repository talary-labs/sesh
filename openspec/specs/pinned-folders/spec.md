# pinned-folders Specification

## Purpose
A short list of folders the user chose, shown near the top of the session list as folder groups, so the folders the user
works in most, and their seshes, are close at hand without listing every repo on the machine.

## Requirements

### Requirement: Pin a folder from the folder picker

When the user chooses a folder to start a sesh, sesh SHALL let the user pin that folder in the same step. sesh SHALL also
offer a way to pin a folder without starting a sesh. A new pin SHALL go at the end of the list.

#### Scenario: Pin while starting a sesh

- **GIVEN** the user is choosing a folder to start a sesh
- **WHEN** the user picks the folder and asks for it to be pinned
- **THEN** a sesh starts in that folder
- **AND** the folder appears as the last pin

#### Scenario: Pin without starting a sesh

- **WHEN** the user adds a pin and picks a folder
- **THEN** the folder appears as the last pin and no sesh is started

#### Scenario: The user cancels

- **WHEN** the user starts adding a pin and cancels the folder choice
- **THEN** no pin is added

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

### Requirement: A folder is pinned at most once

sesh SHALL NOT hold two pins for the same folder. Pinning a folder that is already pinned SHALL leave the list unchanged
and SHALL show the user the existing pin.

#### Scenario: Pinning an already pinned folder

- **GIVEN** the vault is already pinned
- **WHEN** the user picks the vault in the folder picker and asks for it to be pinned
- **THEN** the list still holds one pin for the vault, in the same place
- **AND** sesh shows that the vault is already pinned

### Requirement: Unpin a folder

The user SHALL be able to remove any pin, including a missing one. Unpinning SHALL remove only the pin: the folder, the
seshes that run in it and their conversations SHALL stay as they are.

#### Scenario: Unpin a folder with seshes

- **GIVEN** a pin for "support" and two seshes in the support folder
- **WHEN** the user unpins "support"
- **THEN** the pin is gone from the list
- **AND** both seshes are still in the session list, grouped under the support folder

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

### Requirement: Pins are kept across restarts

The pins and their order SHALL be kept when sesh is closed and opened again, and when the machine restarts.

#### Scenario: After a restart

- **GIVEN** the user pinned "support" and "vault" in that order
- **WHEN** the machine restarts and the user opens sesh
- **THEN** the session list shows "support" and "vault" as pins, in that order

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

### Requirement: No pins yet

When the user has no pins, sesh SHALL show where pins go and how to add one, in place of the pinned list.

#### Scenario: First use

- **GIVEN** the user has never pinned a folder
- **WHEN** the user looks at the session list
- **THEN** sesh shows how to pin a folder

### Requirement: Pinned folders are shown below the Active section

sesh SHALL show the user's pinned folders in the session list, by default below the Active section and above the folder
groups, in the order the user set. The user MAY move them elsewhere or make them a tab, as panels of the list allow.
sesh SHALL show only folders the user pinned, never a list of every repo or folder found on the machine. The pins SHALL
hide with the rest of the list when the user hides it. A search SHALL narrow each pin's entries like the folder groups,
and SHALL keep every pin in view, also those with no matching entry.

#### Scenario: Pins between the Active section and the folder groups

- **GIVEN** the user pinned "support", "vault" and "repos", one sesh is open, and the panels were never moved
- **WHEN** the user looks at the session list
- **THEN** the three pins appear below the Active section and above the folder groups, in that order

#### Scenario: Same folder name in two places

- **GIVEN** the user pinned two different folders both named "api"
- **WHEN** the user hovers over each pin
- **THEN** each shows its full folder path

#### Scenario: Pins stay visible while searching

- **GIVEN** the user has pins
- **WHEN** the user searches the session list
- **THEN** every pin is still shown, listing only its matching entries

#### Scenario: Pins hide with the list

- **GIVEN** the user has pins
- **WHEN** the user hides the session list
- **THEN** the pins are hidden and the Active section stays in view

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

#### Scenario: A pinned folder hidden under Conversations

- **GIVEN** a pin for "support" holding two closed seshes
- **WHEN** the user hides the "support" group under Conversations
- **THEN** the pin still lists both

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
