# agent-waits Specification

## Purpose

The agent telling sesh that it waits for work outside this computer: how it says so, how long a wait may last, what
ends it, and what the agent is told back.

## Requirements

### Requirement: The agent declares a wait

A program in a sesh, such as its agent, SHALL be able to tell sesh that the sesh waits for something outside this PC,
with a time and optionally what it waits for. The time SHALL be given in minutes or hours; a number alone means
minutes. A sesh has at most one wait: a new one replaces the one before.

#### Scenario: A new wait replaces the old one

- **GIVEN** a sesh waiting for "CI run" until 14:30
- **WHEN** its agent declares a wait of 20 minutes for "deploy"
- **THEN** the sesh waits for "deploy" only, until 20 minutes from now

#### Scenario: A time sesh cannot read

- **WHEN** the agent declares a wait of "soon"
- **THEN** the command says how to give the time, fails, and nothing changes

#### Scenario: A wait shorter than a minute

- **WHEN** the agent declares a wait of half a minute
- **THEN** the command says how to give the time, fails, and nothing changes

#### Scenario: The conversation is not running

- **GIVEN** a sesh whose conversation has ended
- **WHEN** a program in it declares a wait
- **THEN** it is told that sesh cannot count a wait while the conversation is not running, the command fails, and the
  sesh does not wait

### Requirement: The answer tells the agent what sesh made of the wait

The answer to a declared wait SHALL say until when sesh counts the wait, whether the time was cut to the longest
allowed, and whether this sesh keeps the PC awake while it waits. When it does not, the answer SHALL say that the user
can turn that on with the sesh's keep-awake switch or the setting.

#### Scenario: The agent waits for a CI run

- **GIVEN** a sesh chosen to keep the PC awake, and the longest wait set to 2 hours
- **WHEN** its agent declares a wait of 90 minutes for "CI run on GitHub"
- **THEN** the answer says sesh counts the wait until 90 minutes from now, and that the PC stays awake until then

#### Scenario: A sesh not chosen

- **GIVEN** a sesh not chosen to keep the PC awake, and the setting off
- **WHEN** its agent declares a wait of 30 minutes
- **THEN** the answer says sesh counts the sesh as waiting until 30 minutes from now, that the PC may sleep meanwhile,
  and that the sesh's keep-awake switch or the setting keeps it awake

### Requirement: The longest wait is a setting

The settings SHALL have an option for the longest time one wait may last, from a few fixed choices between 30 minutes
and 12 hours, 2 hours by default, with help saying what it is for. A wait declared for longer SHALL be cut to it, and a
wait declared without a time SHALL last that long.

#### Scenario: A wait longer than allowed

- **GIVEN** the longest wait set to 2 hours
- **WHEN** the agent declares a wait of 5 hours
- **THEN** sesh counts the wait for 2 hours, and the answer says the time was cut to the longest allowed

#### Scenario: A wait without a time

- **GIVEN** the longest wait set to 4 hours
- **WHEN** the agent declares a wait without a time
- **THEN** sesh counts the wait for 4 hours

### Requirement: A wait ends

A wait SHALL end when its time is up, when the agent says it is over, when the user ends it, when the sesh's
conversation ends, and when the sesh closes. A wait SHALL survive a restart of sesh while the sesh's conversation keeps
running, unless its time ran out meanwhile.

#### Scenario: The agent says the wait is over

- **GIVEN** a sesh that waits
- **WHEN** its agent says the wait is over
- **THEN** the sesh no longer waits, and the answer says so

#### Scenario: Nothing to end

- **GIVEN** a sesh that does not wait
- **WHEN** its agent says the wait is over
- **THEN** the answer says there was no wait to end

#### Scenario: The time is up

- **GIVEN** a sesh that waits until 14:30
- **WHEN** 14:30 passes
- **THEN** the sesh no longer waits

#### Scenario: The conversation ends

- **GIVEN** a sesh that waits
- **WHEN** its conversation ends
- **THEN** the sesh no longer waits

#### Scenario: The sesh closes

- **GIVEN** a sesh that waits
- **WHEN** the user closes the sesh and later opens it again
- **THEN** the sesh does not wait

#### Scenario: sesh restarts

- **GIVEN** a sesh that waits until 14:30, and sesh is closed with its seshes kept running
- **WHEN** sesh starts again before 14:30
- **THEN** the sesh still waits until 14:30

#### Scenario: The wait ran out during the restart

- **GIVEN** a sesh that waits until 14:30, and sesh is closed with its seshes kept running
- **WHEN** sesh starts again after 14:30
- **THEN** the sesh does not wait

### Requirement: A wait outside a sesh

Declaring or ending a wait outside a sesh, or while sesh itself is closed, SHALL print a line saying why it did
nothing and fail.

#### Scenario: Outside a sesh

- **WHEN** a program outside any sesh declares a wait
- **THEN** it is told that waits can only be declared inside a sesh, and the command fails

#### Scenario: sesh is closed

- **GIVEN** a sesh kept running while sesh itself is closed
- **WHEN** its agent declares a wait
- **THEN** it is told that sesh is not running, and the command fails

### Requirement: Every conversation is told about waits

Every conversation in a sesh SHALL be told, at its start, to declare a wait before it ends its turn to wait for
something outside this PC (a CI run, a deploy, a review), with its own guess of the time doubled for safety, and to say
the wait is over when it ends or when it carries on.

#### Scenario: A conversation starts

- **WHEN** a conversation starts in a sesh
- **THEN** it is told how and when to declare a wait and to end it
