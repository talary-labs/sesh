import { describe, expect, it } from 'vitest'
import { processTreeBytes, statmBytes } from './process-memory'

describe('processTreeBytes', () => {
  it('sums each root with everything under it, and counts what cannot be read as nothing', () => {
    const processes = [
      { pid: 1, parentPid: 0, name: 'host' },
      { pid: 10, parentPid: 1, name: 'claude.exe' },
      { pid: 11, parentPid: 10, name: 'node.exe' },
      { pid: 12, parentPid: 11, name: 'mcp.exe' },
      { pid: 20, parentPid: 1, name: 'bash.exe' },
    ]
    const memory = new Map([
      [10, 100],
      [11, 50],
      [12, 5],
      [20, 30],
    ])
    const bytes = processTreeBytes([10, 20, 99], processes, (pid) => memory.get(pid))
    expect([...bytes]).toEqual([
      [10, 155],
      [20, 30],
      [99, 0],
    ])
  })
})

describe('statmBytes', () => {
  it('takes resident pages not shared with other processes', () => {
    expect(statmBytes('5000 300 100 10 0 200 0\n', 4096)).toBe(200 * 4096)
    expect(statmBytes('5000 300 100', 16384)).toBe(200 * 16384)
    expect(statmBytes('garbage', 4096)).toBeUndefined()
  })
})
