## ADDED Requirements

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
