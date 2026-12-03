# sesh-list Specification

## Purpose
The list on the left of sesh's window: every sesh and every conversation on the machine, grouped by the folder it runs
in, so the user can see what is running and find any earlier work again, even with a hundred folders.

## Requirements

### Requirement: The list shows every sesh and every conversation

sesh SHALL show a list on the left of its window holding every sesh it has started, open or not, and every conversation
on the machine that is not part of a sesh, including conversations started from a plain terminal or before sesh was
installed.

#### Scenario: A closed sesh stays in the list

- **GIVEN** a sesh that was closed
- **WHEN** the user looks at the list
- **THEN** the sesh is in the list, under its folder

#### Scenario: A conversation started outside sesh

- **GIVEN** a conversation the user started from a plain terminal in a folder
- **WHEN** the user looks at the list
- **THEN** the conversation is in the list, under that folder

#### Scenario: After sesh is closed and opened again

- **GIVEN** seshes were started and sesh was then closed
- **WHEN** sesh is opened again
- **THEN** every one of those seshes is in the list

#### Scenario: Nothing on the machine yet

- **GIVEN** there are no seshes and no conversations on the machine
- **WHEN** the user looks at the list
- **THEN** the list says there is nothing yet and shows how to start a sesh

### Requirement: Empty conversations are not listed

A conversation with no messages in it SHALL NOT appear in the list. It SHALL appear once it has a message. A sesh SHALL
always appear, open or closed, even before its first message.

#### Scenario: An abandoned conversation

- **GIVEN** a conversation was started from a plain terminal and quit before any message was sent
- **WHEN** the user looks at the list
- **THEN** that conversation is not in the list

#### Scenario: A new sesh before its first message

- **GIVEN** the user has just started a sesh and sent nothing yet
- **WHEN** the user looks at the list
- **THEN** the sesh is in the Active section

#### Scenario: A sesh closed before its first message

- **GIVEN** the user started a sesh and closed it without sending anything
- **WHEN** the user looks at the list
- **THEN** the sesh is in its folder group as a closed sesh

### Requirement: One entry per sesh

A sesh SHALL appear as one entry, however many conversations it has held. A conversation that a sesh holds or held
before SHALL NOT appear as an entry of its own.

#### Scenario: A sesh whose conversation was replaced

- **GIVEN** a sesh that held conversation 1 and now holds conversation 2
- **WHEN** the user looks at the list
- **THEN** the list shows one entry for the sesh and no separate entry for either conversation

### Requirement: An entry shows its title and last activity

Each entry SHALL show its title and how long ago it was last active. When the conversation has no title yet, the entry
SHALL show the start of its first message instead. The last activity SHALL be the time of the newest message in the
conversation.

#### Scenario: A titled conversation

- **GIVEN** a sesh whose conversation is titled "Ticket 4821 refund" and last had a message 5 minutes ago
- **WHEN** the user looks at the list
- **THEN** its entry shows "Ticket 4821 refund" and that it was active 5 minutes ago

#### Scenario: No title yet

- **GIVEN** a conversation with no title whose first message is "why does the nightly export fail"
- **WHEN** the user looks at the list
- **THEN** its entry shows the start of "why does the nightly export fail"

### Requirement: Entries are grouped by folder

Entries in the folder groups SHALL be grouped by the exact folder their conversation runs in. Each group SHALL show the
folder's name, and the full folder path SHALL be visible on hover. A subfolder SHALL be its own group, apart from the
folder above it.

#### Scenario: Two seshes in one folder

- **GIVEN** two closed seshes in the folder "support"
- **WHEN** the user looks at the list
- **THEN** both appear under one group named "support"

#### Scenario: A subfolder of a repo

- **GIVEN** one closed sesh in a repo's top folder and one in a subfolder of that repo
- **WHEN** the user looks at the list
- **THEN** they appear in two separate groups

#### Scenario: Same folder name in two places

