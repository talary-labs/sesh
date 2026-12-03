import { describe, expect, it } from 'vitest'
import { shellsUnder } from './background-shells'

describe('shells under a conversation', () => {
  it('counts the shells under it, not its tool servers, and a shell under a shell once', () => {
    const processes = [
      { pid: 10, parentPid: 1, name: 'claude.exe' },
      { pid: 11, parentPid: 10, name: 'node.exe' },
      { pid: 12, parentPid: 10, name: 'cmd.exe' },
      { pid: 13, parentPid: 12, name: 'node.exe' },
      { pid: 20, parentPid: 10, name: 'bash.exe' },
      { pid: 21, parentPid: 20, name: 'bash.exe' },
      { pid: 22, parentPid: 21, name: 'npm.exe' },
      { pid: 30, parentPid: 10, name: 'pwsh.exe' },
      { pid: 31, parentPid: 12, name: 'powershell.exe' },
      { pid: 40, parentPid: 2, name: 'bash.exe' },
    ]
    expect(shellsUnder(10, processes)).toBe(3)
  })

  it('counts shells under a launcher such as cmd.exe, and under a root that is a shell', () => {
    const processes = [
      { pid: 5, parentPid: 1, name: 'cmd.exe' },
      { pid: 6, parentPid: 5, name: 'node.exe' },
      { pid: 7, parentPid: 6, name: 'bash.exe' },
      { pid: 8, parentPid: 1, name: '/bin/zsh' },
      { pid: 9, parentPid: 8, name: 'sh' },
    ]
    expect(shellsUnder(5, processes)).toBe(1)
    expect(shellsUnder(8, processes)).toBe(1)
  })

  it('ends on a process list that loops', () => {
    const processes = [
      { pid: 1, parentPid: 2, name: 'bash' },
      { pid: 2, parentPid: 1, name: 'node' },
    ]
    expect(shellsUnder(99, processes)).toBe(0)
  })
})
