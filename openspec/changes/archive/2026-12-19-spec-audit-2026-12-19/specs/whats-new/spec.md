## ADDED Requirements

### Requirement: A picture is loaded again once each time sesh runs

sesh SHALL load a picture of a note again the first time it is shown after sesh starts, so a picture that was retaken
or repaired since replaces the copy sesh keeps. With no connection, the copy SHALL show.

#### Scenario: A picture retaken since the last load

- **GIVEN** sesh keeps a copy of a note's picture, and the picture in the repo has been retaken since
- **WHEN** sesh is started again with a connection and the user chooses that note
- **THEN** the retaken picture shows, and it is the copy sesh keeps from then on

#### Scenario: No connection

- **GIVEN** sesh keeps a copy of a note's picture, and there is no connection
- **WHEN** the user chooses that note
- **THEN** the copy of the picture shows
