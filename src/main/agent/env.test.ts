import { describe, expect, it } from 'vitest'
import { envVar } from './env'

describe('envVar', () => {
  it('finds a variable whatever its letter case', () => {
    expect(envVar({ Path: 'C:\\bin' }, 'PATH')).toBe('C:\\bin')
    expect(envVar({ COMSPEC: 'cmd' }, 'ComSpec')).toBe('cmd')
    expect(envVar({ HOME: '/h' }, 'HOME')).toBe('/h')
    expect(envVar({}, 'HOME')).toBeUndefined()
  })
})
