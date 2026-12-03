## Why

The PC went to sleep during unattended work, and every sesh stopped with it. The owner leaves seshes working for
hours, often with helper agents and background commands still running after Claude's own turn ends.

## What Changes

- A setting, "Keep the PC awake while seshes work", off by default. When on, the PC does not go to sleep while any
  open sesh works.
- Each sesh has an on/off switch on its head bar to keep the PC awake while that sesh works, even when the setting is
  off. It keeps one icon that lights up when on, with a tooltip saying what it does. The choice is kept with the sesh.
- A sesh works while Claude works on a turn, and while its background work runs (helper agents, background commands),
  as the background activity shows. A question waiting for the user, or a finished turn, is not work.
- On most PCs only sleep is held off, and the screen can still turn off. On a PC with Modern Standby (most recent
  laptops, including the owner's), Windows goes to standby once the screen turns off whatever an app asks, so there the
  screen stays on while a chosen sesh works. The settings say so plainly. Closing a laptop lid still does what Windows
  is set to do.
- It holds while the sesh window is closed, as the seshes keep running.

## Capabilities

### New Capabilities

- `keep-awake`: keeping the PC from sleeping while seshes work, by setting or per sesh.

### Modified Capabilities

None.

## Out of scope

- Keeping the screen on where the PC can stay awake without it.
- Waking a PC that is already asleep, or overriding the lid or power button.
- Keeping awake for seshes that run outside sesh.

## Impact

A new setting, a per-sesh choice kept with the sesh, a switch on the head bar, and the background part of sesh that
runs the seshes holding off sleep.
