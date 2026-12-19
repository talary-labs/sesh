# agent-opens-bookmarks Specification

## Purpose

What the agent of a sesh can do with the owner's bookmarks: list the ones for its sesh, open one by name with its
blanks filled, and suggest a new one. The agent never changes a bookmark, and sees the browser's history only when the
owner allows it.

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
else. The agent MAY suggest a bookmark, which the owner saves or turns down.

#### Scenario: No way to change

- **WHEN** the agent looks for a way to save or change a bookmark
- **THEN** the commands it is given only list, open and suggest bookmarks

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

### Requirement: sesh gives the browser's history to the agent only when the owner allows it

Settings SHALL have an option that lets sesh give the browser's history to the agent, off at first. Only while it is
on, and while the history is shown to the owner at all, sesh SHALL list for the agent the visited pages the Pages
panel lists, by name and address, most used first, narrowed by words. While it is off, sesh SHALL tell the agent that
the owner has not allowed it, and SHALL give it no page of the history.

#### Scenario: Not allowed

- **GIVEN** the owner has not turned the option on
- **WHEN** the agent asks for the pages of the history
- **THEN** it is told the owner has not allowed it, and no page is listed

#### Scenario: Allowed

- **GIVEN** the owner turned the option on
- **WHEN** the agent asks for the pages of the history with a word
- **THEN** it gets the visited pages that match, without sign-in pages, search results or addresses that hold a secret

### Requirement: The option does not claim to lock the history

The option SHALL say that it only decides what sesh gives the agent, and that it is not a lock: the agent runs as the
owner on this computer, so sesh cannot stop it from reading the browser's own files.

#### Scenario: The option's words

- **WHEN** the owner reads the option in Settings
- **THEN** it says that sesh does not give the history to the agent while it is off, and that this is not a lock
