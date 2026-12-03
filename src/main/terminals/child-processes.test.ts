import { describe, expect, it } from 'vitest'
import { hasChildIn, parsePs, treesOf, type ProcessInfo } from './child-processes'

const shell: ProcessInfo = { pid: 100, parentPid: 1, name: 'pwsh.exe' }

describe('hasChildIn', () => {
  it('is false for a shell at its prompt', () => {
    expect(hasChildIn(100, [shell, { pid: 200, parentPid: 1, name: 'other.exe' }])).toBe(false)
  })

  it('is true while the shell runs a command', () => {
    expect(hasChildIn(100, [shell, { pid: 201, parentPid: 100, name: 'ping.exe' }])).toBe(true)
  })

  it('leaves out the console host Windows starts under a shell', () => {
    expect(hasChildIn(100, [shell, { pid: 202, parentPid: 100, name: 'conhost.exe' }])).toBe(false)
    expect(hasChildIn(100, [shell, { pid: 203, parentPid: 100, name: 'OpenConsole.exe' }])).toBe(false)
  })
})

describe('parsePs', () => {
  it('reads pid, parent pid and program', () => {
    expect(parsePs('  12     1 /bin/zsh\n 345    12 sleep\n\n')).toEqual([
      { pid: 12, parentPid: 1, name: '/bin/zsh' },
      { pid: 345, parentPid: 12, name: 'sleep' },
    ])
  })
})

describe('treesOf', () => {
  const processes: ProcessInfo[] = [
    shell,
    { pid: 201, parentPid: 100, name: 'node.exe' },
    { pid: 301, parentPid: 201, name: 'esbuild.exe' },
    { pid: 500, parentPid: 1, name: 'cmd.exe' },
    { pid: 600, parentPid: 1, name: 'other.exe' },
  ]

  it('puts every process under a root before its parent, and leaves other processes out', () => {
    expect(treesOf([100, 500], processes)).toEqual([301, 201, 100, 500])
  })

  it('keeps a root that is not in the list, as it may have started after the list was read', () => {
    expect(treesOf([700], processes)).toEqual([700])
  })

  it('stops at a process that is its own parent', () => {
    expect(treesOf([0], [{ pid: 0, parentPid: 0, name: 'System Idle Process' }])).toEqual([0])
  })
})
