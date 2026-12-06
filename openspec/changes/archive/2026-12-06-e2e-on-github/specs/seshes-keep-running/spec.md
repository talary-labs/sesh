## ADDED Requirements

### Requirement: sesh says when its data is kept outside the user's own folder

On Windows, when sesh keeps its data in a folder outside the user's own folder, where other people who use the computer
may read it, sesh SHALL say so when it starts, with the folder and why it matters: the data holds what lets sesh reach
the running seshes. sesh SHALL NOT say so when the folder is inside the user's own folder, however its path is spelled.

#### Scenario: Data on a shared drive

- **GIVEN** sesh is set to keep its data in a folder on a drive that other users can read
- **WHEN** sesh starts
- **THEN** sesh says its data is outside the user's own folder, with the folder, and to make sure only the user can read
  it

#### Scenario: A short spelling of the user's own folder

- **GIVEN** sesh keeps its data inside the user's own folder, given by a shortened spelling of a folder name
- **WHEN** sesh starts
- **THEN** sesh shows no such notice
