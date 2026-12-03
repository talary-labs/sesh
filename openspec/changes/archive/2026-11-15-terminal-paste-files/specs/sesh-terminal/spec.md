## MODIFIED Requirements

### Requirement: Copy and paste the way Windows users expect

With text selected, Ctrl+C SHALL copy it. With nothing selected, Ctrl+C SHALL reach the agent as an interrupt. Ctrl+V
SHALL paste. Ctrl+Shift+C and Ctrl+Shift+V SHALL also copy and paste. Right-click SHALL offer copy and paste, and its
Paste SHALL do what Ctrl+V does. A paste SHALL use, in this order: the text on the clipboard; else the full paths of
the files on the clipboard; else the agent's own key for pasting the clipboard image, as a plain terminal on the same
computer sends it. Ctrl+V and Ctrl+Shift+V SHALL read the clipboard as the key is pressed, so a tool that presses the key
and then puts the previous clipboard back still gets its own text pasted. This SHALL hold in every terminal tab.

#### Scenario: Copy a selection

- **GIVEN** the user selected some of the agent's text
- **WHEN** the user presses Ctrl+C
- **THEN** the text is copied and the agent is not interrupted

#### Scenario: Interrupt the agent

- **GIVEN** nothing is selected and the agent is working
- **WHEN** the user presses Ctrl+C
- **THEN** the agent receives the interrupt

#### Scenario: Paste several lines

- **WHEN** the user pastes several lines of text
- **THEN** the agent receives them as one pasted block, not as separate messages

#### Scenario: Text pasted by a dictation tool that puts the old clipboard back

- **GIVEN** a dictation or snippet tool put its text on the clipboard
- **WHEN** the tool presses Ctrl+V in a sesh terminal and puts the previous clipboard back straight after
- **THEN** the agent receives the tool's text, not the previous clipboard

#### Scenario: Paste copied files

- **GIVEN** the user copied two files in the file manager, one with a space in its path
- **WHEN** the user presses Ctrl+V in a sesh terminal
- **THEN** the agent receives both full paths as one pasted block, separated by a space, the one with a space in
  double quotes

#### Scenario: Paste an image

- **GIVEN** the clipboard holds an image and no text or files, such as a screenshot
- **WHEN** the user presses Ctrl+V in a sesh terminal
- **THEN** the agent receives its own key for pasting the clipboard image, so it can attach the image

#### Scenario: Paste from the menu

- **GIVEN** the clipboard holds an image and no text or files
- **WHEN** the user right-clicks the terminal and chooses Paste
- **THEN** the agent receives the same key as for Ctrl+V

## ADDED Requirements

### Requirement: Drop files onto a terminal

Dropping files onto a terminal SHALL paste their full paths as one block, separated by spaces, quoted as the
requirement on pasted paths says, and give the terminal the keyboard. Dropping text SHALL paste the text. While files or text are
dragged over a terminal, it SHALL show a mark saying what a drop does. A file dropped anywhere else in sesh SHALL NOT
open in the window. Paths with control characters SHALL NOT be typed.

#### Scenario: Drop a file

- **WHEN** the user drags a file from the file manager and drops it on a sesh terminal
- **THEN** the agent receives the file's full path as one pasted block
- **AND** the terminal has the keyboard

#### Scenario: See where a drop goes

- **WHEN** the user drags files over a terminal
- **THEN** the terminal shows a mark saying the drop pastes the file paths
- **AND** the mark goes when the files leave the terminal or are dropped

#### Scenario: Drop elsewhere

- **WHEN** the user drops a file on the session list
- **THEN** sesh stays as it was and does not open the file

#### Scenario: Rearranging the list still works

- **WHEN** the user drags a list panel or a pin to a new place
- **THEN** it moves as before

### Requirement: Pasted paths never run anything

A path that a paste or a drop types SHALL be quoted when it holds a space or a character a shell treats specially, in
a way that cmd, PowerShell and bash all read as one plain word, so pressing Enter never runs any part of it. A path that
no such quoting makes safe SHALL NOT be typed.

#### Scenario: Drop a file whose name could run a command

- **GIVEN** a file whose name holds a character a shell acts on, such as `a;calc.png` or `$(id).png`
- **WHEN** the user drops it on a terminal running a shell and presses Enter
- **THEN** the shell reads the whole path as one word and runs nothing from the name

#### Scenario: A name no quoting makes safe

- **GIVEN** a file whose name needs both quote kinds, such as `it's $HOME.png`
- **WHEN** the user drops it on a terminal
- **THEN** its path is not typed
