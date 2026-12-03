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

#### Scenario: Paste from the clipboard history

- **GIVEN** the user opened the Windows clipboard history (Win+V) while a sesh terminal had the keyboard
- **WHEN** the user chooses an item
- **THEN** the agent receives that item's text as one pasted block
