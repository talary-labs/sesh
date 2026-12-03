## ADDED Requirements

### Requirement: The extension connects on Linux

On Linux, sesh SHALL make itself reachable by its extension in Edge, Chrome and Chromium for the current user, without
administrator rights and without any extra program to install. Settings SHALL show whether it is connected, as on
Windows. On systems other than Windows and Linux, Settings SHALL say the extension is not supported there yet.

#### Scenario: Connected on Linux

- **GIVEN** sesh runs on Linux and the user loaded the extension in Chrome
- **WHEN** the user opens Settings
- **THEN** the Browser extension section says it is connected in Google Chrome

#### Scenario: Another system

- **GIVEN** sesh runs on a system other than Windows or Linux
- **WHEN** the user opens Settings
- **THEN** the Browser extension section says the extension works on Windows and Linux only for now
