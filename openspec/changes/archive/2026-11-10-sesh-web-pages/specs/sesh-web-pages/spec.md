# Spec Delta

## Purpose

Letting a sesh own the web pages that go with its task, opened in the owner's normal Edge with all their logins, so
switching to a sesh brings its pages forward and puts the other seshes' pages out of the way.

## ADDED Requirements

### Requirement: Open a web page for a sesh

From a sesh, the user SHALL be able to type or paste a web address and have it open in their normal Edge, in a new Edge
window that belongs to that sesh. The window SHALL use the user's own Edge profile, with their logins, company sign-in
and password managers, exactly as if they had opened Edge themselves.

#### Scenario: Open a page

- **GIVEN** a sesh is shown
- **WHEN** the user pastes the address of a Deskly ticket and confirms
- **THEN** a new Edge window opens on that ticket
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

### Requirement: Edge must be available

When Edge is not installed or cannot be started, sesh SHALL say so in plain words when the user tries to open a web page,
and SHALL NOT add anything to the sesh's list. Everything else in sesh SHALL keep working.

#### Scenario: Edge not installed

- **GIVEN** Edge is not installed on the machine
- **WHEN** the user opens a web page for a sesh
- **THEN** sesh says Edge was not found and how to install it
- **AND** the sesh's list of web windows is unchanged

### Requirement: A sesh lists its web windows

Each sesh SHALL show the web windows it owns in a panel docked beside its terminal, each by its window title. The user
SHALL be able to hide and show the panel, and each sesh SHALL remember this on its own. The list SHALL follow title changes as the user moves between pages in a
window. Until a window has a title, the list SHALL show the address it was opened on.

#### Scenario: Titles in the list

- **GIVEN** a sesh owns a Notion window and a Miro window
- **WHEN** the user looks at the sesh
- **THEN** the list shows both windows by their titles

#### Scenario: The title changes

- **GIVEN** a sesh owns a window on a Deskly ticket list
- **WHEN** the user opens a ticket in that window
- **THEN** the list shows the window's new title

#### Scenario: Hiding the panel

- **GIVEN** a sesh shows its web windows panel
- **WHEN** the user hides the panel
- **THEN** the terminal takes the space, and the panel can be shown again from the sesh
- **AND** other seshes keep showing their panels

#### Scenario: No web windows yet

- **WHEN** the user looks at a sesh that owns no web windows
- **THEN** the sesh shows that it has none and how to open one

### Requirement: A web window shows which sesh it belongs to

Every web window that belongs to a sesh SHALL carry a visible tag naming its sesh (title, or folder until there is a
title) in the sesh's colour. The tag SHALL stay with its window when the window moves, is resized, minimised or
restored, and SHALL go away when the window leaves the sesh. The tag SHALL get out of the way while the pointer is
near it, so it never hides what is under it. Edge windows that belong to no sesh SHALL get no tag.

#### Scenario: Telling two seshes' windows apart

- **GIVEN** sesh "Ticket 4821" and sesh "Release 2.14" each own an Edge window
- **WHEN** the user looks at the two Edge windows side by side
- **THEN** each shows a tag with its own sesh's name and colour

#### Scenario: The tag follows its window

- **GIVEN** a web window with its tag
- **WHEN** the user drags the window to another screen and minimises it
- **THEN** the tag moves with it and is hidden while it is minimised

#### Scenario: The tag gets out of the way

- **GIVEN** a web window with its tag over the window's tabs
- **WHEN** the user moves the pointer to the tab under the tag
- **THEN** the tag fades out and the tab can be seen and clicked
- **AND** the tag comes back when the pointer moves away

#### Scenario: The title arrives later

- **GIVEN** a web window of a sesh whose conversation has no title yet
- **WHEN** the conversation gets the title "Ticket 4821 refund"
- **THEN** the tag changes from the folder name to "Ticket 4821 refund"

### Requirement: Each sesh has its own colour

Each sesh SHALL have a colour, shown on its tab, its entry in the session list and the tags of its web windows, so the
user can match a web window to its sesh at a glance. Seshes open at the same time SHALL get colours that are easy to
tell apart, and a sesh SHALL keep its colour while it exists.

#### Scenario: Matching by colour

- **GIVEN** three open seshes
- **WHEN** the user looks at the tabs and at the web windows' tags
- **THEN** each sesh's tab and its windows' tags share one colour, different from the other two seshes

### Requirement: Bring a web window forward

The user SHALL be able to bring any window in a sesh's list forward from that list. The window SHALL come forward on the
screen and in the place where it was, and SHALL be restored first if it was minimised.

#### Scenario: A window behind others

- **GIVEN** a sesh's Notion window is hidden behind other windows on the second screen
- **WHEN** the user picks it in the sesh's list
- **THEN** the Notion window comes to the front on the second screen, in the same place

#### Scenario: A minimised window

- **GIVEN** one of a sesh's windows is minimised
- **WHEN** the user picks it in the sesh's list
- **THEN** the window is restored to where it was and comes to the front

#### Scenario: Its screen is gone

- **GIVEN** a sesh's window was on a screen that has since been disconnected
- **WHEN** the user picks it in the sesh's list
- **THEN** the window comes to the front on a screen that is still connected

### Requirement: Forget a web window

The user SHALL be able to forget a window from a sesh's list. A forgotten window SHALL leave the sesh's list, SHALL stay
open in Edge as it is, and SHALL be treated from then on like any Edge window sesh did not open.

#### Scenario: Forget a window

