## ADDED Requirements

### Requirement: An open sesh is listed only in the Active section

An open sesh SHALL appear in the Active section and SHALL NOT also appear in its folder group. When the sesh is closed it
SHALL appear in its folder group again, in its place by last activity. A folder group SHALL be shown only while it
holds at least one entry that is not open.

#### Scenario: Opening a sesh from its group

- **GIVEN** a closed sesh listed under "support"
- **WHEN** the user reopens it
- **THEN** it appears in the Active section
- **AND** it is no longer listed under "support"

#### Scenario: Every sesh of a folder is open

- **GIVEN** the folder "vault" holds one sesh and nothing else
- **WHEN** that sesh is open
- **THEN** the list shows no group for "vault"

#### Scenario: Everything is open

- **GIVEN** every sesh and conversation on the machine is open in the Active section
- **WHEN** the user looks at the folder groups
- **THEN** the list says that closed seshes and earlier conversations will appear there

### Requirement: Hiding the list keeps the Active section

The user SHALL be able to hide the session list and show it again, with a button and a keyboard shortcut. Hiding it
SHALL hide the pinned folders, the search and the folder groups, and SHALL keep the Active section in view, so the
open seshes can always be seen and switched. Whether the list is hidden SHALL be kept when sesh is closed and opened
again.

#### Scenario: Hide the list

- **GIVEN** two open seshes and the list shown
- **WHEN** the user hides the list
- **THEN** the Active section still shows both seshes
- **AND** the pinned folders, the search and the folder groups are hidden

#### Scenario: Switch while the list is hidden

- **GIVEN** the list is hidden
- **WHEN** the user clicks an entry in the Active section
- **THEN** that sesh is shown, as when the list is shown

#### Scenario: Show the list again

- **GIVEN** the list is hidden
- **WHEN** the user shows it again
- **THEN** the pinned folders, the search and the folder groups are back as they were

#### Scenario: The choice is kept

- **GIVEN** the user hid the list
- **WHEN** sesh is closed and opened again
- **THEN** the list is still hidden and the Active section is shown

### Requirement: Collapse and expand folder groups

The user SHALL be able to collapse a group to just its folder name and expand it again. A collapsed group SHALL still
show how many entries it holds. Which groups are collapsed SHALL be kept when sesh is closed and opened again.

#### Scenario: Collapse a group

- **GIVEN** an expanded group with three entries
- **WHEN** the user collapses it
- **THEN** only the folder name shows, with a count of three

#### Scenario: The choice is kept

- **GIVEN** the user collapsed the group "archive-repo"
- **WHEN** sesh is closed and opened again
- **THEN** "archive-repo" is still collapsed

### Requirement: Each entry shows what kind it is

Each Active entry SHALL show whether its conversation is running or has ended, and each entry in a folder group SHALL
show whether it is a closed sesh or a conversation started outside sesh, so the user can tell them apart at a glance.
The sesh currently shown SHALL be marked in the Active section.

#### Scenario: Four kinds of entry

- **GIVEN** an open sesh with a running conversation, an open sesh whose conversation has ended, a closed sesh, and a
  conversation started outside sesh
- **WHEN** the user looks at the list
- **THEN** each of the four looks different from the other three

#### Scenario: The shown sesh

- **GIVEN** two open seshes
- **WHEN** the user switches to the second one
- **THEN** the Active section marks the second one as the sesh being shown

### Requirement: Search the folder groups by title or folder

The user SHALL be able to type into a search box to narrow the folder groups to entries whose title or folder path
contains the text, ignoring upper and lower case. Results SHALL stay grouped by folder. The Active section SHALL keep
showing every open sesh while searching. Clearing the search SHALL bring back the list as it was.

#### Scenario: Match on title

- **GIVEN** a closed sesh titled "Ticket 4821 refund" in "support"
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

#### Scenario: The Active section while searching

- **GIVEN** two open seshes, neither titled with "refund"
- **WHEN** the user types "refund"
- **THEN** the Active section still shows both open seshes

#### Scenario: No match