- **GIVEN** closed seshes in two different folders both named "api"
- **WHEN** the user hovers over each group's name
- **THEN** each group shows its own full folder path

### Requirement: Newest activity first

Within a group, entries SHALL be ordered by last activity, newest first. Groups SHALL be ordered by the newest activity
of any entry in them, newest first.

#### Scenario: Activity moves a group up

- **GIVEN** the group "vault" is below the group "support"
- **WHEN** a conversation in "vault" started outside sesh gets a new message
- **THEN** that conversation moves to the top of "vault"
- **AND** "vault" moves above "support"

### Requirement: Start a sesh from a folder's group

Each group SHALL offer a way to start a new sesh in that group's folder, without choosing the folder again. The new
sesh SHALL behave exactly as one started by choosing that folder.

#### Scenario: New sesh in a listed folder

- **GIVEN** the group "support" in the list
- **WHEN** the user starts a new sesh from that group
- **THEN** a new sesh opens with a new conversation running in "support"
- **AND** the new sesh appears at the end of the Active section and is shown

#### Scenario: The folder is gone

- **GIVEN** a group whose folder has since been deleted or disconnected
- **WHEN** the user starts a new sesh from that group
- **THEN** sesh says the folder cannot be opened and no sesh is left open

### Requirement: The list keeps itself up to date

The list SHALL update on its own, within a few seconds, when a conversation is started, gets a title, gets a new message
or ends, whether that happened in sesh or outside it. Updating SHALL NOT clear the search or the collapsed groups, SHALL
NOT change the order of the Active section, and SHALL NOT change which sesh is shown.

#### Scenario: A conversation started in a plain terminal

- **GIVEN** sesh is open
- **WHEN** the user starts a conversation from a plain terminal and sends a message
- **THEN** the conversation appears in the list under its folder without the user doing anything in sesh

#### Scenario: A title arrives

- **GIVEN** a listed sesh with no title
- **WHEN** its conversation gets a title
- **THEN** the entry shows the new title

#### Scenario: Updates while searching

- **GIVEN** the user has typed "refund" in the search box
- **WHEN** a conversation in another folder gets a new message
- **THEN** the search text and its results stay as they were, apart from any entry that now matches or no longer does

#### Scenario: Activity in an open sesh

- **GIVEN** seshes A and B are open, in that order
- **WHEN** B's conversation gets a new message
- **THEN** the Active section still shows A before B

### Requirement: Hiding the list keeps the Active section

The user SHALL be able to hide the session list and show it again, with a button and a keyboard shortcut. Hiding it
SHALL hide the pinned folders, the search and the folder groups, and SHALL keep the Active section in view, so the
open seshes can always be seen and switched. Whether the list is hidden SHALL be kept when sesh is closed and opened
again.

#### Scenario: Hide the list

- **GIVEN** two open seshes and the list shown
- **WHEN** the user hides the list
- **THEN** the Active section still shows both seshes
- **AND** the pinned folders, the search and the folder groups are hidden

#### Scenario: Switch while the list is hidden

- **GIVEN** the list is hidden
- **WHEN** the user clicks an entry in the Active section
- **THEN** that sesh is shown, as when the list is shown

#### Scenario: Show the list again

- **GIVEN** the list is hidden
- **WHEN** the user shows it again
- **THEN** the pinned folders, the search and the folder groups are back as they were

#### Scenario: The choice is kept

- **GIVEN** the user hid the list
- **WHEN** sesh is closed and opened again
- **THEN** the list is still hidden and the Active section is shown

### Requirement: Collapse and expand folder groups

The user SHALL be able to collapse a group to just its folder name and expand it again. A collapsed group SHALL still
show how many entries it holds. Which groups are collapsed SHALL be kept when sesh is closed and opened again.

#### Scenario: Collapse a group

- **GIVEN** an expanded group with three entries
- **WHEN** the user collapses it
- **THEN** only the folder name shows, with a count of three

