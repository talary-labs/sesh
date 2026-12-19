# sesh-markdown Specification

## Purpose

Markdown files as tabs of a sesh: opening one, how it is shown, how the tab follows its file, links and pictures,
floating, and that nothing in a file runs.

## Requirements

### Requirement: Open a Markdown file in a sesh

The tab bar's "+" menu SHALL have a "Markdown file" item, with a tooltip naming its keyboard shortcut, that lets the
user pick a Markdown file, starting in the sesh's folder, and opens it as a new tab at the end of the tab bar, and shows
it. The tab SHALL be named after the file, and its tooltip SHALL give the file's full path. The user SHALL be able to
open several Markdown files in one sesh, including files outside its folder.

#### Scenario: Open a plan

- **GIVEN** a shown sesh in a folder that holds "plan.md"
- **WHEN** the user picks "Markdown file" in the "+" menu and then "plan.md"
- **THEN** a tab named "plan.md" opens in the sesh and is shown, with the file formatted

#### Scenario: The picker starts in the sesh's folder

- **GIVEN** a shown sesh in a folder named "support"
- **WHEN** the user picks "Markdown file" in the "+" menu
- **THEN** the file picker opens in the "support" folder and offers Markdown files

#### Scenario: Cancel

- **WHEN** the user picks "Markdown file" in the "+" menu and cancels the picker
- **THEN** no tab opens and the shown tab stays as it was

#### Scenario: A file already open

- **GIVEN** a sesh with a tab showing "plan.md"
- **WHEN** the user opens "plan.md" again in the same sesh
- **THEN** no second tab opens and the existing "plan.md" tab is shown

### Requirement: Markdown is shown formatted

A Markdown tab SHALL show the file formatted: headings, paragraphs, emphasis, lists, task lists, tables, quotes, code
blocks and links, in a readable width, following sesh's light or dark look. A long file SHALL scroll. The text SHALL be
selectable and copyable.

#### Scenario: A table and a task list

- **GIVEN** a Markdown file with a heading, a table and a task list with one ticked item
- **WHEN** the user opens it in a sesh
- **THEN** the heading, the table with its rows and columns, and the task list with one ticked item are shown formatted

#### Scenario: Copy text

- **GIVEN** a Markdown tab
- **WHEN** the user selects a paragraph and copies it
- **THEN** the paragraph's text is on the clipboard

### Requirement: The tab follows the file

A Markdown tab SHALL update by itself within about a second when its file changes on disk, keeping the user's place in
the file as far as the new content allows. This SHALL hold however the file is saved, including a save that puts a new
file in its place with the same size and time as the old one. A change that leaves the file's text as it is SHALL NOT
reload the tab or its pictures. When the file is deleted or moved away, the tab SHALL stay and say in plain
words that the file cannot be found, with its path, and SHALL show the file again when it comes back. A file that cannot
be read, or is too large to show, SHALL be reported in the tab in plain words.

#### Scenario: The agent edits the file

- **GIVEN** a sesh shows "plan.md" in a Markdown tab
- **WHEN** the agent adds a section to "plan.md"
- **THEN** the new section appears in the tab without the user doing anything

#### Scenario: A save replaces the file

- **GIVEN** a Markdown tab shows "plan.md" with the text "old"
- **WHEN** an editor saves by putting a new file with the text "new" in its place, with the same size and time
- **THEN** the tab shows "new"

#### Scenario: The place is kept

- **GIVEN** the user has scrolled halfway down a long Markdown file
- **WHEN** a line near the end of the file changes
- **THEN** the tab still shows the part of the file the user was reading

#### Scenario: The file is deleted and comes back

- **GIVEN** a Markdown tab shows "notes.md"
- **WHEN** "notes.md" is deleted
- **THEN** the tab says the file cannot be found, with its path
- **WHEN** "notes.md" is created again
- **THEN** the tab shows its new content

#### Scenario: A very large file

- **WHEN** the user opens a Markdown file far larger than any document a person reads
- **THEN** the tab says the file is too large to show, with its size, and sesh keeps working

### Requirement: Nothing in a Markdown file runs

sesh SHALL treat a Markdown file as untrusted. Nothing in it SHALL run. Embedded web content (raw HTML) SHALL NOT be
drawn; it SHALL show as text.

#### Scenario: A script in the file

- **GIVEN** a Markdown file holding a script, and a link whose address is a script
- **WHEN** the user opens the file and clicks the link
- **THEN** nothing runs, and the script shows as text

### Requirement: Links in a Markdown file

