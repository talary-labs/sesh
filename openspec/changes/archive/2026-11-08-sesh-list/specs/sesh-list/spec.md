# Spec Delta

## Purpose

The list on the left of sesh's window: every sesh and every conversation on the machine, grouped by the folder it runs
in, so the user can see what is running and find any earlier work again, even with a hundred folders.

## ADDED Requirements

### Requirement: The list shows every sesh and every conversation

sesh SHALL show a list beside its tabs holding every sesh it has started, open or not, and every conversation on the
machine that is not part of a sesh, including conversations started from a plain terminal or before sesh was installed.

#### Scenario: A closed sesh stays in the list

- **GIVEN** a sesh whose tab was closed
- **WHEN** the user looks at the list
- **THEN** the sesh is in the list

#### Scenario: A conversation started outside sesh

- **GIVEN** a conversation the user started from a plain terminal in a folder
- **WHEN** the user looks at the list
- **THEN** the conversation is in the list, under that folder

#### Scenario: After sesh is closed and opened again

- **GIVEN** seshes were started and sesh was then closed
- **WHEN** sesh is opened again
- **THEN** every one of those seshes is in the list

#### Scenario: Nothing on the machine yet

- **GIVEN** there are no seshes and no conversations on the machine
- **WHEN** the user looks at the list
- **THEN** the list says there is nothing yet and shows how to start a sesh

### Requirement: Empty conversations are not listed

A conversation with no messages in it SHALL NOT appear in the list. It SHALL appear once it has a message. A sesh SHALL
always appear, open or closed, even before its first message.

#### Scenario: An abandoned conversation

- **GIVEN** a conversation was started from a plain terminal and quit before any message was sent
- **WHEN** the user looks at the list
- **THEN** that conversation is not in the list

#### Scenario: A new sesh before its first message

- **GIVEN** the user has just started a sesh and sent nothing yet
- **WHEN** the user looks at the list
- **THEN** the sesh is in the list and shown as open

#### Scenario: A sesh closed before its first message

- **GIVEN** the user started a sesh and closed it without sending anything
- **WHEN** the user looks at the list
- **THEN** the sesh is in the list as a closed sesh

### Requirement: One entry per sesh

A sesh SHALL appear as one entry, however many conversations it has held. A conversation that a sesh holds or held
before SHALL NOT appear as an entry of its own.

#### Scenario: A sesh whose conversation was replaced

- **GIVEN** a sesh that held conversation 1 and now holds conversation 2
- **WHEN** the user looks at the list
- **THEN** the list shows one entry for the sesh and no separate entry for either conversation

### Requirement: An entry shows its title and last activity

Each entry SHALL show its title and how long ago it was last active. When the conversation has no title yet, the entry
SHALL show the start of its first message instead. The last activity SHALL be the time of the newest message in the
conversation.

#### Scenario: A titled conversation

- **GIVEN** a sesh whose conversation is titled "Ticket 4821 refund" and last had a message 5 minutes ago
- **WHEN** the user looks at the list
- **THEN** its entry shows "Ticket 4821 refund" and that it was active 5 minutes ago

#### Scenario: No title yet

- **GIVEN** a conversation with no title whose first message is "why does the nightly export fail"
- **WHEN** the user looks at the list
- **THEN** its entry shows the start of "why does the nightly export fail"

### Requirement: Entries are grouped by folder

Entries SHALL be grouped by the exact folder their conversation runs in. Each group SHALL show the folder's name, and the
full folder path SHALL be visible on hover. A subfolder SHALL be its own group, apart from the folder above it.

#### Scenario: Two seshes in one folder

- **GIVEN** two seshes in the folder "support"
- **WHEN** the user looks at the list
- **THEN** both appear under one group named "support"

#### Scenario: A subfolder of a repo

- **GIVEN** one sesh in a repo's top folder and one in a subfolder of that repo
- **WHEN** the user looks at the list
- **THEN** they appear in two separate groups

#### Scenario: Same folder name in two places

- **GIVEN** seshes in two different folders both named "api"
- **WHEN** the user hovers over each group's name
- **THEN** each group shows its own full folder path

### Requirement: Newest activity first

Within a group, entries SHALL be ordered by last activity, newest first. Groups SHALL be ordered by the newest activity
of any entry in them, newest first.

#### Scenario: Activity moves a group up

- **GIVEN** the group "vault" is below the group "support"
- **WHEN** a sesh in "vault" gets a new message
- **THEN** that sesh moves to the top of "vault"
- **AND** "vault" moves above "support"

### Requirement: Collapse and expand groups

The user SHALL be able to collapse a group to just its folder name and expand it again. A collapsed group SHALL still
show how many entries it holds and whether any of them is running. Which groups are collapsed SHALL be kept when sesh is
closed and opened again.

#### Scenario: Collapse a group

- **GIVEN** an expanded group with three entries
- **WHEN** the user collapses it
- **THEN** only the folder name shows, with a count of three

