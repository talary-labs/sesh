# agent-opens-pages Specification

## Purpose
Letting the agent in a sesh, and the tools started from that sesh, open web pages as the sesh's own web windows, so the
owner sees them without copying links, and the pages come and go with the sesh.

## Requirements

### Requirement: The agent opens a page in its own sesh

The agent in a sesh SHALL be able to open a web page, and the page SHALL open as a new web window of that sesh, exactly
as if the owner had opened it from the sesh. The agent SHALL be told that the page opened.

#### Scenario: The agent opens a page

- **GIVEN** "Pages the agent opens" is "Always open in sesh"
- **WHEN** the agent in a sesh opens the address of an ExoRelease page
- **THEN** a new Edge window opens on that page
- **AND** the window appears in the sesh's list of web windows, with its tag
- **AND** the agent is told the page opened in the sesh

#### Scenario: Two seshes

- **GIVEN** seshes A and B are open, and A is shown
- **WHEN** the agent in sesh B opens a page
- **THEN** the window belongs to sesh B, not to sesh A

#### Scenario: A sesh that is not shown

- **GIVEN** seshes A and B are open, A is shown, and other seshes' windows step back
- **WHEN** the agent in sesh B opens a page
- **THEN** the window is in sesh B's list and is put out of the way, as sesh B's other windows are
- **AND** it comes forward when the owner switches to sesh B

### Requirement: The agent knows how to open a page

Every conversation in a sesh SHALL be told how to open a page in its sesh, so the agent opens pages the owner should see
instead of only writing their links. A conversation that is cleared, replaced or resumed SHALL be told again.

#### Scenario: A new conversation

- **WHEN** the owner starts a sesh
- **THEN** its conversation is told how to open a page in the sesh

#### Scenario: After clearing

- **GIVEN** a sesh's conversation was told how to open a page
- **WHEN** the owner clears the conversation
- **THEN** the new conversation is told too

### Requirement: Tools started from a sesh open pages in it

A tool started from a sesh, by its agent or by the owner in one of the sesh's terminals, that opens a web page in the
browser the standard way of naming a browser for tools SHALL open the page in the sesh, under the same setting as the
agent. Tools that open a browser their own way are not caught, and open their pages as they always have.

#### Scenario: A tool the agent runs

- **GIVEN** "Pages the agent opens" is "Always open in sesh"
- **WHEN** a tool the agent runs opens a page in the browser the standard way
- **THEN** the page opens as a web window of the agent's sesh

#### Scenario: A tool in one of the sesh's terminals

- **GIVEN** the owner opened a terminal in a sesh
- **WHEN** a tool they run there opens a page in the browser the standard way
- **THEN** the page opens as a web window of that sesh

### Requirement: A page already open is brought forward

When the agent or a tool opens a page whose address is the one a window of the same sesh was opened on, and that window
is still open, sesh SHALL bring that window forward instead of opening a second one, and the agent SHALL be told it was
already open. While Do not disturb is on for the sesh, sesh SHALL NOT bring the window forward nor select its tab; the
agent SHALL still be told it was already open.

#### Scenario: The same page twice

- **GIVEN** the agent opened an ExoCode review page in its sesh
- **WHEN** the agent opens the same address again
- **THEN** no second window opens
- **AND** the sesh's window on that page comes forward
- **AND** the agent is told the page was already open

#### Scenario: The same page twice during Do not disturb

- **GIVEN** the agent opened a page in its sesh, and Do not disturb is on for that sesh
- **WHEN** the agent opens the same address again
- **THEN** no second window opens and no window comes forward
- **AND** the agent is told the page was already open

### Requirement: Setting for pages the agent opens

sesh SHALL have a setting "Pages the agent opens" with three choices, each explained where it is chosen:

- "Always open in sesh": pages open as the sesh's web windows. This is the default.
- "Ask first": the sesh asks the owner before opening each page.
- "Never open in sesh": pages open the normal way, outside sesh, and are not in any sesh's list.

The choice SHALL apply to every sesh at once, take effect for the next page opened, and be kept for next time.

#### Scenario: The default

- **GIVEN** the owner never changed the setting
- **WHEN** the agent opens a page
- **THEN** the page opens in the sesh

#### Scenario: Never open in sesh

- **GIVEN** "Pages the agent opens" is "Never open in sesh"
- **WHEN** the agent opens a page
- **THEN** the page opens the normal way, outside sesh
- **AND** the sesh's list of web windows is unchanged
- **AND** the agent is told the page opened outside sesh

#### Scenario: The choice is kept

- **GIVEN** the owner chose "Ask first"
- **WHEN** sesh is closed and opened again
- **THEN** "Pages the agent opens" is still "Ask first"

### Requirement: Ask before opening

With "Ask first", a page the agent or a tool opens SHALL NOT open until the owner says so. The sesh SHALL show the
request, naming the page's address, with a choice to open it in the sesh or dismiss it. The agent SHALL be told the
owner was asked, and SHALL NOT be kept waiting. Requests SHALL stay until answered or until the sesh is closed.

#### Scenario: The owner opens it

- **GIVEN** "Pages the agent opens" is "Ask first"
- **WHEN** the agent opens a page
- **THEN** no window opens yet, and the sesh shows the request with the page's address
- **AND** the agent is told the owner was asked
- **WHEN** the owner chooses to open it
- **THEN** the page opens as a web window of the sesh, and the request goes away

