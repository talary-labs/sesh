## ADDED Requirements

### Requirement: Choose the browser for web pages

Settings SHALL have a "Browser for web pages" choice, listing only the supported browsers installed on the computer:
Microsoft Edge, Google Chrome, Brave, Vivaldi and Opera. The default SHALL be Edge. A line beside it SHALL say what it
does. The choice SHALL apply to the next page opened, and SHALL be kept for next time.

#### Scenario: Only installed browsers are listed

- **GIVEN** Edge and Chrome are installed, and Brave, Vivaldi and Opera are not
- **WHEN** the user opens Settings
- **THEN** "Browser for web pages" lists Microsoft Edge and Google Chrome, and nothing else

#### Scenario: The default

- **GIVEN** the user has never changed "Browser for web pages"
- **WHEN** the user opens a web page for a sesh
- **THEN** the page opens in Edge

#### Scenario: Choosing Chrome

- **GIVEN** the user chose Google Chrome in "Browser for web pages"
- **WHEN** the user opens a web page for a sesh
- **THEN** the page opens in a new Chrome window that belongs to the sesh

#### Scenario: The chosen browser was uninstalled

- **GIVEN** the user chose Brave, and Brave has since been uninstalled
- **WHEN** the user opens Settings
- **THEN** "Browser for web pages" says Brave is no longer installed and pages open in Edge
- **AND** a web page opened for a sesh opens in Edge

### Requirement: Every supported browser works like Edge

A web window in any supported browser SHALL behave exactly as an Edge window does: it is listed in its sesh, tagged with
its sesh, brought forward and stepped back with its sesh, floats on the screens where it was, leaves the sesh when it is
closed in its browser, and outlives its sesh.

#### Scenario: A Chrome window steps back

- **GIVEN** sesh A owns a Chrome window and sesh B is shown
- **WHEN** the user switches from sesh A to sesh B
- **THEN** sesh A's Chrome window is minimised
- **AND** it comes forward in its old place when the user switches back to sesh A

#### Scenario: A Vivaldi window closed in Vivaldi

- **GIVEN** a sesh owns a Vivaldi window
- **WHEN** the user closes that window in Vivaldi
- **THEN** it leaves the sesh's list

### Requirement: A sesh holds windows of several browsers

A sesh SHALL be able to own windows of different browsers at the same time, and SHALL treat them all as its own. Its
list SHALL say which browser each window is in.

#### Scenario: Edge and Chrome in one sesh

- **GIVEN** a sesh owns an Edge window, and the agent opened a page in Chrome for it
- **WHEN** the user looks at the sesh's list of web windows
- **THEN** it lists both windows, each saying its browser
- **AND** switching away from the sesh steps both windows back

#### Scenario: Changing the setting keeps open windows

- **GIVEN** a sesh owns an Edge window
- **WHEN** the user changes "Browser for web pages" to Opera
- **THEN** the Edge window stays in the sesh
- **AND** the next page opened for the sesh opens in Opera

### Requirement: Browser profiles are left to the browser

sesh SHALL NOT choose a browser profile. Each browser SHALL open a sesh's page in the profile it would use for a new
window opened by hand, with that profile's logins, and the list SHALL show the page's title without the profile name.

#### Scenario: The last used profile

- **GIVEN** the user's Chrome has a "Work" profile and a "Personal" profile, and "Work" was used last
- **WHEN** a page is opened in Chrome for a sesh
- **THEN** it opens in the "Work" profile, signed in as that profile is
- **AND** the sesh's list shows the page's title without "Work"

## RENAMED Requirements

- FROM: `### Requirement: Edge must be available`
- TO: `### Requirement: The browser must be available`

- FROM: `### Requirement: Other Edge windows are never touched`
- TO: `### Requirement: Other browser windows are never touched`

## MODIFIED Requirements

### Requirement: Open a web page for a sesh

