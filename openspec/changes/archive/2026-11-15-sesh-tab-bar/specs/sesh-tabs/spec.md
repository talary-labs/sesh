## MODIFIED Requirements

### Requirement: A header names the shown sesh

The top of sesh's window SHALL show a head bar for the shown sesh only: its title and folder, its colour, whether its
conversation is running or has ended, and two small buttons with tooltips, to mute the sesh's notifications and to
close the sesh. New sesh, Notifications, Settings and Help SHALL be at its right end, and are all it offers when no
sesh is open. Buttons that open, float or dock a tab SHALL NOT be on the head bar.

#### Scenario: Switching changes the header

- **GIVEN** seshes A and B are open, A is shown
- **WHEN** the user switches to B
- **THEN** the header shows B's title, folder and colour, and nothing of A

#### Scenario: Close from the header

- **GIVEN** a sesh whose conversation has ended is shown
- **WHEN** the user closes it from the header
- **THEN** the sesh is closed, exactly as closing it from its Active entry

#### Scenario: Only the sesh's own buttons

- **GIVEN** a sesh is shown
- **WHEN** the user looks at the head bar
- **THEN** it shows the mute and close buttons for the sesh, then New sesh, Notifications, Settings and Help
- **AND** it shows no button to open a terminal, a Markdown file, a web page or a bookmark, and none to float or dock

#### Scenario: No sesh open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the header
- **THEN** it offers New sesh, Notifications, Settings and Help, and no sesh name or sesh buttons

## ADDED Requirements

### Requirement: A tab bar shows everything a sesh has open

Under the head bar, the shown sesh SHALL always show a tab bar, even when it has only its conversation. The tab bar SHALL
list the conversation first, then the sesh's terminals, Markdown files and web pages in the order they opened, so a new
tab of any kind is added at the end, and SHALL keep that order after a restart. Each tab SHALL show an icon for its kind
and its name, and have a tooltip.

#### Scenario: Only the conversation

- **GIVEN** a sesh with no terminals, Markdown files or web pages
- **WHEN** it is shown
- **THEN** the tab bar shows one tab, "Claude", and the "+" menu button

#### Scenario: New tabs go at the end

- **GIVEN** a sesh with a web page "notion.so" open
- **WHEN** the user opens a terminal
- **THEN** the tabs read "Claude", "notion.so", "Terminal 1"

#### Scenario: The order survives a restart

- **GIVEN** a sesh with the tabs "Claude", "notion.so", "Terminal 1"
- **WHEN** sesh restarts and brings the sesh back
- **THEN** the tabs read "Claude", "notion.so", "Terminal 1" again

#### Scenario: Each sesh has its own tabs

- **GIVEN** sesh A has a terminal and sesh B has only its conversation
- **WHEN** the user switches from A to B
- **THEN** the tab bar shows only "Claude"

### Requirement: Every tab can be reached by keyboard

In the tab bar, the arrow keys, Home and End SHALL move the focus over every tab, web pages included, and Enter or Space
SHALL act on the focused tab as a click does.

#### Scenario: Web tabs by keyboard

- **GIVEN** the conversation's tab has the focus and the sesh has a web page "notion.so"
- **WHEN** the user presses the right arrow until "notion.so" has the focus, then Enter
- **THEN** the notion.so window comes forward

### Requirement: Every tab floats and closes on its own

Every tab that shows inside sesh (the conversation, a terminal, a Markdown file) SHALL have its own float button with a
tooltip. While the tab floats, the button SHALL show that it is on and dock the tab back when clicked, and the tab SHALL
be marked as floating. Every tab but the conversation SHALL have its own close button with a tooltip. The conversation
SHALL NOT be closable from its tab; closing the sesh ends it.

#### Scenario: Float a tab that is not shown

- **GIVEN** a sesh showing its conversation, with Terminal 1 behind it
- **WHEN** the user clicks Terminal 1's float button
- **THEN** Terminal 1 opens in its own window
- **AND** Terminal 1's tab is marked as floating and its float button shows that it is on

#### Scenario: Dock from the tab

- **GIVEN** a Markdown tab floats in its own window
- **WHEN** the user clicks the float button on its tab
- **THEN** the floating window closes and the Markdown file is back in the main window

#### Scenario: The conversation has no close button

- **WHEN** the user looks at the conversation's tab
- **THEN** it has a float button and no close button

### Requirement: Open a new tab from the tab bar's menu

At the end of the tab bar, a "+" button with a tooltip SHALL open a menu listing: a new terminal with each installed
shell, the default one marked; a Markdown file; "Web page or bookmark"; and the pinned bookmarks that apply to the
sesh's folder. Each item SHALL have a tooltip, naming its keyboard shortcut where it has one. The menu SHALL work with
the keyboard and close on Escape.

#### Scenario: The menu's items

- **GIVEN** PowerShell 7 is the default shell and "Release dashboard" is a pinned bookmark for every folder
- **WHEN** the user opens the "+" menu
- **THEN** it lists a terminal for each installed shell with PowerShell 7 marked as the default, a Markdown file, Web
  page or bookmark, and "Release dashboard"

#### Scenario: One click to a pinned bookmark

- **GIVEN** "Release dashboard" is pinned
- **WHEN** the user picks it in the "+" menu
- **THEN** the page opens in the shown sesh as a web tab
