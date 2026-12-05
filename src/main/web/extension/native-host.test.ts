import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { buildLauncher, findCsc, launcherFile } from '../../agent-open/browser-launcher'
import { newPipePath } from '../../agent-open/open-server'
import { useTempDir } from '../../test/temp-dir'
import { until } from '../../test/until'
import {
  REGISTRY_KEYS,
  configHome,
  executableOf,
  extensionIdIn,
  extensionIdOf,
  hostManifest,
  hostSource,
  linuxHostScript,
  registerLinuxHost,
  registerNativeHost,
  registeredValue,
} from './native-host'
import { FrameReader, frame } from './protocol'
import { TabsServer } from './tabs-server'

const tempDir = useTempDir()
const extensionDir = path.join(__dirname, '../../../../resources/browser-extension')
const runtime = { execPath: '/opt/sesh/sesh', script: '/opt/sesh/resources/out/main/tabs-host.js' }

describe('the extension and its host', () => {
  it("gives sesh's extension the id the browsers make from its key", () => {
    expect(extensionIdIn(extensionDir)).toBe('lchgkkhgekljpmoiihkpgiapompmdkmb')
    expect(extensionIdOf('')).toMatch(/^[a-p]{32}$/)
  })

  it('lets only that extension start the host, and the host reach only the pipe it was built for', () => {
    expect(JSON.parse(hostManifest('C:\\sesh\\host.exe', 'abc'))).toEqual({
      name: 'app.sesh.tabs',
      description: expect.any(String) as string,
      path: 'C:\\sesh\\host.exe',
      type: 'stdio',
      allowed_origins: ['chrome-extension://abc/'],
    })
    expect(hostSource('\\\\.\\pipe\\sesh-tabs-1a2b')).toContain('@"sesh-tabs-1a2b"')
  })

  it("reads the value reg.exe printed for a key's default", () => {
    const output = `\r\nHKEY_CURRENT_USER\\Software\\x\r\n    (Default)    REG_SZ    C:\\a b\\host.json\r\n\r\n`
    expect(registeredValue(output)).toBe('C:\\a b\\host.json')
    expect(registeredValue('')).toBeUndefined()
  })

  it('writes the host description and registers it for Edge and Chrome, changing only what names something else', async () => {
    const userData = tempDir()
    const pipe = '\\\\.\\pipe\\sesh-tabs-test'
    const program = launcherFile(path.join(userData, 'browser-extension'), hostSource(pipe), 'sesh-tabs-host')
    mkdirSync(path.dirname(program), { recursive: true })
    writeFileSync(program, '')
    const manifestFile = path.join(userData, 'browser-extension', 'app.sesh.tabs.json')
    const calls: string[][] = []
    const run = (file: string, args: string[]): Promise<string> => {
      calls.push([file, ...args])
      const edgeDone = args[0] === 'query' && args[1] === REGISTRY_KEYS[0]
      return Promise.resolve(edgeDone ? `    (Default)    REG_SZ    ${manifestFile}\r\n` : '')
    }
    expect(await registerNativeHost({ userData, extensionDir, pipe, run, runtime, platform: 'win32' })).toBeUndefined()
    expect(JSON.parse(readFileSync(manifestFile, 'utf8'))).toMatchObject({ path: program })
    expect(calls).toEqual([
      ['reg.exe', 'query', REGISTRY_KEYS[0], '/ve'],
      ['reg.exe', 'query', REGISTRY_KEYS[1], '/ve'],
      ['reg.exe', 'add', REGISTRY_KEYS[1], '/ve', '/t', 'REG_SZ', '/d', manifestFile, '/f'],
    ])
  })

  it('says why when the registry cannot be written', async () => {
    const userData = tempDir()
    const pipe = '\\\\.\\pipe\\sesh-tabs-test'
    const program = launcherFile(path.join(userData, 'browser-extension'), hostSource(pipe), 'sesh-tabs-host')
    mkdirSync(path.dirname(program), { recursive: true })
    writeFileSync(program, '')
    const run = (_file: string, args: string[]): Promise<string> =>
      args[0] === 'add' ? Promise.reject(new Error('access denied')) : Promise.resolve('')
    expect(await registerNativeHost({ userData, extensionDir, pipe, run, runtime, platform: 'win32' })).toMatch(
      /access denied/,
    )
  })
})

const csc = process.platform === 'win32' ? findCsc() : undefined

