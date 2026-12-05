# Tasks

## 1. Packaging

- [x] 1.1 Add electron-builder and `electron-builder.yml` (NSIS per user, AppImage, appId `sesh.app`, no asar, no rebuild)
- [x] 1.2 Package an unpacked Windows build locally
- [x] 1.3 Let the end-to-end harness start a packaged app (`SESH_E2E_APP`)

## 2. Workflows

- [x] 2.1 Shared setup action: Node 24, packages, Electron, koffi, node-pty on Linux
- [x] 2.2 `ci.yml`: checks on Windows and Linux; package, smoke test and extension zip; release on main
- [x] 2.3 `nightly.yml`: end-to-end tests on Windows and Linux when main moved

## 3. Docs

- [x] 3.1 README: install and update from a release first, source install kept
- [x] 3.2 development.md: packaging, workflows and `SESH_E2E_APP`
- [x] 3.3 CLAUDE.md: feature branches as a convention, pull requests allowed, CI and releases
- [x] 3.4 ideas.md entry and handoff-windows.md hand-check row

## 4. Verify

- [x] 4.1 typecheck, lint, unit tests, build
- [x] 4.2 End-to-end in Windows Sandbox for the harness change
- [x] 4.3 Review of the diff
- [ ] 4.4 First CI run on main passes and publishes a release
- [ ] 4.5 Hand check: install the release on Windows, sesh keeps its seshes and shows notifications
