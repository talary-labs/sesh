<#
.SYNOPSIS
  Installs or updates sesh from this folder for daily use on Windows.

.DESCRIPTION
  Checks Node.js and Claude Code, installs the packages, builds sesh and puts a "sesh" shortcut in the Start menu.
  Run it again after `git pull` to update. Run it with: npm run install:windows

.PARAMETER ShortcutFolder
  Where the shortcut goes. The Start menu by default; Windows shows sesh's notifications only when sesh starts from
  there.
#>
param(
  [string]$ShortcutFolder = (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs')
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$electron = Join-Path $repo 'node_modules\electron\dist\electron.exe'

function Step([string]$text) { Write-Host "`n== $text" -ForegroundColor Cyan }
function Stop-With([string]$text) { Write-Host "`n$text" -ForegroundColor Red; exit 1 }

Step 'Checking Node.js'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Stop-With 'Node.js is not installed. Install Node.js 24 LTS from https://nodejs.org, open a new terminal and run this again.'
}
$nodeMajor = [int](((node --version) -replace '^v', '').Split('.')[0])
if ($nodeMajor -lt 20) { Stop-With "Node.js $(node --version) is too old. Install Node.js 24 LTS from https://nodejs.org." }
if ($nodeMajor -ne 24) { Write-Warning "Node.js 24 LTS is recommended; this is $(node --version)." }

Step 'Checking Claude Code'
$claudeFound = (Get-Command claude -ErrorAction SilentlyContinue) -or
  (Test-Path (Join-Path $env:USERPROFILE '.local\bin\claude.exe')) -or
  (Test-Path (Join-Path $env:APPDATA 'npm\claude.cmd'))
if (-not $claudeFound) {
  Write-Warning 'Claude Code was not found. Install it, run "claude" once in a terminal to sign in, then start sesh.'
}

Step 'Checking that sesh is not running from this folder'
# A running sesh, or its host that keeps seshes running, locks electron.exe, so the packages cannot update.
$running = Get-Process -Name electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $electron }
if ($running) {
  Stop-With 'sesh is running from this folder. Right-click the sesh icon by the clock, pick "Quit sesh (stop all seshes)", then run this again.'
}

Push-Location $repo
try {
  Step 'Installing packages (npm install)'
  npm install
  if ($LASTEXITCODE -ne 0) { Stop-With 'npm install failed. Read the error above.' }
  if (-not (Test-Path $electron)) {
    # npm can skip Electron's own download without an error.
    node node_modules\electron\install.js
    if (-not (Test-Path $electron)) { Stop-With 'Electron did not download. Run "node node_modules\electron\install.js" and read its error.' }
  }

  Step 'Building sesh (npm run build)'
  npm run build
  if ($LASTEXITCODE -ne 0) { Stop-With 'The build failed. Read the error above.' }
} finally {
  Pop-Location
}

Step 'Making the Start menu shortcut'
New-Item -ItemType Directory -Force $ShortcutFolder | Out-Null
$shortcutPath = Join-Path $ShortcutFolder 'sesh.lnk'
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($shortcutPath)
# Left as it is when it already starts this sesh, so it keeps the application id sesh gave it for notifications.
if ($shortcut.TargetPath -ne $electron -or $shortcut.Arguments -ne "`"$repo`"") {
  $shortcut.TargetPath = $electron
  $shortcut.Arguments = "`"$repo`""
  $shortcut.WorkingDirectory = $repo
  $shortcut.IconLocation = Join-Path $repo 'resources\icon.ico'
  $shortcut.Description = 'sesh: a desktop home for AI agent sessions'
  $shortcut.Save()
}

Write-Host "`nsesh is installed. Start it from the Start menu: type sesh and press Enter." -ForegroundColor Green
Write-Host 'To update later: quit sesh from the icon by the clock, run "git pull", then run "npm run install:windows" again.'