#### Scenario: The choice is kept

- **GIVEN** the user collapsed the group "archive-repo"
- **WHEN** sesh is closed and opened again
- **THEN** "archive-repo" is still collapsed

### Requirement: Each entry shows what kind it is

Each entry SHALL show whether it is an open sesh with its conversation running, an open sesh whose conversation has
ended, a closed sesh, or a conversation started outside sesh, so the user can tell them apart at a glance, in every
section. The sesh currently shown SHALL be marked in the Active section.

#### Scenario: Four kinds of entry

- **GIVEN** an open sesh with a running conversation, an open sesh whose conversation has ended, a closed sesh, and a
  conversation started outside sesh
- **WHEN** the user looks at the list
- **THEN** each of the four looks different from the other three

#### Scenario: The shown sesh

- **GIVEN** two open seshes
- **WHEN** the user switches to the second one
- **THEN** the Active section marks the second one as the sesh being shown

### Requirement: Search the whole list by title or folder

One search box at the top of the session list SHALL narrow the Active section, the pinned folders and the folder groups
to entries whose title, first message or folder path contains the text, ignoring upper and lower case. Results SHALL
stay grouped as each section groups them. A search SHALL show its matches inside collapsed groups. Clearing the search
SHALL bring back the list as it was.

#### Scenario: Match on title

- **GIVEN** a closed sesh titled "Ticket 4821 refund" in "support"
- **WHEN** the user types "refund"
- **THEN** that sesh is shown under "support"
- **AND** entries in "support" that do not match are hidden

#### Scenario: Match on folder

- **GIVEN** a folder "billing-service" with three entries
- **WHEN** the user types "billing"
- **THEN** all three entries are shown under "billing-service"

#### Scenario: A match inside a collapsed group

- **GIVEN** the group "support" is collapsed
- **WHEN** the user types text that matches an entry in "support"
- **THEN** the matching entry is shown without the user expanding the group

#### Scenario: The Active section while searching

- **GIVEN** two open seshes, one titled "Refund 4821" and one titled "Release notes"
- **WHEN** the user types "refund"
- **THEN** the Active section shows only "Refund 4821"
- **AND** clearing the search shows both again

#### Scenario: No match

- **WHEN** the user types text that matches nothing in the folder groups
- **THEN** the list says nothing matches

#### Scenario: The list is hidden

- **GIVEN** the user typed "refund" and then hid the list
- **WHEN** the user looks at the Active section
- **THEN** it shows every open sesh, since the search box is out of sight
- **AND** showing the list again brings back the search "refund"

### Requirement: A name the user gives shows at once

When the user gives the conversation in an open sesh a name, sesh SHALL show that name as the sesh's title within a few
seconds, also when no message has been sent yet. The name SHALL show wherever the sesh's title shows. A name the user
gives SHALL win over a title the agent made up. The sesh SHALL keep the name after its conversation ends and after sesh
restarts.

#### Scenario: Renamed before the first message

- **GIVEN** an open sesh in a folder named "dev" whose conversation has no messages yet
- **WHEN** the user names the conversation "Release notes"
- **THEN** within a few seconds its Active entry and the header show "Release notes" and "dev"

#### Scenario: Renamed after the agent gave a title

- **GIVEN** an open sesh whose conversation the agent titled "Nightly export failure"
- **WHEN** the user names the conversation "Export bug 512"
- **THEN** the sesh shows "Export bug 512", and it does not go back to "Nightly export failure"

#### Scenario: The name outlives the conversation

- **GIVEN** an open sesh the user named "Release notes" before sending a message
- **WHEN** the user closes the sesh and then restarts sesh
- **THEN** its entry in the list still shows "Release notes"

### Requirement: A folder group shows what kind of folder it is

Each folder group SHALL show a folder icon beside its name. When the folder is a git worktree, the group SHALL show a
different icon, and its hover text SHALL say it is a worktree.

#### Scenario: A plain folder

