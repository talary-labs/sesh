## ADDED Requirements

### Requirement: A part after "#" that chooses the page is kept

A part after "#" that only names a place on a page SHALL NOT make a second page. A part after "#" that chooses the
page, as on a site that shows a different page for each such part, SHALL be kept: those pages SHALL be listed apart,
and each SHALL open at its own address.

#### Scenario: A site that chooses its pages after "#"

- **GIVEN** the history holds two addresses of one site that differ only after "#", where each part is a path of its
  own
- **WHEN** the owner opens the panel
- **THEN** both pages are listed, and each opens at its own address

#### Scenario: A place on a page

- **GIVEN** the history holds one page twice, once with a part after "#" that names a heading
- **WHEN** the owner opens the panel
- **THEN** the page is listed once

### Requirement: The rule for secrets is stricter for visited pages

For visited pages the rule that hides an address with a secret SHALL be stricter than the rule for bookmarks, as the
owner did not choose these addresses. A visited address SHALL be left out when a part of it is named as a key, a code,
a session or a signature, when it is a link signed for a set time, or when a long part of it looks generated and not
like words, wherever in the address that part is. A harmless page MAY be left out by this rule.

#### Scenario: A generated part in the address

- **GIVEN** the history holds an address whose path has a long part of mixed letters and digits, with no part named as
  a token
- **WHEN** the owner opens the panel or searches for it
- **THEN** that address is not listed

#### Scenario: A signed link

- **GIVEN** the history holds a link to a file that was signed for a set time
- **WHEN** the owner opens the panel
- **THEN** that link is not listed

### Requirement: Reading a long history does not hold sesh up

Reading the browser's history, and working out which of its pages to list, SHALL NOT keep the owner from using sesh
meanwhile, however long the history is.

#### Scenario: A long history

- **GIVEN** the browser's history holds many thousands of pages
- **WHEN** the owner opens the panel
- **THEN** sesh still takes typing and clicks while the visited pages are read