#### Scenario: A running sesh in a collapsed group

- **GIVEN** a collapsed group
- **WHEN** a sesh in it has a running conversation
- **THEN** the collapsed group shows that something in it is running

#### Scenario: The choice is kept

- **GIVEN** the user collapsed the group "archive-repo"
- **WHEN** sesh is closed and opened again
- **THEN** "archive-repo" is still collapsed

### Requirement: Open and running seshes are marked

Each entry SHALL show whether it is open in a tab and whether its conversation is running, so the user can tell an open
sesh, a running sesh and earlier work apart at a glance. The sesh currently shown SHALL be marked in the list.

#### Scenario: Three kinds of entry

- **GIVEN** a sesh open with a running conversation, a sesh open whose conversation has ended, and a closed sesh
- **WHEN** the user looks at the list
- **THEN** each of the three looks different from the other two

#### Scenario: The shown sesh

- **GIVEN** two open seshes
- **WHEN** the user switches to the second one
- **THEN** the list marks the second one as the sesh being shown

### Requirement: Running filter keeps the grouping

The user SHALL be able to turn on a running filter that shows only seshes with a running conversation. The filtered
list SHALL keep the folder groups and their order, and SHALL hide groups with nothing running. Turning the filter off
SHALL bring back the full list.

#### Scenario: Running seshes under their folders

- **GIVEN** running seshes in "support" and "vault", and only ended seshes in "api"
- **WHEN** the user turns on the running filter
- **THEN** the list shows the running seshes under "support" and "vault"
- **AND** "api" is not shown

#### Scenario: Nothing is running

- **GIVEN** no sesh has a running conversation
- **WHEN** the user turns on the running filter
- **THEN** the list says nothing is running

#### Scenario: A sesh stops running while filtered

- **GIVEN** the running filter is on
- **WHEN** the conversation of a listed sesh ends
- **THEN** that sesh leaves the filtered list

#### Scenario: A collapsed group with something running

- **GIVEN** the group "support" is collapsed and holds a running sesh
- **WHEN** the user turns on the running filter
- **THEN** "support" is shown, still collapsed, with its running count

### Requirement: Search by title or folder

The user SHALL be able to type into a search box to narrow the list to entries whose title or folder path contains the
text, ignoring upper and lower case. Results SHALL stay grouped by folder. Search SHALL work together with the running
filter. Clearing the search SHALL bring back the list as it was.

#### Scenario: Match on title

- **GIVEN** a sesh titled "Ticket 4821 refund" in "support"
- **WHEN** the user types "refund"
- **THEN** that sesh is shown under "support"
- **AND** entries in "support" that do not match are hidden

#### Scenario: Match on folder

- **GIVEN** a folder "billing-service" with three entries
- **WHEN** the user types "billing"
- **THEN** all three entries are shown under "billing-service"

#### Scenario: A match inside a collapsed group

- **GIVEN** the group "support" is collapsed
- **WHEN** the user types text that matches an entry in "support"
- **THEN** the matching entry is shown without the user expanding the group

#### Scenario: Search with the running filter

- **GIVEN** the running filter is on
- **WHEN** the user types "refund"
- **THEN** only running seshes that match "refund" are shown

#### Scenario: No match

- **WHEN** the user types text that matches nothing
- **THEN** the list says nothing matches

### Requirement: Start a sesh from a folder's group

Each group SHALL offer a way to start a new sesh in that group's folder, without choosing the folder again. The new
sesh SHALL behave exactly as one started by choosing that folder.

#### Scenario: New sesh in a listed folder

- **GIVEN** the group "support" in the list
- **WHEN** the user starts a new sesh from that group
- **THEN** a new sesh opens in a new tab with a new conversation running in "support"
- **AND** the new sesh appears at the top of "support"

#### Scenario: The folder is gone

- **GIVEN** a group whose folder has since been deleted or disconnected
- **WHEN** the user starts a new sesh from that group
- **THEN** sesh says the folder cannot be opened and no sesh is left open

### Requirement: The list keeps itself up to date

The list SHALL update on its own, within a few seconds, when a conversation is started, gets a title, gets a new message
or ends, whether that happened in sesh or outside it. Updating SHALL NOT clear the search, the filter or the collapsed
groups, and SHALL NOT move the shown sesh away from its tab.

#### Scenario: A conversation started in a plain terminal

- **GIVEN** sesh is open
- **WHEN** the user starts a conversation from a plain terminal and sends a message
- **THEN** the conversation appears in the list under its folder without the user doing anything in sesh

#### Scenario: A title arrives

- **GIVEN** a listed sesh with no title
- **WHEN** its conversation gets a title
- **THEN** the entry shows the new title

#### Scenario: Updates while searching

- **GIVEN** the user has typed "refund" in the search box
- **WHEN** a conversation in another folder gets a new message
- **THEN** the search text and its results stay as they were, apart from any entry that now matches or no longer does
