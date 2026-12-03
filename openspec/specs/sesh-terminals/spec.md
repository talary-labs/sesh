# sesh-terminals Specification

## Purpose
Extra terminals inside a sesh, shown as tabs beside its conversation, so the user can run commands for the task without
leaving the sesh.

## Requirements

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

### Requirement: Find the installed shells

sesh SHALL find the shells installed on the computer: on Windows, PowerShell 7, Windows PowerShell, Command Prompt, Git
Bash and WSL, each when it is installed; elsewhere, the shells the system lists, with the user's own shell first.

#### Scenario: Only what is installed

- **GIVEN** a Windows computer with PowerShell 7, Windows PowerShell, Command Prompt and Git Bash, and no WSL
- **WHEN** the user opens the list of shells
- **THEN** it lists those four shells, and not WSL

### Requirement: Choose the default shell

Settings SHALL have a default shell for new terminals, chosen from the shells found, with a line saying what it does.
Until the user chooses one, the default SHALL be PowerShell 7 when it is installed, else Windows PowerShell, and
elsewhere the user's own shell. The "+" SHALL open the default shell, and the terminal's tab SHALL name its shell in
its tooltip.

#### Scenario: The default shell

- **GIVEN** Git Bash is the default shell in Settings
- **WHEN** the user clicks "+"
- **THEN** the new terminal runs Git Bash, and its tab's tooltip says so

### Requirement: Open a terminal with another shell

The tab bar's "+" menu SHALL list every shell found, each with a tooltip. Picking one SHALL open a terminal with that
shell, without changing the default.

#### Scenario: Another shell for one terminal

- **GIVEN** PowerShell 7 is the default shell and Command Prompt is installed
- **WHEN** the user opens the "+" menu and picks Command Prompt
- **THEN** the new terminal runs Command Prompt, and the default shell stays PowerShell 7

### Requirement: A default shell that is gone

When the chosen default shell is no longer installed, new terminals SHALL use the default sesh would choose by itself,
and Settings SHALL say that the chosen shell was not found.

#### Scenario: The default shell is gone

- **GIVEN** Git Bash was the default shell and has since been removed from the computer
- **WHEN** the user clicks "+"
- **THEN** the new terminal runs the shell sesh would choose by itself, and Settings says that Git Bash was not found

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

### Requirement: Close a terminal tab

Each terminal tab SHALL have a close button. Closing it SHALL end the terminal, after asking when a command may still be
running in it. When the terminal's shell exits by itself, its tab SHALL close. The conversation tab SHALL NOT be closable
this way.

#### Scenario: Close an idle terminal

- **GIVEN** Terminal 1 waits at its prompt
- **WHEN** the user clicks its close button
- **THEN** the tab closes without a question and the conversation shows

#### Scenario: The shell exits

- **WHEN** the user types "exit" in Terminal 1
- **THEN** Terminal 1's tab closes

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

### Requirement: Closing a sesh closes its terminals

Closing a sesh SHALL end its terminals and close any of their floating windows. sesh SHALL ask first when the
conversation or a terminal may still be running something. Resuming the sesh later SHALL open its conversation only.

#### Scenario: Close a sesh with a terminal

- **GIVEN** a sesh with Terminal 1 at its prompt and its conversation still running
- **WHEN** the user closes the sesh
- **THEN** sesh asks once, and when the user confirms, the sesh and Terminal 1 close

#### Scenario: Resume

- **GIVEN** a closed sesh that had Terminal 1
- **WHEN** the user resumes it
- **THEN** it opens with its conversation and no terminal tabs
