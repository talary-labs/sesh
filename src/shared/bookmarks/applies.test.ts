import { describe, expect, it } from 'vitest'
import { isSameOrInside } from '../folders'
import { appliesTo } from './applies'

describe('appliesTo', () => {
  it('applies everywhere without folders', () => {
    expect(appliesTo([], 'C:\\dev\\x')).toBe(true)
  })

  it('applies in the folder and below it, ignoring case and slashes on Windows', () => {
    expect(appliesTo(['C:\\dev\\support'], 'c:/Dev/Support')).toBe(true)
    expect(appliesTo(['C:\\dev\\support\\'], 'C:\\dev\\support\\tickets\\4521')).toBe(true)
    expect(appliesTo(['C:\\dev\\support'], 'C:\\dev\\support-old')).toBe(false)
    expect(appliesTo(['C:\\dev\\support'], 'C:\\dev')).toBe(false)
  })

  it('compares Linux folders exactly', () => {
    expect(isSameOrInside('/home/me/repo/src', '/home/me/repo')).toBe(true)
    expect(isSameOrInside('/home/me/Repo', '/home/me/repo')).toBe(false)
    expect(isSameOrInside('/home/me/repo', '/')).toBe(true)
  })
})
