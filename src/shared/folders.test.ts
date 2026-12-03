import { describe, expect, it } from 'vitest'
import { folderKey, folderName, knownFolder, samePath } from './folders'

describe('folderKey', () => {
  it('ignores a trailing separator', () => {
    expect(folderKey('/work/support/')).toBe(folderKey('/work/support'))
    expect(folderKey('/')).toBe('/')
  })

  it('ignores case and slash direction in Windows paths, but not case on Linux', () => {
    expect(folderKey('C:\\Users\\Ann\\Notes\\')).toBe(folderKey('c:/users/ann/notes'))
    expect(folderKey('/work/API')).not.toBe(folderKey('/work/api'))
  })
})

describe('folderName', () => {
  it('is the last part of the path', () => {
    expect(folderName('/work/support')).toBe('support')
    expect(folderName('C:\\Users\\Ann\\notes\\')).toBe('notes')
    expect(folderName('/')).toBe('/')
  })
})

describe('samePath', () => {
  it('ignores case and slashes in Windows paths, but not case in Linux paths', () => {
    expect(samePath('C:\\Work\\Plan.md', 'c:/work/plan.md')).toBe(true)
    expect(samePath('/work/Plan.md', '/work/plan.md')).toBe(false)
    expect(samePath('/work/plan.md', '/work/plan.md')).toBe(true)
  })
})

describe('knownFolder', () => {
  it('gives the known copy of the same folder, whatever its case or trailing slash on Windows', () => {
    expect(knownFolder('c:/Work/Support/', ['D:\\other', 'C:\\work\\support'])).toBe('C:\\work\\support')
  })

  it('gives the known copy on Linux, where case counts', () => {
    expect(knownFolder('/home/me/vault/', ['/home/me/vault'])).toBe('/home/me/vault')
    expect(knownFolder('/home/me/Vault', ['/home/me/vault'])).toBeUndefined()
  })

  it('knows nothing that is not listed', () => {
    expect(knownFolder('C:\\Windows\\System32', ['C:\\work'])).toBeUndefined()
    expect(knownFolder('C:\\work\\..\\Windows', ['C:\\work'])).toBeUndefined()
  })
})