- **GIVEN** closed seshes in the folder "support", which is not a worktree
- **WHEN** the user looks at the list
- **THEN** the "support" group shows the folder icon

#### Scenario: A worktree

- **GIVEN** a closed sesh in a folder that is a git worktree of a repo
- **WHEN** the user looks at the list
- **THEN** that group shows the worktree icon, unlike the repo's own group
- **AND** hovering over its name says it is a worktree

### Requirement: The list has section titles

The list SHALL show a title over each of its sections: "Active" over the open seshes, "Conversations" over the folder groups,
and "Hidden" over the hidden entries and groups. The Hidden title SHALL always show, even when nothing is hidden, at the
bottom of the Conversations panel below every folder group, with the number of hidden entries beside it.

#### Scenario: Nothing hidden

- **GIVEN** nothing has been hidden
- **WHEN** the user looks at the list
- **THEN** it shows "Active" and "Conversations", and the "Hidden" title at the bottom of Conversations with the count 0

#### Scenario: Something hidden

- **GIVEN** the user hid one entry
- **WHEN** the user looks at the list
- **THEN** the "Hidden" title shows below every folder group with the count 1

### Requirement: Hide an entry or a folder group

The user SHALL be able to open a menu on any entry or folder group in the folder groups, with a right-click or from the
keyboard, and pick "Hide". A hidden entry SHALL leave its folder group and show in the Hidden section, under its folder's
name. A hidden folder group SHALL move to the Hidden section with all its entries. Entries' and groups' hover text SHALL
say that a right-click opens the menu, and the help SHALL list the menu's keys.

#### Scenario: Hide one entry

- **GIVEN** the group "support" holds two closed seshes
- **WHEN** the user right-clicks one of them and picks "Hide"
- **THEN** "support" holds the other one only
- **AND** the hidden one shows in the Hidden section under "support"

#### Scenario: Hide a folder group

- **WHEN** the user right-clicks the group "archive-repo" and picks "Hide"
- **THEN** "archive-repo" leaves the folder groups and shows in the Hidden section with all its entries

#### Scenario: From the keyboard

- **GIVEN** an entry has the keyboard focus
- **WHEN** the user presses the menu key
- **THEN** the same menu opens, and the user can pick "Hide" with the arrow keys and Enter

### Requirement: Unhide

The same menu on anything in the Hidden section SHALL offer "Unhide", which SHALL put it back in the folder groups where
it was.

#### Scenario: Unhide an entry

- **GIVEN** a hidden entry from "support", and the Hidden section is expanded
- **WHEN** the user right-clicks it in the Hidden section and picks "Unhide"
- **THEN** it shows in the "support" group again
- **AND** the Hidden title's count goes down by one

### Requirement: Hidden things stay hidden

What is hidden SHALL be kept when sesh is closed and opened again. New conversations in a hidden folder, and new messages
in a hidden conversation, SHALL stay hidden. A hidden entry or a sesh in a hidden folder that the user opens SHALL show in
the Active section while it is open, and SHALL stay in the Hidden section, marked as open.

#### Scenario: After a restart

- **GIVEN** the user hid the group "archive-repo"
- **WHEN** sesh is closed and opened again
- **THEN** "archive-repo" is still in the Hidden section

#### Scenario: Opening a hidden sesh

- **GIVEN** a hidden closed sesh
- **WHEN** the user opens it from the Hidden section
- **THEN** it shows in the Active section and stays in the Hidden section, marked as open
- **AND** after the user closes it, it shows in the Hidden section as a closed sesh

### Requirement: Search covers the Hidden section

Search SHALL narrow the Hidden section the same way as the folder groups, so a hidden entry can be found by its title or
folder. While a search is set, the Hidden title's count SHALL be the number of hidden entries that match. When only
hidden entries match, the folder groups SHALL say so, point at the Hidden title and offer a button that expands the
Hidden section.

#### Scenario: Find a hidden entry

