## MODIFIED Requirements

### Requirement: Links open in the browser

Web addresses in a conversation SHALL be clickable and SHALL open in the user's default browser. This SHALL include
links the agent shows as other text, and no warning or question SHALL show before a link opens.

#### Scenario: Open a link

- **GIVEN** the agent wrote a web address
- **WHEN** the user Ctrl+clicks it
- **THEN** it opens in the default browser

#### Scenario: Open a link shown as other text

- **GIVEN** the agent wrote a link shown as other text, such as "the guide"
- **WHEN** the user points at it
- **THEN** sesh shows the web address it opens
- **WHEN** the user Ctrl+clicks it
- **THEN** it opens in the default browser, with no warning first
