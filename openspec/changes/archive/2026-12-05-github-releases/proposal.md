# Proposal

## Why

Today the only way to use sesh is to clone its source, install the build tools and build it on the machine. Every
update means pulling the source and building again. People who can read the repository, and the owner on a second
machine, should be able to install and update sesh from a ready-made download, and every change to the main line
should be checked before anyone downloads it.

## What Changes

- Every change to the main line is checked (type checks, lint, unit tests, build) on Windows and Linux.
- When the checks pass, a new numbered release is published with a Windows installer, a Linux package and the browser
  extension, so people with read access install sesh without the source.
- The installed sesh is the same app: it keeps the user's seshes, settings and data, and shows its notifications.
- The end-to-end tests run once a night on the main line, only when it changed since the last nightly run.
- The install instructions start from a release. Building from source stays, for working on sesh.
- Out of scope: automatic updates inside sesh, code signing, macOS, publishing the extension to a browser store, and
  requiring pull requests on the main line.

## Capabilities

### New Capabilities

- `sesh-install`: installing and updating sesh from a published release, without its source.

### Modified Capabilities

None.

## Impact

- New build and release workflows for the repository host, and a packaging step for Windows and Linux.
- README and development docs: release install first, source install kept.
- The end-to-end harness can start an installed build, so a release is checked as people will run it.
