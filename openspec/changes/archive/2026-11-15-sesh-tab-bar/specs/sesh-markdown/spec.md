## MODIFIED Requirements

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
