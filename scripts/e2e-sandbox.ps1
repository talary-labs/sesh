# Runs the end-to-end tests in Windows Sandbox, so they never take this desktop's focus or clipboard.
# Results land in sandbox-results/. Exits with the tests' exit code.
# Extra arguments go to Playwright, for example a spec file or --grep, to run part of the suite. -TimeoutMinutes is
# named only, so the first extra argument is never taken for it.
[CmdletBinding(PositionalBinding = $false)]
param(
  [int]$TimeoutMinutes = 40,
  [Parameter(ValueFromRemainingArguments)]
  [string[]]$PlaywrightArgs = @()
)

$ErrorActionPreference = 'Stop'

$sandbox = Join-Path $env:SystemRoot 'System32\WindowsSandbox.exe'
if (-not (Test-Path $sandbox)) {
  Write-Host 'Windows Sandbox is not enabled. In an admin PowerShell run this, then restart:'
  Write-Host '  Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All'
  exit 2
}

# Only one Windows Sandbox runs at a time, and checkouts share this machine: runs queue on a lock file, held open until
# this script exits, close a sandbox a stopped run left open, then wait for any sandbox started some other way to close.
$lockPath = Join-Path ([IO.Path]::GetTempPath()) 'sesh-e2e.lock'
$waitingSince = Get-Date
while ($true) {
  try {
    $lock = [IO.File]::Open($lockPath, 'OpenOrCreate', 'ReadWrite', 'None')
    break
  } catch [IO.IOException] {
    if ((Get-Date) -gt $waitingSince.AddMinutes($TimeoutMinutes)) {
      Write-Host "Another run held the sandbox for over $TimeoutMinutes minutes. Not started."
      exit 5
    }
    Start-Sleep -Seconds 5
  }
}
$sandboxProcesses = 'WindowsSandboxRemoteSession', 'WindowsSandboxClient'
# The lock file names the run whose sandbox is open, so a sandbox left by a run that was stopped is told apart from one
# started some other way, which is waited for.
$reader = New-Object IO.StreamReader($lock, [Text.Encoding]::ASCII, $false, 64, $true)
$lastRun = $reader.ReadToEnd().Trim()
$reader.Dispose()
if ($lastRun -match '^\d+$' -and -not (Get-Process -Id ([int]$lastRun) -ErrorAction SilentlyContinue)) {
  $left = Get-Process -Name $sandboxProcesses -ErrorAction SilentlyContinue
  if ($left) {
    Write-Host "Closing the sandbox left open by run $lastRun, which was stopped."
    $left | Stop-Process -Force -ErrorAction SilentlyContinue
  }
}
function Set-LockOwner([string]$owner) {
  $bytes = [Text.Encoding]::ASCII.GetBytes($owner)
  $lock.SetLength(0)
  $lock.Write($bytes, 0, $bytes.Length)
  $lock.Flush()
}
while (Get-Process -Name $sandboxProcesses -ErrorAction SilentlyContinue) {
  Start-Sleep -Seconds 5
}
$waited = [int]((Get-Date) - $waitingSince).TotalSeconds
if ($waited -gt 5) { Write-Host "Waited $waited s for the sandbox." }

$repo =(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$results = Join-Path $repo 'sandbox-results'
if (Test-Path $results) { Remove-Item $results -Recurse -Force }
New-Item -ItemType Directory -Path $results | Out-Null
Set-Content -Path (Join-Path $results 'playwright-args.txt') -Value ($PlaywrightArgs -join "`n")

$template = Get-Content -Raw (Join-Path $repo 'e2e\sandbox\e2e.wsb')
$config = $template.Replace('{{REPO}}', [Security.SecurityElement]::Escape($repo))
$config = $config.Replace('{{RESULTS}}', [Security.SecurityElement]::Escape($results))
# A sandbox asking for more memory than is free closes before the tests start, so it takes what is free, up to 8 GB.
$freeMB = [int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1KB)
$memoryMB = [Math]::Min(8192, $freeMB - 1536)
if ($memoryMB -lt 4096) {
  Write-Host "Only $freeMB MB of memory is free. Windows Sandbox needs about 5.5 GB free; close some programs and try again."
  exit 4
}
$config = $config.Replace('{{MEMORY}}', "$memoryMB")
# A host folder that does not exist stops the sandbox from starting; PowerShell 7 is optional for the tests.
if (-not (Test-Path 'C:\Program Files\PowerShell\7')) {
  $config = $config -replace '(?s)\s*<MappedFolder>\s*<HostFolder>C:\\Program Files\\PowerShell\\7</HostFolder>.*?</MappedFolder>', ''
}
Write-Host "Windows Sandbox gets $memoryMB MB of memory."
$wsb = Join-Path ([IO.Path]::GetTempPath()) "sesh-e2e-$PID.wsb"
Set-Content -Path $wsb -Value $config -Encoding UTF8

Write-Host "Starting Windows Sandbox. Progress: $results\run.log"
Start-Process -FilePath $sandbox -ArgumentList "`"$wsb`""
Set-LockOwner "$PID"

$done = Join-Path $results 'done'
$deadline = (Get-Date).AddMinutes($TimeoutMinutes)
while (-not (Test-Path $done)) {
  if ((Get-Date) -gt $deadline) {
    Write-Host "No result after $TimeoutMinutes minutes. See $results\run.log"
    exit 3
  }
  Start-Sleep -Seconds 5
}

# The sandbox shuts itself down after writing 'done', and its window then shows a "remote environment is shutting
# down" message that stays until clicked. Close the window, so it neither waits for a click nor blocks the next run.
$closeBy = (Get-Date).AddSeconds(30)
while ((Get-Process -Name $sandboxProcesses -ErrorAction SilentlyContinue) -and (Get-Date) -lt $closeBy) {
  Start-Sleep -Seconds 2
}
Get-Process -Name $sandboxProcesses -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Set-LockOwner ''

$log = Join-Path $results 'run.log'
if (Test-Path $log) { Get-Content $log -Tail 30 }
$exitCode = [int](Get-Content (Join-Path $results 'exit-code') -Raw).Trim()
Write-Host "End-to-end tests in Windows Sandbox ended with $exitCode. Results: $results"
exit $exitCode