// A newly built executable can take seconds to start the first time, while the system scans it.
describe('the native host on Linux', () => {
  const socket = '/home/me/.config/sesh/host/sesh-tabs-1.sock'

  it("runs the relay with sesh's executable in Node mode, quoting every path", () => {
    expect(linuxHostScript({ execPath: '/opt/se$h/sesh', script: '/opt/a "b"/tabs-host.js' }, socket)).toBe(
      '#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "/opt/se\\$h/sesh" "/opt/a \\"b\\"/tabs-host.js" ' + `"${socket}"\n`,
    )
  })

  /** sesh's install, with the relay script the host runs. */
  function install(): { execPath: string; script: string } {
    const dir = tempDir()
    const script = path.join(dir, 'tabs-host.js')
    writeFileSync(script, '// the relay')
    return { execPath: '/opt/sesh/sesh', script }
  }

  it("writes the host and names it in Edge, Chrome and Chromium's folders, and in preview builds that have been run", async () => {
    const userData = tempDir()
    const runtime = install()
    const config = path.join(tempDir(), 'config')
    mkdirSync(path.join(config, 'microsoft-edge-beta'), { recursive: true })
    const env = { XDG_CONFIG_HOME: config }
    expect(
      await registerNativeHost({ userData, extensionDir, pipe: socket, runtime, platform: 'linux', env }),
    ).toBeUndefined()
    const dir = path.join(userData, 'browser-extension')
    const program = path.join(dir, 'sesh-tabs-host')
    // The relay runs from a copy, so it outlives an AppImage's mount.
    const copy = path.join(dir, 'tabs-host.js')
    expect(readFileSync(copy, 'utf8')).toBe('// the relay')
    expect(readFileSync(program, 'utf8')).toBe(linuxHostScript({ execPath: runtime.execPath, script: copy }, socket))
    const named = ['google-chrome', 'chromium', 'microsoft-edge', 'microsoft-edge-beta'].map((browser) => {
      const file = path.join(config, browser, 'NativeMessagingHosts', 'app.sesh.tabs.json')
      return (JSON.parse(readFileSync(file, 'utf8')) as { path: string }).path
    })
    expect(named).toEqual(Array(4).fill(program))
    expect(existsSync(path.join(config, 'google-chrome-beta'))).toBe(false)
  })

  it("reads sesh's own environment when given none, and ignores a config folder that is not an absolute path", () => {
    const config = path.join(tempDir(), 'config')
    vi.stubEnv('XDG_CONFIG_HOME', config)
    try {
      expect(registerLinuxHost({ userData: tempDir(), extensionDir, pipe: socket, runtime: install() })).toBeUndefined()
      expect(existsSync(path.join(config, 'chromium', 'NativeMessagingHosts', 'app.sesh.tabs.json'))).toBe(true)
    } finally {
      vi.unstubAllEnvs()
    }
    expect(configHome({ XDG_CONFIG_HOME: 'relative/config' }, '/home/me')).toBe(path.join('/home/me', '.config'))
    expect(configHome({}, '/home/me')).toBe(path.join('/home/me', '.config'))
    expect(configHome({ XDG_CONFIG_HOME: '/xdg' }, '/home/me')).toBe('/xdg')
  })

  it('runs the AppImage itself when sesh runs from one, as its mount goes when sesh quits', () => {
    const runtime = { execPath: '/tmp/.mount_sesh1/sesh', script: '/tmp/.mount_sesh1/tabs-host.js' }
    expect(executableOf(runtime, { APPIMAGE: '/home/me/Apps/sesh.AppImage' })).toBe('/home/me/Apps/sesh.AppImage')
    expect(executableOf(runtime, { APPIMAGE: 'sesh.AppImage' })).toBe(runtime.execPath)
    expect(executableOf(runtime, {})).toBe(runtime.execPath)
  })

  it('says why when a folder cannot be written', () => {
    const userData = tempDir()
    const blocked = path.join(tempDir(), 'file')
    writeFileSync(blocked, '')
    const env = { XDG_CONFIG_HOME: blocked }
    expect(registerLinuxHost({ userData, extensionDir, pipe: socket, runtime: install(), env })).toMatch(
      /could not be set up/,
    )
  })
})

describe.skipIf(!csc)('the native host', { timeout: 30_000 }, () => {
  it('waits for sesh, then carries frames both ways, and ends when the browser closes its end', async () => {
    const dir = tempDir()
    const pipe = newPipePath()
    const source = hostSource(pipe)
    const program = launcherFile(dir, source, 'sesh-tabs-host')
    await buildLauncher(csc ?? '', source, program)
    const host = spawn(program, [], { stdio: ['pipe', 'pipe', 'ignore'] })
    const fromSesh: unknown[] = []
    const reader = new FrameReader()
    host.stdout.on('data', (chunk: Buffer) => fromSesh.push(...reader.push(chunk)))
    // Sent before sesh listens: the host keeps the hello until it reaches sesh, and drops the rest.
    host.stdin.write(frame({ type: 'hello', version: 1, browser: 'edge', instance: 'abcdef12' }))
    host.stdin.write(frame({ type: 'tabs', windows: [{ id: 9, focused: true, tabs: [], groups: [] }] }))
    // Time for the host to read both frames before sesh listens, even on a slow machine.
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const server = new TabsServer(pipe)
    await server.listen()
    try {
      await until(() => fromSesh.length === 2, 10_000)
      expect(fromSesh).toEqual([{ type: 'sync' }, { type: 'seshes', seshes: [] }])
      // The early report was dropped: sesh has the hello only until the extension reports again.
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(server.windows()).toEqual([])
      // Sent while the host waits to read from sesh, as every report after the first is.
      host.stdin.write(frame({ type: 'tabs', windows: [{ id: 1, focused: true, tabs: [], groups: [] }] }))
      await until(() => server.windows().length === 1)
      expect(server.windows()[0]).toMatchObject({ id: 1, key: 'abcdef12:1', browser: 'edge' })
      const exited = new Promise((resolve) => host.once('exit', resolve))
      host.stdin.end()
      await exited
      await until(() => server.connectedBrowsers().length === 0)
    } finally {
      host.kill()
      server.stop()
    }
  })
})
