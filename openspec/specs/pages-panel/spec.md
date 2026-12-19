# pages-panel Specification

## Purpose

One panel for the pages the owner uses, by site: their bookmarks, the favourites of the browser sesh opens pages in
and the pages of that browser's history, with one search, pins, and the rules that keep the history private.

## Requirements

### Requirement: The Bookmarks button opens the Pages panel

sesh SHALL show a Bookmarks button in the top bar beside New sesh, with a tooltip that names its keyboard shortcut. The
button and the shortcut SHALL open the Pages panel with the cursor in its search box. Escape or a click outside the
panel SHALL close it and change nothing.

#### Scenario: Open and close

- **WHEN** the owner presses the Bookmarks button
- **THEN** the panel opens and typing goes into its search box
- **WHEN** the owner presses Escape, or clicks outside the panel
- **THEN** the panel closes and no page opens

#### Scenario: The list search is not changed

- **WHEN** the owner types in the search box of the list of seshes
- **THEN** it filters seshes as before, and the Pages panel does not open

### Requirement: The panel shows the pages the owner uses, by site

With nothing typed, the panel SHALL list sites, one line per site, the most used site first. Under each site it SHALL
list that site's pages, the most used first, and it SHALL say how many more pages the site has and show them when asked.
Use SHALL count how often a page was visited and how lately, so that a page used this week comes before a page used
much months ago.

#### Scenario: Sites in order of use

- **GIVEN** the owner visits a documentation site every day and a shop site once a month
- **WHEN** the owner opens the panel
- **THEN** the documentation site is listed before the shop site, each with its pages under it

#### Scenario: A site with many pages

- **GIVEN** a site with more pages than the panel shows under a site
- **WHEN** the owner asks for the rest of that site
- **THEN** all pages of that site are listed, the most used first

### Requirement: Pages come from bookmarks, favourites and the browser's history

The panel SHALL list the owner's bookmarks that apply to the shown sesh, the favourites of the browser sesh opens pages
in, and the pages of that browser's history. A page known from more than one of these SHALL be listed once, under the
name the owner gave it. sesh SHALL NOT read the history of any other browser.

#### Scenario: One page from three places

- **GIVEN** a page that is a bookmark, a favourite and in the history
- **WHEN** the owner opens the panel
- **THEN** the page is listed once, with the bookmark's name

#### Scenario: Another browser

- **GIVEN** the owner changes the browser sesh opens pages in
- **WHEN** the owner opens the panel
- **THEN** the favourites and the history listed are those of the newly chosen browser only

### Requirement: Noise from the history is left out

sesh SHALL leave out of the panel the history entries the owner does not mean to open again: entries that are not web
pages, entries the browser itself hides, sign-in and redirect pages, pages of search results, addresses of unusual
length, and pages visited once a long time ago. Addresses that differ only in parts that do not change the page SHALL
count as one page.

#### Scenario: A sign-in page and a search

- **GIVEN** the history holds a sign-in page visited fifty times and a page of search results
- **WHEN** the owner opens the panel or searches
- **THEN** neither is listed

#### Scenario: The same page under two addresses

- **GIVEN** the history holds one page twice, once with a tracking part in its address
- **WHEN** the owner opens the panel
- **THEN** the page is listed once, and both visits count for it

### Requirement: One search over all pages

When the owner types words, the panel SHALL list the pages whose name or address contains every word, from bookmarks,
favourites and history alike, the best match first. A match at the start of a site's name or of a word of the page's
name SHALL come before other matches, and among equal matches the most used page SHALL come first. Enter SHALL open the
first page, and the arrow keys SHALL choose another.

#### Scenario: Search by name and address

- **WHEN** the owner types a word that is in one page's name and in another page's address
- **THEN** both pages are listed

#### Scenario: Open the best match from the keyboard

- **WHEN** the owner types words and presses Enter
- **THEN** the first page listed opens and the panel closes

### Requirement: A pin keeps a site or a page at the top

Each site line and each page line SHALL have a pin control. A pinned page SHALL be listed at the top of the panel, and
a pinned site SHALL be listed before the sites that are not pinned, however little either is used. Pins SHALL be kept
when sesh restarts. Unpinning SHALL put the site or page back in its place by use.

#### Scenario: Pin a site

- **GIVEN** a site that is listed last
- **WHEN** the owner pins it and opens the panel again later
- **THEN** it is listed first, marked as pinned

#### Scenario: Unpin a page

- **WHEN** the owner unpins a pinned page
- **THEN** it leaves the top of the panel and stays under its site

### Requirement: A visited page can be saved as a bookmark

A page that is not one of the owner's bookmarks SHALL have a control on its line that opens the bookmark form filled
with the page's name and address, so the owner can give it a name, blanks, tags and folders. Bookmarks SHALL stay named
addresses that can have blanks.

#### Scenario: Save a history page

- **WHEN** the owner presses the save control on a visited page
- **THEN** the form to add a bookmark opens with that page's name and address filled in

### Requirement: Where a page opens

A page chosen in the panel SHALL open in the shown sesh, as a page of that sesh. With no sesh shown it SHALL open in
the browser, outside sesh. A bookmark with blanks SHALL ask for its blanks before it opens, and with no sesh shown the
panel SHALL say that a sesh is needed for it.

#### Scenario: With a sesh shown

- **WHEN** the owner chooses a page while a sesh is shown
- **THEN** the page opens as a page of that sesh and the panel closes

#### Scenario: With no sesh shown

- **WHEN** the owner chooses a page while no sesh is open
- **THEN** the page opens in the browser, outside sesh

### Requirement: The history is private and never changed

sesh SHALL read the browser's history on this computer only, SHALL never change it, and SHALL never send it anywhere.
sesh SHALL keep no copy of it once it has been read. An address that looks as if it holds a secret SHALL NOT be shown.
The panel SHALL say in plain words where the visited pages come from. Reading the history SHALL work while the browser
runs.

#### Scenario: An address with a secret

- **GIVEN** the history holds an address that carries what looks like an access token
- **WHEN** the owner opens the panel or searches for it
- **THEN** that address is not listed

#### Scenario: The browser is running

- **GIVEN** the browser is running
- **WHEN** the owner opens the panel
- **THEN** the visited pages are listed, and the browser's history is as it was

### Requirement: A setting turns the history part off

Settings SHALL have an option to show pages from the browser's history, on at first, with words that say what is read
and that it stays on this computer. When it is off, sesh SHALL NOT read the history, and the panel SHALL list bookmarks
and favourites only and say that the history is off.

#### Scenario: History turned off

- **GIVEN** the owner turned the option off
- **WHEN** the owner opens the panel
- **THEN** only bookmarks and favourites are listed, and the panel says the history is off in Settings

### Requirement: The panel still works when the history cannot be read

When the browser has no history yet, or the history cannot be read, the panel SHALL still list bookmarks and
favourites, and SHALL say in one line that the visited pages are missing and why.

#### Scenario: No history

- **GIVEN** the browser has no history
- **WHEN** the owner opens the panel
- **THEN** bookmarks and favourites are listed, with one line that says the browser has no history yet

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
