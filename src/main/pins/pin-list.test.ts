import { describe, expect, it } from 'vitest'
import { addPin, movePin, removePin } from './pin-list'

const pins = ['/work/support', '/work/vault', '/work/repos']

describe('addPin', () => {
  it('adds a new folder at the end', () => {
    expect(addPin(pins, '/work/api')).toEqual([...pins, '/work/api'])
  })

  it('keeps one pin for a folder written another way', () => {
    expect(addPin(pins, '/work/vault/')).toEqual(pins)
    const windows = ['C:\\Repos\\api']
    expect(addPin(windows, 'c:/repos/API/')).toEqual(windows)
    // Linux paths keep their case: these are two folders.
    expect(addPin(pins, '/work/Vault')).toHaveLength(4)
  })

  it('leaves the given list alone', () => {
    const before = [...pins]
    addPin(pins, '/work/api')
    expect(pins).toEqual(before)
  })
})

describe('removePin', () => {
  it('removes the folder, matched by folder key', () => {
    expect(removePin(pins, '/work/vault/')).toEqual(['/work/support', '/work/repos'])
    expect(removePin(['C:\\Repos\\api'], 'c:/repos/api')).toEqual([])
  })

  it('changes nothing for a folder that is not pinned', () => {
    expect(removePin(pins, '/elsewhere')).toEqual(pins)
  })
})

describe('movePin', () => {
  it('moves a pin to the top, to the end and between others', () => {
    expect(movePin(pins, '/work/repos', 0)).toEqual(['/work/repos', '/work/support', '/work/vault'])
    expect(movePin(pins, '/work/support', 2)).toEqual(['/work/vault', '/work/repos', '/work/support'])
    expect(movePin(pins, '/work/support', 1)).toEqual(['/work/vault', '/work/support', '/work/repos'])
  })

  it('brings an index out of range into the list', () => {
    expect(movePin(pins, '/work/support', 99)).toEqual(['/work/vault', '/work/repos', '/work/support'])
    expect(movePin(pins, '/work/repos', -3)).toEqual(['/work/repos', '/work/support', '/work/vault'])
  })

  it('changes nothing for a folder that is not pinned', () => {
    expect(movePin(pins, '/elsewhere', 0)).toEqual(pins)
  })
})
