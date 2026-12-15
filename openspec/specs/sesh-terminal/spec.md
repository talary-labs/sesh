# sesh-terminal Specification

## Purpose
How a sesh's conversation is shown and used inside sesh, so working with the agent there is at least as pleasant as in
Windows Terminal: sharp text, full colour, familiar copy and paste, and working links.

## Requirements

### Requirement: The conversation looks as it does in a good terminal

A sesh SHALL show its conversation with sharp text, full colour, correct box-drawing and emoji, and smooth scrolling, so
the agent's screens look as they do in Windows Terminal.

#### Scenario: A long reply scrolls smoothly

- **GIVEN** the agent is writing a long reply
- **WHEN** the user scrolls back through it
- **THEN** the text stays sharp and scrolling does not stutter

#### Scenario: Colours and frames

- **WHEN** the agent shows a coloured diff or a framed panel
- **THEN** the colours and frame lines appear as they do in Windows Terminal

### Requirement: Font and size of the user's choice

The user SHALL be able to choose the font and the text size used for conversations. The choice SHALL apply to every open
sesh at once and SHALL be kept for next time. The user SHALL also be able to make the text bigger or smaller with the
keyboard.

#### Scenario: Changing the font

- **GIVEN** two open seshes
- **WHEN** the user picks a different font
- **THEN** both seshes show the new font straight away

#### Scenario: Zoom with the keyboard

- **WHEN** the user presses the zoom-in shortcut
- **THEN** the text in the shown sesh gets bigger

#### Scenario: The choice is kept

- **GIVEN** the user picked a font and size
- **WHEN** sesh is closed and opened again
- **THEN** new seshes use that font and size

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

### Requirement: Links open in the browser

Web addresses in a conversation SHALL be clickable and SHALL open as a web window of the sesh, or in the user's default
browser when "Pages the agent opens" is "Never open in sesh" or the sesh cannot take the page. A link whose page is
already open in the sesh SHALL bring that page forward instead of opening it again. This SHALL include links the agent
shows as other text, and no warning or question SHALL show before a link opens, also with "Ask first".

#### Scenario: Open a link

- **GIVEN** the agent wrote a web address
- **WHEN** the user Ctrl+clicks it
- **THEN** it opens as a web window of the sesh

#### Scenario: Open a link shown as other text

- **GIVEN** the agent wrote a link shown as other text, such as "the guide"
- **WHEN** the user points at it
- **THEN** sesh shows the web address it opens
- **WHEN** the user Ctrl+clicks it
- **THEN** it opens as a web window of the sesh, with no warning first

#### Scenario: Ask first does not ask about a click

- **GIVEN** "Pages the agent opens" is "Ask first"
- **WHEN** the user Ctrl+clicks a link
- **THEN** it opens as a web window of the sesh with no question

#### Scenario: Never open in sesh

- **GIVEN** "Pages the agent opens" is "Never open in sesh"
- **WHEN** the user Ctrl+clicks a link
- **THEN** it opens in the default browser

#### Scenario: The page is already open

- **GIVEN** the sesh has a web window showing the link's page
- **WHEN** the user Ctrl+clicks the link
- **THEN** that web window comes forward and no second one opens

### Requirement: The conversation fits the window

When sesh's window or the sesh's area changes size, the conversation SHALL reflow to fit, and the agent SHALL be told the
new size so its own screens line up.

#### Scenario: Resizing the window

- **GIVEN** a sesh is shown
- **WHEN** the user makes sesh's window narrower
- **THEN** the conversation reflows to the new width and the agent's panels still line up

### Requirement: Keyboard goes to the conversation

When a sesh is shown, typing SHALL go to its conversation, including keys the agent uses such as Escape, Tab, arrow keys
and Shift+Enter. sesh's own shortcuts SHALL NOT take keys the agent needs.

#### Scenario: Escape reaches the agent

- **GIVEN** the agent is working
- **WHEN** the user presses Escape
- **THEN** the agent receives Escape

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
