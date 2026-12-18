# The screen is drawn again after a restart, also on a busy PC

When sesh starts again while a sesh kept running, it makes the agent draw its screen again, so the screen fits the
window. On Windows, on a busy PC, the agent could miss this and its screen stayed drawn out of place.

This is fixed. sesh now gives the agent more time between the two steps that make it draw again.
