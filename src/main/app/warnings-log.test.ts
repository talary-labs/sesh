import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { warningsLog } from './warnings-log'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('warningsLog', () => {
  it('writes each warning to the console and, with its time, to the file, moving a full file aside', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'sesh-warnings-'))
    dirs.push(dir)
    const file = path.join(dir, 'warnings.log')
    const printed: string[] = []
    const warn = warningsLog(file, {
      maxBytes: 60,
      now: () => new Date('2026-11-16T23:25:43.000Z'),
      console: (message) => printed.push(message),
    })
    warn('first')
    warn('second')
    warn('third')
    expect(printed).toEqual(['first', 'second', 'third'])
    expect(readFileSync(`${file}.old`, 'utf8')).toBe(
      '2026-11-16T23:25:43.000Z first\n2026-11-16T23:25:43.000Z second\n',
    )
    expect(readFileSync(file, 'utf8')).toBe('2026-11-16T23:25:43.000Z third\n')
  })

  it('still warns on the console when the file cannot be written', () => {
    const printed: string[] = []
    const warn = warningsLog(path.join(tmpdir(), 'no-such-folder-for-sesh', 'warnings.log'), {
      console: (message) => printed.push(message),
    })
    expect(() => warn('kept on the console')).not.toThrow()
    expect(printed).toEqual(['kept on the console'])
  })

  it('empties a full file it cannot move aside, and keeps writing to it', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'sesh-warnings-'))
    dirs.push(dir)
    const file = path.join(dir, 'warnings.log')
    const warn = warningsLog(file, {
      maxBytes: 40,
      now: () => new Date('2026-11-16T23:25:43.000Z'),
      console: () => undefined,
      rename: () => {
        throw new Error('EBUSY')
      },
    })
    warn('first')
    warn('second')
    warn('third')
    expect(readFileSync(file, 'utf8')).toBe('2026-11-16T23:25:43.000Z third\n')
  })
})