- **GIVEN** a hidden closed sesh titled "Ticket 4821 refund", and the Hidden section is expanded
- **WHEN** the user types "refund"
- **THEN** it shows in the Hidden section

#### Scenario: The count follows the search

- **GIVEN** three hidden entries, one of them titled "Ticket 4821 refund"
- **WHEN** the user types "refund"
- **THEN** the Hidden title's count is 1
- **AND** clearing the search puts it back to 3

#### Scenario: Only hidden entries match

- **GIVEN** the Hidden section is collapsed and only a hidden entry matches "refund"
- **WHEN** the user types "refund"
- **THEN** the folder groups say only hidden entries match and point at the Hidden title below
- **AND** picking their "Show hidden matches" button expands the Hidden section and shows the match

### Requirement: An open sesh stays in its folder group

Every sesh SHALL be listed in its folder group, open or not, in its place by last activity. An open sesh SHALL also be
listed in the Active section. Opening or closing a sesh SHALL NOT move it out of its folder group or into it.

#### Scenario: Opening a sesh from its group

- **GIVEN** a closed sesh listed under "support"
- **WHEN** the user reopens it
- **THEN** it appears in the Active section
- **AND** it is still listed under "support", marked as open

#### Scenario: Every sesh of a folder is open

- **GIVEN** the folder "vault" holds one sesh and nothing else
- **WHEN** that sesh is open
- **THEN** the list still shows the group "vault", listing that sesh as open

### Requirement: Group the Active section by folder

The user SHALL be able to switch the Active section between a flat list of the open seshes, the default, and
open seshes grouped by folder. Grouped, the Active section SHALL use the same folder groups as the Conversations section, each
holding only that folder's open seshes. The open seshes SHALL keep their actions (float, dock, close) in both layouts.
The switch SHALL be in the title bar of the Active section and in Settings. The choice SHALL be kept when sesh is closed
and opened again.

#### Scenario: Group by folder

- **GIVEN** open seshes A and C in "support" and B in "vault", and the Active section is a flat list
- **WHEN** the user switches the Active section to group by folder
- **THEN** the Active section shows a "support" group holding A and C and a "vault" group holding B
- **AND** the Conversations section still lists A, B and C under their folders

#### Scenario: Collapse a group in the Active section

- **GIVEN** the Active section is grouped by folder, with a "support" group holding two open seshes
- **WHEN** the user collapses the "support" group
- **THEN** only its name shows, with a count of two, and the "support" group under Conversations is not collapsed

#### Scenario: The choice is kept

- **GIVEN** the user grouped the Active section by folder
- **WHEN** sesh is closed and opened again
- **THEN** the Active section is still grouped by folder

#### Scenario: From Settings

- **GIVEN** the Active section is a flat list
- **WHEN** the user turns on grouping the Active section by folder in Settings and saves
- **THEN** the Active section is grouped by folder

### Requirement: Every row of an open sesh shows it is open

An open sesh SHALL look the same wherever it is listed, in the Active section, under Pinned, under Conversations and under
Hidden: marked as open with its colour, showing whether its conversation is running or ended, and what its agent is
doing. Each row SHALL say on hover that the sesh is open and that clicking switches to it. The sesh being shown SHALL be
marked on each of its rows.

#### Scenario: Open and closed rows side by side

- **GIVEN** the folder "support" holds an open sesh and a closed sesh
- **WHEN** the user looks at the "support" group under Conversations
- **THEN** the open sesh is marked as open with its colour and its running mark, and the closed sesh is not

#### Scenario: The shown sesh in its folder group

- **GIVEN** two open seshes in "support"
- **WHEN** the user switches to the second one
- **THEN** its rows in the Active section and under "support" are both marked as shown

### Requirement: The Hidden section is always in view

The Hidden title SHALL stay in view at the bottom of the Conversations panel however far the folder groups are scrolled, so
the user never has to scroll to find it. Its hover text SHALL say what it holds, how to expand it and how to hide and
unhide.

