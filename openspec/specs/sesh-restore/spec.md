# sesh-restore Specification

## Purpose
Bringing back the seshes that were open when sesh last stopped, whether it was closed, crashed or the machine
restarted: their order, the shown sesh, their conversations, their terminal tabs, their floating windows and their web
windows, each where it was, so a restart costs the user nothing.

## Requirements

### Requirement: Open seshes come back on start

When sesh starts, it SHALL open again every sesh that was open when it last stopped, in the same order in the Active
section, and SHALL show the sesh that was shown. Each sesh SHALL keep its colour where no other restored sesh has taken
it. This SHALL hold whether sesh was closed by the user, crashed, or the machine restarted.

#### Scenario: After a reboot

- **GIVEN** three seshes A, B and C were open in that order, with B shown
- **WHEN** the machine restarts and the user starts sesh
- **THEN** A, B and C are in the Active section in that order
- **AND** B is shown

#### Scenario: After the user closed sesh

- **GIVEN** two seshes were open with running conversations
- **WHEN** the user closes sesh, confirms, and starts it again
- **THEN** both seshes are open again

#### Scenario: Nothing was open

- **GIVEN** no sesh was open when sesh last stopped
- **WHEN** sesh starts
- **THEN** it shows how to start a sesh, as on a first start

### Requirement: A running conversation resumes where it left off

A restored sesh whose conversation was running when sesh stopped, and is not running any more (for example after the
computer restarted), SHALL hold that same conversation again, resumed with its history in the sesh's folder, so the user
can carry on from the last message. A conversation in which no message was ever sent SHALL start afresh. A conversation
still running SHALL be reconnected to instead (see seshes-keep-running).

#### Scenario: Carry on after a restart

- **GIVEN** a sesh whose conversation was running when the machine restarted
- **WHEN** sesh starts
- **THEN** the sesh shows the same conversation with its earlier messages
- **AND** the user can send the next message to it

#### Scenario: A replaced conversation

- **GIVEN** a sesh whose first conversation was cleared and replaced by a second one
- **WHEN** the machine restarts and sesh starts
- **THEN** the sesh resumes the second conversation, not the first

#### Scenario: Nothing was said yet

- **GIVEN** a sesh was started and no message was sent in it
- **WHEN** the machine restarts and sesh starts
- **THEN** the sesh comes back with its conversation ready for a first message
- **AND** it does not say that anything is wrong

### Requirement: Restoring starts nothing the user had ended or closed

Restoring SHALL NOT start a conversation the user had ended, and SHALL NOT bring back a sesh the user had closed. A sesh
whose conversation had ended but which was still open SHALL come back saying that its conversation had ended, and the
user SHALL be able to resume the conversation in it or close it.

#### Scenario: A closed sesh stays closed

- **GIVEN** the user closed sesh A and left sesh B open
- **WHEN** sesh is restarted
- **THEN** only B comes back
- **AND** A is in the session list as before

#### Scenario: An ended conversation stays ended

- **GIVEN** a sesh whose conversation the user had quit, with the sesh still open
- **WHEN** sesh is restarted
- **THEN** the sesh comes back saying that its conversation had ended
- **AND** no conversation is running in it

#### Scenario: Resume a conversation that had ended before the restart

- **GIVEN** a sesh that came back saying that its conversation had ended
- **WHEN** the user chooses to resume the conversation
- **THEN** the same conversation runs again in the sesh with its history

### Requirement: Terminal tabs come back

A restored sesh whose conversation is not running any more SHALL get back its terminal tabs, in the same order and with
the same names, each running a new shell of the same kind in the sesh's folder, and SHALL show the tab it showed. Their
earlier output SHALL NOT be claimed to come back. A missing kind of shell SHALL be replaced by the default one, and a tab
whose shell cannot start SHALL be left out. A sesh still running SHALL get back only its terminal tabs still running.

#### Scenario: Two terminals

