# Security

sesh runs terminals and agent sessions on your computer, so security reports are welcome and are read first.

## Report a problem

Report it in private. Do not open a public issue for it.

1. Open the **Security** tab of this repository.
2. Choose **Report a vulnerability**.
3. Say what you did, what happened, and which version of sesh and of your operating system you use.

You can expect a first answer within 7 days. sesh is maintained by one person in spare time, so a fix can take longer.

## Which versions get fixes

Only the newest release. Install it from the
[Releases page](https://github.com/talary-labs/sesh/releases) before you report.

## What counts

- A web page, a file or an agent's output that makes sesh run a command, open a page or read a file that the user
  did not ask for.
- A way for another program or another user on the computer to read or control a sesh.
- A secret that sesh writes to a log, a file or a web address.

A problem in Claude Code, in a browser or in another tool that sesh starts belongs to that tool's own project.
