# Spec Delta

## Purpose

How a sesh's conversation is shown and used inside sesh, so working with the agent there is at least as pleasant as in
Windows Terminal: sharp text, full colour, familiar copy and paste, and working links.

## ADDED Requirements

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
SHALL paste. Ctrl+Shift+C and Ctrl+Shift+V SHALL also copy and paste. Right-click SHALL offer copy and paste.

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

### Requirement: Links open in the browser

Web addresses in a conversation SHALL be clickable and SHALL open in the user's default browser.

#### Scenario: Open a link

- **GIVEN** the agent wrote a web address
- **WHEN** the user Ctrl+clicks it
- **THEN** it opens in the default browser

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
