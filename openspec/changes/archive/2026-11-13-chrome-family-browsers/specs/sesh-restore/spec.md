## ADDED Requirements

### Requirement: Web windows come back in their own browser

After a restart, a sesh's web windows SHALL be taken back or opened again in the browser each one was in, whatever
"Browser for web pages" says now. When that browser is no longer installed, the window SHALL be opened again in the
browser from Settings.

#### Scenario: A Chrome window still open

- **GIVEN** a sesh had an Edge window and a Chrome window, and sesh was closed while both browsers stayed open
- **WHEN** sesh starts again
- **THEN** both windows are in the sesh again, without opening new ones

#### Scenario: A Brave window opened again

- **GIVEN** a sesh had a Brave window, "Browser for web pages" is now Edge, and the user closed Brave while sesh was not
  running
- **WHEN** sesh starts again
- **THEN** a Brave window opens for the sesh at its old place, on the page it was first opened on

#### Scenario: The browser was uninstalled

- **GIVEN** a sesh had an Opera window, and Opera was uninstalled while sesh was not running
- **WHEN** sesh starts again
- **THEN** the window opens again in the browser from Settings, at its old place
