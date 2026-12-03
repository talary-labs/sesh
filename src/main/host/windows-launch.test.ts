import { describe, expect, it } from 'vitest'
import { environmentBlock, windowsCommandLine } from './windows-launch'

describe('windowsCommandLine', () => {
  it('quotes only what needs it, so Windows splits it back into the same arguments', () => {
    expect(windowsCommandLine(['C:\\sesh\\electron.exe', 'host.js'])).toBe('C:\\sesh\\electron.exe host.js')
    expect(windowsCommandLine(['C:\\Program Files\\sesh.exe', ''])).toBe('"C:\\Program Files\\sesh.exe" ""')
    expect(windowsCommandLine(['say "hi"'])).toBe('"say \\"hi\\""')
    // A trailing backslash is doubled so it does not escape the closing quote.
    expect(windowsCommandLine(['C:\\My Data\\'])).toBe('"C:\\My Data\\\\"')
    // A backslash before a quote is doubled, and the quote escaped.
    expect(windowsCommandLine(['a\\"b c'])).toBe('"a\\\\\\"b c"')
  })
})

describe('environmentBlock', () => {
  it('lists the variables sorted by name, each ending in a null, then one more', () => {
    expect(environmentBlock({ b: '2', A: '1', SKIPPED: undefined, '=C:': 'x' })).toBe('A=1\0b=2\0\0')
  })
})
