## MODIFIED Requirements

### Requirement: The list has section titles

The list SHALL show a title over each of its sections: "Active" over the open seshes, "Folders" over the folder groups,
and "Hidden" over the hidden entries and groups. The Hidden title SHALL always show, even when nothing is hidden, at the
bottom of the Folders panel below every folder group, with the number of hidden entries beside it.

#### Scenario: Nothing hidden

- **GIVEN** nothing has been hidden
- **WHEN** the user looks at the list
- **THEN** it shows "Active" and "Folders", and the "Hidden" title at the bottom of Folders with the count 0

#### Scenario: Something hidden

- **GIVEN** the user hid one entry
- **WHEN** the user looks at the list
- **THEN** the "Hidden" title shows below every folder group with the count 1

### Requirement: Unhide

The same menu on anything in the Hidden section SHALL offer "Unhide", which SHALL put it back in the folder groups where
it was.

#### Scenario: Unhide an entry

- **GIVEN** a hidden entry from "support", and the Hidden section is expanded
- **WHEN** the user right-clicks it in the Hidden section and picks "Unhide"
- **THEN** it shows in the "support" group again
- **AND** the Hidden title's count goes down by one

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

## ADDED Requirements

### Requirement: The Hidden section is always in view

The Hidden title SHALL stay in view at the bottom of the Folders panel however far the folder groups are scrolled, so
the user never has to scroll to find it. Its hover text SHALL say what it holds, how to expand it and how to hide and
unhide.

#### Scenario: Many folder groups

- **GIVEN** more folder groups than fit in the Folders panel
- **WHEN** the user looks at the list without scrolling
- **THEN** the Hidden title shows at the bottom of the Folders panel

#### Scenario: Scrolling the folders

- **GIVEN** more folder groups than fit in the Folders panel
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
