# Spec Delta

## Purpose

A short list of folders the user chose, shown at the top of the session list, so the places the user usually starts a
sesh in are one click away without listing every repo on the machine.

## ADDED Requirements

### Requirement: Pinned folders are shown at the top of the session list

sesh SHALL show the user's pinned folders above the seshes in the session list, in the order the user set. Each pin SHALL
show the folder's name, and its full path on hover. sesh SHALL show only folders the user pinned, never a list of every
repo or folder found on the machine.

#### Scenario: Pins above the seshes

- **GIVEN** the user pinned "support", "vault" and "repos"
- **WHEN** the user looks at the session list
- **THEN** the three pins appear above the seshes, in that order

#### Scenario: Same folder name in two places

- **GIVEN** the user pinned two different folders both named "api"
- **WHEN** the user hovers over each pin
- **THEN** each shows its full folder path

#### Scenario: Pins stay visible while filtering

- **GIVEN** the user has pins
- **WHEN** the user searches the session list or filters it to running seshes
- **THEN** the pins are still shown above the filtered seshes

### Requirement: One click on a pin starts a new sesh

Clicking a pin SHALL start a new sesh in the pinned folder, exactly as if the user had chosen that folder by hand. Each
click SHALL start a new sesh, even when a sesh is already open in that folder.

#### Scenario: Start a sesh from a pin

- **GIVEN** a pin for the support folder
- **WHEN** the user clicks the pin
- **THEN** a new sesh opens with a new conversation running in the support folder
- **AND** the new sesh is shown and takes the keyboard

#### Scenario: A sesh is already open in the folder

- **GIVEN** a pin for the vault and an open sesh already running in the vault
- **WHEN** the user clicks the pin
- **THEN** a second sesh opens in the vault, with its own conversation

### Requirement: Pin a folder from the folder picker

When the user chooses a folder to start a sesh, sesh SHALL let the user pin that folder in the same step. sesh SHALL also
offer a way to pin a folder without starting a sesh. A new pin SHALL go at the end of the list.

#### Scenario: Pin while starting a sesh

- **GIVEN** the user is choosing a folder to start a sesh
- **WHEN** the user picks the folder and asks for it to be pinned
- **THEN** a sesh starts in that folder
- **AND** the folder appears as the last pin

#### Scenario: Pin without starting a sesh

- **WHEN** the user adds a pin and picks a folder
- **THEN** the folder appears as the last pin and no sesh is started

#### Scenario: The user cancels

- **WHEN** the user starts adding a pin and cancels the folder choice
- **THEN** no pin is added

### Requirement: Pin a folder from its folder group

Each folder group in the session list SHALL show whether its folder is pinned, and SHALL let the user pin or unpin the
folder from there.

#### Scenario: Pin a folder group

- **GIVEN** a folder group for "billing-api" in the session list that is not pinned
- **WHEN** the user pins it from the group
- **THEN** "billing-api" appears as the last pin
- **AND** the group shows that its folder is pinned

### Requirement: A folder is pinned at most once

sesh SHALL NOT hold two pins for the same folder. Pinning a folder that is already pinned SHALL leave the list unchanged
and SHALL show the user the existing pin.

#### Scenario: Pinning an already pinned folder

- **GIVEN** the vault is already pinned
- **WHEN** the user picks the vault in the folder picker and asks for it to be pinned
- **THEN** the list still holds one pin for the vault, in the same place
- **AND** sesh shows that the vault is already pinned

### Requirement: Unpin a folder

The user SHALL be able to remove any pin, including a missing one. Unpinning SHALL remove only the pin: the folder, the
seshes that run in it and their conversations SHALL stay as they are.

#### Scenario: Unpin a folder with seshes

- **GIVEN** a pin for "support" and two seshes in the support folder
- **WHEN** the user unpins "support"
- **THEN** the pin is gone from the list
- **AND** both seshes are still in the session list, grouped under the support folder

### Requirement: Reorder pins

The user SHALL be able to move a pin to any place in the list. The new order SHALL be shown at once and kept.

#### Scenario: Move a pin to the top

- **GIVEN** pins "support", "vault" and "repos", in that order
- **WHEN** the user moves "repos" to the top
- **THEN** the pins read "repos", "support", "vault"

### Requirement: Pins are kept across restarts

The pins and their order SHALL be kept when sesh is closed and opened again, and when the machine restarts.

#### Scenario: After a restart

- **GIVEN** the user pinned "support" and "vault" in that order
- **WHEN** the machine restarts and the user opens sesh
- **THEN** the session list shows "support" and "vault" as pins, in that order

### Requirement: A missing pinned folder is shown as missing

When a pinned folder cannot be found, because it was deleted, moved or is on a drive that is not connected, sesh SHALL
keep its pin in place and mark it as missing. sesh SHALL NOT drop the pin by itself. When the folder can be found again,
the pin SHALL work again without any step from the user.

#### Scenario: The folder was deleted

- **GIVEN** a pin for a folder that has since been deleted
- **WHEN** the user looks at the session list
- **THEN** the pin is still in its place, marked as missing, with its full path on hover

#### Scenario: Clicking a missing pin

- **GIVEN** a pin marked as missing
- **WHEN** the user clicks it
- **THEN** sesh says the folder cannot be found and offers to unpin it
- **AND** no sesh is started

#### Scenario: The drive comes back

- **GIVEN** a pin marked as missing because its drive was not connected
- **WHEN** the drive is connected again
- **THEN** the pin is no longer marked as missing and clicking it starts a sesh

### Requirement: No pins yet

When the user has no pins, sesh SHALL show where pins go and how to add one, in place of the pinned list.

#### Scenario: First use

- **GIVEN** the user has never pinned a folder
- **WHEN** the user looks at the session list
- **THEN** sesh shows how to pin a folder