#### Scenario: Many folder groups

- **GIVEN** more folder groups than fit in the Conversations panel
- **WHEN** the user looks at the list without scrolling
- **THEN** the Hidden title shows at the bottom of the Conversations panel

#### Scenario: Scrolling the folders

- **GIVEN** more folder groups than fit in the Conversations panel
- **WHEN** the user scrolls the folder groups
- **THEN** the Hidden title stays where it is

### Requirement: Expand and collapse the Hidden section

The Hidden section SHALL be collapsed out of the box, showing only its title. Clicking the title, or pressing Enter or
Space on it, SHALL expand or collapse it. Expanded, the hidden groups SHALL show below the title, scrolling on their
own, apart from the folder groups above. Expanded with nothing hidden, it SHALL say how to hide an entry or a folder.

#### Scenario: Expand

- **GIVEN** the user hid the group "archive-repo" and the Hidden section is collapsed
- **WHEN** the user clicks the Hidden title
- **THEN** "archive-repo" shows below the title with its entries
- **AND** clicking the title again hides them, keeping the title

#### Scenario: From the keyboard

- **GIVEN** the Hidden title has the keyboard focus
- **WHEN** the user presses Enter
- **THEN** the Hidden section expands

#### Scenario: Nothing hidden yet

- **GIVEN** nothing has been hidden
- **WHEN** the user expands the Hidden section
- **THEN** it says that right-clicking an entry or a folder and picking "Hide" moves it here

### Requirement: Share the height between the folders and Hidden

While the Hidden section is expanded, a bar SHALL sit between the folder groups and the Hidden title. Dragging the bar,
or focusing it and pressing the up and down arrow keys, SHALL give one part more height and the other less. Neither
part SHALL get smaller than a few rows. The bar's hover text SHALL say how to use it.

#### Scenario: Drag the bar

- **GIVEN** the Hidden section is expanded
- **WHEN** the user drags the bar up
- **THEN** the hidden groups get taller and the folder groups shorter

#### Scenario: With the keyboard

- **GIVEN** the bar has the keyboard focus
- **WHEN** the user presses the down arrow key
- **THEN** the folder groups get taller and the hidden groups shorter

### Requirement: The Hidden section's layout is kept

Whether the Hidden section is expanded, and how the height is shared between it and the folder groups, SHALL be kept
when sesh is closed and opened again. A saved layout from a version of sesh before this SHALL show the Hidden section
collapsed, keeping everything else it held.

#### Scenario: Kept across a restart

- **GIVEN** the user expanded the Hidden section and made it taller
- **WHEN** sesh is closed and opened again
- **THEN** the Hidden section is expanded and as tall as before

#### Scenario: A layout from before

- **GIVEN** a saved list layout from a version of sesh without a Hidden title at the bottom
- **WHEN** sesh starts
- **THEN** the Hidden section is collapsed, and the list keeps its width, panels, collapsed groups and what was hidden

### Requirement: Collapse the whole list

The user SHALL be able to collapse the whole session list, Active section included, to a thin strip on the left of the
window, with a button at the top right of the list and with a keyboard shortcut. The strip SHALL show one button naming
the list and the number of open seshes; clicking it, or the same shortcut, SHALL expand the list again, as it was
before. The buttons' hover text SHALL say what they do and name the shortcut.

#### Scenario: Collapse

- **GIVEN** two open seshes and the list shown
- **WHEN** the user clicks "Collapse list"
- **THEN** the list is gone and a thin strip shows a "Session list" button with the count 2
- **AND** the shown sesh takes the room the list had

#### Scenario: Expand

- **GIVEN** the list is collapsed
- **WHEN** the user clicks the strip's button
- **THEN** the list is back with its width, panels and groups as before

#### Scenario: With the keyboard

- **GIVEN** the list is shown
- **WHEN** the user presses the collapse shortcut twice
- **THEN** the list collapses and then expands again

