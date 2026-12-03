## ADDED Requirements

### Requirement: The agent suggests a bookmark

The agent SHALL be able to suggest a bookmark for its sesh: a name and a web address, which may have blanks. sesh SHALL
show the suggestion to the owner in that sesh, naming the bookmark and its address, and SHALL let the owner review and
save it in the bookmark form, filled in from the suggestion, or turn it down. No bookmark SHALL exist until the owner
saves the form. The agent SHALL be told that the suggestion waits for the owner. sesh SHALL refuse a suggestion with no
name or with the name of a bookmark for the sesh, with an address that is not a web address or carries what looks like
a key or token, or that a bookmark for the sesh already opens, and SHALL tell the agent why.

#### Scenario: Suggest a smart address

- **GIVEN** a shown sesh
- **WHEN** the agent suggests "Booking review" for `https://stg.example.com/bookings/{bookingId}/review`
- **THEN** the sesh shows the suggestion with that name and address
- **AND** the agent is told the suggestion waits for the owner
- **AND** no bookmark exists yet

#### Scenario: The owner saves it

- **GIVEN** the agent suggested "Booking review"
- **WHEN** the owner chooses to review and save it
- **THEN** the bookmark form opens with the name and address filled in, and the blank `bookingId`
- **AND** the bookmark exists once the owner saves the form

#### Scenario: The owner turns it down

- **GIVEN** the agent suggested a bookmark
- **WHEN** the owner chooses No
- **THEN** the suggestion goes and no bookmark is saved

#### Scenario: A token in the address

- **WHEN** the agent suggests an address with `?access_token=abc123`
- **THEN** nothing is shown to the owner and the agent is told the address looks like it carries a token

## MODIFIED Requirements

### Requirement: The agent cannot change bookmarks

The agent, and any program started from a sesh, SHALL NOT be able to add, change, pin or delete a bookmark. Only the
owner changes bookmarks, in sesh. This keeps a page or file the agent reads from quietly pointing a bookmark somewhere
else. The agent MAY suggest a bookmark, which the owner saves or turns down.

#### Scenario: No way to change

- **WHEN** the agent looks for a way to save or change a bookmark
- **THEN** the commands it is given only list, open and suggest bookmarks