- **GIVEN** a sesh owns a Miro window
- **WHEN** the user forgets it
- **THEN** the Miro window leaves the sesh's list
- **AND** the Miro window stays open in Edge

#### Scenario: A forgotten window is left alone

- **GIVEN** the user forgot a window from sesh A
- **WHEN** the user switches from sesh A to sesh B
- **THEN** the forgotten window is not minimised or moved

### Requirement: A window closed in Edge leaves the sesh

When the user closes one of a sesh's windows in Edge, the window SHALL disappear from the sesh's list, without the user
doing anything in sesh.

#### Scenario: Close a window in Edge

- **GIVEN** a sesh owns two web windows
- **WHEN** the user closes one of them in Edge
- **THEN** the sesh's list shows only the other window

#### Scenario: Edge is quit

- **GIVEN** a sesh owns two web windows
- **WHEN** the user quits Edge altogether
- **THEN** the sesh's list shows no web windows

### Requirement: Switching to a sesh brings its web windows forward

When the user switches to a sesh, all of that sesh's web windows SHALL come forward, each on the screen and in the place
where it was, including windows that were minimised. The keyboard SHALL stay with the sesh's conversation.

#### Scenario: Windows on two screens

- **GIVEN** sesh A owns a window on the first screen and a window on the second screen
- **WHEN** the user switches to sesh A
- **THEN** both windows come forward, each on its own screen in the place where it was

#### Scenario: Windows that were stepped back

- **GIVEN** sesh A's windows were minimised when the user switched to sesh B
- **WHEN** the user switches back to sesh A
- **THEN** sesh A's windows are restored to where they were

#### Scenario: Typing still goes to the conversation

- **GIVEN** sesh A owns web windows
- **WHEN** the user switches to sesh A with the keyboard
- **THEN** sesh A's windows come forward
- **AND** typing goes to sesh A's conversation

#### Scenario: A window moved by the user

- **GIVEN** the user moved one of sesh A's windows to the second screen
- **WHEN** the user switches to sesh B and back to sesh A
- **THEN** that window comes forward on the second screen, where the user left it

### Requirement: Other seshes' web windows step back

When the user switches to a sesh, the web windows of every other open sesh SHALL be minimised, so only the shown sesh's
windows stay in view. This SHALL also happen when the shown sesh owns no web windows.

#### Scenario: Switching from A to B

- **GIVEN** sesh A and sesh B each own web windows, and A is shown
- **WHEN** the user switches to sesh B
- **THEN** sesh A's windows are minimised
- **AND** sesh B's windows come forward

#### Scenario: A sesh with no web windows

- **GIVEN** sesh A owns web windows and sesh B owns none
- **WHEN** the user switches to sesh B
- **THEN** sesh A's windows are minimised

### Requirement: Setting to keep other seshes' windows in view

The user SHALL be able to turn off the stepping back of other seshes' windows. With it off, switching to a sesh SHALL
still bring its windows forward, and SHALL leave every other sesh's windows where they are. The choice SHALL be kept for
next time.

#### Scenario: Stepping back turned off

- **GIVEN** the user turned off stepping back other seshes' windows
- **WHEN** the user switches from sesh A to sesh B
- **THEN** sesh B's windows come forward
- **AND** sesh A's windows are not minimised

#### Scenario: The choice is kept

- **GIVEN** the user turned off stepping back other seshes' windows
- **WHEN** sesh is closed and opened again
- **THEN** stepping back is still off

### Requirement: Other Edge windows are never touched

sesh SHALL only bring forward, minimise or move Edge windows it opened for a sesh and that are still in a sesh's list.
Every other Edge window SHALL be left exactly as the user has it.

#### Scenario: Everyday browsing

- **GIVEN** the user has their own Edge window open for everyday browsing
- **WHEN** the user switches between seshes
- **THEN** that window is never minimised, moved or brought forward by sesh

#### Scenario: A tab dragged out

- **GIVEN** a sesh owns an Edge window with two tabs
- **WHEN** the user drags one tab out of it into a new Edge window
- **THEN** the new window does not belong to any sesh
- **AND** the sesh still owns the original window

### Requirement: Web windows outlive their sesh

A sesh's web windows SHALL stay open in Edge when the sesh is closed or when sesh quits. Closing a sesh SHALL NOT close,
minimise or move its web windows. While a sesh is closed, its windows SHALL have no tag and SHALL NOT be stepped back or
brought forward. When a closed sesh is reopened while sesh is still running, its windows that are still open SHALL
belong to it again.

#### Scenario: Closing a sesh

- **GIVEN** a sesh owns two web windows
- **WHEN** the user closes the sesh's tab
- **THEN** both windows stay open in Edge where they were
- **AND** neither shows a tag

#### Scenario: Reopening a closed sesh

- **GIVEN** a closed sesh owned two web windows, and the user has since closed one of them in Edge
- **WHEN** the user reopens the sesh without restarting sesh
- **THEN** the window still open is in the sesh's list again, with its tag
- **AND** the closed one is not

#### Scenario: Quitting sesh

- **GIVEN** open seshes own web windows
- **WHEN** the user closes sesh
- **THEN** every one of those windows stays open in Edge

### Requirement: Systems that do not allow bringing windows forward

Where the system does not let one app bring another app's windows forward or minimise them, sesh SHALL still open web
pages in Edge and list a sesh's windows there.

#### Scenario: Pages still open and are listed

- **GIVEN** sesh runs on a system that does not let it bring other apps' windows forward
- **WHEN** the user opens a web page for a sesh
- **THEN** the page opens in a new Edge window
- **AND** the window appears in the sesh's list