- **WHEN** the user types text that matches nothing in the folder groups
- **THEN** the list says nothing matches

## MODIFIED Requirements

### Requirement: The list shows every sesh and every conversation

sesh SHALL show a list on the left of its window holding every sesh it has started, open or not, and every conversation
on the machine that is not part of a sesh, including conversations started from a plain terminal or before sesh was
installed.

#### Scenario: A closed sesh stays in the list

- **GIVEN** a sesh that was closed
- **WHEN** the user looks at the list
- **THEN** the sesh is in the list, under its folder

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
- **THEN** the sesh is in the Active section

#### Scenario: A sesh closed before its first message

- **GIVEN** the user started a sesh and closed it without sending anything
- **WHEN** the user looks at the list
- **THEN** the sesh is in its folder group as a closed sesh

### Requirement: Entries are grouped by folder

Entries in the folder groups SHALL be grouped by the exact folder their conversation runs in. Each group SHALL show the
folder's name, and the full folder path SHALL be visible on hover. A subfolder SHALL be its own group, apart from the
folder above it.

#### Scenario: Two seshes in one folder

- **GIVEN** two closed seshes in the folder "support"
- **WHEN** the user looks at the list
- **THEN** both appear under one group named "support"

#### Scenario: A subfolder of a repo

- **GIVEN** one closed sesh in a repo's top folder and one in a subfolder of that repo
- **WHEN** the user looks at the list
- **THEN** they appear in two separate groups

#### Scenario: Same folder name in two places

- **GIVEN** closed seshes in two different folders both named "api"
- **WHEN** the user hovers over each group's name
- **THEN** each group shows its own full folder path

### Requirement: Newest activity first

Within a group, entries SHALL be ordered by last activity, newest first. Groups SHALL be ordered by the newest activity
of any entry in them, newest first.

#### Scenario: Activity moves a group up

- **GIVEN** the group "vault" is below the group "support"
- **WHEN** a conversation in "vault" started outside sesh gets a new message
- **THEN** that conversation moves to the top of "vault"
- **AND** "vault" moves above "support"

### Requirement: Start a sesh from a folder's group

Each group SHALL offer a way to start a new sesh in that group's folder, without choosing the folder again. The new
sesh SHALL behave exactly as one started by choosing that folder.

#### Scenario: New sesh in a listed folder

- **GIVEN** the group "support" in the list
- **WHEN** the user starts a new sesh from that group
- **THEN** a new sesh opens with a new conversation running in "support"
- **AND** the new sesh appears at the end of the Active section and is shown

#### Scenario: The folder is gone

- **GIVEN** a group whose folder has since been deleted or disconnected
- **WHEN** the user starts a new sesh from that group
- **THEN** sesh says the folder cannot be opened and no sesh is left open

### Requirement: The list keeps itself up to date

The list SHALL update on its own, within a few seconds, when a conversation is started, gets a title, gets a new message
or ends, whether that happened in sesh or outside it. Updating SHALL NOT clear the search or the collapsed groups, SHALL
NOT change the order of the Active section, and SHALL NOT change which sesh is shown.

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

#### Scenario: Activity in an open sesh

- **GIVEN** seshes A and B are open, in that order
- **WHEN** B's conversation gets a new message
- **THEN** the Active section still shows A before B

## REMOVED Requirements

### Requirement: Running filter keeps the grouping

**Reason**: Every sesh with a running conversation is open, so it is in the Active section, which is always in view and
never filtered. The folder groups hold only closed seshes and conversations started outside sesh, so the filter would
only ever hide every folder group.

**Migration**: Look at the Active section to see the running seshes.
### Requirement: Collapse and expand groups

**Reason**: Open seshes now live in the Active section and the Running filter is gone.

**Migration**: See "Collapse and expand folder groups".

### Requirement: Open and running seshes are marked

**Reason**: Open seshes now live in the Active section and the Running filter is gone.

**Migration**: See "Each entry shows what kind it is".

### Requirement: Search by title or folder

**Reason**: Open seshes now live in the Active section and the Running filter is gone.

**Migration**: See "Search the folder groups by title or folder".
