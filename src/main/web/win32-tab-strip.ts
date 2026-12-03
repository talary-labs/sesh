import { spawn } from 'node:child_process'
import { join } from 'node:path'
import type { BrowserWindowRef } from './browser-window-control'

/** What reading a browser window's tab strip found, and whether the chosen tab's close button was pressed. */
export interface TabStripResult {
  names: string[]
  closed: boolean
}

/**
 * Reads the names of a browser window's tabs and presses the close button of the tab `choose` picks by index, if any.
 * Resolves to undefined when the tabs cannot be read.
 */
export type TabStrip = (
  window: BrowserWindowRef,
  choose: (names: string[]) => number | undefined,
) => Promise<TabStripResult | undefined>

/** How long the helper may take, from start to its last word, before the close counts as failed. */
const HELPER_TIMEOUT_MS = 10_000

/**
 * Prints the window's tab names as one JSON line, reads the index of the tab to close, presses its close button and
 * prints "closed" or "notfound". Skips web page content, whose ARIA tabs are not browser tabs.
 */
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$A = [System.Windows.Automation.AutomationElement]
$Type = [System.Windows.Automation.ControlType]
$window = $A::FromHandle([IntPtr][Int64]$env:SESH_BROWSER_WINDOW)
$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$tabs = New-Object System.Collections.Generic.List[object]
$queue = New-Object System.Collections.Generic.Queue[object]
$queue.Enqueue($window)
$seen = 0
while ($queue.Count -gt 0 -and $seen -lt 5000) {
  $child = $walker.GetFirstChild($queue.Dequeue())
  while ($null -ne $child) {
    $seen++
    $kind = $child.Current.ControlType
    if ($kind -eq $Type::TabItem) { $tabs.Add($child) }
    elseif ($kind -ne $Type::Document) { $queue.Enqueue($child) }
    $child = $walker.GetNextSibling($child)
  }
}
$names = @($tabs | ForEach-Object { [string]$_.Current.Name })
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $names -Compress))
[Console]::Out.Flush()
$index = -1
if (-not [int]::TryParse([Console]::In.ReadLine(), [ref]$index) -or $index -lt 0 -or $index -ge $tabs.Count) { exit 0 }
$isButton = New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $Type::Button)
$buttons = @($tabs[$index].FindAll([System.Windows.Automation.TreeScope]::Descendants, $isButton) |
  Where-Object { [bool]$_.GetCurrentPropertyValue($A::IsInvokePatternAvailableProperty) })
if ($buttons.Count -eq 0) { [Console]::Out.WriteLine('notfound'); exit 0 }
$buttons[-1].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
[Console]::Out.WriteLine('closed')
`

/** Windows PowerShell, which every supported Windows has, by its full path so no other program of that name runs. */
function windowsPowerShell(env: NodeJS.ProcessEnv): string {
  return join(env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

/** The tab strip through Windows UI Automation, read by a short Windows PowerShell helper. */
export const uiAutomationTabStrip: TabStrip = ({ handle }, choose) =>
  new Promise((resolve) => {
    let output = ''
    let chosen = false
    let done = false
    const finish = (result: TabStripResult | undefined): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(result)
    }
    const helper = spawn(
      windowsPowerShell(process.env),
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded(SCRIPT)],
      // The script text stays fixed: the window reaches it through the environment.
      {
        env: { ...process.env, SESH_BROWSER_WINDOW: handle.toString() },
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      },
    )
    const timer = setTimeout(() => {
      helper.kill()
      finish(undefined)
    }, HELPER_TIMEOUT_MS)
    let names: string[] | undefined
    helper.stdout.setEncoding('utf8')
    helper.stdout.on('data', (chunk: string) => {
      output += chunk
      const firstLine = output.indexOf('\n')
      if (chosen || firstLine < 0) return
      chosen = true
      names = parseNames(output.slice(0, firstLine))
      const index = names && choose(names)
      helper.stdin.end(`${index ?? -1}\n`)
    })
    helper.stdin.on('error', () => undefined)
    helper.on('error', () => finish(undefined))
    helper.on('close', (code) => {
      if (!names || code !== 0) {
        finish(undefined)
        return
      }
      finish({ names, closed: output.trim().split(/\r?\n/).at(-1) === 'closed' })
    })
  })

/** The tab names from the helper's first line, or undefined when it is not a list of names. */
export function parseNames(line: string): string[] | undefined {
  try {
    const parsed: unknown = JSON.parse(line)
    return Array.isArray(parsed) && parsed.every((name) => typeof name === 'string') ? parsed : undefined
  } catch {
    return undefined
  }
}

/** A script as PowerShell's `-EncodedCommand` takes it: UTF-16 little endian, in Base64. */
function encoded(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64')
}
