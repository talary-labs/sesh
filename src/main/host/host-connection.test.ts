import { describe, expect, it } from 'vitest'
import { shouldStartHost } from './host-connection'

const runs = (): boolean => true
const ended = (): boolean => false

describe('shouldStartHost', () => {
  it('starts a host when none was started yet', () => {
    expect(shouldStartHost(undefined, 0, runs)).toBe(true)
  })

  it('waits a while for a started host that still runs', () => {
    expect(shouldStartHost({ at: 0, pid: 42 }, 500, runs)).toBe(false)
    expect(shouldStartHost({ at: 0, pid: 42 }, 4000, runs)).toBe(false)
  })

  it('starts another once the started host gave up, but not back to back', () => {
    expect(shouldStartHost({ at: 0, pid: 42 }, 50, ended)).toBe(false)
    expect(shouldStartHost({ at: 0, pid: 42 }, 300, ended)).toBe(true)
  })

  it('stops waiting on a process id that may since name another process', () => {
    expect(shouldStartHost({ at: 0, pid: 42 }, 6000, runs)).toBe(true)
  })

  it('starts another after a while when the started host cannot be watched', () => {
    expect(shouldStartHost({ at: 0 }, 500, runs)).toBe(false)
    expect(shouldStartHost({ at: 0 }, 1500, runs)).toBe(true)
  })
})
