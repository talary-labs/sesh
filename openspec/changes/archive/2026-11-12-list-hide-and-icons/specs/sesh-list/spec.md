## ADDED Requirements

### Requirement: A folder group shows what kind of folder it is

Each folder group SHALL show a folder icon beside its name. When the folder is a git worktree, the group SHALL show a
different icon, and its hover text SHALL say it is a worktree.

#### Scenario: A plain folder

- **GIVEN** closed seshes in the folder "support", which is not a worktree
- **WHEN** the user looks at the list
- **THEN** the "support" group shows the folder icon

#### Scenario: A worktree

- **GIVEN** a closed sesh in a folder that is a git worktree of a repo
- **WHEN** the user looks at the list
- **THEN** that group shows the worktree icon, unlike the repo's own group
- **AND** hovering over its name says it is a worktree

### Requirement: The list has section titles

The list SHALL show a title over each of its sections: "Active" over the open seshes, "Folders" over the folder groups,
and "Hidden" over the hidden entries and groups. The Hidden section SHALL show only when something is hidden, and SHALL
always come after the folder groups.

#### Scenario: Nothing hidden

- **GIVEN** nothing has been hidden
- **WHEN** the user looks at the list
- **THEN** it shows "Active" and "Folders", and no "Hidden" section

#### Scenario: Something hidden

- **GIVEN** the user hid one entry
- **WHEN** the user looks at the list
- **THEN** the "Hidden" section shows below every folder group

### Requirement: Hide an entry or a folder group

The user SHALL be able to open a menu on any entry or folder group in the folder groups, with a right-click or from the
keyboard, and pick "Hide". A hidden entry SHALL leave its folder group and show in the Hidden section, under its folder's
name. A hidden folder group SHALL move to the Hidden section with all its entries. Entries' and groups' hover text SHALL
say that a right-click opens the menu, and the help SHALL list the menu's keys.

#### Scenario: Hide one entry

- **GIVEN** the group "support" holds two closed seshes
- **WHEN** the user right-clicks one of them and picks "Hide"
- **THEN** "support" holds the other one only
- **AND** the hidden one shows in the Hidden section under "support"

#### Scenario: Hide a folder group

- **WHEN** the user right-clicks the group "archive-repo" and picks "Hide"
- **THEN** "archive-repo" leaves the folder groups and shows in the Hidden section with all its entries

#### Scenario: From the keyboard

- **GIVEN** an entry has the keyboard focus
- **WHEN** the user presses the menu key
- **THEN** the same menu opens, and the user can pick "Hide" with the arrow keys and Enter

### Requirement: Unhide

The same menu on anything in the Hidden section SHALL offer "Unhide", which SHALL put it back in the folder groups where
it was.

#### Scenario: Unhide an entry

- **GIVEN** a hidden entry from "support"
- **WHEN** the user right-clicks it in the Hidden section and picks "Unhide"
- **THEN** it shows in the "support" group again
- **AND** the Hidden section goes when nothing else is hidden

### Requirement: Hidden things stay hidden

What is hidden SHALL be kept when sesh is closed and opened again. New conversations in a hidden folder, and new messages
in a hidden conversation, SHALL stay hidden. A hidden entry or a sesh in a hidden folder that the user opens SHALL show in
the Active section while it is open, and SHALL go back to the Hidden section when it is closed.

#### Scenario: After a restart

- **GIVEN** the user hid the group "archive-repo"
- **WHEN** sesh is closed and opened again
- **THEN** "archive-repo" is still in the Hidden section

#### Scenario: Opening a hidden sesh

- **GIVEN** a hidden closed sesh
- **WHEN** the user opens it from the Hidden section
- **THEN** it shows in the Active section
- **AND** after the user closes it, it shows in the Hidden section again

### Requirement: Search covers the Hidden section

Search SHALL narrow the Hidden section the same way as the folder groups, so a hidden entry can be found by its title or
folder.

#### Scenario: Find a hidden entry

- **GIVEN** a hidden closed sesh titled "Ticket 4821 refund"
- **WHEN** the user types "refund"
- **THEN** it shows in the Hidden section