From a sesh, the user SHALL be able to type or paste a web address and have it open in their normal browser (the one
chosen in "Browser for web pages"), in a new window of that browser that belongs to that sesh. The window SHALL use the
user's own browser profile, with their logins, company sign-in and password managers, exactly as if they had opened the
browser themselves.

#### Scenario: Open a page

- **GIVEN** a sesh is shown
- **WHEN** the user pastes the address of a Deskly ticket and confirms
- **THEN** a new window of the chosen browser opens on that ticket
- **AND** the window appears in the sesh's list of web windows

#### Scenario: Already signed in

- **GIVEN** the user is signed in to Azure DevOps with their company account in their normal Edge
- **WHEN** they open an Azure DevOps page for a sesh
- **THEN** the page opens signed in, without asking them to sign in again

#### Scenario: Password manager available

- **GIVEN** the user's password manager is installed in their normal Edge
- **WHEN** they open a sign-in page for a sesh
- **THEN** the password manager offers to fill it, as it does in any Edge window

#### Scenario: Address typed without its beginning

- **WHEN** the user types "notion.so" and confirms
- **THEN** the page opens as a secure web address for notion.so

#### Scenario: Not a web address

- **WHEN** the user types text that is not a web address and confirms
- **THEN** sesh says it is not a web address
- **AND** no window is opened

#### Scenario: Edge is already open

- **GIVEN** Edge is already open with the user's own windows
- **WHEN** the user opens a page for a sesh
- **THEN** the page opens in a new window of its own
- **AND** the user's other Edge windows are left as they were

#### Scenario: The same page in two seshes

- **GIVEN** two seshes, A and B
- **WHEN** the user opens the same address for A and then for B
- **THEN** each sesh owns its own window for that page

### Requirement: The browser must be available

When the chosen browser is not installed, a page SHALL open in Edge, or in another supported browser when Edge is not
installed either, and the web windows panel SHALL name the browser pages will open in. When no supported browser is
installed, or the browser cannot be started, sesh SHALL say so in plain words, naming the browser, and SHALL NOT add
anything to the sesh's list. Everything else in sesh SHALL keep working.

#### Scenario: Edge not installed

- **GIVEN** no supported browser is installed (none of Edge, Chrome, Brave, Vivaldi and Opera), and the user never
  changed the setting
- **WHEN** the user opens a web page for a sesh
- **THEN** sesh says Microsoft Edge was not found and how to install it
- **AND** the sesh's list of web windows is unchanged

#### Scenario: Edge not installed, Chrome is

- **GIVEN** Edge is not installed and Chrome is, and the user never changed the setting
- **WHEN** the user looks at a sesh's web windows panel and opens a page
- **THEN** the panel says pages open in Chrome
- **AND** the page opens in a new Chrome window that belongs to the sesh

#### Scenario: The chosen browser does not start

- **GIVEN** the user chose Chrome, and Chrome fails to open a window
- **WHEN** the user opens a web page for a sesh
- **THEN** sesh says Chrome did not open a window
- **AND** the sesh's list of web windows is unchanged

### Requirement: Other browser windows are never touched

sesh SHALL only bring forward, minimise or move browser windows it opened for a sesh and that are still in a sesh's
list. Every other window of every browser SHALL be left exactly as the user has it.

#### Scenario: Everyday browsing

- **GIVEN** the user has their own Edge window open for everyday browsing
- **WHEN** the user switches between seshes
- **THEN** that window is never minimised, moved or brought forward by sesh

#### Scenario: A tab dragged out

- **GIVEN** a sesh owns an Edge window with two tabs
- **WHEN** the user drags one tab out of it into a new Edge window
- **THEN** the new window does not belong to any sesh
- **AND** the sesh still owns the original window

#### Scenario: The user's own windows in another browser

- **GIVEN** a sesh owns Chrome windows, and the user has their own Brave and Chrome windows open
- **WHEN** the user switches between seshes
- **THEN** the user's own Brave and Chrome windows are never minimised, moved or brought forward by sesh
