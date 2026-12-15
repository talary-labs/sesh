## MODIFIED Requirements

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
