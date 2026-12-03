## MODIFIED Requirements

### Requirement: Open a terminal in a sesh

The tab bar's "+" menu SHALL list a new terminal with the default shell, marked as the default and naming its keyboard
shortcut. Picking it, or pressing the shortcut, SHALL open a new terminal in the sesh's folder as a new tab at the end
of the tab bar, and show it. The user SHALL be able to open several terminals in one sesh.

#### Scenario: First terminal

- **GIVEN** a shown sesh in a folder named "support" with only its conversation
- **WHEN** the user picks the default shell in the "+" menu
- **THEN** the tab bar shows "Claude" and "Terminal 1", and Terminal 1 is shown, ready in the "support" folder

#### Scenario: A second terminal

- **GIVEN** a sesh with Terminal 1
- **WHEN** the user presses the new terminal shortcut
- **THEN** Terminal 2 opens as a third tab and is shown

### Requirement: Open a terminal with another shell

The tab bar's "+" menu SHALL list every shell found, each with a tooltip. Picking one SHALL open a terminal with that
shell, without changing the default.

#### Scenario: Another shell for one terminal

- **GIVEN** PowerShell 7 is the default shell and Command Prompt is installed
- **WHEN** the user opens the "+" menu and picks Command Prompt
- **THEN** the new terminal runs Command Prompt, and the default shell stays PowerShell 7

### Requirement: Switch between a sesh's tabs

Clicking a tab SHALL show it and give it the keyboard. The keyboard shortcuts for the next and previous tab SHALL move
between the tabs that show inside sesh, skipping web pages, which show in their own browser windows. Each sesh SHALL keep
its own tabs and remember which one was shown, so switching sesh and back shows the same tab.

#### Scenario: Back to the conversation

- **GIVEN** a sesh showing Terminal 1
- **WHEN** the user clicks the "Claude" tab
- **THEN** the conversation shows and takes the keyboard, and Terminal 1 keeps running

#### Scenario: The keys skip web pages

- **GIVEN** a sesh with the tabs "Claude", "notion.so" and "Terminal 1", showing Terminal 1
- **WHEN** the user presses the next tab shortcut
- **THEN** the conversation is shown
- **AND** the notion.so window is not brought forward

#### Scenario: Tabs belong to their sesh

- **GIVEN** sesh A shows Terminal 1 and sesh B has no terminals and no Markdown tabs
- **WHEN** the user switches to B and back to A
- **THEN** B shows only its conversation's tab, and A shows Terminal 1 again

### Requirement: Float a tab on its own

Each terminal's tab, like the conversation's, SHALL have its own float button. The float shortcut SHALL float the shown
tab. Floating the conversation SHALL NOT take the sesh's terminals with it. A floating terminal SHALL dock back from the
float button on its tab, the shortcut, the notice in its place or by closing its window, like a floating conversation.

#### Scenario: Float a terminal

- **GIVEN** a sesh with Terminal 1
- **WHEN** the user clicks the float button on Terminal 1's tab
- **THEN** Terminal 1 opens in its own window, named after the sesh and the terminal, and keeps its screen and history

#### Scenario: Float the conversation only

- **GIVEN** a sesh with Terminal 1
- **WHEN** the user clicks the float button on the conversation's tab
- **THEN** the conversation floats, and Terminal 1 stays as a tab in the main window
