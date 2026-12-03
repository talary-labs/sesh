## RENAMED Requirements

- FROM: `### Requirement: A pinned folder shows under Folders without its list`
- TO: `### Requirement: A pinned folder shows under Conversations without its list`

## MODIFIED Requirements

### Requirement: The list has section titles

The list SHALL show a title over each of its sections: "Active" over the open seshes, "Conversations" over the folder groups,
and "Hidden" over the hidden entries and groups. The Hidden title SHALL always show, even when nothing is hidden, at the
bottom of the Conversations panel below every folder group, with the number of hidden entries beside it.

#### Scenario: Nothing hidden

- **GIVEN** nothing has been hidden
- **WHEN** the user looks at the list
- **THEN** it shows "Active" and "Conversations", and the "Hidden" title at the bottom of Conversations with the count 0

#### Scenario: Something hidden

- **GIVEN** the user hid one entry
- **WHEN** the user looks at the list
- **THEN** the "Hidden" title shows below every folder group with the count 1

### Requirement: A pinned folder shows under Conversations without its list

A folder that is pinned SHALL still have its group under Conversations, in its place by activity, marked as pinned. That group
SHALL show the folder's name, kind and how many entries it holds, but SHALL NOT list its entries or expand, because they
are listed under Pinned. Its hover text SHALL say so. Clicking it SHALL take the user to the folder's pin. Starting a
new sesh, unpinning and the group's menu SHALL work from it as from any other group.

#### Scenario: A pinned folder under Folders

- **GIVEN** the user pinned "support", which holds two seshes
- **WHEN** the user looks at the Conversations section
- **THEN** the "support" group shows its name, a count of two and that it is pinned, without listing the two seshes

#### Scenario: Go to the pin

- **GIVEN** the pinned folder "support" under Conversations
- **WHEN** the user clicks it
- **THEN** the "support" pin is brought into view and takes the keyboard

#### Scenario: Unpin from Folders

- **GIVEN** the pinned folder "support" under Conversations
- **WHEN** the user unpins it from that group
- **THEN** the pin goes and the "support" group under Conversations lists its entries again

### Requirement: Group the Active section by folder

The user SHALL be able to switch the Active section between a flat list of the open seshes, the default, and
open seshes grouped by folder. Grouped, the Active section SHALL use the same folder groups as the Conversations section, each
holding only that folder's open seshes. The open seshes SHALL keep their actions (float, dock, close) in both layouts.
The switch SHALL be in the title bar of the Active section and in Settings. The choice SHALL be kept when sesh is closed
and opened again.

#### Scenario: Group by folder

- **GIVEN** open seshes A and C in "support" and B in "vault", and the Active section is a flat list
- **WHEN** the user switches the Active section to group by folder
- **THEN** the Active section shows a "support" group holding A and C and a "vault" group holding B
- **AND** the Conversations section still lists A, B and C under their folders

#### Scenario: Collapse a group in the Active section

- **GIVEN** the Active section is grouped by folder, with a "support" group holding two open seshes
- **WHEN** the user collapses the "support" group
- **THEN** only its name shows, with a count of two, and the "support" group under Conversations is not collapsed

#### Scenario: The choice is kept

- **GIVEN** the user grouped the Active section by folder
- **WHEN** sesh is closed and opened again
- **THEN** the Active section is still grouped by folder

#### Scenario: From Settings

- **GIVEN** the Active section is a flat list
- **WHEN** the user turns on grouping the Active section by folder in Settings and saves
- **THEN** the Active section is grouped by folder

### Requirement: Every row of an open sesh shows it is open

An open sesh SHALL look the same wherever it is listed, in the Active section, under Pinned, under Conversations and under
Hidden: marked as open with its colour, showing whether its conversation is running or ended, and what its agent is
doing. Each row SHALL say on hover that the sesh is open and that clicking switches to it. The sesh being shown SHALL be
marked on each of its rows.

#### Scenario: Open and closed rows side by side

- **GIVEN** the folder "support" holds an open sesh and a closed sesh
- **WHEN** the user looks at the "support" group under Conversations
- **THEN** the open sesh is marked as open with its colour and its running mark, and the closed sesh is not

#### Scenario: The shown sesh in its folder group

- **GIVEN** two open seshes in "support"
- **WHEN** the user switches to the second one
- **THEN** its rows in the Active section and under "support" are both marked as shown

### Requirement: The Hidden section is always in view

The Hidden title SHALL stay in view at the bottom of the Conversations panel however far the folder groups are scrolled, so
the user never has to scroll to find it. Its hover text SHALL say what it holds, how to expand it and how to hide and
unhide.

#### Scenario: Many folder groups

- **GIVEN** more folder groups than fit in the Conversations panel
- **WHEN** the user looks at the list without scrolling
- **THEN** the Hidden title shows at the bottom of the Conversations panel

#### Scenario: Scrolling the folders

- **GIVEN** more folder groups than fit in the Conversations panel
- **WHEN** the user scrolls the folder groups
- **THEN** the Hidden title stays where it is

## ADDED Requirements

### Requirement: Group the Conversations panel by folder

The Conversations panel SHALL have a switch in its title bar, with a tooltip, to show its entries grouped by folder,
the default, or as one list: every sesh and conversation newest first, each row naming its folder, the Hidden part
too. The switch SHALL light up while on, as the Active panel's does. The choice SHALL be in Settings too and SHALL be
kept when sesh is closed and opened again.

#### Scenario: One list

- **GIVEN** a closed sesh in "support" and a conversation in "vault", the conversation newer
- **WHEN** the user turns grouping off in the Conversations title bar
- **THEN** the panel lists the conversation, then the sesh, with no folder groups
- **AND** each row names its folder

#### Scenario: The switch shows its state

- **GIVEN** grouping is on
- **WHEN** the user looks at the switch
- **THEN** it is lit, and its tooltip says grouping by folder is on and how to turn it off

#### Scenario: Kept after a restart

- **GIVEN** the user turned grouping off
- **WHEN** sesh is closed and opened again
- **THEN** the Conversations panel is still one list

### Requirement: An empty folder group says so

An expanded folder group with nothing to list SHALL say "No conversations in this folder." While a search is typed and
nothing in the folder matches, it SHALL say "No conversations in this folder match the search."

#### Scenario: Empty with a search

- **GIVEN** a pinned folder "support" with two seshes, none titled with "zebra"
- **WHEN** the user types "zebra"
- **THEN** the "support" pin says "No conversations in this folder match the search."

#### Scenario: Empty without a search

- **GIVEN** a pinned folder with no seshes or conversations
- **WHEN** the user looks at the pin
- **THEN** it says "No conversations in this folder."
