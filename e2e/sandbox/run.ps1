# Runs the end-to-end tests inside Windows Sandbox. Started by the sandbox's LogonCommand, written by
# scripts/e2e-sandbox.ps1. Runs under Windows PowerShell 5.1, which every sandbox has.
param(
  [string]$Repo = 'C:\host\sesh',
  [string]$Results = 'C:\host\results',
  [string]$Work = 'C:\sesh'
)

$ErrorActionPreference = 'Stop'
$log = Join-Path $Results 'run.log'
$exitCode = 1

function Step([string]$text) {
  Add-Content -Path $log -Value "[$(Get-Date -Format HH:mm:ss)] $text"
}

try {
  # Node, Git and, when the host has it, PowerShell 7 come from the host, mapped to the same paths.
  $env:PATH = "C:\Program Files\nodejs;C:\Program Files\Git\cmd;C:\Program Files\PowerShell\7;$env:PATH"

  # node_modules is copied, not installed: node-pty ships N-API prebuilds that load in Electron without a rebuild,
  # the sandbox has no build tools, and a copy avoids downloading Electron again. The copy is writable, which Vite needs.
  Step "copying $Repo to $Work"
  robocopy $Repo $Work /E /MT:16 /NFL /NDL /NJH /NJS /NP /XD out test-results playwright-report sandbox-results .git | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed with $LASTEXITCODE" }

  Set-Location $Work
  Step 'building'
  # Through cmd: Windows PowerShell turns a native command's redirected stderr into errors, which would stop the script.
  cmd.exe /c "npx electron-vite build >> $log 2>&1"
  if ($LASTEXITCODE -ne 0) { throw "build failed with $LASTEXITCODE" }

  # Windows tells the window under the pointer whenever a window opens or closes over it. With the sandbox's pointer
  # resting on the tests' windows, that cancels a test's mouse drag between the press and the move, so it rests off them.
  Add-Type -AssemblyName System.Windows.Forms
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(($screen.Right - 1), ($screen.Bottom - 1))
  Step "screen $($screen.Width)x$($screen.Height), pointer at $([System.Windows.Forms.Cursor]::Position)"

  Step 'running the tests'
  $env:PLAYWRIGHT_JSON_OUTPUT_NAME = Join-Path $Results 'results.json'
  $argsFile = Join-Path $Results 'playwright-args.txt'
  $extra = @(Get-Content $argsFile -ErrorAction SilentlyContinue | Where-Object { $_ } | ForEach-Object { '"' + $_ + '"' }) -join ' '
  cmd.exe /c "npx playwright test --reporter=list,json $extra >> $log 2>&1"
  $exitCode = $LASTEXITCODE
  Step "tests ended with $exitCode"

  # Traces and screenshots of failed tests.
  if (Test-Path (Join-Path $Work 'test-results')) {
    robocopy (Join-Path $Work 'test-results') (Join-Path $Results 'test-results') /E /NFL /NDL /NJH /NJS /NP | Out-Null
  }
} catch {
  Step "error: $_"
} finally {
  Set-Content -Path (Join-Path $Results 'exit-code') -Value $exitCode
  # Written last: the host waits for it.
  Set-Content -Path (Join-Path $Results 'done') -Value (Get-Date -Format o)
  shutdown.exe /s /t 0
}
