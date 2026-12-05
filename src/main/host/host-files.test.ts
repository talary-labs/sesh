import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import {
  buildOf,
  hostDir,
  hostInfoFile,
  hostPipePath,
  outsideProfile,
  readHostInfo,
  userDataKey,
  writeHostInfo,
} from './host-files'

const tempDir = useTempDir()

describe('host files', () => {
  it('names one pipe per user data folder, the same for every spelling of it on Windows', () => {
    expect(hostPipePath('C:\\Users\\me\\sesh', 'win32')).toMatch(/^\\\\\.\\pipe\\sesh-host-[0-9a-f]{16}$/)
    expect(userDataKey('C:\\Users\\Me\\Sesh', 'win32')).toBe(userDataKey('c:\\users\\me\\sesh', 'win32'))
    expect(userDataKey('/home/me/a', 'linux')).not.toBe(userDataKey('/home/me/b', 'linux'))
    // Outside Windows the socket is in the host's private folder, never in the shared temp folder.
    expect(hostPipePath('/home/me/sesh', 'linux')).toMatch(
      /[\\/]home[\\/]me[\\/]sesh[\\/]host[\\/]sesh-host-[0-9a-f]{16}\.sock$/,
    )
  })

  it.runIf(process.platform === 'win32')('tells a user data folder outside the user profile', () => {
    expect(outsideProfile('C:\\Users\\me\\AppData\\Roaming\\sesh', 'C:\\Users\\me')).toBe(false)
    expect(outsideProfile('c:\\users\\ME\\sesh', 'C:\\Users\\me')).toBe(false)
    expect(outsideProfile('D:\\shared\\sesh', 'C:\\Users\\me')).toBe(true)
    expect(outsideProfile('C:\\Users\\other\\sesh', 'C:\\Users\\me')).toBe(true)
  })

  it.runIf(process.platform === 'win32')('reads short folder names as the full ones they stand for', () => {
    const full = (folder: string) => folder.replace('C:\\Users\\RUNNER~1', 'C:\\Users\\runneradmin')
    expect(outsideProfile('C:\\Users\\RUNNER~1\\AppData\\Local\\Temp\\sesh', 'C:\\Users\\runneradmin', full)).toBe(
      false,
    )
    expect(outsideProfile('D:\\shared\\sesh', 'C:\\Users\\runneradmin', full)).toBe(true)
  })

  it('writes and reads what the host says about itself, and refuses anything else', () => {
    const userData = tempDir()
    mkdirSync(hostDir(userData), { recursive: true })
    expect(readHostInfo(userData)).toBeUndefined()
    const info = { pid: 12, protocol: 1, build: 'b', token: 't' }
    writeHostInfo(userData, info)
    expect(readHostInfo(userData)).toEqual(info)
    writeFileSync(hostInfoFile(userData), JSON.stringify({ ...info, token: '' }))
    expect(readHostInfo(userData)).toBeUndefined()
    writeFileSync(hostInfoFile(userData), 'not json')
    expect(readHostInfo(userData)).toBeUndefined()
  })

  it('tells builds apart by their content', () => {
    const dir = tempDir()
    const script = path.join(dir, 'host.js')
    writeFileSync(script, 'one')
    const first = buildOf(script)
    writeFileSync(script, 'two')
    expect(buildOf(script)).not.toBe(first)
    expect(buildOf(path.join(dir, 'missing.js'))).toBe('unknown')
  })
})