#### Scenario: Hidden down to Active, then collapsed

- **GIVEN** the user hid the list down to the Active section
- **WHEN** the user collapses the list and expands it again
- **THEN** only the Active section shows, as before

### Requirement: Working with a collapsed list

Bringing a part of the list into view another way, such as the search shortcut, SHALL expand the list first. Switching
seshes with the keyboard SHALL keep working while the list is collapsed, leaving it collapsed.

#### Scenario: The search shortcut

- **GIVEN** the list is collapsed
- **WHEN** the user presses the search shortcut
- **THEN** the list expands and the keyboard is in the search box

#### Scenario: Switching while collapsed

- **GIVEN** two open seshes and the list collapsed
- **WHEN** the user presses the next sesh shortcut
- **THEN** the other sesh is shown and the list stays collapsed

### Requirement: The collapsed list is kept

Whether the list is collapsed SHALL be kept when sesh is closed and opened again. A saved list layout from a version of
sesh before this SHALL show the list expanded.

#### Scenario: Kept across a restart

- **GIVEN** the user collapsed the list
- **WHEN** sesh is closed and opened again
- **THEN** the list is still collapsed to its strip

#### Scenario: A layout from before

- **GIVEN** a saved list layout from a version of sesh that could not collapse the list
- **WHEN** sesh starts
- **THEN** the list shows expanded, with its saved width, panels and what was hidden

### Requirement: Group the Conversations panel by folder

The Conversations panel SHALL have a switch in its title bar, with a tooltip, to show its entries grouped by folder,
the default, or as one list: every sesh and conversation newest first, each row naming its folder, the Hidden part
too. The switch SHALL light up while on, as the Active panel's does. The choice SHALL be in Settings too and SHALL be
kept when sesh is closed and opened again.

#### Scenario: One list

- **GIVEN** a closed sesh in "support" and a conversation in "vault", the conversation newer
- **WHEN** the user turns grouping off in the Conversations title bar
- **THEN** the panel lists the conversation, then the sesh, with no folder groups
- **AND** each row names its folder

#### Scenario: The switch shows its state

- **GIVEN** grouping is on
- **WHEN** the user looks at the switch
- **THEN** it is lit, and its tooltip says grouping by folder is on and how to turn it off

#### Scenario: Kept after a restart

- **GIVEN** the user turned grouping off
- **WHEN** sesh is closed and opened again
- **THEN** the Conversations panel is still one list

### Requirement: An empty folder group says so

An expanded folder group with nothing to list SHALL say "No conversations in this folder." While a search is typed and
nothing in the folder matches, it SHALL say "No conversations in this folder match the search."

#### Scenario: Empty with a search

- **GIVEN** a pinned folder "support" with two seshes, none titled with "zebra"
- **WHEN** the user types "zebra"
- **THEN** the "support" pin says "No conversations in this folder match the search."

#### Scenario: Empty without a search

- **GIVEN** a pinned folder with no seshes or conversations
- **WHEN** the user looks at the pin
- **THEN** it says "No conversations in this folder."

### Requirement: A folder lists its entries whether it is pinned or not

Pinning SHALL NOT change how a folder shows in Active and Conversations. A pinned folder's group SHALL list its seshes
and conversations in both, and expand and collapse, like the group of a folder that is not pinned. Neither panel SHALL
mark a folder or an entry as pinned.

#### Scenario: A pinned folder under Conversations

- **GIVEN** the user pinned "support", which holds two seshes
- **WHEN** the user looks at the Conversations panel
- **THEN** the "support" group lists both seshes, as it did before it was pinned
- **AND** it shows no pin mark

#### Scenario: A pinned folder in Active

- **GIVEN** the Active panel is grouped by folder, the user pinned "support", and one sesh is open there
- **WHEN** the user looks at the Active panel
- **THEN** the "support" group lists the open sesh, with no pin mark
