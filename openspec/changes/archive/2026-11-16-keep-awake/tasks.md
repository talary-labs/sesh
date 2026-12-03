## 1. The choice

- [x] 1.1 Setting `keepAwake`, off by default, explained in the settings dialog
- [x] 1.2 Per-sesh `keepAwake` kept in the sesh record, set over IPC
- [x] 1.3 Head bar switch: one cup icon, lit when on, tooltip; shows on and names the setting while the setting is on

## 2. Holding off sleep

- [x] 2.1 The app sends each sesh's effective choice to the host in the seshes frame
- [x] 2.2 The host holds off sleep (prevent-app-suspension) while a chosen sesh is working or has background work, and lets go once none does
- [x] 2.3 A file stand-in for the end-to-end tests
- [x] 2.6 A sesh quiet for 10 minutes (no activity change, hook event or terminal output) stops holding, and holds again on its next sign; the host stops keeping awake when it shuts down
- [x] 2.5 Modern Standby: keep the screen on there (prevent-display-sleep), read from the power capabilities; the help and tooltips say so
- [x] 2.4 Unit tests: what counts as work, hold and release once, the frame, the protocol, the kept choice

## 3. End to end

- [x] 3.1 E2E: the switch and its tooltip; working and background work hold, a turn ending with nothing running lets go; turning the switch off lets go; the setting holds for every sesh and the switch says so

## 4. Check

- [x] 4.1 Type check, lint, unit tests, build and the full e2e run pass
- [ ] 4.2 Hand check (owner), on the Modern Standby laptop: turn the cup on for a sesh, start a long task, and see `powercfg /requests` list sesh under DISPLAY while it works and nothing after; leave it past the screen timeout and the PC stays awake with the screen on, then turns off and goes to standby once the work ends; close the sesh window and check again. On a PC without Modern Standby, sesh shows under SYSTEM and the screen turns off
