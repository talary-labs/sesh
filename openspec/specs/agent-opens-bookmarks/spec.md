# agent-opens-bookmarks Specification

## Purpose
TBD - created by archiving change bookmarks. Update Purpose after archive.

## Requirements

### Requirement: The agent lists the bookmarks of its sesh

The agent in a sesh SHALL be able to list the bookmarks that apply to its sesh, as text it can read: each bookmark's
name, its blanks with their defaults, its tags and the folder it comes from. The list SHALL follow the same rules as the
search box: bookmarks of the sesh's folder first, bookmarks that do not apply left out. The agent SHALL be able to narrow
the list with words, matched as in the search box.

#### Scenario: Listing

- **GIVEN** the owner has "Deskly ticket" with the blank "ticket", and "Release dashboard"
- **WHEN** the agent in a sesh lists bookmarks
- **THEN** it reads both names, and that "Deskly ticket" needs "ticket"

#### Scenario: Narrowing

- **WHEN** the agent lists bookmarks with the word "ticket"
- **THEN** only bookmarks that match "ticket" are listed

#### Scenario: No bookmarks

- **GIVEN** no bookmark applies to the sesh
- **WHEN** the agent lists bookmarks
- **THEN** it is told there are none, and that the owner adds them in sesh

### Requirement: The agent opens a bookmark by name

The agent SHALL be able to open a bookmark that applies to its sesh by its name, ignoring case, giving values for its
blanks by position or by blank name. A blank left out SHALL take its default, never the owner's last used value. Values
SHALL be encoded as for the owner. The page SHALL open in the agent's own sesh, and the agent SHALL be told the bookmark,
the address and what came of it.

#### Scenario: Opening by position

- **GIVEN** "Pages the agent opens" is "Always open in sesh", and the owner has "Deskly ticket" with one blank
- **WHEN** the agent opens "Deskly ticket" with the value 4521
- **THEN** the page for ticket 4521 opens as a web window of the agent's sesh
- **AND** the agent is told it opened Deskly ticket 4521 and its address

#### Scenario: Opening by blank name

- **GIVEN** "ADO work item" has blanks "org" (with a default), "project" and "id"
- **WHEN** the agent opens it giving "project" and "id" by name
- **THEN** the page opens with the default "org" and the given values

#### Scenario: A blank missing

- **GIVEN** "Deskly ticket" has the blank "ticket" with no default
- **WHEN** the agent opens it without a value
- **THEN** nothing opens
- **AND** the agent is told which blank is missing and how to give it

#### Scenario: An unknown name

- **WHEN** the agent opens a bookmark name that does not apply to its sesh
- **THEN** nothing opens
- **AND** the agent is told the name was not found, with the closest names that apply

#### Scenario: Outside a sesh

- **GIVEN** a program runs outside any sesh, or its sesh is closed
- **WHEN** it opens a bookmark by name
- **THEN** nothing opens
- **AND** it is told bookmarks can only be opened inside a sesh

### Requirement: Pages the agent opens applies to bookmarks

A bookmark the agent opens SHALL follow "Pages the agent opens" exactly as a page it opens by address. With "Ask
first", the request SHALL name the bookmark, its values and the site it goes to, for example "The agent wants to open
Deskly ticket 4521 (example.deskly.com)", with the full address in its tooltip. With "Never open in sesh", the page SHALL open the normal way, outside
sesh.

#### Scenario: Ask first

- **GIVEN** "Pages the agent opens" is "Ask first"
- **WHEN** the agent opens "Deskly ticket" with 4521
- **THEN** the sesh shows "The agent wants to open Deskly ticket 4521 (example.deskly.com)"
- **AND** nothing opens until the owner chooses to open it
- **AND** the agent is told the owner was asked

#### Scenario: Never open in sesh

- **GIVEN** "Pages the agent opens" is "Never open in sesh"
- **WHEN** the agent opens a bookmark
- **THEN** the page opens the normal way, outside sesh
- **AND** the agent is told so

### Requirement: The agent cannot change bookmarks

The agent, and any program started from a sesh, SHALL NOT be able to add, change, pin or delete a bookmark. Only the
owner changes bookmarks, in sesh. This keeps a page or file the agent reads from quietly pointing a bookmark somewhere
else.

#### Scenario: No way to change

- **WHEN** the agent looks for a way to save or change a bookmark
- **THEN** the commands it is given only list and open bookmarks

### Requirement: The agent is told about bookmarks

Every conversation in a sesh SHALL be told, at its start and after it is cleared, replaced or resumed, that it can list
and open bookmarks, and the names of the bookmarks that apply to its sesh's folder. When many apply, it SHALL be told
the first ones and how to list the rest. When the owner changes their bookmarks, the next conversation start in each
sesh SHALL be told the new names.

#### Scenario: A new conversation

- **GIVEN** "Deskly ticket" and "Release dashboard" apply to a sesh's folder
- **WHEN** the owner starts a sesh there
- **THEN** its conversation is told it can open bookmarks, and both names

#### Scenario: After a change

- **GIVEN** a sesh is open
- **WHEN** the owner adds a bookmark, and then clears the conversation
- **THEN** the new conversation is told the added name too
