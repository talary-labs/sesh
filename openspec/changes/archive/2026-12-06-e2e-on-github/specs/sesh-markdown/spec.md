## MODIFIED Requirements

### Requirement: The tab follows the file

A Markdown tab SHALL update by itself within about a second when its file changes on disk, keeping the user's place in
the file as far as the new content allows. This SHALL hold however the file is saved, including a save that puts a new
file in its place with the same size and time as the old one. A change that leaves the file's text as it is SHALL NOT
reload the tab or its pictures. When the file is deleted or moved away, the tab SHALL stay and say in plain
words that the file cannot be found, with its path, and SHALL show the file again when it comes back. A file that cannot
be read, or is too large to show, SHALL be reported in the tab in plain words.

#### Scenario: The agent edits the file

- **GIVEN** a sesh shows "plan.md" in a Markdown tab
- **WHEN** the agent adds a section to "plan.md"
- **THEN** the new section appears in the tab without the user doing anything

#### Scenario: A save replaces the file

- **GIVEN** a Markdown tab shows "plan.md" with the text "old"
- **WHEN** an editor saves by putting a new file with the text "new" in its place, with the same size and time
- **THEN** the tab shows "new"

#### Scenario: The place is kept

- **GIVEN** the user has scrolled halfway down a long Markdown file
- **WHEN** a line near the end of the file changes
- **THEN** the tab still shows the part of the file the user was reading

#### Scenario: The file is deleted and comes back

- **GIVEN** a Markdown tab shows "notes.md"
- **WHEN** "notes.md" is deleted
- **THEN** the tab says the file cannot be found, with its path
- **WHEN** "notes.md" is created again
- **THEN** the tab shows its new content

#### Scenario: A very large file

- **WHEN** the user opens a Markdown file far larger than any document a person reads
- **THEN** the tab says the file is too large to show, with its size, and sesh keeps working
