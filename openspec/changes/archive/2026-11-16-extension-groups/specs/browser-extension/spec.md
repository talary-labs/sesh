## ADDED Requirements

### Requirement: Showing a sesh collapses the other seshes' groups

While the extension is connected, showing a sesh SHALL collapse the tab groups of every other sesh and expand the shown
sesh's groups, in every window of that browser. Groups that belong to no sesh SHALL be left as they are. This SHALL NOT
bring any browser window forward or take the keyboard from sesh, beyond what switching sesh already does. A group that
cannot be collapsed or expanded SHALL be left as it is, with no message.

#### Scenario: Switching sesh

- **GIVEN** an Edge window holds the group of the sesh "support", open, and the group of the sesh "billing", collapsed
- **WHEN** the user shows "billing" in sesh
- **THEN** the "support" group collapses and the "billing" group expands, and sesh keeps the keyboard

#### Scenario: The owner's own groups

- **GIVEN** an Edge window holds the group of the sesh "support" and a group "Reading" the owner made
- **WHEN** the user shows another sesh
- **THEN** the "support" group collapses and the "Reading" group stays as it is

### Requirement: Move a page to a sesh from the browser

While the extension is connected, right-clicking a web page (an http or https address) in the browser SHALL offer
"Move to sesh", listing every open sesh by name. Picking a sesh SHALL move that page's tab into the sesh's group in the
same window, making a group for the sesh there, named and coloured after it, when it has none in that window. The tab
SHALL then show in that sesh's tab bar, and leave the tab bar of a sesh it was in before.

#### Scenario: Into a group in the same window

- **GIVEN** an Edge window holds the group of the sesh "support" and the owner's own Inbox tab
- **WHEN** the user right-clicks the Inbox page and picks Move to sesh, then "support"
- **THEN** the Inbox tab moves into the "support" group and shows in the sesh's tab bar

#### Scenario: A window without the sesh's group

- **GIVEN** the sesh "support" has no group in the Edge window holding the owner's own Inbox tab
- **WHEN** the user moves the Inbox page to "support"
- **THEN** a new group named "support", in the sesh's colour, holds the Inbox tab in that window, and the tab shows in
  the sesh's tab bar

#### Scenario: From one sesh to another

- **GIVEN** the sesh "support" has a group holding Miro, and the sesh "billing" is open
- **WHEN** the user moves the Miro page to "billing"
- **THEN** Miro leaves the "support" tab bar and shows in the "billing" tab bar

### Requirement: The Move to sesh list follows the seshes

The Move to sesh list SHALL follow seshes opening, closing and being renamed. Two open seshes of the same name SHALL
show their folders' names beside it. Pages that are not web pages SHALL NOT
offer it.

#### Scenario: The list follows the seshes

- **GIVEN** the seshes "support" and "billing" are open
- **WHEN** the user renames "billing" to "invoices" and closes "support"
- **THEN** Move to sesh lists only "invoices"

#### Scenario: Not a web page

- **GIVEN** the extension is connected and a sesh is open
- **WHEN** the user right-clicks the browser's own settings page
- **THEN** the menu has no Move to sesh

#### Scenario: Two seshes of the same name

- **GIVEN** two open seshes are both named "Refund", one in the folder "support" and one in "billing"
- **WHEN** the user right-clicks a web page and opens Move to sesh
- **THEN** the list shows "Refund (support)" and "Refund (billing)"
