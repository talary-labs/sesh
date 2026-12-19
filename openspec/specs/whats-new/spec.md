# whats-new Specification

## Purpose

Showing sesh's release notes inside sesh: what each release added, feature by feature, in pictures, and saying when
sesh was updated since the user last looked.

## Requirements

### Requirement: A What's new dialog lists the features by release

sesh SHALL have a "What's new" dialog that lists the features of the release notes grouped by release, the newest
release first, and shows the release note of the chosen feature beside the list, with its pictures and its text. An
entry of a feature that changed or removed something SHALL be marked as the notes mark it. An entry not looked at yet
SHALL be marked as new. The dialog SHALL close on Esc.

#### Scenario: The list and the chosen page

- **GIVEN** release notes for a newer release with one feature and an older release with two
- **WHEN** the user opens What's new
- **THEN** the list shows the newer release first, then the older one, each with its features
- **AND** the page of the chosen feature shows beside the list, with its pictures

#### Scenario: A feature that changed something

- **GIVEN** a feature whose note says it replaced an older feature
- **WHEN** the user looks at the list
- **THEN** that entry is marked, and its tooltip says what it replaced

#### Scenario: Choosing a feature

- **GIVEN** What's new is open on one feature
- **WHEN** the user clicks another feature in the list
- **THEN** that feature's page shows, and its entry is no longer marked as new

### Requirement: Go through the features one by one

The dialog SHALL have Previous and Next buttons, each with a tooltip naming its key, and the left and right arrow keys
SHALL do the same, wherever the keyboard is in the dialog. After the last feature Next SHALL show the first, and before
the first Previous SHALL show the last. The dialog SHALL say which feature of how many is shown. In the list, the up and
down arrow keys SHALL move through the features too.

#### Scenario: Next by button

- **GIVEN** What's new shows the first of four features
- **WHEN** the user clicks Next
- **THEN** the second feature's page shows, and the dialog says "2 of 4"

#### Scenario: Previous by key, round the start

- **GIVEN** What's new shows the first of four features
- **WHEN** the user presses the left arrow key
- **THEN** the fourth feature's page shows

### Requirement: A picture can be shown large

Every picture of a release note SHALL carry its description for people who cannot see it. A click on a picture SHALL
show it large, over the window. A click on the large picture, or Esc, SHALL make it small again and leave the dialog
open.

#### Scenario: Large and small again

- **GIVEN** What's new shows a page with a picture
- **WHEN** the user clicks the picture, and then presses Esc
- **THEN** the picture shows large, and then small again with the dialog still open

### Requirement: What's new opens from Help

The Help dialog SHALL have a "What's new" button at its top, with text, an icon and a tooltip, that opens the dialog.

#### Scenario: From Help

- **WHEN** the user opens Help and clicks "What's new"
- **THEN** the What's new dialog opens

### Requirement: A dot says that sesh was updated

After sesh was updated, and on its first start, the Help button and the "What's new" button in Help SHALL show a small
dot, and their tooltips SHALL say why, until the user has opened What's new and it has shown the notes. sesh SHALL NOT
open the dialog by itself, show a notification or bring a window forward for it. The dot SHALL NOT need a connection.

#### Scenario: After an update

- **GIVEN** the user opened What's new in the version before, and sesh has been updated since
- **WHEN** sesh starts
- **THEN** the Help button shows the dot, and no dialog opens by itself

#### Scenario: Opened once

- **GIVEN** the Help button shows the dot
- **WHEN** the user opens What's new and it shows the notes
- **THEN** the dot is gone, and stays gone after a restart of the same version

#### Scenario: The notes could not be shown

- **GIVEN** the Help button shows the dot, and there is no connection and no copy of the notes
- **WHEN** the user opens What's new
- **THEN** the dot stays

### Requirement: What's new opens on the newest feature not looked at

sesh SHALL remember which features the user has looked at, across restarts. The dialog SHALL open on the newest feature
the user has not looked at, or on the newest feature when all were looked at.

#### Scenario: The first time after an update

- **GIVEN** the user looked at every feature of the version before, and the update added one feature
- **WHEN** the user opens What's new
- **THEN** it opens on the feature the update added

#### Scenario: Everything was looked at

- **GIVEN** the user has looked at every feature
- **WHEN** the user opens What's new
- **THEN** it opens on the newest feature

### Requirement: Only the notes of the installed version are shown

sesh SHALL show the notes of releases up to and including the installed version, and SHALL NOT show a feature of a
newer release, in the list or by any other way. A build of sesh with no release number of its own SHALL show every note
of its line of versions.

