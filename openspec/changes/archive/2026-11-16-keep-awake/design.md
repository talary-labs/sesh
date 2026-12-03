## Context

The seshes' conversations run in the sesh host, a background process that outlives the app and runs in Electron app
mode (it owns the tray). The app tells the host each open sesh's shown activity in a `seshes` frame
(`src/main/background.ts`); while no app is connected the host follows each sesh's events itself
(`src/main/host/host-seshes.ts`). The shown activity already folds in background work: `working`, `question`, `done`,
`background` (helpers or background shells running while Claude is free), or `idle`.

## Goals / Non-Goals

**Goals:** hold off sleep while a chosen sesh works, by a setting for every sesh or a per-sesh switch; hold while the
app is closed; keep the screen on only where that is the only way.

**Non-Goals:** the lid or power button, waking a sleeping PC, seshes outside sesh.

## Decisions

### The host holds off sleep

The host is the process that runs while the app is closed, so it decides. `KeepAwake` (`src/main/host/keep-awake.ts`)
listens to `HostSeshes` 'changed' and holds off sleep while `wantsAwake`: any sesh with `keepAwake` whose activity is
`working` or `background`. It holds once and releases once, on each change of that answer. The process ending releases
it too.

Electron's `powerSaveBlocker` is the blocker, of one of two kinds (`blockerKind`, unit tested):

- `prevent-app-suspension` (a system-required request) keeps a PC with S3 sleep awake and lets the screen turn off.
- On Modern Standby (S0 low power idle), that is not enough: once the screen turns off, Windows enters standby whatever
  system-required requests say (the owner's laptop logs this as System events 506/507, and an overnight run there
  stopped). The only request that holds standby off for every process is the display one, so there sesh uses
  `prevent-display-sleep` and the screen stays on while a chosen sesh works.

Modern Standby is read once when the host starts, from `GetPwrCapabilities` in `powrprof.dll` (koffi, which sesh already
loads): its `AoAc` flag, byte 20 of `SYSTEM_POWER_CAPABILITIES`. Checked on the owner's laptop: `AoAc` 1, matching
`powercfg /a` ("Standby (S0 Low Power Idle)"). When it cannot be read sesh takes Modern Standby, the safe guess: the
screen staying on is visible, the seshes stopping is not.

Alternatives considered:

- `PowerCreateRequest` with `PowerRequestExecutionRequired`. On Modern Standby it keeps only the requesting process
  running; the conversations are other processes (claude.exe and its shells under node-pty), which the desktop
  activity moderator still suspends. Not enough.
- `SetThreadExecutionState` through koffi. It must be called from a thread that stays alive, and gives nothing over
  Electron's blocker, which already does this on every platform.
- Reading `powercfg /a`. Its text is localised, so it cannot be parsed reliably.

Only an app-mode host (Electron) holds off sleep. A host run in Node mode has no Electron, and no tray either, so it
does not.

### A limit for silent seshes

While the app is closed the host leaves `working` or `background` only on a `Stop`, a new or ended conversation, or the
conversation exiting. A turn that dies with no `Stop` (an API error) or a background shell that ends with no turn after
it would hold the PC, and on Modern Standby the screen, for ever. So `KeepAwake` counts a sesh only while it showed a
sign of life in the last 10 minutes (`QUIET_LIMIT_MS`): a change of its activity, its events file written (its
`mtime`, so any hook event counts, also while an app is connected and the host does not read the file), or output from
any of its terminals (`Terminal.lastOutputAt`, read through `HostTerminals.lastOutputAt`). It checks every 30 seconds,
so a quiet sesh lets go within the limit plus 30 seconds and holds again within 30 seconds of its next sign. A
fake-clock unit test covers both.

The host stops `KeepAwake` when it shuts down, which ends the check and lets go.

### What counts as work

`working` and `background` only. `question` waits for the user, and `done` or `idle` with nothing running is not work,
so the PC can sleep. This reuses the background activity's detection (helpers from the turn's list, shells counted under
the conversation), so keep-awake and the icon always agree. While no app is open the host's own following keeps
`background` until a turn or the conversation ends it (see the background-work-icon design).

### The choice

- `Settings.keepAwake`, off by default: blocking sleep on a laptop without asking would surprise.
- `Sesh.keepAwake`, kept in the sesh record like `muted`, set by `seshes:set-keep-awake`.
- The app sends the effective choice per sesh (`setting || sesh.keepAwake`) as an optional `keepAwake` on each
  `HostSesh` in the `seshes` frame. It is optional so a host and app of different builds that speak the same protocol
  still understand each other (an older host ignores it, an older app leaves it off). Settings changes already send the
  frame again.

### The switch

A `Coffee` icon button on the head bar, beside Mute and Close, following the switch rule: one icon, `aria-pressed`, lit
by the shared `.button[aria-pressed='true']` style. While the setting is on it shows as on with `aria-disabled` and a
tooltip naming the setting, and clicking it changes nothing (a disabled button would lose its tooltip). The settings
dialog explains the option, what counts as work, when the screen stays on (Modern Standby) and when it can turn off,
and the cup for single seshes. The tooltips say the screen stays on with Modern Standby.

### Testing

`SESH_FAKE_KEEP_AWAKE=1` swaps the blocker for one that writes `{ "awake": ... }` to `host/fake-keep-awake.json`, so the
end-to-end tests read it and never keep the real PC awake. The `hook` helper the activity tests used moved to the
harness, as both specs need it.

## Risks / Trade-offs

- On Modern Standby the screen stays on while a chosen sesh works, which costs battery; that is why the setting is off
  by default and the help says so.

- If the host crashes while holding, the process ends and Windows drops the request with it.
- Activity the host gets wrong while the app is closed (see the background-work-icon risks) keeps the PC awake longer
  or lets it sleep sooner.
- A sesh whose conversation ended shows no activity and never holds.
