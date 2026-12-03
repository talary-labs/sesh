## MODIFIED Requirements

### Requirement: Switch between a sesh's tabs

Clicking a tab SHALL show it and give it the keyboard. Each sesh SHALL keep its own tabs and remember which one was shown,
so switching sesh and back shows the same tab. The tab row SHALL show only when the sesh has a terminal or a Markdown
tab.

#### Scenario: Back to the conversation

- **GIVEN** a sesh showing Terminal 1
- **WHEN** the user clicks the "Claude" tab
- **THEN** the conversation shows and takes the keyboard, and Terminal 1 keeps running

#### Scenario: Tabs belong to their sesh

- **GIVEN** sesh A shows Terminal 1 and sesh B has no terminals and no Markdown tabs
- **WHEN** the user switches to B and back to A
- **THEN** B shows no tab row, and A shows Terminal 1 again
