# bookmark-suggestions Specification

## Purpose

When pages of the same shape are opened again and again, sesh offers to save that shape as a bookmark with blanks. The
owner decides on each offer and can turn the offers off. The agent never sees or accepts one.

## Requirements

### Requirement: Repeated pages are noticed

sesh SHALL count, per day, the pages opened in any sesh by the owner, by the agent or by a tool, grouped by site and
path shape: the same address once the parts that look like they change (numbers and identifiers in the path, the values
of the query) are set aside. Pages opened from a bookmark or a favourite, pages a bookmark that applies to the sesh
already covers, and addresses that carry what looks like a secret SHALL NOT be counted. Counts SHALL start again each
day.

#### Scenario: Three tickets in a day

- **GIVEN** the owner has no bookmark for Deskly tickets
- **WHEN** pages for tickets 4521, 4533 and 4610 are opened in seshes on the same day
- **THEN** sesh notices three pages of the same shape

#### Scenario: Opened from a bookmark

- **GIVEN** a bookmark "Deskly ticket" covers ticket pages
- **WHEN** ticket pages are opened three times in a day
- **THEN** nothing is offered

#### Scenario: A new day

- **GIVEN** two ticket pages were opened yesterday
- **WHEN** one ticket page is opened today
- **THEN** nothing is offered

### Requirement: Offer to save a smart address

When the third page of the same shape is opened in a day, sesh SHALL offer "Save as a smart address?" in the sesh where
it opened, naming the shape. Choosing to save SHALL open the bookmark form filled in, with each part that differed
between the pages turned into a named blank, saved only when the owner saves the form. When the three pages were the
very same address, the offer SHALL be a plain bookmark.

#### Scenario: The offer

- **GIVEN** two ticket pages were opened today
- **WHEN** a third ticket page is opened in a sesh
- **THEN** that sesh shows "You opened 3 pages like example.deskly.com/a/tickets/... today. Save as a smart address?"

#### Scenario: Saving

- **GIVEN** the offer is shown for ticket pages
- **WHEN** the owner chooses "Save as smart address..."
- **THEN** the bookmark form opens with the ticket address and a blank where the ticket number was
- **AND** nothing is saved until the owner saves the form

#### Scenario: The same page three times

- **WHEN** the same release dashboard address is opened three times in a day
- **THEN** sesh offers to save it as a bookmark, with no blanks

### Requirement: The owner controls the offers

"Not now" SHALL hide an offer and not show it again for that shape that day. "Don't suggest this again" SHALL stop
offers for that shape for good, kept across restarts. An offer SHALL go when its sesh closes. A setting, "Suggest
bookmarks", SHALL turn every offer off, take effect at once, and be kept; it SHALL be on by default and explained where it
is chosen.

#### Scenario: Not now

- **GIVEN** the owner chose "Not now" on the offer for ticket pages
- **WHEN** a fourth ticket page is opened that day
- **THEN** no offer is shown

#### Scenario: Never again

- **GIVEN** the owner chose "Don't suggest this again" for ticket pages
- **WHEN** ticket pages are opened three times on another day, after a restart
- **THEN** no offer is shown

#### Scenario: Turned off

- **GIVEN** "Suggest bookmarks" is off
- **WHEN** any page is opened three times in a day
- **THEN** no offer is shown

### Requirement: The agent never saves a suggested bookmark

Offers SHALL be shown to the owner only. The agent SHALL NOT be told about them and SHALL NOT be able to accept one;
pages the agent opens count towards an offer like any other page.

#### Scenario: Pages the agent opened

- **WHEN** the agent opens three ticket pages in its sesh in a day
- **THEN** the offer is shown to the owner in that sesh
- **AND** no bookmark exists until the owner saves the form
