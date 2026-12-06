import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { batchFileText, shellScriptText, withOpenCommand, writeCommandFiles } from './command-files'

const tempDir = useTempDir()

describe('sesh-open command files', () => {
  it('runs sesh in Node mode on the client script, from bash and from cmd', () => {
    expect(shellScriptText({ execPath: '/opt/sesh/sesh', script: '/opt/sesh/sesh-open.js' }, 'linux')).toBe(
      '#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "/opt/sesh/sesh" "/opt/sesh/sesh-open.js" "$@"\n',
    )
    const windows = { execPath: 'C:\\Program Files\\sesh\\sesh.exe', script: 'C:\\sesh\\out\\sesh-open.js' }
    expect(shellScriptText(windows, 'win32')).toContain(
      'exec "C:/Program Files/sesh/sesh.exe" "C:/sesh/out/sesh-open.js"',
    )
    expect(batchFileText(windows)).toBe(
      '@echo off\r\nsetlocal\r\nset ELECTRON_RUN_AS_NODE=1\r\n' +
        '"C:\\Program Files\\sesh\\sesh.exe" "C:\\sesh\\out\\sesh-open.js" %*\r\nexit /b %ERRORLEVEL%\r\n',
    )
  })

  it('quotes characters the shell would expand', () => {
    expect(shellScriptText({ execPath: '/a/$HOME"`', script: '/s.js' }, 'linux')).toContain('"/a/\\$HOME\\"\\`"')
  })

  it('writes the scripts and returns the shell script', () => {
    const runtime = { execPath: '/opt/sesh/sesh', script: '/opt/sesh/sesh-open.js' }
    const linuxBin = path.join(tempDir(), 'linux')
    expect(writeCommandFiles(linuxBin, runtime, 'linux')).toBe(path.join(linuxBin, 'sesh-open'))
    if (process.platform !== 'win32') expect(statSync(path.join(linuxBin, 'sesh-open')).mode & 0o111).toBe(0o111)
    const windowsBin = path.join(tempDir(), 'windows')
    expect(writeCommandFiles(windowsBin, runtime, 'win32')).toBe(path.join(windowsBin, 'sesh-open'))
    expect(readFileSync(path.join(windowsBin, 'sesh-open'), 'utf8')).toMatch(/^#!\/bin\/sh\n/)
    expect(readFileSync(path.join(windowsBin, 'sesh-open.cmd'), 'utf8')).toBe(batchFileText(runtime))
  })

  it('writes sesh-page and sesh-wait beside it, which run the same client asking for the page in view or a wait', () => {
    const runtime = { execPath: '/opt/sesh/sesh', script: '/opt/sesh/sesh-open.js' }
    const bin = path.join(tempDir(), 'page')
    writeCommandFiles(bin, runtime, 'win32')
    expect(readFileSync(path.join(bin, 'sesh-page'), 'utf8')).toContain('"/opt/sesh/sesh-open.js" --this-page "$@"')
    expect(readFileSync(path.join(bin, 'sesh-page.cmd'), 'utf8')).toContain('"/opt/sesh/sesh-open.js" --this-page %*')
    expect(readFileSync(path.join(bin, 'sesh-wait'), 'utf8')).toContain('"/opt/sesh/sesh-open.js" --wait "$@"')
    expect(readFileSync(path.join(bin, 'sesh-wait.cmd'), 'utf8')).toContain('"/opt/sesh/sesh-open.js" --wait %*')
  })

  it('puts the command first on the PATH the environment already names, and sets BROWSER and the pipe', () => {
    const command = {
      binDir: 'C:\\sesh\\bin',
      browser: 'C:\\sesh\\bin\\browser\\sesh-open-1.exe',
      pipe: '\\\\.\\pipe\\p',
    }
    const env = withOpenCommand({ Path: 'C:\\Windows', BROWSER: 'firefox' }, command, 'tok', 'win32')
    expect(env).toEqual({
      Path: 'C:\\sesh\\bin;C:\\Windows',
      BROWSER: 'C:\\sesh\\bin\\browser\\sesh-open-1.exe',
      SESH_OPEN_PIPE: '\\\\.\\pipe\\p',
      SESH_OPEN_TOKEN: 'tok',
    })
    expect(withOpenCommand({}, { ...command, binDir: '/b' }, 'tok', 'linux').PATH).toBe('/b')
    const { browser: _browser, ...noBrowser } = command
    expect(withOpenCommand({ BROWSER: 'firefox' }, noBrowser, 'tok', 'win32').BROWSER).toBe('firefox')
    expect(withOpenCommand({ PATH: '/usr/bin' }, { ...command, binDir: '/b' }, 'tok', 'linux').PATH).toBe('/b:/usr/bin')
  })
})