- **GIVEN** a sesh had its conversation and two terminal tabs, Terminal 1 and Terminal 2, with Terminal 2 shown
- **WHEN** the machine restarts and sesh starts
- **THEN** the sesh has its conversation, Terminal 1 and Terminal 2, in that order
- **AND** Terminal 2 is shown, with a shell ready in the sesh's folder

#### Scenario: A terminal that was closed

- **GIVEN** a sesh had two terminal tabs and the user closed one of them
- **WHEN** sesh is restarted
- **THEN** only the other terminal tab comes back

#### Scenario: A shell that ended while sesh was closed

- **GIVEN** a running sesh with Terminal 1 and Terminal 2, and sesh is closed
- **WHEN** the shell in Terminal 2 ends and sesh starts again
- **THEN** the sesh comes back with its conversation and Terminal 1 only

### Requirement: Floating windows come back where they were

A restored sesh's tabs that floated in windows of their own SHALL float again on the same screen, at the same place and
size, maximised if they were. Tabs that were docked SHALL come back docked.

#### Scenario: A conversation on the second screen

- **GIVEN** a sesh's conversation was floated out to the second screen, in its top half
- **WHEN** sesh is restarted with the same screens connected
- **THEN** the conversation opens in its own window in the top half of the second screen

#### Scenario: A floating terminal tab

- **GIVEN** a sesh's Terminal 1 floated in its own window and its conversation was docked
- **WHEN** sesh is restarted
- **THEN** Terminal 1 opens in its own window at its place
- **AND** the conversation comes back docked in sesh's main window

### Requirement: Web windows still open are taken back

When a restored sesh's web window is still open in the user's browser, sesh SHALL take that window back into the sesh
as it is, and SHALL NOT open a second copy of it. The window's current page and tabs SHALL be left as they are.

#### Scenario: sesh closed, browser left open

- **GIVEN** a sesh had two web windows and sesh was closed while the browser stayed open
- **WHEN** sesh starts
- **THEN** the sesh holds those same two windows again
- **AND** no new browser window is opened for them

#### Scenario: Switching after taking back

- **GIVEN** sesh took back the web windows of seshes A and B
- **WHEN** the user switches from A to B
- **THEN** B's web windows come forward and A's step back, as before the restart

### Requirement: Missing web windows are opened again

When a restored sesh's web window is no longer open, sesh SHALL open it again in the user's browser at its saved screen,
place and size, on the page it was first opened on. sesh SHALL NOT claim to restore a page the user moved to later.

#### Scenario: After a reboot

- **GIVEN** a sesh had a web window first opened on a ticket page, and the user then went to another page in it
- **WHEN** the machine restarts and sesh starts
- **THEN** a web window opens for the sesh at its old place, on the ticket page

#### Scenario: The user closed one web window while sesh was closed

- **GIVEN** a sesh had two web windows, and the user closed one of them while sesh was not running
- **WHEN** sesh starts
- **THEN** the open window is taken back and the closed one is opened again

### Requirement: Windows land on a screen that exists

When a window's saved place is no longer fully on a connected screen, such as after a monitor was unplugged, sesh SHALL
bring the window back on a screen that is connected, fully visible. When the screen is connected again later, sesh
SHALL NOT move the window back on its own.

#### Scenario: Monitor unplugged

- **GIVEN** a floating window and a web window were on a second monitor
- **WHEN** sesh is restarted with only the laptop screen connected
- **THEN** both windows come back fully visible on the laptop screen

#### Scenario: A smaller screen

- **GIVEN** a window was saved at a place that lies partly outside every connected screen
- **WHEN** sesh restores it
- **THEN** the window is moved, and shrunk if needed, so it is fully visible

### Requirement: What is open is kept as the user works

sesh SHALL keep a record of the open seshes, their order, the shown sesh, their conversations, their terminal tabs and
their windows' places up to date while the user works, not only when sesh closes. A crash, power cut or forced restart
SHALL lose at most the last few seconds of changes, and a slow or stuck close SHALL NOT stop the record being kept.