A link to a web page SHALL open as a web window of the sesh when clicked. A link to another Markdown file SHALL open
that file as a Markdown tab of the sesh. A link to a heading in the same file SHALL scroll to it. Other links SHALL NOT
open anything, and their tooltip SHALL say so.

#### Scenario: A web link

- **GIVEN** a Markdown tab with a link to a pull request
- **WHEN** the user clicks the link
- **THEN** the pull request opens as a web window of the sesh
- **AND** the Markdown tab stays as it was

#### Scenario: A link to another Markdown file

- **GIVEN** "plan.md" links to "notes/design.md" beside it
- **WHEN** the user clicks the link
- **THEN** "design.md" opens as a Markdown tab of the sesh and is shown

### Requirement: Pictures in a Markdown file

A picture SHALL show only when it is a picture file inside the Markdown file's own folder (or below it) or the sesh's
folder (or below it). Any other picture, including pictures from the web, SHALL show as its description instead.

#### Scenario: A picture beside the file

- **GIVEN** "plan.md" shows "diagram.png" from its own folder
- **WHEN** the user opens "plan.md"
- **THEN** the picture is shown

#### Scenario: A picture from elsewhere

- **GIVEN** a Markdown file shows a picture from the web and a picture from a folder outside both its own folder and
  the sesh's folder
- **WHEN** the user opens it
- **THEN** neither picture is loaded, and each shows its description instead

### Requirement: Switch to and close a Markdown tab

A Markdown tab SHALL behave like a sesh's other tabs: clicking it, or moving between tabs with the keyboard, shows it;
each sesh remembers which tab it showed. Each Markdown tab SHALL have a close button that closes it without asking, and
leaves the file as it is.

#### Scenario: Close a Markdown tab

- **GIVEN** a sesh showing a Markdown tab for "plan.md"
- **WHEN** the user clicks its close button
- **THEN** the tab closes without a question, the conversation shows, and "plan.md" is unchanged on disk

#### Scenario: Tabs belong to their sesh

- **GIVEN** sesh A shows a Markdown tab and sesh B has only its conversation
- **WHEN** the user switches to B and back to A
- **THEN** B shows only its conversation's tab, and A shows its Markdown tab again

### Requirement: Show a Markdown file in the file manager

Each Markdown tab SHALL have a button, in the tab bar and in the tab list menu, that shows the tab's file in the
system's file manager, in its folder and selected. Its tooltip SHALL name the file manager. When the file no longer
exists, the button SHALL open nothing and sesh SHALL tell the user that the file cannot be found.

#### Scenario: Show a plan in File Explorer

- **GIVEN** a sesh with a Markdown tab for "C:\work\plan.md"
- **WHEN** the user clicks the tab's "Show in File Explorer" button
- **THEN** File Explorer opens "C:\work" with "plan.md" selected

#### Scenario: The file was deleted

- **GIVEN** a sesh with a Markdown tab whose file was deleted
- **WHEN** the user clicks the tab's "Show in File Explorer" button
- **THEN** nothing opens and sesh says the file cannot be found

### Requirement: Float a Markdown tab

The float button on a Markdown tab, or the float shortcut while it is shown, SHALL float it in a window of its own,
named after the file and the sesh, and it SHALL keep following its file there. It SHALL dock back from the float button
on its tab, the shortcut, or by closing its window, like a floating terminal tab.

#### Scenario: Float and dock back

- **GIVEN** a sesh with a Markdown tab for "plan.md"
- **WHEN** the user clicks the float button on its tab
- **THEN** "plan.md" shows in its own window, named after "plan.md" and the sesh
- **WHEN** the file changes on disk
- **THEN** the floating window shows the change
- **WHEN** the user closes the floating window
- **THEN** the Markdown tab is back in the main window

### Requirement: Closing a sesh closes its Markdown tabs

Closing a sesh SHALL close its Markdown tabs and any of their floating windows, without asking about them. Resuming the
sesh later from the session list SHALL open its conversation only.

#### Scenario: Close a sesh with a Markdown tab

- **GIVEN** a sesh with a Markdown tab and no running conversation or terminal
- **WHEN** the user closes the sesh
- **THEN** the sesh and its Markdown tab close without a question

### Requirement: Two saves right after each other are both shown

A Markdown tab SHALL show the text of the last save when its file is saved twice right after each other, also when the
second save leaves the file's size and time as the first left them.

#### Scenario: Two saves of the same size

- **GIVEN** a Markdown tab shows "plan.md"
- **WHEN** the file is saved with the text "# One", and at once again with the text "# Two", which has the same size
- **THEN** the tab shows "# Two" within a few seconds
