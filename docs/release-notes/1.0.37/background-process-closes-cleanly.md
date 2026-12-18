# The sesh background process closes without failing

On Windows, after "Stop them" when closing sesh, or Quit from the tray, the background process that runs your seshes
failed as it closed, about every second time. sesh itself showed nothing, but Windows logged an error each time and
kept the process for about 5 seconds.

This is fixed. The background process now closes at once.
