import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { gitBash } from '../test/git-bash'
import { buildLauncher, findCsc, launcherFile, launcherSource } from './browser-launcher'

describe('launcherFile', () => {
  it('is named by the source, so a changed source builds a new one', () => {
    const a = launcherFile('C:\\bin', launcherSource({ execPath: 'C:\\a\\sesh.exe', script: 'C:\\a\\open.js' }))
    const b = launcherFile('C:\\bin', launcherSource({ execPath: 'C:\\b\\sesh.exe', script: 'C:\\a\\open.js' }))
    expect(a).toMatch(/sesh-open-[0-9a-f]{16}\.exe$/)
    expect(a).not.toBe(b)
  })
})

const csc = process.platform === 'win32' ? findCsc() : undefined

// A newly built executable can take seconds to start the first time, while the system scans it.
describe.skipIf(!csc)('the sesh-open executable', { timeout: 30_000 }, () => {
  // Hard addresses: cmd.exe would run what follows `&`, expand `%OS%` and drop `^`.
  const address = 'https://login.example.com/authorize?client_id=1&redirect_uri=x%20y&state=a^b%OS%&echo.>marker'
  let dir: string
  let launcher: string

  beforeAll(async () => {
    dir = mkdtempSync(path.join(tmpdir(), 'sesh-launcher-'))
    // Stands in for sesh-open.js: prints the arguments it was given and whether it runs as Node.
    const script = path.join(dir, 'print-args.js')
    writeFileSync(
      script,
      'console.log(JSON.stringify({ args: process.argv.slice(2), node: process.env.ELECTRON_RUN_AS_NODE }))\n' +
        'process.exitCode = 3\n',
    )
    const source = launcherSource({ execPath: process.execPath, script })
    launcher = launcherFile(path.join(dir, 'browser'), source)
    await buildLauncher(csc ?? '', source, launcher)
  }, 60_000)

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  const received = (stdout: string): unknown => JSON.parse(stdout.trim())

  it('hands every argument to the script unchanged, as Node, and returns its exit code', () => {
    const args = [address, 'two words', 'quote"inside', 'C:\\folder\\', 'a\\\\"b', '']
    const run = spawnSync(launcher, args, { encoding: 'utf8', cwd: dir })
    expect(received(run.stdout)).toEqual({ args, node: '1' })
    expect(run.status).toBe(3)
  })

  it('takes an address a caller passes unquoted, as Python and Go do, and runs nothing else', () => {
    const run = spawnSync(launcher, [address], { encoding: 'utf8', cwd: dir, windowsVerbatimArguments: true })
    expect(received(run.stdout)).toEqual({ args: [address], node: '1' })
    expect(existsSync(path.join(dir, 'marker'))).toBe(false)
  })

  it.skipIf(!gitBash())('takes an address from "$BROWSER" in Git Bash', () => {
    const run = spawnSync(gitBash() ?? 'bash', ['-c', '"$BROWSER" "$1"', '_', address], {
      encoding: 'utf8',
      cwd: dir,
      env: { ...process.env, BROWSER: launcher },
    })
    expect(received(run.stdout)).toEqual({ args: [address], node: '1' })
    expect(existsSync(path.join(dir, 'marker'))).toBe(false)
  })

  it('leaves only the newest build behind', async () => {
    const source = launcherSource({ execPath: process.execPath, script: path.join(dir, 'other.js') })
    const newer = launcherFile(path.dirname(launcher), source)
    await buildLauncher(csc ?? '', source, newer)
    expect(readdirSync(path.dirname(launcher))).toEqual([path.basename(newer)])
  }, 60_000)
})