#### Scenario: A crash

- **GIVEN** the user opened a new sesh and moved a floating window to another place
- **WHEN** sesh crashes a few seconds later and is started again
- **THEN** the new sesh comes back and the floating window is at the place it was moved to

#### Scenario: A power cut

- **GIVEN** three seshes were open
- **WHEN** the machine loses power and is started again
- **THEN** sesh brings back the three seshes

### Requirement: A sesh that cannot be fully restored says why

A sesh whose folder is gone, or whose conversation cannot be resumed, SHALL still come back in its place. It SHALL say
in plain words what is wrong and SHALL NOT start a conversation. The other seshes SHALL be restored as usual. The user
SHALL be able to try again, for example once a drive is connected, and to close the sesh.

#### Scenario: The folder was deleted

- **GIVEN** a sesh was open in a folder that was deleted while sesh was closed
- **WHEN** sesh starts
- **THEN** the sesh comes back and says its folder cannot be found, with the folder's path
- **AND** no conversation is started in it

#### Scenario: A folder on a drive that is not connected

- **GIVEN** a sesh's folder is on a network or removable drive that is not connected
- **WHEN** sesh starts
- **THEN** the sesh says its folder cannot be reached

#### Scenario: The conversation is gone

- **GIVEN** a sesh's conversation had messages and can no longer be found by the agent
- **WHEN** sesh starts
- **THEN** the sesh says its conversation cannot be resumed
- **AND** no new conversation is started in its place

#### Scenario: Trying again

- **GIVEN** a sesh came back saying its folder cannot be found
- **WHEN** the folder is put back and the user chooses to try again
- **THEN** the sesh resumes its conversation in its place in the Active section

#### Scenario: Other seshes are not held up

- **GIVEN** three seshes were open and one of them has a missing folder
- **WHEN** sesh starts
- **THEN** the other two seshes are restored as usual

### Requirement: Restoring can be turned off

sesh SHALL have a setting to turn restoring off, and restoring SHALL be on by default. With restoring off, sesh SHALL
start with no seshes open except those still running, which it SHALL reconnect to, SHALL leave any web windows still
open in the browser as they are, and the seshes that were open SHALL be in the session list, so the user can open them
later. The setting's help SHALL say that running seshes always come back.

#### Scenario: Restoring turned off

- **GIVEN** restoring is turned off and two seshes were open when sesh last stopped, neither still running
- **WHEN** sesh starts
- **THEN** no sesh is open and sesh shows how to start one
- **AND** the two seshes are in the session list
- **AND** web windows still open in the browser are left as they are

#### Scenario: Restoring turned off with a running sesh

- **GIVEN** restoring is turned off and a sesh is still running when sesh starts
- **WHEN** sesh starts
- **THEN** that sesh is open and connected to its running conversation

#### Scenario: Turned back on

- **GIVEN** restoring is turned off
- **WHEN** the user turns it on, opens two seshes and restarts sesh
- **THEN** the two seshes come back

### Requirement: Markdown tabs come back

A sesh restored after sesh restarts SHALL get back its Markdown tabs, after its terminal tabs, in the same order and on
the same files, showing the tab it showed. A Markdown tab that floated SHALL float again at its place. A Markdown tab
whose file is gone SHALL come back saying the file cannot be found, and SHALL show the file once it is back.

#### Scenario: A plan and a floating report

- **GIVEN** a sesh had a Markdown tab for "plan.md", shown, and a Markdown tab for "report.md" floating on the second
  screen
- **WHEN** sesh is restarted
- **THEN** the sesh has both Markdown tabs, with "plan.md" shown
- **AND** "report.md" floats in its own window at its place

#### Scenario: A file that was deleted while sesh was closed