#### Scenario: A newer release exists

- **GIVEN** the installed sesh is one release behind the newest release notes
- **WHEN** the user opens What's new
- **THEN** the list ends at the installed release, and the newer release's features are not in it

#### Scenario: A build from the code

- **GIVEN** a sesh built from the code, with no release number of its own
- **WHEN** the user opens What's new
- **THEN** every release note is listed

### Requirement: The notes are loaded from the public repo and kept

sesh SHALL load the list and the pages of the notes from sesh's public repo when the dialog shows them, and SHALL keep a
copy of what it loaded. With no connection, it SHALL show its copy and say that it is the copy. With no connection and
no copy, it SHALL say so, say that a copy is kept after the first load, and offer the address of the notes on the web.
A page not in the copy SHALL say that it could not be loaded.

#### Scenario: No connection after an earlier load

- **GIVEN** the user opened What's new once with a connection, and has none now
- **WHEN** the user opens What's new
- **THEN** the list and the pages looked at before show, with their pictures, and the dialog says it is the copy

#### Scenario: No connection and no copy

- **GIVEN** a new install with no connection
- **WHEN** the user opens What's new
- **THEN** the dialog says the notes could not be loaded and that no copy exists yet
- **AND** it offers to open the notes on the web

#### Scenario: A page that was never loaded

- **GIVEN** no connection, and a copy that holds the list but not one feature's page
- **WHEN** the user chooses that feature
- **THEN** the dialog says the page could not be loaded

### Requirement: The notes cannot do anything but be read

sesh SHALL treat the notes as text and pictures from outside. It SHALL show only the notes' own pictures, SHALL run
nothing a note contains, and SHALL load nothing else a note names. A web link in a note SHALL open in the user's
browser, and any other link SHALL do nothing. A file that is not a list, a page or a picture of the notes SHALL NOT be
shown.

#### Scenario: A picture from elsewhere

- **GIVEN** a note that names a picture at another web address
- **WHEN** the note is shown
- **THEN** that picture is not loaded, and its description shows in its place

#### Scenario: A web link

- **GIVEN** a note with a link to a web page
- **WHEN** the user clicks the link
- **THEN** the page opens in the user's browser, and the dialog stays as it is

#### Scenario: Something that is not a note

- **GIVEN** the repo answers with something that is not the list of the notes
- **WHEN** the user opens What's new
- **THEN** sesh shows its copy, or says the notes could not be loaded, and shows nothing of the answer

### Requirement: Every entry shows its type

Every entry of the release notes SHALL have exactly one type: Feature, Improvement or Fix. What's new SHALL show the
type in words at the start of each entry in the list and beside the title of the chosen note, and people who cannot
see the screen SHALL hear it with the entry. The three types SHALL be told apart by their words, not by colour alone.
An entry with no type, or a type that is none of the three, SHALL NOT be shown.

#### Scenario: The types in the list

- **GIVEN** release notes with a feature, an improvement and a fix
- **WHEN** the user opens What's new
- **THEN** each entry in the list starts with "Feature", "Improvement" or "Fix", as its note is

#### Scenario: The type beside the title

- **GIVEN** What's new is open
- **WHEN** the user chooses an entry that is a fix
- **THEN** its note shows "Fix" beside its title

#### Scenario: An entry with an unknown type

- **GIVEN** release notes in which one entry has a type that is none of the three
- **WHEN** the user opens What's new
- **THEN** that entry is not in the list, and the others are

### Requirement: Fixes are listed, with or without a picture

The release notes SHALL list fixes as well as features and improvements. What's new SHALL show a note that has no
picture as it shows any other note: its title and its text.

#### Scenario: A fix with no picture

- **GIVEN** release notes with a fix whose note is a title and a few sentences
- **WHEN** the user chooses it in What's new
- **THEN** its title and its text show, and nothing is shown as missing

### Requirement: A picture is loaded again once each time sesh runs

sesh SHALL load a picture of a note again the first time it is shown after sesh starts, so a picture that was retaken
or repaired since replaces the copy sesh keeps. With no connection, the copy SHALL show.

#### Scenario: A picture retaken since the last load

- **GIVEN** sesh keeps a copy of a note's picture, and the picture in the repo has been retaken since
- **WHEN** sesh is started again with a connection and the user chooses that note
- **THEN** the retaken picture shows, and it is the copy sesh keeps from then on

#### Scenario: No connection

- **GIVEN** sesh keeps a copy of a note's picture, and there is no connection
- **WHEN** the user chooses that note
- **THEN** the copy of the picture shows
