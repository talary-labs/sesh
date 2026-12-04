# sesh-launch Specification

## Purpose
Starting a sesh in any folder and keeping track of the agent conversation it holds, so a sesh is always one task with
one conversation at its heart, whatever kind of folder it runs in.

## Requirements

### Requirement: Start a sesh in any folder

sesh SHALL let the user start a sesh by choosing a folder. Any folder the user can open SHALL be accepted, whether or
not it is a git repo, and sesh SHALL NOT ask for a branch, a remote or any other git detail.

#### Scenario: A plain folder

- **GIVEN** a folder that is not a git repo, such as a support folder
- **WHEN** the user starts a sesh in it
- **THEN** a sesh opens with a new conversation running in that folder

#### Scenario: A subfolder of a repo

- **GIVEN** a folder inside a git repo, below the repo's top folder
- **WHEN** the user starts a sesh in it
- **THEN** the conversation runs in that subfolder, not in the repo's top folder

#### Scenario: A root folder above many repos

- **GIVEN** a folder that holds many repos
- **WHEN** the user starts a sesh in it
- **THEN** the conversation runs in that folder and sesh shows no repo or branch details

#### Scenario: The user cancels the folder choice

- **WHEN** the user starts choosing a folder and then cancels
- **THEN** no sesh is started

### Requirement: A new sesh starts a new conversation

Starting a sesh SHALL start a new agent conversation in the sesh's folder, using the user's own agent settings for that
folder. The conversation SHALL appear in the sesh without any further step from the user.

#### Scenario: The conversation is ready

- **WHEN** a sesh is started
- **THEN** the agent's conversation appears in the sesh and accepts the user's first message

#### Scenario: The folder's own instructions apply

- **GIVEN** a folder with its own agent instructions, such as a support folder that describes how support work is done
- **WHEN** a sesh is started in it
- **THEN** the conversation follows that folder's instructions, as it would if started by hand in that folder

### Requirement: A sesh knows the conversation it holds

sesh SHALL know which conversation each sesh holds, from the moment the sesh starts. A conversation started in sesh SHALL
remain an ordinary agent conversation that can also be opened outside sesh.

#### Scenario: Identified from the start

- **WHEN** a sesh is started
- **THEN** sesh records which conversation the sesh holds before the user sends a first message

#### Scenario: Opened outside sesh

- **GIVEN** a conversation that was started in a sesh and has ended
- **WHEN** the user resumes that conversation from a plain terminal
- **THEN** the conversation opens with its full history

### Requirement: A replaced conversation stays in the sesh

When the conversation inside a sesh is cleared or replaced by a new one in the same terminal, the sesh SHALL hold the new
conversation from then on. The sesh SHALL keep its folder and its place among the open seshes, and SHALL still know the
conversation it held before.

#### Scenario: The user clears the conversation

- **GIVEN** a sesh holding conversation 1
- **WHEN** the user clears the conversation and the agent starts conversation 2 in the same terminal
- **THEN** the sesh holds conversation 2
- **AND** the sesh still knows it held conversation 1 before

### Requirement: The agent must be available

When the agent is not installed, or cannot be started, sesh SHALL say so in plain words when the user tries to start a
sesh, and SHALL say how to fix it. sesh SHALL NOT leave an empty or broken sesh behind.

#### Scenario: Agent not installed

- **GIVEN** the agent is not installed on the machine
- **WHEN** the user starts a sesh
- **THEN** sesh says the agent was not found and how to install it
- **AND** no sesh is left open

#### Scenario: The folder is gone

- **GIVEN** a folder was chosen and then deleted or disconnected before the sesh started
- **WHEN** the sesh starts
- **THEN** sesh says the folder cannot be opened and no sesh is left open

### Requirement: A sesh shows when its conversation ends

When the conversation in a sesh ends, because the user quit the agent or the agent stopped, the sesh SHALL stay open and
show that the conversation has ended, so the user can read what was there. The sesh SHALL offer to resume the
conversation in place. Resuming SHALL keep the sesh's other tabs as they are.

#### Scenario: The user quits the agent

- **GIVEN** a sesh with a running conversation
- **WHEN** the user quits the agent from inside the conversation
- **THEN** the sesh stays open, shows the conversation's last screen, and shows that it has ended

#### Scenario: The agent stops unexpectedly

- **GIVEN** a sesh with a running conversation
- **WHEN** the agent stops on its own
- **THEN** the sesh shows that the conversation ended unexpectedly

#### Scenario: The user resumes an ended conversation

- **GIVEN** a sesh whose conversation has ended, with another terminal open
- **WHEN** the user chooses to resume the conversation
- **THEN** the same conversation runs again in the sesh with its history
- **AND** the other terminal is still open and running

#### Scenario: The ended conversation runs elsewhere

- **GIVEN** a sesh whose conversation has ended, and the user then resumed that conversation outside sesh
- **WHEN** the user chooses to resume the conversation in the sesh
- **THEN** sesh says the conversation runs outside sesh and leaves the sesh as it was
