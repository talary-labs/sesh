# bookmarks Specification

## Purpose

Named web addresses the owner keeps in sesh and opens in the shown sesh from one search box. An address can have blanks
that are asked for when it opens. A bookmark can belong to folders, a folder can carry bookmarks of its own, and an
address that holds a secret is never saved.

## Requirements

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

### Requirement: Smart addresses have blanks

A bookmark's address SHALL be able to hold named blanks, each with an optional default, in its path, query or fragment.
A blank SHALL NOT be allowed in the scheme or site name. When a smart address is opened, each blank SHALL be filled with
the value given, else the value used last time for this bookmark, else its default. Every value SHALL be encoded when it
is put into the address, so a value can never change the address's site or the part of the path outside its blank.

#### Scenario: Opening a smart address

- **GIVEN** a bookmark "Deskly ticket" whose address has one blank, "ticket", in its path
- **WHEN** the owner opens it and fills "ticket" with 4521
- **THEN** the page for ticket 4521 opens in the shown sesh

#### Scenario: A default

- **GIVEN** a bookmark "ADO work item" with blanks "org" (default "my-org"), "project" (default "Support") and "id"
- **WHEN** the owner opens it
- **THEN** the form shows "org" and "project" already filled with their defaults
- **AND** only "id" is empty

#### Scenario: Last used values

- **GIVEN** the owner last opened "ADO work item" with project "Payments"
- **WHEN** the owner opens it again
- **THEN** the form shows "project" filled with "Payments"

#### Scenario: A value cannot leave its blank

- **GIVEN** a bookmark "Deskly ticket" with the blank "ticket" in its path
- **WHEN** a blank is filled with "../../admin?x=1" or with an address of another site
- **THEN** the page opened is on the bookmark's own site and path, with the value encoded inside the blank
- **AND** no other site or page is opened

#### Scenario: A blank in the site name

- **WHEN** the owner saves an address with a blank in its site name
- **THEN** it is not saved
- **AND** the owner is told that blanks can go in the path, query or fragment only

### Requirement: Blanks are asked for in a small form

Opening a smart address from the sesh SHALL ask for its blanks in a small form in place, one field per blank, filled in
as the requirement on smart addresses says. Enter SHALL open the page when every blank has a value; a blank without a
value SHALL be pointed out instead. Escape SHALL close the form without opening anything.

#### Scenario: All blanks filled

- **GIVEN** the blank form for "ADO work item" is shown with every field filled
- **WHEN** the owner presses Enter
- **THEN** the page opens and the form closes

#### Scenario: A blank left empty

- **GIVEN** the blank form for "Deskly ticket" is shown with "ticket" empty
- **WHEN** the owner presses Enter
- **THEN** nothing opens
- **AND** the empty field is pointed out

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

### Requirement: Addresses with secrets are refused

sesh SHALL refuse to save a bookmark whose address carries what looks like a secret: a user name or password in the
address, or a query or fragment value under a name used for keys, tokens, signatures, passwords or codes, or a long
random-looking value. The owner SHALL be told which part was refused and why. A blank in that place SHALL be allowed,
since its value is not saved.

#### Scenario: A token in the query

- **WHEN** the owner saves an address whose query holds an access token
- **THEN** the bookmark is not saved
- **AND** the owner is told the address carries what looks like a token, and that bookmarks never keep secrets

#### Scenario: A blank where the token was

- **WHEN** the owner saves the same address with the token replaced by a blank
- **THEN** the bookmark is saved

### Requirement: Bookmarks belong to folders

A bookmark SHALL be able to belong to any number of folders. A bookmark with no folder SHALL apply to every sesh. A
bookmark with folders SHALL apply to a sesh whose folder is one of them or lies inside one of them. In the search box,
bookmarks that belong to the shown sesh's folder SHALL be listed first, under their own heading, then the bookmarks
that apply everywhere. Bookmarks that do not apply to the shown sesh SHALL NOT be listed.

#### Scenario: A sesh in the support folder

- **GIVEN** "Support queue" belongs to the support folder, and "Release dashboard" has no folder
- **WHEN** the owner opens the search box in a sesh in the support folder
- **THEN** "Support queue" is listed first, under the folder's heading
- **AND** "Release dashboard" is listed after it

#### Scenario: A sesh in a subfolder

- **GIVEN** "Repo pipelines" belongs to a repo folder
- **WHEN** the owner opens the search box in a sesh in a subfolder of that repo
- **THEN** "Repo pipelines" is listed

#### Scenario: Another folder

- **GIVEN** "Support queue" belongs to the support folder only
- **WHEN** the owner opens the search box in a sesh in another folder
- **THEN** "Support queue" is not listed

### Requirement: A folder can carry its own bookmarks

A folder SHALL be able to hold a bookmarks file of its own, so a repo can keep its team's smart addresses with its
code. Its bookmarks SHALL apply to seshes in that folder or inside it, be listed as that folder's bookmarks, and be
read again when the file changes. sesh SHALL never change the file; in the Bookmarks window they SHALL show as read
only, with a choice to copy one into the owner's own bookmarks.

#### Scenario: A repo's bookmarks

- **GIVEN** a repo holds a bookmarks file with "Repo pipeline run"
- **WHEN** the owner opens the search box in a sesh in that repo
- **THEN** "Repo pipeline run" is listed under the repo's heading

#### Scenario: The file changes

- **GIVEN** a sesh in the repo is open
- **WHEN** someone adds a bookmark to the repo's file
- **THEN** the search box lists it the next time it opens, without restarting sesh

#### Scenario: Read only

- **GIVEN** the Bookmarks window lists "Repo pipeline run" from the repo's file
- **WHEN** the owner looks at it
- **THEN** it cannot be edited or deleted there
- **AND** it can be copied into the owner's own bookmarks

### Requirement: A folder's file cannot take over the owner's bookmarks

When a bookmark in a folder's file has the same name as one of the owner's own, the owner's own SHALL be used. An entry
in the file that is not valid, or whose address carries a secret, SHALL be left out, and the Bookmarks window SHALL say
which and why.

#### Scenario: The owner's name wins

- **GIVEN** the owner has a bookmark "ADO work item", and a repo's file has another "ADO work item"
- **WHEN** the owner or the agent opens "ADO work item" in a sesh in that repo
- **THEN** the owner's own bookmark opens

#### Scenario: A broken entry

- **GIVEN** a repo's file holds an entry whose address is not a web address
- **WHEN** the owner opens the Bookmarks window
- **THEN** the entry is not listed as a bookmark
- **AND** the window says the entry was left out and why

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

### Requirement: Bookmarks are kept

The owner's bookmarks SHALL be kept across restarts of sesh in a file of their own, apart from other settings, that the
owner can back up or sync. When the file cannot be read, sesh SHALL say so, start with no bookmarks, and keep a copy of
the file that could not be read.

#### Scenario: After a restart

- **GIVEN** the owner saved bookmarks and pinned one
- **WHEN** sesh is closed and opened again
- **THEN** the bookmarks and the pin are still there

#### Scenario: A damaged file

- **GIVEN** the bookmarks file cannot be read
- **WHEN** sesh starts
- **THEN** the owner is told their bookmarks could not be read
- **AND** sesh starts with no bookmarks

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