#### Scenario: The owner dismisses it

- **GIVEN** the sesh shows a request to open a page
- **WHEN** the owner dismisses it
- **THEN** the request goes away and no window opens

#### Scenario: A request for a sesh that is not shown

- **GIVEN** "Pages the agent opens" is "Ask first", and sesh A is shown
- **WHEN** the agent in sesh B opens a page
- **THEN** the request is shown in sesh B when the owner switches to it

#### Scenario: Closing the sesh

- **GIVEN** a sesh shows a request to open a page
- **WHEN** the owner closes the sesh
- **THEN** the request is dropped and no window opens

### Requirement: The agent is told when a page cannot open

When a page cannot open in the sesh, sesh SHALL open nothing in the sesh and SHALL tell the agent why in plain words.

#### Scenario: Not a web address

- **WHEN** the agent asks to open text that is not a web address
- **THEN** no window opens
- **AND** the agent is told it is not a web address

#### Scenario: Edge is not available

- **GIVEN** Edge is not installed
- **WHEN** the agent opens a page
- **THEN** the sesh's list of web windows is unchanged
- **AND** the agent is told Edge was not found

### Requirement: Pages still open when the sesh cannot take them

When the agent or a tool opens a page and its sesh is no longer open, or sesh is not running, the page SHALL open the
normal way, outside sesh, rather than not at all.

#### Scenario: A tool that outlived its sesh

- **GIVEN** a tool started from a sesh keeps running after the sesh was closed
- **WHEN** the tool opens a page
- **THEN** the page opens the normal way, outside sesh

### Requirement: The agent names a browser for one page

The agent SHALL be able to ask for one page to open in a named supported browser instead of the one chosen in "Browser
for web pages". The page SHALL then open in that browser, as a window of the sesh, under the "Pages the agent opens"
setting as any other page. Other pages SHALL still open in the browser from Settings.

#### Scenario: A page in Chrome

- **GIVEN** "Browser for web pages" is Edge, Chrome is installed, and "Pages the agent opens" is "Always open in sesh"
- **WHEN** the agent asks to open a page in Chrome
- **THEN** the page opens in a new Chrome window that belongs to the sesh
- **AND** the agent is told it opened in Chrome

#### Scenario: Ask first names the browser

- **GIVEN** "Pages the agent opens" is "Ask first"
- **WHEN** the agent asks to open a page in Brave
- **THEN** the sesh shows the request, naming the page and Brave
- **AND** the page opens in Brave when the user agrees

### Requirement: A named browser that is not installed

When the agent names a browser that is not installed, or one sesh does not support, the page SHALL open in the browser
from Settings, and the agent SHALL be told which browser it asked for, that it is not available, and where the page
opened instead.

#### Scenario: Vivaldi is not installed

- **GIVEN** "Browser for web pages" is Edge and Vivaldi is not installed
- **WHEN** the agent asks to open a page in Vivaldi
- **THEN** the page opens in Edge as a window of the sesh
- **AND** the agent is told Vivaldi is not installed and the page opened in Edge

#### Scenario: A browser sesh does not support

- **WHEN** the agent asks to open a page in Firefox
- **THEN** the page opens in the browser from Settings
- **AND** the agent is told Firefox is not one sesh can open pages in, and which browsers it can name

### Requirement: A page already open in the named browser

When the agent names a browser, a page SHALL count as already open only when the sesh has it open in that browser. When
the agent names no browser, a page the sesh has open in any browser SHALL count as already open.

#### Scenario: Open in Edge, asked for in Chrome

- **GIVEN** a sesh has a page open in Edge
- **WHEN** the agent asks to open the same page in Chrome
- **THEN** a new Chrome window opens on the page for the sesh

#### Scenario: Open in Chrome, asked for with no browser

- **GIVEN** a sesh has a page open in Chrome, and "Browser for web pages" is Edge
- **WHEN** the agent asks to open the same page without naming a browser
- **THEN** the Chrome window is brought forward and no new window opens

### Requirement: The agent knows which browsers it can name

Every conversation in a sesh SHALL be told, at its start and after it is cleared or replaced, that it can name a browser
for a page, and which browsers are installed on the computer.

#### Scenario: Told at the start

- **GIVEN** Edge and Chrome are installed
- **WHEN** a sesh's conversation starts
- **THEN** the agent is told it can open a page in a named browser, and that Edge and Chrome are the browsers it can name

### Requirement: A page the user just clicked is not opened twice

When the agent or a tool opens a page that the user opened from a link in the same sesh's terminal less than two seconds
before, sesh SHALL NOT open it again, under every setting, and SHALL tell the agent the user opened it.

#### Scenario: The agent's program opens the link the user clicked

- **GIVEN** the user Ctrl+clicked a link in a sesh's terminal
- **WHEN** the agent's program opens the same page the standard way a moment later
- **THEN** the page is open once
- **AND** the program is told the user opened it

#### Scenario: Later, or in another sesh

- **GIVEN** the user Ctrl+clicked a link in a sesh's terminal
- **WHEN** the agent opens the same page two seconds later or more, or an agent in another sesh opens it
- **THEN** it is handled as any page the agent opens
