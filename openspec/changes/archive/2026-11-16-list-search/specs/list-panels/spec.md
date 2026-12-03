## MODIFIED Requirements

### Requirement: The search with panels

The search box SHALL be at the top of the session list, above every panel, and SHALL stay in view however the panels
are stacked or joined as tabs. It SHALL narrow every panel. The search shortcut SHALL show the list if it is hidden and
put the keyboard in the search box. A panel SHALL no longer need to say that a search in another panel narrows it.

#### Scenario: Pinned narrowed while Folders is another tab

- **GIVEN** Pinned and Folders are tabs, Pinned is chosen, and the user types "refund" in the search box
- **WHEN** the user looks at the Pinned tab
- **THEN** the pins list only matching entries, and the search box with "refund" is in view above the panels

#### Scenario: The search shortcut

- **GIVEN** Pinned and Folders are tabs and Pinned is chosen
- **WHEN** the user presses the search shortcut
- **THEN** the keyboard is in the search box at the top of the list, and Pinned stays chosen

## ADDED Requirements

### Requirement: Each panel counts its matches

While a search is typed, each panel's title, or its tab, SHALL show how many of its entries match, with hover text
saying so. A panel with no matches SHALL say so in its place, naming the search: no open sesh, no pinned conversation,
or nothing in the folder groups matches it. Without a search, the panels show their usual titles and counts.

#### Scenario: Counts while searching

- **GIVEN** one open sesh, one pinned conversation and three entries in the folder groups match "refund"
- **WHEN** the user types "refund"
- **THEN** the titles show 1 for Active, 1 for Pinned and 3 for Folders

#### Scenario: A panel with no matches

- **GIVEN** no open sesh matches "invoice" but a closed one in the folder groups does
- **WHEN** the user types "invoice"
- **THEN** the Active panel says no open sesh matches "invoice"
- **AND** the Folders panel lists the closed sesh

#### Scenario: Counts on tabs

- **GIVEN** Pinned and Folders are tabs
- **WHEN** the user types "refund"
- **THEN** each tab shows its own number of matches
