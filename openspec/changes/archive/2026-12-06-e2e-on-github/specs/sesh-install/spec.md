## MODIFIED Requirements

### Requirement: sesh installs from a release

Each release SHALL offer a Windows installer, a Linux package and the browser extension. A person who can read the
repository SHALL be able to install sesh from them without its source or any build tools. sesh started from either
SHALL keep its seshes running when it closes, as a sesh built from source does.

#### Scenario: Install on Windows from a release

- **GIVEN** a Windows machine without sesh's source
- **WHEN** the user runs the Windows installer from the newest release
- **THEN** sesh is in the Start menu, starts from there and shows its notifications

#### Scenario: Run on Linux from a release

- **GIVEN** a Linux machine without sesh's source
- **WHEN** the user runs the Linux package from the newest release
- **THEN** sesh starts

#### Scenario: Seshes keep running after the Linux package closes

- **GIVEN** sesh started from the Linux package, with a sesh open
- **WHEN** the user closes sesh and keeps the seshes running
- **THEN** the sesh keeps running, and sesh opens again from the tray

#### Scenario: Load the browser extension from a release

- **GIVEN** sesh installed from a release
- **WHEN** the user loads the extension in Edge or Chrome as Settings describes
- **THEN** Settings says the extension is connected