- **GIVEN** a sesh had a Markdown tab for "notes.md", and "notes.md" was deleted while sesh was closed
- **WHEN** sesh starts
- **THEN** the sesh has its "notes.md" tab, saying the file cannot be found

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

### Requirement: Splits come back

When sesh starts and restoring is on, every split that existed when sesh last stopped SHALL come back with the same
seshes in the same panes, the same layout and pane sizes, and maximised if a pane was. When the shown sesh was in a
split, that split SHALL be shown, with the keyboard in the pane that had it. A sesh that comes back without its
conversation SHALL still be in its pane, which says why.

#### Scenario: A split of three after a reboot

- **GIVEN** a split showed A and B as two columns with C across the bottom, A's pane had one third of the width, and B
  had the keyboard
- **WHEN** the machine restarts and the user starts sesh
- **THEN** the split shows A and B as two columns with C across the bottom
- **AND** A's pane has one third of the width
- **AND** B's pane has the keyboard

#### Scenario: A split that was not shown

- **GIVEN** a split of A and B existed, and a sesh C in no split was shown
- **WHEN** sesh is restarted
- **THEN** C is shown
- **AND** A and B show as a group in the Active section, and switching to A shows the split

#### Scenario: A sesh of a split does not come back

- **GIVEN** a split of A, B and C existed, and C's record has been removed since
- **WHEN** sesh is restarted
- **THEN** A and B come back as a split of two

#### Scenario: Only one sesh of a split comes back

- **GIVEN** a split of A and B existed, and B's record has been removed since
- **WHEN** sesh is restarted
- **THEN** A comes back as a sesh on its own

#### Scenario: A sesh that could not be restored

- **GIVEN** a split of A and B existed, and A's conversation cannot be found on restart
- **WHEN** sesh is restarted
- **THEN** the split of A and B comes back, and A's pane says why A could not be restored

#### Scenario: Restoring turned off

- **GIVEN** restoring is turned off, and a split of A and B existed when sesh last stopped, neither still running
- **WHEN** sesh starts
- **THEN** no sesh is open and no split exists

#### Scenario: A maximised pane

- **GIVEN** a split of A, B and C existed with B maximised
- **WHEN** sesh is restarted
- **THEN** B's pane fills the place of the split, and its header says "Maximised, 2 of 3"
- **AND** showing all panes again shows A, B and C with the layout and sizes they had

### Requirement: Floating splits come back where they were

When sesh starts and restoring is on, every split that floated in a window of its own when sesh last stopped SHALL
float again on the same screen, at the same place and size, maximised if it was, with the keyboard in the pane that had
it. A split that was docked SHALL come back docked, and SHALL float at its last place when the user floats it again.
The main window SHALL show the sesh it showed. A window whose screen is gone SHALL open fully on a screen that is
connected.

#### Scenario: A floating split after a restart

- **GIVEN** a split of A and B floated on the second screen with the keyboard in B's pane, and the main window showed C
- **WHEN** sesh is restarted with the same screens connected
- **THEN** the split's window opens on the second screen at the same place and size, with the keyboard in B's pane
- **AND** the main window shows C

#### Scenario: Two floating splits

- **GIVEN** two splits floated, each in its own window
- **WHEN** sesh is restarted
- **THEN** both windows open again, each with its own seshes at its own place

#### Scenario: A docked split's last place

- **GIVEN** a split that the user floated, moved and docked back before sesh stopped
- **WHEN** sesh is restarted and the user floats the split
- **THEN** its window opens at the place it had

#### Scenario: A floating split that does not come back whole

- **GIVEN** a floating split of A and B, and B's record has been removed since
- **WHEN** sesh is restarted
- **THEN** A comes back as a sesh on its own in the main window, and no split window opens

#### Scenario: The screen is gone

- **GIVEN** a split floated on the second screen, and that screen is not connected when sesh starts
- **WHEN** sesh is restarted
- **THEN** the split's window opens fully on a connected screen
