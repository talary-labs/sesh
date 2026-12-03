## RENAMED Requirements

- FROM: `### Requirement: Search the folder groups by title or folder`
- TO: `### Requirement: Search the whole list by title or folder`

## MODIFIED Requirements

### Requirement: Search the whole list by title or folder

One search box at the top of the session list SHALL narrow the Active section, the pinned folders and the folder groups
to entries whose title, first message or folder path contains the text, ignoring upper and lower case. Results SHALL
stay grouped as each section groups them. A search SHALL show its matches inside collapsed groups. Clearing the search
SHALL bring back the list as it was.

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

- **GIVEN** two open seshes, one titled "Refund 4821" and one titled "Release notes"
- **WHEN** the user types "refund"
- **THEN** the Active section shows only "Refund 4821"
- **AND** clearing the search shows both again

#### Scenario: No match

- **WHEN** the user types text that matches nothing in the folder groups
- **THEN** the list says nothing matches

#### Scenario: The list is hidden

- **GIVEN** the user typed "refund" and then hid the list
- **WHEN** the user looks at the Active section
- **THEN** it shows every open sesh, since the search box is out of sight
- **AND** showing the list again brings back the search "refund"
