# Rests the screen's pointer in the bottom right corner, off the end-to-end tests' windows, and prints where it is.
# Windows tells the window under the pointer whenever a window opens or closes over it. With the pointer resting on
# the tests' windows, that moves the pointer for a test: it cancels a mouse drag, and ends a hover.
# Used by the sandbox run (e2e/sandbox/run.ps1) and by the nightly run on GitHub. Runs under Windows PowerShell 5.1 too.
Add-Type -AssemblyName System.Windows.Forms
$screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(($screen.Right - 1), ($screen.Bottom - 1))
"screen $($screen.Width)x$($screen.Height), pointer at $([System.Windows.Forms.Cursor]::Position)"
