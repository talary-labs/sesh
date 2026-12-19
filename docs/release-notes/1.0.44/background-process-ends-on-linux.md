# The sesh background process ends after "Stop them" on Linux

On Linux, after "Stop them" when closing sesh, or Quit from the tray, the background process that runs your seshes
could stay running. sesh itself showed nothing wrong, and a sesh started again got a new background process, but the
old one stayed on the PC.

This is fixed. The background process now ends at once.
