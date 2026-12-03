## ADDED Requirements

### Requirement: An open sesh stays in its folder group

Every sesh SHALL be listed in its folder group, open or not, in its place by last activity. An open sesh SHALL also be
listed in the Active section. Opening or closing a sesh SHALL NOT move it out of its folder group or into it.

#### Scenario: Opening a sesh from its group

- **GIVEN** a closed sesh listed under "support"
- **WHEN** the user reopens it
- **THEN** it appears in the Active section
- **AND** it is still listed under "support", marked as open

#### Scenario: Every sesh of a folder is open

- **GIVEN** the folder "vault" holds one sesh and nothing else
- **WHEN** that sesh is open
- **THEN** the list still shows the group "vault", listing that sesh as open

### Requirement: A pinned folder shows under Folders without its list

A folder that is pinned SHALL still have its group under Folders, in its place by activity, marked as pinned. That group
SHALL show the folder's name, kind and how many entries it holds, but SHALL NOT list its entries or expand, because they
are listed under Pinned. Its hover text SHALL say so. Clicking it SHALL take the user to the folder's pin. Starting a
new sesh, unpinning and the group's menu SHALL work from it as from any other group.

#### Scenario: A pinned folder under Folders

- **GIVEN** the user pinned "support", which holds two seshes
- **WHEN** the user looks at the Folders section
- **THEN** the "support" group shows its name, a count of two and that it is pinned, without listing the two seshes

#### Scenario: Go to the pin

- **GIVEN** the pinned folder "support" under Folders
- **WHEN** the user clicks it
- **THEN** the "support" pin is brought into view and takes the keyboard

#### Scenario: Unpin from Folders

- **GIVEN** the pinned folder "support" under Folders
- **WHEN** the user unpins it from that group
- **THEN** the pin goes and the "support" group under Folders lists its entries again

### Requirement: Group the Active section by folder

The user SHALL be able to switch the Active section between a flat list of the open seshes, which is the default, and
open seshes grouped by folder. Grouped, the Active section SHALL use the same folder groups as the Folders section, each
holding only that folder's open seshes. The open seshes SHALL keep their actions (float, dock, close) in both layouts.
The switch SHALL be in the title bar of the Active section and in Settings. The choice SHALL be kept when sesh is closed
and opened again.

#### Scenario: Group by folder

- **GIVEN** open seshes A and C in "support" and B in "vault", and the Active section is a flat list
- **WHEN** the user switches the Active section to group by folder
- **THEN** the Active section shows a "support" group holding A and C and a "vault" group holding B
- **AND** the Folders section still lists A, B and C under their folders

#### Scenario: Collapse a group in the Active section

- **GIVEN** the Active section is grouped by folder, with a "support" group holding two open seshes
- **WHEN** the user collapses the "support" group
- **THEN** only its name shows, with a count of two, and the "support" group under Folders is not collapsed

#### Scenario: The choice is kept

- **GIVEN** the user grouped the Active section by folder
- **WHEN** sesh is closed and opened again
- **THEN** the Active section is still grouped by folder

#### Scenario: From Settings

- **GIVEN** the Active section is a flat list
- **WHEN** the user turns on grouping the Active section by folder in Settings and saves
- **THEN** the Active section is grouped by folder

### Requirement: Every row of an open sesh shows it is open

An open sesh SHALL look the same wherever it is listed, in the Active section, under Pinned, under Folders and under
Hidden: marked as open with its colour, showing whether its conversation is running or ended, and what its agent is
doing. Each row SHALL say on hover that the sesh is open and that clicking switches to it. The sesh being shown SHALL be
marked on each of its rows.

#### Scenario: Open and closed rows side by side

- **GIVEN** the folder "support" holds an open sesh and a closed sesh
- **WHEN** the user looks at the "support" group under Folders
- **THEN** the open sesh is marked as open with its colour and its running mark, and the closed sesh is not

#### Scenario: The shown sesh in its folder group

- **GIVEN** two open seshes in "support"
- **WHEN** the user switches to the second one
- **THEN** its rows in the Active section and under "support" are both marked as shown

## MODIFIED Requirements

### Requirement: Each entry shows what kind it is

Each entry SHALL show whether it is an open sesh with its conversation running, an open sesh whose conversation has
ended, a closed sesh, or a conversation started outside sesh, so the user can tell them apart at a glance, in every
section. The sesh currently shown SHALL be marked in the Active section.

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
contains the text, ignoring upper and lower case. Open seshes in the folder groups SHALL be searched like any other
entry. Results SHALL stay grouped by folder. The Active section SHALL keep showing every open sesh while searching.
Clearing the search SHALL bring back the list as it was.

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

### Requirement: Hidden things stay hidden

What is hidden SHALL be kept when sesh is closed and opened again. New conversations in a hidden folder, and new messages
in a hidden conversation, SHALL stay hidden. A hidden entry or a sesh in a hidden folder that the user opens SHALL show in
the Active section while it is open, and SHALL stay in the Hidden section, marked as open.

#### Scenario: After a restart

- **GIVEN** the user hid the group "archive-repo"
- **WHEN** sesh is closed and opened again
- **THEN** "archive-repo" is still in the Hidden section

#### Scenario: Opening a hidden sesh

- **GIVEN** a hidden closed sesh
- **WHEN** the user opens it from the Hidden section
- **THEN** it shows in the Active section and stays in the Hidden section, marked as open
- **AND** after the user closes it, it shows in the Hidden section as a closed sesh

## REMOVED Requirements

### Requirement: An open sesh is listed only in the Active section

**Reason**: The owner wants every section built of the same folder groups, with every sesh listed in its folder group,
open or not, so the whole history of a folder is in one place.

**Migration**: Replaced by "An open sesh stays in its folder group" and "Every row of an open sesh shows it is open".
The empty state "Everything is open" goes, as an open sesh no longer leaves the folder groups empty.
