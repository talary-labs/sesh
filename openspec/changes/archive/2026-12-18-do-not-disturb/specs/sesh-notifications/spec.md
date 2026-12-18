# Spec Delta

## REMOVED Requirements

### Requirement: A sesh can be muted

**Reason**: Do not disturb for one sesh replaces mute. It also keeps windows and pages back, and can end by itself.

**Migration**: A sesh that was muted has Do not disturb on until the user turns it off. See the `do-not-disturb`
capability.

### Requirement: Quiet mode

**Reason**: Do not disturb for all seshes replaces quiet mode.

**Migration**: When quiet mode was on, Do not disturb is on for all seshes until the user turns it off. See the
`do-not-disturb` capability.
