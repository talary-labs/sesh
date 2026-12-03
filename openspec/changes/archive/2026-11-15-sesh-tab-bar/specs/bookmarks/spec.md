## MODIFIED Requirements

### Requirement: A bookmark opens a page in the shown sesh

A bookmark SHALL have a name and a web address. Opening a bookmark SHALL open its address in the shown sesh exactly as
if the owner had typed the address into the box that opens web pages: in the browser chosen in Settings, as a web
window of that sesh, and brought forward instead of opened twice when the sesh already has that page open. Only web
addresses (http and https) SHALL be accepted as bookmark addresses.

#### Scenario: Opening a plain bookmark

- **GIVEN** a bookmark "Release dashboard" for a fixed address, and a sesh is shown
- **WHEN** the owner opens "Release dashboard"
- **THEN** the page opens as a web window of the shown sesh

#### Scenario: Already open

- **GIVEN** the shown sesh has a web window on the address of "Release dashboard"
- **WHEN** the owner opens "Release dashboard"
- **THEN** no second window opens
- **AND** the existing window comes forward

#### Scenario: Not a web address

- **WHEN** the owner saves a bookmark whose address is not a web address
- **THEN** the bookmark is not saved
- **AND** the owner is told that only web addresses can be bookmarked

#### Scenario: No sesh shown

- **GIVEN** no sesh is open
- **WHEN** the owner looks for a way to open a bookmark
- **THEN** there is none, since a bookmark opens in a sesh

### Requirement: Search box over bookmarks

"Web page or bookmark" in the "+" menu, or its shortcuts, SHALL open one box that opens web addresses and searches
the shown sesh's bookmarks. A typed web address SHALL be offered as a result, after any bookmark named exactly that.
Words SHALL match bookmark names, tags and folders, and the browser's favourites. When the first words match a smart address, the words
after them SHALL fill its blanks in order. Enter SHALL open the top result, asking for any blanks still empty.

#### Scenario: Searching by name

- **GIVEN** bookmarks "Release dashboard" and "Deskly ticket"
- **WHEN** the owner opens the search box and types "release"
- **THEN** "Release dashboard" is the top result

#### Scenario: An address first

- **GIVEN** a bookmark named "notion.so docs"
- **WHEN** the owner types "notion.so"
- **THEN** the top result offers to open https://notion.so/
- **AND** "notion.so docs" is listed under it

#### Scenario: A bookmark named like an address

- **GIVEN** a bookmark named "wiki.local"
- **WHEN** the owner types "wiki.local"
- **THEN** the bookmark "wiki.local" is the top result, and the offer to open https://wiki.local/ comes next

#### Scenario: Filling a blank from the search text

- **GIVEN** a bookmark "Deskly ticket" with one blank
- **WHEN** the owner types "ticket 4521" and presses Enter
- **THEN** the page for ticket 4521 opens in the shown sesh
- **AND** no form is shown

#### Scenario: Searching by tag

- **GIVEN** "ADO work item" and "ADO pipeline run" are tagged "ado"
- **WHEN** the owner types "ado"
- **THEN** both are listed

#### Scenario: Nothing matches

- **WHEN** the owner types words no bookmark matches
- **THEN** the search box says nothing matched and offers to add a bookmark

#### Scenario: Empty state

- **GIVEN** the owner has no bookmarks
- **WHEN** they open the search box
- **THEN** it explains that a web address can be typed, what bookmarks and smart addresses are, and how to add one

### Requirement: Save a page as a bookmark

The owner SHALL be able to save a bookmark from any page open in the shown sesh, listed in the box that opens web pages
while nothing is typed, and from an address they type or paste when adding a bookmark. When the address holds a part
that looks like it changes, such as a number or an identifier in its path or a value in its query, sesh SHALL offer to
turn that part into a named blank. The owner chooses the name of the bookmark and of each blank before saving.

#### Scenario: Saving a web window's page

- **GIVEN** a sesh has a web window on a work item page
- **WHEN** the owner opens the box that opens web pages and chooses to save that page
- **THEN** the add form opens with the window's address and title filled in

#### Scenario: Offering a blank

- **GIVEN** the add form holds an address whose path ends in the number 4521
- **WHEN** the owner looks at the form
- **THEN** sesh offers to make 4521 a blank, with a suggested name
- **AND** accepting the offer replaces 4521 with the blank in the address

### Requirement: Managing bookmarks

sesh SHALL have a Bookmarks window, reached from Settings and from the search box, that lists the owner's bookmarks and
lets them add, edit and delete a bookmark, pin and unpin it, give it tags, and choose the folders it belongs to. Each
field SHALL explain itself, including how to write a blank and a default. Deleting SHALL ask first. Names SHALL be unique
among the owner's own bookmarks, ignoring case.

#### Scenario: Adding a smart address

- **WHEN** the owner adds a bookmark named "Deskly ticket" with an address holding the blank "ticket"
- **THEN** it is listed with its blank shown
- **AND** it can be found in the search box

#### Scenario: Editing

- **GIVEN** a bookmark "Release dashboard"
- **WHEN** the owner changes its address and saves
- **THEN** opening "Release dashboard" opens the new address

#### Scenario: A name already used

- **GIVEN** a bookmark "Release dashboard"
- **WHEN** the owner adds another bookmark named "release dashboard"
- **THEN** it is not saved
- **AND** the owner is told the name is taken

#### Scenario: Deleting

- **WHEN** the owner deletes a bookmark and confirms
- **THEN** it is gone from the list, the search box and the "+" menu

## ADDED Requirements

### Requirement: Pinned bookmarks in the tab bar's menu

The owner SHALL be able to pin up to six of their bookmarks. Pinned bookmarks that apply to the shown sesh's folder SHALL
be listed in the tab bar's "+" menu, under the items that open terminals, Markdown files and web pages, in the order the
owner pinned them. Each SHALL have a tooltip naming the bookmark and its address. A pinned smart address SHALL ask for
its blanks when picked.

#### Scenario: Opening a pinned bookmark

- **GIVEN** "Release dashboard" is pinned and a sesh is shown
- **WHEN** the owner picks it in the "+" menu
- **THEN** the page opens in the shown sesh

#### Scenario: Pinned for one folder only

- **GIVEN** "Support queue" is pinned and belongs to the support folder only
- **WHEN** the owner opens the "+" menu of a sesh in a repo outside the support folder
- **THEN** "Support queue" is not listed

#### Scenario: The pin limit

- **GIVEN** six bookmarks are pinned
- **WHEN** the owner tries to pin a seventh
- **THEN** it is not pinned
- **AND** the owner is told that up to six bookmarks can be pinned

## REMOVED Requirements

### Requirement: Pinned bookmarks in the sesh header

**Reason**: The head bar now holds only what applies to the whole sesh; opening pages moved to the tab bar's "+" menu.

**Migration**: Pinned bookmarks keep their pins and order, and are listed in the "+" menu instead (see "Pinned bookmarks
in the tab bar's menu").
