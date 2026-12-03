import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { locateAgent } from './locate'

const tempDir = useTempDir()

function makeExecutable(file: string): string {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, '#!/bin/sh\n')
  chmodSync(file, 0o755)
  return file
}

describe.skipIf(process.platform === 'win32')('locateAgent on Linux', () => {
  it('uses SESH_CLAUDE_PATH first', () => {
    const fromEnv = makeExecutable(path.join(tempDir(), 'env', 'claude'))
    const fromSetting = makeExecutable(path.join(tempDir(), 'setting', 'claude'))
    const result = locateAgent({ agentPath: fromSetting, env: { SESH_CLAUDE_PATH: fromEnv }, homeDir: tempDir() })
    expect(result).toEqual({ found: true, path: fromEnv })
  })

  it('uses the agentPath setting when the environment does not name one', () => {
    const fromSetting = makeExecutable(path.join(tempDir(), 'setting', 'claude'))
    expect(locateAgent({ agentPath: fromSetting, env: {}, homeDir: tempDir() })).toEqual({
      found: true,
      path: fromSetting,
    })
  })

  it('does not fall back when an explicit path is wrong, and says where it looked', () => {
    makeExecutable(path.join(tempDir(), '.local', 'bin', 'claude'))
    const result = locateAgent({ agentPath: '', env: { SESH_CLAUDE_PATH: '/nowhere/claude' }, homeDir: tempDir() })
    expect(result.found).toBe(false)
    if (!result.found) {
      expect(result.message).toContain('/nowhere/claude')
      expect(result.message).toContain('SESH_CLAUDE_PATH')
      expect(result.message).toMatch(/Install Claude Code/)
    }
  })

  it('searches PATH before known install locations', () => {
    const onPath = makeExecutable(path.join(tempDir(), 'bin', 'claude'))
    makeExecutable(path.join(tempDir(), '.local', 'bin', 'claude'))
    const env = { PATH: `${path.join(tempDir(), 'empty')}:${path.join(tempDir(), 'bin')}` }
    expect(locateAgent({ agentPath: '', env, homeDir: tempDir() })).toEqual({ found: true, path: onPath })
  })

  it('finds the native installer location in the home folder', () => {
    const native = makeExecutable(path.join(tempDir(), '.local', 'bin', 'claude'))
    expect(locateAgent({ agentPath: '', env: { PATH: '' }, homeDir: tempDir() })).toEqual({ found: true, path: native })
  })

  it('skips files that are not executable', () => {
    const file = path.join(tempDir(), 'bin', 'claude')
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, '')
    chmodSync(file, 0o644)
    const result = locateAgent({ agentPath: '', env: { PATH: path.dirname(file) }, homeDir: path.join(tempDir(), 'h') })
    expect(result.found).toBe(false)
  })

  it('reports a clear message when nothing is found', () => {
    const result = locateAgent({ agentPath: '', env: { PATH: '' }, homeDir: path.join(tempDir(), 'empty-home') })
    expect(result).toEqual({ found: false, message: expect.stringMatching(/^Claude Code was not found/) as string })
  })
})

describe('locateAgent on Windows', () => {
  const windowsFiles = (existing: string[]) => (file: string) => existing.includes(file)

  it('finds claude.exe or claude.cmd on Path, whatever the variable is called', () => {
    const result = locateAgent({
      agentPath: '',
      platform: 'win32',
      env: { Path: 'C:\\Tools;C:\\npm', USERPROFILE: 'C:\\Users\\Ann' },
      isExecutable: windowsFiles(['C:\\npm\\claude.cmd']),
    })
    expect(result).toEqual({ found: true, path: 'C:\\npm\\claude.cmd' })
  })

  it('prefers claude.exe to claude.cmd in the same folder', () => {
    const result = locateAgent({
      agentPath: '',
      platform: 'win32',
      env: { Path: 'C:\\Tools' },
      isExecutable: windowsFiles(['C:\\Tools\\claude.cmd', 'C:\\Tools\\claude.exe']),
    })
    expect(result).toEqual({ found: true, path: 'C:\\Tools\\claude.exe' })
  })

  it('finds the native installer and npm global locations', () => {
    const env = { Path: '', USERPROFILE: 'C:\\Users\\Ann', APPDATA: 'C:\\Users\\Ann\\AppData\\Roaming' }
    expect(
      locateAgent({
        agentPath: '',
        platform: 'win32',
        env,
        isExecutable: windowsFiles(['C:\\Users\\Ann\\.local\\bin\\claude.exe']),
      }),
    ).toEqual({ found: true, path: 'C:\\Users\\Ann\\.local\\bin\\claude.exe' })
    expect(
      locateAgent({
        agentPath: '',
        platform: 'win32',
        env,
        isExecutable: windowsFiles(['C:\\Users\\Ann\\AppData\\Roaming\\npm\\claude.cmd']),
      }),
    ).toEqual({ found: true, path: 'C:\\Users\\Ann\\AppData\\Roaming\\npm\\claude.cmd' })
  })
})
