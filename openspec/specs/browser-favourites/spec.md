# browser-favourites Specification

## Purpose

The favourites of the browser sesh opens pages in, listed beside the owner's bookmarks in the search box and never
changed by sesh. The owner can copy one into their bookmarks, and the agent can list them.

## Requirements

### Requirement: Browse the browser's favourites

The search box SHALL have a section, named after the browser, for the favourites of the browser and profile sesh opens
pages in. They SHALL be read fresh each time the search box opens and never changed by sesh. Each favourite SHALL show
its name and its folder, with its address in the tooltip. Search words SHALL match favourite names and folders, listed
after the owner's bookmarks. Opening a favourite SHALL open it in the shown sesh like any bookmark.

#### Scenario: Searching favourites

- **GIVEN** the browser's favourites hold "Grafana board" in the folder "Monitoring"
- **WHEN** the owner types "grafana" in the search box
- **THEN** "Grafana board" is listed in the favourites section, with "Monitoring"

#### Scenario: A change in the browser

- **GIVEN** the owner adds a favourite in the browser
- **WHEN** they open sesh's search box
- **THEN** the new favourite can be found

#### Scenario: Opening a favourite

- **WHEN** the owner opens "Grafana board" from the favourites section
- **THEN** its page opens as a web window of the shown sesh

#### Scenario: Another browser chosen

- **GIVEN** the owner chose Google Chrome as the browser for web pages
- **WHEN** they open the search box
- **THEN** the section shows Chrome's favourites, named after Chrome

#### Scenario: No favourites to show

- **GIVEN** the browser has no favourites, or they cannot be read
- **WHEN** the owner opens the search box
- **THEN** the favourites section says so in one line, and bookmarks still work

### Requirement: Copy a favourite into sesh's bookmarks

Any favourite SHALL be copyable into the owner's own bookmarks with one click, keeping its name and address, after which
it can be edited like any bookmark to add blanks, tags and folders. The same rules as saving any bookmark SHALL apply:
an address that carries a secret is refused, and a name already taken is made unique.

#### Scenario: One click

- **WHEN** the owner chooses "Copy to my bookmarks" on "Grafana board"
- **THEN** "Grafana board" is among the owner's bookmarks
- **AND** the favourite in the browser is unchanged

#### Scenario: A favourite carrying a token

- **GIVEN** a favourite's address carries what looks like a token
- **WHEN** the owner copies it
- **THEN** it is not copied, and the owner is told why

### Requirement: The agent can list favourites

The agent SHALL be able to list the browser's favourites, with their names, folders and addresses, narrowed by words if
it gives some, so "open the Grafana board from my favourites" works with no setup. It then opens a favourite by its
address, under "Pages the agent opens". A favourite whose address carries what looks like a secret SHALL be listed
without its address.

#### Scenario: The agent finds a favourite

- **WHEN** the agent lists favourites with the word "grafana"
- **THEN** it reads "Grafana board", its folder and its address

#### Scenario: A favourite with a token

- **GIVEN** a favourite's address carries what looks like a token
- **WHEN** the agent lists favourites
- **THEN** the favourite's name is listed, and its address is not
